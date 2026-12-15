"""潮生 / Tidal. Headless deterministic OpenGL renderer."""
from pathlib import Path
import argparse, subprocess, time
import moderngl as gl
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from director import shot

ROOT=Path(__file__).resolve().parent
def shader(file):
    return (ROOT/'shaders'/file).read_text(encoding='utf8')+'\n'

def title(w,h):
    im=Image.new("L",(w*2,h*2))
    d=ImageDraw.Draw(im)
    def line(text,pt,y,space,font):
        f=ImageFont.truetype(font,int(h*pt*2))
        for i,ch in enumerate(text):
            d.text((w+(i-(len(text)-1)/2)*h*2*space,h*2*y),ch,font=f,fill=255,anchor='mm')
    line("潮生",.144,.328,.213,"STSONG.TTF")
    line("TIDAL",.030,.456,.054,"BOD_R.TTF")
    return im.resize((w,h),Image.Resampling.LANCZOS).transpose(Image.Transpose.FLIP_TOP_BOTTOM).tobytes()

class Film:
    def __init__(self,w,h):
        self.w,self.h=w,h
        ctx=self.ctx=gl.create_standalone_context(require=430)
        print(ctx.info['GL_RENDERER'],w,h,flush=True)
        self.programs=[]
        def program(name,vert='full',pre=''):
            lib=shader('lib.glsl')+(shader(pre+'.glsl') if pre else '')
            p=ctx.program(vertex_shader=lib+shader(vert+'.vert'),fragment_shader=lib+shader(name+'.frag'))
            self.programs.append(p)
            return p
        def quad(p):
            return ctx.vertex_array(p,[])
        def target(size,dtype='f2',depth=False):
            tex=ctx.texture(size,4,dtype=dtype)
            tex.repeat_x=tex.repeat_y=False
            return ctx.framebuffer([tex],ctx.depth_renderbuffer(size) if depth else None)
        self.main=target((w,h),depth=True)
        self.output=target((w,h),'f2')
        self.mix=target((w,h),'f1')
        self.sum_prog=program('expose')
        self.sum_prog['photo']=1
        self.add=quad(self.sum_prog)
        self.down=[[target((w>>i,h>>i)) for k in range(2)] for i in range(1,7)]
        self.noise=ctx.texture((1024,1024),2,np.random.default_rng(1033).integers(0,256,(1024,1024,2),dtype='u1'))
        self.noise.use(0)
        self.sea=quad(program('sea'))
        self.blurp=program('blur')
        self.blur=quad(self.blurp)
        post=program('post')
        self.post=quad(post)
        post['img']=1
        for i in range(6):post['b'+str(i)]=2+i
        self.type=ctx.texture((w,h),1,title(w,h))
        post['lettering']=8
        self.type.use(8)
        from anatomy import whale
        v,i=whale()
        self.whale=ctx.vertex_array(program('whale','whale','swim'),
            [(ctx.buffer(v),'3f 3f 3f 3f','bind','st','dU','dV')],index_buffer=ctx.buffer(i))
        # A dart-shaped body, articulated tail and dorsal fin
        points=np.array([[1.,0,0],[.16,.284,0],[.16,.0,.21],[.16,-.24,0],[.16,0,-.21],
                         [-.72,.0,0],[-1.18,.34,0],[-1.18,-.34,0],[-1.01,0,0],
                         [-.18,.41,0],[-.34,.09,0]],'f4')
        idx=[0,1,2,0,2,3,0,3,4,0,4,1,1,2,5,2,3,5,3,4,5,4,1,5,5,6,8,5,7,8,1,9,10]
        self.shoal=ctx.vertex_array(program('fish','fish'),[
            (ctx.buffer(points[idx]),'3f','shape'),(ctx.buffer(np.random.default_rng(9257).random((2400,4),dtype='f4')),'4f /i','seed')])
        self.particle=program('motes','motes','swim')
        self.dust=ctx.vertex_array(self.particle,[(ctx.buffer(np.random.default_rng(1221).random((280000,4),dtype='f4')),'4f','seed')])
        self.blurp['src']=1

    def draw(self,t,jitter,w):
        u=shot(t)
        u['res']=(self.w,self.h)
        u['jitter']=jitter
        ctx=self.ctx
        for prog in self.programs:
            for k,val in u.items():
                if k in prog:prog[k].value=val
        self.main.use()
        ctx.clear()
        ctx.enable_only(gl.DEPTH_TEST)
        ctx.depth_func='<='
        self.sea.render(vertices=3)
        sc=u['S']
        if 2<=sc<=6:
            self.whale.render()
        if sc in (2,4):
            self.shoal.render(instances=1620 if sc==2 else 760)
        ctx.enable(gl.BLEND|gl.PROGRAM_POINT_SIZE)
        ctx.blend_func=gl.ONE,gl.ONE
        self.main.depth_mask=False
        counts=[(2000,12040),(1800,0,38400),(21600,),(6800,),(26500,0,0,0,18900),
                (20300,0,0,0,11800),(3500,0,0,280000,26000),(2500,)]
        for layer,count in enumerate(counts[sc]):
            if count:
                self.particle['layer']=layer
                self.dust.render(gl.POINTS,vertices=count)
        self.main.depth_mask=True
        ctx.enable_only(gl.NOTHING)
        prev=self.main
        for i,(a,b) in enumerate(self.down):
            for j,dest in enumerate((a,b)):
                dest.use()
                prev.color_attachments[0].use(1)
                self.blurp['first']=int(i==0 and j==0)
                self.blurp['stepUV']=((.73/a.width,0) if j==0 else (0,.73/b.height))
                self.blur.render(vertices=3)
                prev=dest
            b.color_attachments[0].use(i+2)
        self.output.use()
        self.main.color_attachments[0].use(1)
        self.post.render(vertices=3)
        self.mix.use()
        self.output.color_attachments[0].use(1)
        self.sum_prog['weight']=w
        ctx.enable_only(gl.BLEND)
        self.add.render(vertices=3)

    def frame(self,t,samples=1,fps=60):
        self.mix.clear()
        for i in range(samples):
            s=(i+.5)/samples
            off=([(-.375,-.125),(.125,-.375),(.375,.125),(-.125,.375)][i] if samples==4 else (s-.5,.5-s))
            sub=t+.62*s/fps
            self.draw(sub,off,1./samples)
        return self.mix.read(components=4)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--frames',type=float,nargs='+')
    parser.add_argument('--width',type=int,default=1920)
    parser.add_argument('--fps',type=int,default=60)
    parser.add_argument('--samples',type=int,default=2)
    parser.add_argument('--out',type=Path,default=Path("TIDAL.mp4"))
    parser.add_argument('--start',type=float,default=0.)
    parser.add_argument('--end',type=float,default=36.)
    args=parser.parse_args()
    w,h=args.width,args.width*9//16
    F=Film(w,h)
    begin=time.perf_counter()
    if args.frames:
        path=ROOT/'review'
        path.mkdir(exist_ok=True)
        for t in args.frames:
            im=Image.frombytes('RGBA',(w,h),F.frame(t,args.samples,args.fps)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            im.convert('RGB').save(path/('s%05d.jpg'%round(t*100)),quality=96,subsampling=0)
        print('Seconds:',time.perf_counter()-begin)
    else:
        fps=args.fps
        cmd=['ffmpeg','-nostdin','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',f'{w}x{h}','-r',str(fps),'-i','-',
            '-vf','vflip,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p',
            '-c:v','hevc_nvenc','-tag:v','hvc1','-preset','p5','-tune','hq','-rc','vbr','-cq','19','-b:v','68M','-maxrate','100M','-bufsize','140M','-g',str(fps*2),
            '-spatial_aq','1','-aq-strength','6','-bf','3','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
            '-movflags','+faststart',str(args.out)]
        n=round((args.end-args.start)*fps)
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
            for i in range(n):
                enc.stdin.write(F.frame(args.start+i/fps,args.samples,fps))
                if i%fps==0:
                    print(f'{i}/{n} frames, {time.perf_counter()-begin:.1f}s',flush=True)
        if enc.returncode:raise SystemExit(enc.returncode)
        print('Seconds:',time.perf_counter()-begin)
