"""Render, score, mux, and validate both editions of Tidal."""
from pathlib import Path
import subprocess,sys,json,argparse

here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--use-picture',action='store_true',help='reuse review/picture.mp4')
parser.add_argument('--use-audio',action='store_true',help='reuse review/score.wav')
args=parser.parse_args()

def run(*cmd):
    print(*cmd,flush=True)
    subprocess.run(cmd,cwd=here,check=True)

def check(file,w,h):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',file],cwd=here))
    video,audio=info['streams']
    assert (video['width'],video['height'])==(w,h)
    assert video['avg_frame_rate']=='60/1' and int(video['nb_frames'])==2160
    assert abs(float(audio['duration'])-36)<.005 and audio['channels']==2 and audio['sample_rate']=='48000'
    print(file,video['codec_name'],video['width'],video['height'],audio['codec_name'],audio['duration'],flush=True)

(here/'review').mkdir(exist_ok=True)
if not args.use_picture:
    run(sys.executable,'-u','film.py','--width','3840','--fps','60','--samples','4','--out','review/picture.mp4')
if not args.use_audio:
    run(sys.executable,'-u','score.py')
ff=['ffmpeg','-nostdin','-v','error','-y']
info=['-metadata','title=潮生 TIDAL','-metadata','artist=OpenAI Codex','-movflags','+faststart']
master='TIDAL-4K.mp4'
hd='TIDAL-1080p.mp4'
run(*ff,'-i','review/picture.mp4','-i','review/score.wav',
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-tag:v','hvc1',
    '-bsf:v','hevc_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
    '-c:a','aac','-b:a','320k',*info,master)
check(master,3840,2160)
run(*ff,'-hwaccel','cuda','-i',master,'-vf','scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709',
    '-c:v','libx264','-threads','14','-preset','fast','-crf','16','-maxrate','30M','-bufsize','45M','-g','120',
    '-pix_fmt','yuv420p','-profile:v','high','-level:v','4.2','-colorspace','bt709','-color_primaries','bt709',
    '-color_trc','bt709','-c:a','copy',*info,hd)
check(hd,1920,1080)
run(*ff,'-ss','24.65','-i',master,'-frames:v','1','-q:v','1','TIDAL-still.jpg')
