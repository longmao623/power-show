(() => {
'use strict';
const root=document.getElementById('starfall-cosmos');
const $=sel=>root.querySelector(sel);
const field=$('canvas'), inline=root.dataset.mode==='inline';
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const tau=2*Math.PI, rad=Math.PI/180;
const mix=(a,b,t)=>a+(b-a)*t, clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x));
const ease=t=>t*t*(3-2*t);
function prng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}

// Inverse radius along the light ray. A square-root impact parameter axis
// concentrates samples near the critical orbit. The second pair of bytes
// records the escape angle for the background sphere.
function lightTable(){
  const W=2048,H=1024, data=new Uint8Array(W*H*4), d=10/(H-1), dd=d*d;
  for(let i=0;i<W;i++){
    let k=8*i/(W-1)-1.62, b=Math.max(0.001,2.598076211+Math.abs(k)*k);
    let u=0,last=-(d-d*dd/6)/b, end=0,stop=false;
    for(let j=0;j<H;j++){
      let index=4*(j*W+i), n=Math.round(clamp(u)*65025);
      data[index]=n/255; data[index+1]=n%255;
      if(stop)continue;
      let v=2*u-last+dd*u*(1.5*u-1);
      if(v<=0){end=(j+u/(u-v))*d;v=0;stop=true}
      if(v>1){v=1;stop=true}
      last=u;u=v;
    }
    let p=Math.round(end*6502.5);
    for(let j=0;j<H;j++){const index=(j*W+i)*4;data[index+2]=p/255;data[index+3]=p%255}
  }
  return [W,H,data];
}
function noiseMap(){
  let r=prng(56213), data=new Uint8Array(512*512*4);
  for(let i=0;i<data.length;i++) data[i]=r()*256;
  return [512,512,data];
}
function starMap(){
  const w=4096,h=w/2,sky=new Uint8Array(w*h*4),rand=prng(26942);
  for(let i=0;i<57500;i++){
    const x=rand()*w, y=Math.acos(2*rand()-1)/Math.PI*h;
    const s=Math.pow(rand(),12), light=(.11+rand()*.32+s*1.62), size=.235+rand()*.32+s*.33;
    const rgb=rand()>.34?[.59+rand()*.28,.74+rand()*.22,1]:[1,.72+rand()*.26,.53+rand()*.34];
    const t=1/Math.max(.12,Math.sin(y*Math.PI/h));
    const reach= Math.ceil(size*2.6+(s>.86?8:0));
    for(let yy=Math.floor(y)-reach;yy<=y+reach;yy++){
      if(yy<0||yy>=h)continue;
      for(let xx=Math.floor(x-reach*t);xx<=x+reach*t;xx++){
        let dx=(xx-x)/t,dy=yy-y,d=Math.sqrt(dx*dx+dy*dy)/size;
        let f=Math.exp(-d*d*.86);
        if(s>.86) f+=.17*Math.exp(-d*.53)+.12*Math.exp(-Math.min(Math.abs(dx),Math.abs(dy))*4-d*.27);
        const a=4*(yy*w+((xx+w)%w));
        for(let c=0;c<3;c++)sky[a+c]=Math.min(255,sky[a+c]+255*rgb[c]*f*light);
      }
    }
  }
  return [w,h,sky];
}

const screenVertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0,1);
}`;
const common=`
precision highp float;
precision highp sampler2D;
const float PI=3.141592654, BC=2.598076211;
uniform vec2 res;
uniform float time, scale, tilt, roll, yaw, center, glow, theme;
uniform vec3 tint;
uniform vec4 falls[6];
out vec4 frag;
mat2 turn(float a){
  float c=cos(a),s=sin(a);return mat2(c,s,-s,c);
}
vec3 spectrum(float v){
  vec3 gold=vec3(1.,.161,.022)+v*vec3(0.,.36,.245);
  vec3 ice=vec3(.055,.33,1.)+v*vec3(.275,.47,.0);
  vec3 rose=vec3(1.,.055,.19)+v*vec3(.0,.315,.45);
  return tint.x*gold+tint.y*ice+tint.z*rose;
}
`;
const sceneFragment=`#version 300 es
`+common+`
in vec2 uv;
uniform sampler2D rays,noiseTex,skyTex;
vec2 lookup(float x,float a){
  vec4 p=textureLod(rays,vec2(x,(clamp(a*.1,0.,1.)*1023.+.5)/1024.),0.);
  return vec2(p.r+p.g/255.,(p.b+p.a/255.)*10.);
}
float noise1(vec2 p){
  vec2 f=fract(p);
  return texture(noiseTex,(floor(p)+f*f*(3.-2.*f)+.5)/512.).x;
}
float cloud(vec2 p){
  float a=0.,w=.55;
  for(int i=0;i<6;i++){
    a+=w*noise1(p);p=mat2(1.61,1.23,-1.23,1.61)*p+19.;w*=.51;
  }
  return a;
}
vec3 firmament(vec3 d,float b){
  d.xz=turn(yaw+.035)*d.xz;
  float l=atan(d.x,-d.z),lat=asin(clamp(d.y,-1.,1.));
  vec2 coord=vec2(l*.5,lat)/PI+.5;
  vec2 dx=dFdx(coord),dy=dFdy(coord);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec3 stars=textureGrad(skyTex,coord,dx,dy).rgb;
  stars=stars*(.39+1.17*stars);
  vec2 st=vec2(d.x+.47*d.z,d.y-.15*d.z)*4.;
  float fb=cloud(st*1.7+7.);
  float m=cloud(st*4.3+fb*3.);
  float dust=cloud(st*11.+fb*6.);
  float band=d.y-.45*d.x-.1+.44*(fb-.5);
  float milky=exp(-abs(band)*4.4);
  float f=pow(max(.0,fb+.56*m+.24*dust-.59),2.);
  vec3 nebula=mix(vec3(.037,.107,.213),vec3(.115,.1,.128),smoothstep(.49,.81,m));
  vec3 c=vec3(.0012,.002,.0051)*(.32+m)+nebula*(.036+milky*.24)*f;
  c+=stars*(.33+milky*.36+fb*.16);
  return c*smoothstep(BC,BC+.016,b);
}
float flash(float r){
  float energy=0.;
  for(int i=0;i<6;i++){
    float t=falls[i].z-2.25;
    if(t<0.||t>4.)continue;
    float diff=(r-2.95-t*8.);
    energy+=exp(-t*1.05)*(.5+4.*exp(-diff*diff*.63)+1.4*exp(-abs(diff)*.42));
  }
  return min(energy,6.);
}
// Hot turbulent filaments, in polar coordinates co-rotating with the disk.
vec4 disk(float u,float phi,vec2 e,float b,float ct,float st,float layer){
  float r=1./max(.00005,u);
  if(r>24.||r<2.83)return vec4(0.);
  vec2 xz=vec2(e.x*sin(phi),ct*cos(phi)-st*e.y*sin(phi));
  float omega=pow(4./r,1.5);
  float la=log(r*.25);
  // Bound differential shear so the texture retains detail during long sessions.
  float rest=max(0.,time-36.),shear=min(time,36.)+3.6*sin(rest*.125)/.45;
  float spin=time*.24+shear*(omega*.45-.24);
  float a=atan(xz.y,xz.x)-yaw-spin-la*1.65;
  vec2 q=vec2(cos(a),sin(a));
  vec2 drift=vec2(cos(a+.78*spin),sin(a+.78*spin));
  float big=noise1(q*2.5+vec2(la*7.,9.));
  float mid=noise1(q*5.+vec2(la*17.,12.)+big*.9);
  float v=la+.052*(big-.5)+.019*(mid-.5)+.006*layer;
  float fin=noise1(drift*9.+vec2(v*57.,18.));
  float fil=noise1(drift*15.+vec2(v*164.,5.)+fin*.85);
  float threads=noise1(drift*23.+vec2(v*359.,73.)+fil*.93);
  float fine=noise1(drift*62.+vec2(v*767.,81.)+threads*.75);
  float tex=big*.61+mid*.75+fin*.68+fil*.92+threads*.89+fine*.54-2.18;
  float lines=exp(2.45*tex);
  float side=clamp(-ct*e.x*b/r,-1.,1.);
  float doppler=1./(1.-side*.37*sqrt(3./r));
  float dist=max(0.,r-3.);
  float rim=smoothstep(2.87,3.77,r);
  float heat=exp(-dist*.375)*(.87+.18*mid)*doppler;
  float flare=flash(r);
  float value=rim*(.08+lines)*pow(heat,1.85)*doppler*1.28;
  value+=.041*lines*rim*exp(-dist*.29);
  value+=exp(-abs(r-3.14)*18.)*.16*(.2+lines);
  value*=1.+flare;
  vec3 col=spectrum(min(1.,heat*1.23));
  col=mix(col,vec3(1.,.905,.77)+tint.y*vec3(-.31,.05,.23),smoothstep(.35,1.6,heat+.45*tex+.5*flare)*.88);
  col*=value*(1.-smoothstep(16.,24.,r));
  float alpha=clamp((.94+.2*tex)*rim*(1.-smoothstep(4.2,14.,r)),0.,1.);
  return vec4(col,alpha);
}
void main(){
  vec2 p=turn(-roll)*((uv-vec2(.5,center))*res/scale);
  float b=max(length(p),.00001);
  vec2 e=p/b;
  float s=tilt<0.?-1.:1.;
  e.y*=s;
  float th=max(.001,abs(tilt)),ct=cos(th),st=sin(th);
  float phi=atan(st,-e.y*ct);
  float k=(sign(b-BC)*sqrt(abs(b-BC))+1.62)*.125;
  float x=(k*2047.+.5)/2048.;
  vec2 geo=lookup(x,phi);
  vec3 view=vec3(0.,s*st,ct);
  vec3 dir=vec3(e.x,e.y*ct*s,-e.y*st);
  float bend=geo.y-atan(b*.061);
  vec3 col=firmament(view*cos(bend)+dir*sin(bend),b);
  vec4 front=disk(geo.x,phi,e,b,ct,st,0.);
  vec4 rear=disk(lookup(x,phi+PI).x,phi+PI,e,b,ct,st,0.);
  col=col*(1.-rear.a)+rear.rgb*.74;
  float edge=abs(b-BC);
  if(edge<.19){
    vec4 third=disk(lookup(x,phi+2.*PI).x,phi+2.*PI,e,b,ct,st,0.);
    col+=third.rgb*.52*(1.-rear.a);
  }
  float w=max(.002,1./scale);
  vec3 light=spectrum(.93);
  col+=light*(.014*exp(-edge*7.)+.16*exp(-edge*52.)+1.05*exp(-edge*2.1/w))*(1.+glow);
  col=col*(1.-front.a)+front.rgb*(1.+.95*exp(-abs(p.y)*1.2));
  float thick=min(.023,th*.78)/length(vec2(st,e.y*ct));
  for(int i=-1;i<=1;i+=2){
    float a=phi+float(i)*thick*.53;
    vec4 film=disk(lookup(x,a).x,a,e,b,ct,st,float(i));
    col+=.19*film.rgb;
  }
  col+=light*exp(-abs(p.y)*1.65)*.005*exp(-abs(p.x)*.086);
  frag=vec4(sqrt(max(vec3(0.),col)/14.),1.);
}`;
const particlesVertex=`#version 300 es
precision highp float;
uniform vec4 launch;
uniform float tilt,roll,center,scale;
uniform vec2 res;
out float power, isHead;
float random(float x){ return fract(sin(x*64.876+launch.w*28.35)*7215.154); }
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  float i=float(gl_VertexID);
  float h=random(i+2.1), f=random(i+4.2), g=random(i+8.8);
  isHead=float(gl_VertexID==0);
  float delay=pow(i/1500.,1.5);
  float t=(launch.z-delay*.87)/2.25;
  if(t<0.||t>1.){gl_Position=vec4(2,2,2,1);gl_PointSize=1.;power=0.;return;}
  float back=launch.w>.85?-1.:1.;
  vec2 start=turn(-roll)*launch.xy;
  float radius=length(start);
  float angle=atan(start.y,start.x)+back*(t*1.1+t*t*6.6);
  float r=mix(radius,2.57*(1.-smoothstep(.91,1.,t)*.27),1.-pow(1.-t,1.52));
  float el=mix(1.,.35+.65*abs(sin(tilt)),smoothstep(.0,.81,t));
  vec2 d=vec2(cos(angle),sin(angle)*el);
  vec2 p=d*(max(0.,r-2.57))+normalize(d)*min(2.57,r);
  p=mix(start,p,smoothstep(.0,.19,t));
  float scatter=(.025+delay*.48)*(.3+h*h*2.)*(1.-isHead);
  p+=scatter*vec2(f-.5,g-.5);
  vec2 pos=turn(roll)*p*scale/res+vec2(.5,center);
  gl_Position=vec4(pos*2.-1.,0.,1.);
  gl_PointSize=max(1.6,scale*(isHead>.5?.43:(.019+.058*h*h)+.037*(1.-delay)));
  power=(.24+.66*g)*(1.-delay)*smoothstep(.0,.042,t)*(1.-smoothstep(.89,1.,t));
}`;
const particlesFragment=`#version 300 es
precision highp float;
in float power,isHead;
out vec4 frag;
void main(){
  vec2 q=2.*gl_PointCoord-1.;
  float d=dot(q,q);
  vec3 color=mix(vec3(.25,.58,1.),vec3(.9,.96,1.),power);
  float a=exp(-d*3.)*.49;
  if(isHead>.5)a=1.85*exp(-d*8.)+.21*exp(-d*1.7);
  frag=vec4(a*power*color,0.);
}`;
const postFragment=`#version 300 es
`+common+`
in vec2 uv;
uniform sampler2D frame;
vec3 haze(float n){
  vec2 o=vec2(.65*exp2(n))/res;
  vec3 c=textureLod(frame,uv+o,n).rgb+textureLod(frame,uv-o,n).rgb
        +textureLod(frame,uv+vec2(o.x,-o.y),n).rgb+textureLod(frame,uv+vec2(-o.x,o.y),n).rgb;
  return c*c*(14./16.);
}
void main(){
  vec3 signal=textureLod(frame,uv,0.).rgb;
  signal=signal*signal*14.;
  vec3 bloom=haze(1.3)*.21+haze(2.6)*.2+haze(3.8)*.21+haze(5.)*.28+haze(6.3)*.31+haze(7.4)*.3;
  float len=length((uv-vec2(.5,center))*res/scale);
  vec3 color=signal+bloom*vec3(1.07,.85,.67)*.41*mix(.052,1.,smoothstep(1.82,2.93,len));
  color*=mix(.41,1.,smoothstep(1.6,2.69,len));
  color*=1.-.52*dot(uv-.5,uv-.5);
  for(int i=0;i<6;i++){
    float age=falls[i].z-2.25;
    if(age<0.||age>2.1)continue;
    float a=age*7.+2.59;
    float dr=abs(len-a);
    color+=mix(vec3(.14,.55,1.),spectrum(.8),.42)*exp(-age*2.15)*
     (.68*exp(-dr*dr*80.)+.25*exp(-dr*3.)+.05);
  }
  color*=theme;
  vec3 film=clamp((color*(2.51*color+.03))/(color*(2.43*color+.59)+.14),0.,1.);
  film=pow(film,vec3(.47));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  frag=vec4(film+grain*.014,1.);
}`;

function createGL(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
  if(!gl)throw Error('WebGL 2');
  function make(vs,fs){
    let p=gl.createProgram();
    for(let [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      let s=gl.createShader(type);
      gl.shaderSource(s,code);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const uniforms={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      let name=gl.getActiveUniform(p,i).name;
      uniforms[name.split('[')[0]]=gl.getUniformLocation(p,name);
    }
    return {p,u:uniforms};
  }
  let main=make(screenVertex,sceneFragment),post=make(screenVertex,postFragment),points=make(particlesVertex,particlesFragment);
  function tex(n,w,h,data,mips=true,repeat=false){
    gl.activeTexture(gl.TEXTURE0+n);
    let texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(let s of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,s,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    if(mips)gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }
  tex(0,...lightTable(),false);
  tex(1,...noiseMap(),true,true);
  tex(2,...starMap(),true,true);
  const fb=gl.createFramebuffer();
  let width,height,target;
  function draw(w,h,state){
    if(!w||!h||gl.isContextLost())return;
    if(width!==w||height!==h){
      width=canvas.width=w;height=canvas.height=h;
      if(target)gl.deleteTexture(target);
      target=tex(3,w,h,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
      gl.viewport(0,0,w,h);
    }
    function use(prog){
      gl.useProgram(prog.p);
      let u=prog.u;
      gl.uniform2f(u.res,w,h);
      for(let key of ['tilt','roll','yaw','scale','center','time','glow','theme']) if(u[key])gl.uniform1f(u[key],state[key]);
      if(u.tint)gl.uniform3fv(u.tint,state.tint);
      if(u.falls)gl.uniform4fv(u.falls,state.falls);
      return u;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    let m=use(main);
    gl.uniform1i(m.rays,0);gl.uniform1i(m.noiseTex,1);gl.uniform1i(m.skyTex,2);
    gl.drawArrays(gl.TRIANGLES,0,3);
    let v=use(points);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    for(let i=0;i<24;i+=4){
      if(state.falls[i+2]<0||state.falls[i+2]>3.15)continue;
      gl.uniform4fv(v.launch,state.falls,i,4);
      gl.drawArrays(gl.POINTS,0,1500);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D,target);
    gl.generateMipmap(gl.TEXTURE_2D);
    let u=use(post);gl.uniform1i(u.frame,3);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return draw;
}
// The position of the falling star chooses a note and pan.
function soundscape(ctx){
  const gain=(a,output)=>{const n=ctx.createGain();n.gain.value=a;n.connect(output);return n};
  const compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-15;compressor.ratio.value=5;compressor.connect(ctx.destination);
  const output=gain(0,compressor),dry=gain(.7,output);
  const delay=ctx.createDelay(1);delay.delayTime.value=.435;dry.connect(delay);
  delay.connect(gain(.32,delay));delay.connect(gain(.44,output));
  const space=ctx.createConvolver(),ir=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate);
  let r=prng(5533);
  for(let i=0;i<2;i++){
    const data=ir.getChannelData(i);let acc=0;
    for(let n=0;n<data.length;n++){
      acc=acc*.63+(r()-.5);
      data[n]=acc*Math.pow(1-n/data.length,3)*Math.min(n/2400,1);
    }
  }
  space.buffer=ir;dry.connect(space);space.connect(gain(.68,output));
  function stereo(pan){
    const p=ctx.createStereoPanner();p.pan.value=clamp(pan,-1,1);p.connect(dry);return p;
  }
  function tone(hz,to,when,level,attack,len,pan=0,type='sine'){
    const osc=ctx.createOscillator(),envelope=gain(0,stereo(pan));
    osc.type=type;osc.frequency.setValueAtTime(hz,when);
    if(to!==hz)osc.frequency.exponentialRampToValueAtTime(to,when+len*.7);
    envelope.gain.setValueAtTime(0,when);
    envelope.gain.linearRampToValueAtTime(level,when+attack);
    envelope.gain.exponentialRampToValueAtTime(.0001,when+len);
    osc.connect(envelope);osc.start(when);osc.stop(when+len+.01);
  }
  const cutoff=ctx.createBiquadFilter();cutoff.type='lowpass';cutoff.frequency.value=390;cutoff.Q.value=.47;cutoff.connect(dry);
  const low=gain(1,cutoff);
  [36.71,55,73.42,110,146.83,220,261.63,329.63,440].forEach((base,i)=>{
    for(let j of [-1,1]){
      const osc=ctx.createOscillator(),env=gain(.069/(1+i*.59),low),mod=ctx.createOscillator();
      osc.type=i<4?'triangle':'sine';
      osc.frequency.value=base*(1+j*(.001+r()*.002));
      osc.connect(env);osc.start();
      mod.frequency.value=.021+r()*.097;
      mod.connect(gain(env.gain.value*.79,env.gain));mod.start();
    }
  });
  function note(hz,t,p){
    tone(hz,hz,t,.132,.017,4.8,p);
    tone(hz*2,hz*1.998,t+.006,.037,.013,2.2,p);
    tone(hz*3.007,hz*3,t,.018,.009,1.9,p);
    tone(hz*.5,hz*.5,t+.21,.058,.38,4.7,p);
  }
  return {
    level:output.gain,
    open(on){
      const t=ctx.currentTime;output.gain.cancelScheduledValues(t);
      output.gain.setTargetAtTime(on?.69:0,t,on?.3:.07);
      if(on)note(293.66,t+.11,-.25);
    },
    move(v){cutoff.frequency.setTargetAtTime(270+v*750,ctx.currentTime,.32)},
    fall(y,x,t=ctx.currentTime){
      let hz=[146.83,196,220,261.63,293.66,349.23,392,440,523.25,587.33,698.46][Math.round(clamp(y)*10)];
      let p=(x-.5)*1.63;
      note(hz,t,p);
      tone(hz*2,hz*.5,t+.15,.034,.82,2.67,-p,'triangle');
      tone(170,37,t+2.17,.24,.086,2.16);
      tone(73.42,36.71,t+2.21,.28,.07,3.79);
      note(hz*.75,t+2.26,-p*.35);
    },
    cue(t=ctx.currentTime){
      [146.83,220,293.66,329.63,440].forEach((f,i)=>tone(f,f*.998,t+i*.29,.082,.65,6,(i-2)*.3));
    }
  };
}

const audioBtn=$('[data-act=sound]'),flyBtn=$('[data-act=fly]'), colorBtn=$('[data-act=color]');
const notice=$('[role=status]');
let audio,synth,unmuted=false,noticeTimer;
function announce(msg){
  notice.textContent=msg;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.textContent='',2300);
}
function pressed(button,on,onText,offText){
  button.setAttribute('aria-pressed',String(on));
  let label=button.querySelector('[data-label]');
  if(label)label.textContent=on?onText:offText;
  button.setAttribute('aria-label',on?onText:offText);
}
async function toggleSound(){
  try{
    if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();synth=soundscape(audio)}
    if(audio.state!=='running')await audio.resume();
    unmuted=!unmuted;synth.open(unmuted);
    pressed(audioBtn,unmuted,'关闭声音','开启声音');
  }catch(e){announce('当前环境无法播放声音')}
}
let draw, usingGL=true;
function initialize(){
  try{draw=createGL(field)}
  catch(err){
    console.warn('Using simplified rendering',String(err));
    usingGL=false;draw=fallback(field);
  }
}
const home={tilt:8,zoom:1,yaw:0,roll:10};
let target={...home}, cam={...home}, stamp=0, motion=1.7, now=0, flying=null,freeze=reduce;
let palette=0, tint=[1,0,0], launches=[], exposure=1;
function restore(state){
  const data=state?.privateContent;
  if(!data||!(Number.isFinite(data.tilt)&&Number.isFinite(data.yaw)&&Number.isFinite(data.zoom)))return;
  target={tilt:clamp(data.tilt,-87,87),yaw:data.yaw,zoom:clamp(data.zoom,.45,2.7),roll:clamp(data.roll||0,-180,180)};
  cam={...target};
  if([0,1,2].includes(data.palette)){palette=data.palette;tint=tint.map((_,i)=>+(i===palette))}
  updateTint();
}
function save(){
  if(inline&&window.openai?.setWidgetState)window.openai.setWidgetState({modelContent:null,privateContent:{...target,palette}}).catch(()=>{});
}
function updateTint(){
  colorBtn.dataset.palette=palette;
  const label=['日冕','冰海','玫瑰'][palette];
  colorBtn.setAttribute('aria-label','切换光谱，当前为'+label);
  colorBtn.querySelector('[data-label]').textContent=label;
}
function nextTint(){
  palette=(palette+1)%3;updateTint();save();
  if(unmuted)synth.cue();
}
const path=[
  [0,8,1,0,10],[3.8,3,1.42,.34,-3],[8.5,36,.82,1.03,-18],
  [13,79,.64,2.4,4],[17,24,.87,3.95,23],
  [20.4,-6,1.32,4.57,12],[23,-16,.88,5.53,-9],[27,8,1,tau,10]
];
function orbit(t,from=home){
  let track=[ [0,from.tilt,from.zoom,0,from.roll], ...path.slice(1) ];
  let i=0;while(i<track.length-2&&t>track[i+1][0])i++;
  const a=track[i],b=track[i+1],p=track[Math.max(i-1,0)],n=track[Math.min(i+2,track.length-1)];
  const u=clamp((t-a[0])/(b[0]-a[0]));
  const k=j=>{
    let x=i===0?0:(b[j]-p[j])*.43,y=i===track.length-2?0:(n[j]-a[j])*.43;
    return mix(a[j],b[j],ease(u))+u*(1-u)*((1-u)*x-u*y);
  };
  return {tilt:k(1),zoom:clamp(k(2),.44,2.7),yaw:k(3)+from.yaw,roll:k(4)};
}
function stopTour(){
  if(!flying)return;
  flying=null;target={...cam};root.classList.remove('tour');
  pressed(flyBtn,false,'停止环游','环绕飞行');save();
}
function fly(){
  if(flying){stopTour();return}
  flying={t:now,from:{...cam}};root.classList.add('tour');
  pressed(flyBtn,true,'停止环游','环绕飞行');
  if(unmuted)synth.cue();
}
function toss(x,y){
  const {width:w,height:h}=field.getBoundingClientRect();
  const c=measure(w,h,cam);
  if(x===undefined){
    const s=launches.length?Math.random():.88;
    x=s>.5?.85+Math.random()*.09:.06+Math.random()*.09;
    y=.13+Math.random()*.62;
  }
  let u=(x-.5)*w/c.scale,v=(c.center-y)*h/c.scale;
  if(Math.hypot(u,v)<3.08){let a=Math.atan2(v,u);u=Math.cos(a)*3.33;v=Math.sin(a)*3.33}
  launches.push([u,v,now,Math.random()]);
  launches=launches.slice(-6);
  if(unmuted)synth.fall(1-y,x);
}
function measure(w,h,c){
  return {scale:Math.min(w*.146,h*.18)*c.zoom/2.598,center:inline?.5:.535};
}
function parameters(t,c,w,h,spin,pal,stars){
  let falls=new Float32Array(24),glow=0;
  for(let i=0;i<6;i++){
    const star=stars[i];
    let age=star?t-star[2]:-1;
    falls.set([star?.[0]||0,star?.[1]||0,age,star?.[3]||0],4*i);
    if(age>2.25)glow+=Math.exp((2.25-age)*2)*1.87;
  }
  return {...measure(w,h,c),tilt:rad*c.tilt,roll:rad*c.roll,yaw:c.yaw,time:spin,tint:pal,falls,glow,theme:exposure};
}
// A small software ray caster for browsers without WebGL.
function fallback(canvas){
  const surface=document.createElement('canvas'),ctx=surface.getContext('2d');
  surface.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  surface.setAttribute('aria-hidden','true');canvas.after(surface);
  const [, ,map]=lightTable(),r=prng(2085);
  const sky=Array.from({length:720},()=>[r(),r(),r()]);
  return (w,h,s)=>{
    canvas.width=surface.width=w;canvas.height=surface.height=h;
    const frame=ctx.createImageData(w,h),buffer=frame.data;
    const si=Math.sin(Math.abs(s.tilt)+.001),co=Math.cos(s.tilt),cr=Math.cos(s.roll),sr=Math.sin(s.roll);
    const hue=[1-.64*s.tint[1],.51+.27*s.tint[1]-.27*s.tint[2],.18+.82*s.tint[1]+.42*s.tint[2]];
    for(let i=0;i<w*h;i++){
      let x=(i%w-w*.5)/s.scale,y=(h*(1-s.center)-Math.floor(i/w))/s.scale;
      let b=Math.sqrt(x*x+y*y)+.0001,dx=(x*cr+y*sr)/b,dy=(-x*sr+y*cr)/b*(s.tilt<0?-1:1);
      let t=Math.atan2(si,-dy*co);
      let k=Math.round(2047*(1.62+Math.sign(b-2.598)*Math.sqrt(Math.abs(b-2.598)))/8);
      let d=Math.abs(b-2.598);
      let v=.9*Math.exp(-d*17)+.18*Math.exp(-d*3);
      for(let l=0;l<2;l++){
        let a=t+l*Math.PI;
        let index=4*(Math.round(a*102.3)*2048+Math.min(2047,k));
        let radius=65025/(map[index]*255+map[index+1]);
        if(radius<3||radius>22)continue;
        let swirl=Math.atan2(co*Math.cos(a)-si*dy*Math.sin(a),dx*Math.sin(a))-s.yaw;
        let f=swirl-3.5*s.time/Math.pow(radius,1.5);
        let filament=Math.sin(radius*51+3*Math.sin(f*4))+Math.cos(radius*14+Math.cos(f*6));
        v+=(l?.67:1.05)*Math.exp((3.9-radius)*.44+.57*filament)*Math.pow(1-.44*dx,2.2);
      }
      v*=1+s.glow;
      for(let c=0;c<3;c++)buffer[4*i+c]=3+c*4+248*(1-Math.exp(-v*hue[c]*1.9));
      buffer[4*i+3]=255;
    }
    ctx.putImageData(frame,0,0);
    for(let [a,b,c] of sky){
      let x=((a+s.yaw/tau)%1+1)%1*w;
      if(Math.hypot(x-w*.5,(b-1+s.center)*h)<s.scale*3.8)continue;
      ctx.fillStyle='rgba(222,235,255,'+c*.65+')';ctx.fillRect(x,b*h,1,1);
    }
    ctx.translate(w*.5,h*(1-s.center));ctx.scale(s.scale,-s.scale);
    for(let i=0;i<24;i+=4){
      let [x,y,age]=s.falls.subarray(i,i+3);
      for(let j=0;j<90;j++){
        let p=(age-j*.006)/2.25;if(p<0||p>1)continue;
        let a=Math.atan2(y,x)+p*(1.1+p*6.6),r=mix(Math.hypot(x,y),2.5,p);
        ctx.fillStyle='rgba(187,225,255,'+(1-j/90)+')';ctx.beginPath();
        ctx.arc(Math.cos(a)*r,Math.sin(a)*r,.11*(1-j/90),0,tau);ctx.fill();
      }
    }
    canvas._preview=surface;
  };
}

const pointers=new Map();
let gesture,dragged=false,saveTimer;
function coords(){
  const pts=Array.from(pointers.values());
  const a=pts[0],b=pts[1]||a;
  return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,dist:Math.hypot(a.x-b.x,a.y-b.y)};
}
field.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return;
  field.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  dragged=pointers.size===2;
  gesture={...coords(),from:{...cam}};
});
field.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  let p=coords(),dx=p.x-gesture.x,dy=p.y-gesture.y;
  if(!dragged&&Math.hypot(dx,dy)<4)return;
  dragged=true;stopTour();
  target.tilt=clamp(gesture.from.tilt+dy/field.clientHeight*142,-87,87);
  target.yaw=gesture.from.yaw+dx/field.clientWidth*3.3;
  target.roll=clamp(gesture.from.roll-dx/field.clientWidth*52,-180,180);
  if(pointers.size===2&&gesture.dist>1)target.zoom=clamp(gesture.from.zoom*p.dist/gesture.dist,.45,2.7);
});
function release(e){
  if(!pointers.delete(e.pointerId))return;
  if(!pointers.size){
    if(!dragged&&e.type==='pointerup'){
      const rect=field.getBoundingClientRect();
      toss((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height);
    }
    if(dragged)save();
    dragged=false;
  }else gesture={...coords(),from:{...target}};
}
for(let event of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(event,release);
function zoom(factor){
  stopTour();target.zoom=clamp(target.zoom*factor,.45,2.7);
  clearTimeout(saveTimer);saveTimer=setTimeout(save,260);
}
field.addEventListener('wheel',e=>{
  if(inline&&!e.ctrlKey)return;
  e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-125,125)*.0016));
},{passive:false});
function reset(){
  stopTour();target={...home,yaw:Math.round(cam.yaw/tau)*tau};
}
async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch(err){announce('此浏览器不支持全屏')}
}
function photo(){
  const w=field.clientWidth,h=field.clientHeight,ratio=(usingGL?3840:960)/Math.max(w,h);
  const width=Math.round(w*ratio),height=Math.round(h*ratio);
  draw(width,height,parameters(now,cam,width,height,motion,tint,launches));
  (field._preview||field).toBlob(blob=>{
    if(!blob){announce('无法保存画面');return}
    const link=document.createElement('a');link.download='吞星-'+Date.now()+'.png';
    link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    announce('已生成无界面截图');
  });
  dirty=true;
}
const actions={sound:toggleSound,fly,color:nextTint,fall:()=>toss(),photo,fullscreen,home:reset,
  pause:()=>{freeze=!freeze;pressed($('[data-act=pause]'),freeze,'播放','暂停')}};
for(const button of root.querySelectorAll('[data-act]'))button.addEventListener('click',actions[button.dataset.act]);
if(!inline){
  const full=$('[data-act=fullscreen]');
  document.addEventListener('fullscreenchange',()=>pressed(full,!!document.fullscreenElement,'退出全屏','全屏'));
  if(!document.fullscreenEnabled)full.hidden=true;
  const pause=$('[data-act=pause]');if(pause)pressed(pause,freeze,'播放','暂停');
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,select,textarea')||e.key===' '&&e.target.closest?.('button'))return;
  const k=e.key.toLowerCase();
  if(k==='arrowup'||k==='arrowdown'){stopTour();target.tilt=clamp(target.tilt+(k==='arrowup'?5:-5),-87,87);save()}
  else if(k==='arrowleft'||k==='arrowright'){stopTour();target.yaw+=(k==='arrowleft'?-.19:.19);save()}
  else if(k==='+'||k==='=')zoom(1.13);
  else if(k==='-')zoom(1/1.13);
  else{
    const binding=({' ':'fall',m:'sound',c:'color',a:'fly',f:'fullscreen',s:'photo',r:'home',p:'pause'})[k];
    if(!binding||!$('[data-act='+binding+']'))return;
    if(!e.repeat)actions[binding]();
  }
  e.preventDefault();
});
let dirty=true,quality=1,count=0,frameSum=0;
const themeQuery=matchMedia('(prefers-color-scheme:light)');
function adaptTheme(){exposure=inline&&themeQuery.matches?1.1:1;dirty=true}
adaptTheme();themeQuery.addEventListener('change',adaptTheme);
const angle=$('[data-angle]'),magnification=$('[data-magnification]');
function step(ms){
  if(!root.isConnected){audio?.close().catch(()=>{});return}
  requestAnimationFrame(step);
  if(document.hidden){stamp=0;return}
  if(ms-stamp<(usingGL?(inline?25:13):40)&&stamp>0)return;
  let dt=stamp?Math.min((ms-stamp)/1000,.12):0;
  stamp=ms;
  now+=dt;
  if(!freeze||flying)motion+=dt*(flying?1.48:1);
  launches=launches.filter(x=>now-x[2]<6.45);
  let moving=!!flying;
  if(flying){
    let t=now-flying.t;cam=orbit(t,flying.from);if(t>=27)stopTour();
  }else{
    for(let k in cam){
      if(Math.abs(target[k]-cam[k])<.00005)cam[k]=target[k];
      else {cam[k]=mix(cam[k],target[k],reduce?1:1-Math.exp(-dt*12));moving=true}
    }
  }
  for(let j=0;j<3;j++){
    const goal=+(palette===j);if(Math.abs(tint[j]-goal)<.0001)tint[j]=goal;
    else{tint[j]=mix(tint[j],goal,reduce?1:1-Math.exp(-dt*4.2));moving=true}
  }
  if(!moving&&freeze&&!dirty&&!launches.length)return;
  if(unmuted)synth.move(Math.abs(cam.tilt)/90);
  if(angle)angle.textContent=(cam.tilt>=0?'+':'')+cam.tilt.toFixed(1)+'°';
  if(magnification)magnification.textContent=cam.zoom.toFixed(2)+'×';
  if(!inline)root.style.setProperty('--disc',-cam.roll+'deg');
  const w=field.clientWidth,h=field.clientHeight;
  if(w<1||h<1)return;
  if(usingGL&&dt&&count++<44)frameSum+=dt;
  else if(count>44){
    if(frameSum/44>(inline?.054:.034)&&quality>.51)quality*=.8;
    count=frameSum=0;
  }
  let factor=usingGL?Math.min(devicePixelRatio||1,Math.sqrt((inline?1400000:3200000)/(w*h)))*quality:Math.min(1,Math.sqrt(170000/(w*h)));
  let W=Math.max(1,Math.round(w*factor)),H=Math.max(1,Math.round(h*factor));
  draw(W,H,parameters(now,cam,W,H,motion,tint,launches));
  dirty=false;
}
if(inline){
  restore(window.openai?.widgetState);
  window.addEventListener('openai:set_globals',e=>{restore(e.detail?.globals?.widgetState);dirty=true});
}
field.addEventListener('webglcontextlost',e=>{e.preventDefault()});
field.addEventListener('webglcontextrestored',()=>{initialize();dirty=true});
document.addEventListener('visibilitychange',()=>{
  if(audio&&unmuted){if(document.hidden)audio.suspend();else audio.resume()}
  stamp=0;
});
new ResizeObserver(()=>{dirty=true}).observe(field);

updateTint();initialize();
requestAnimationFrame(step);
})();
