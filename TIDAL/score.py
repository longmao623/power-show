"""Original 12-bar score and water foley. The only inputs are numbers."""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

rate=48000
rng=np.random.default_rng(273)
ts=np.arange(round(36*rate))/rate
dry=np.zeros((2,len(ts)))
send=dry.copy()
tau=np.pi*2

def time(d):
    return np.arange(round(d*rate))/rate
def hz(midi):
    return 440*2**((midi-69)/12)
def fade(t,start,end):
    x=((t-start)/(end-start)).clip(0,1)
    return x*x*(3-2*x)
def noise(t,lo,hi):
    x=signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=rate,output='sos'),rng.normal(size=len(t)))
    return x/np.std(x)
def voice(at,sound,pan=0,room=.34):
    i=round(at*rate)
    a,b=max(0,i),min(i+len(sound),len(ts))
    if b<=a:return
    v=np.stack([sound*np.sqrt(1-pan),sound*np.sqrt(1+pan)])[:,a-i:b-i]
    dry[:,a:b]+=v
    send[:,a:b]+=v*room

def key(at,m,level,pan=0,glass=False):
    # Coupled strings, with an inharmonic upper register and felt noise
    t=time(5.)
    f=hz(m)
    p=t*tau*f
    amp=np.zeros_like(t)
    partials=([1,2.008,3.007,4.22,6.81,8.4,11.226] if glass else
               [k*np.sqrt(1+.000083*k*k) for k in range(1,10)])
    for k,fm in enumerate(partials):
        if f*fm>14500:break
        a=([1,.22,.086,.14,.061,.035,.009] if glass else [1,.46,.29,.12,.091,.025,.017,.032,.014])[k]
        duration=(2.35 if glass else 1.75)/(1+(k*.44)**1.2)
        amp+=a*np.exp(-t/duration)*(np.sin(p*fm)+.39*np.sin(p*fm*1.00167+.8))
    amp+=.06*noise(t,240,4900)*np.exp(-t*59)
    amp*=level*(.69 if m>=69 else .94)*fade(t,0,.009)*fade(t,5.,3.6)
    voice(at,amp,pan,.69 if glass else .47)
    voice(at+.374,amp*.21,-pan*.81,.39)
    if glass:voice(at+.746,amp*.115,pan,.55)

def cloud(at,notes,dur,level,attack=.65,brass=False):
    # Small sections play with independent tuning, bow speed and vibrato.
    t=time(dur+.59)
    env=(fade(t,0,attack)**.78)*fade(t,dur+.59,dur-.29)
    for k,m in enumerate(notes):
        f=hz(m)
        for j in range(3):
            pan=rng.uniform(-.79,.79)
            freq=f*(1+rng.normal()*.002)
            w=rng.uniform(0,tau)
            vibrato=(.00012+.00013*fade(t,.08,.7))*np.sin(t*tau*rng.uniform(3.86,5.04)+w)
            p=tau*freq*(t+vibrato+.00055*np.sin(t*3.41+w))+w
            phrasing=.66+.34*np.sin(w+t*2.56)
            x=np.sin(p)
            for h in range(2,10 if brass else 7):
                c=h**(-1.08 if brass else -1.56)
                x+=c*np.sin(p*h+w*.3)
            if brass:
                x=np.tanh(1.09*x+.44*np.sin(p+.7))+.26*np.sin(p*2.)
            vol=(1.-.25*k/len(notes))*level*env*.51
            voice(at+.045*rng.random(),x*vol*(.57+.46*phrasing),pan,.46)

def floor(at,m,dur,level):
    t=time(dur+.4)
    p=t*tau*hz(m)+.08*np.sin(t*5)
    x=np.sin(p)+.33*np.sin(p*2)+.247*np.sin(p*3+.3)+.106*np.sin(p*4+.37)
    voice(at,level*x*fade(t,0,.19)*fade(t,dur+.4,dur-.18),0,.11)
def drum(at,gain,decay=1.,pitch=1.):
    t=time(3.)
    p=tau*pitch*(44.3*t-2.62*np.exp(-t*19)-.35*np.exp(-t*125))
    hit=np.sin(p)*np.exp(-t*3.45/decay)+.36*np.sin(p*1.641)*np.exp(-t*5.4/decay)
    hit+=.36*noise(t,64,197)*np.exp(-t*7.1/decay)+.21*noise(t,310,1500)*np.exp(-t*42.)
    voice(at,hit*gain*fade(t,0,.005),0,.27)
def swell(at,rise,tail,level,lo,hi):
    t=time(rise+tail*5.)
    env=fade(t,0,rise)**2*np.exp(-np.maximum(t-rise,0)/tail)*fade(t,t[-1],t[-1]-.2)
    for side in [-.87,.87]:
        voice(at-rise,noise(t,lo,hi)*env*level,side,.42)
def song(at,dur,level,m,pan):
    # A harmonic slide, with a slow, throaty tremolo
    t=time(dur)
    a=t/dur
    f=hz(m)*2**((3.5*fade(a,0,.31)-5.4*fade(a,.29,1.)+.12*np.sin(17*t))/12)
    p=tau*np.cumsum(f)/rate
    w=.91+.08*np.sin(33*t)+.031*noise(t,9,23)
    x=np.sin(p)+.38*np.sin(2*p+.16*np.sin(t*12))+.164*np.sin(3*p)+.094*np.sin(4*p)
    x+=.13*noise(t,hz(m)*.94,hz(m)*1.18)
    x*=level*w*fade(a,0,.31)*fade(a,1.,.42)
    voice(at,x,pan,.98)
    voice(at+.61,x*.24,-pan,.77)

def water(at,gain,tail,n):
    for lo,hi,v in [(43,177,.55),(140,530,.33),(430,1950,.22),(1900,8500,.106)]:
        swell(at+rng.uniform(0,.09),.105,tail*rng.uniform(.54,1.13),gain*v,lo,hi)
    for i in range(n):
        f=rng.uniform(384,2600)
        t=time(.104)
        z=np.sin(tau*f*(t+t*t*1.85))*np.exp(-t*f*.036)*fade(t,0,.005)*fade(t,.103,.07)
        delay=min(2.1,rng.exponential(.47))*tail
        voice(at+delay,.26*gain*z*np.exp(-delay/tail),rng.uniform(-.93,.93),.39)

# The opening glass motif is reprised at the crest of the jump.
for at,m,l,pan in [(0.24,81,.126,-.32),(1.47,76,.105,.18),(2.23,74,.087,-.11),
                   (3.005,86,.118,.08),(3.73,81,.056,-.43),(4.48,76,.058,.44),
                   (6.03,69,.12,-.22),(7.11,72,.083,.12),(7.89,74,.111,.27),
                   (9.01,70,.123,-.18),(9.76,69,.084,.18),(10.55,64,.083,-.35),
                   (11.29,81,.15,.21),(12.01,77,.119,-.3),(13.14,76,.089,.17),(13.5,74,.102,.05),
                   (15.02,81,.147,.18),(16.11,84,.135,-.18),(16.48,86,.13,.11),
                   (17.62,81,.108,.22),(18.04,79,.155,-.26),(19.12,76,.12,.16),(19.52,79,.125,-.3),
                   (21.5,81,.16,.22),(22.61,84,.144,-.27),(23,86,.13,.15),(24.48,88,.115,-.24),
                   (25.6,84,.113,.14),(26.02,79,.09,-.15),(27.01,81,.14,.06),(27.77,77,.15,.22),
                   (30.1,74,.183,-.13),(31.21,69,.109,.16),(31.95,76,.086,.26),(32.62,74,.113,.0)]:
    key(at,m,l,pan,at<6 or 10.5<at<12 or at>31.8)
print('glass',flush=True)
for at,m,dur,lev in [(0,38,2.84,.095),(3,26,2.88,.178),(6,34,2.91,.138),(9,31,1.55,.109),
                     (10.5,33,1.44,.084),(12,34,2.98,.135),(15,26,2.99,.174),(18,28,2.67,.18),
                     (21.43,29,3.04,.25),(24.48,36,2.54,.18),(27,34,2.94,.144),(30,26,3.18,.129)]:
    floor(at,m,dur,lev)
for at,ns,dur,lev,attack in [
    (0,[50,57,64,65,69],3,.037,1.8),(2.82,[45,50,57,62,65],3,.058,.81),
    (5.74,[41,53,57,62,69],3.22,.061,.69),(8.77,[43,50,58,62,69],1.55,.046,.49),
    (10.37,[45,52,57,64],1.54,.034,.65),(11.82,[46,53,57,62,65],3.15,.062,.55),
    (14.83,[38,45,53,57,62,69],3.07,.077,.45),(17.8,[40,48,55,60,67,72],2.74,.083,.56),
    (21.22,[41,48,53,57,64,69,72,77],3.19,.106,.6),(24.26,[36,48,55,60,62,67,76],2.69,.09,.61),
    (26.79,[46,53,57,62,65,69],2.88,.076,.62),(29.86,[38,45,53,57,62,64],3.52,.054,1.)]:
    cloud(at,ns,dur,lev,attack)
cloud(21.36,[41,48,53,57],2.78,.078,.34,True)
cloud(24.28,[43,48,55,60],2.54,.052,.8,True)
print('strings',flush=True)

# The pulse becomes audible as the whale wakes.
for start,chord,level in [(6,[46,53,57,62],.048),(12,[46,53,57,62],.076),(15,[50,57,62,65],.087),
                          (18,[48,55,60,64],.08),(21.5,[41,48,57,60],.065),(24.5,[48,55,60,64],.058),
                          (27,[46,53,57,62],.057),(30,[38,45,53,57],.06)]:
    for ii,j in enumerate([0,1,2,1,3,2,1,2]):
        if start==18 and ii==7:break
        key(start+.375*ii+rng.uniform(0,.012),chord[j],level*(1-.24*(ii%2)),(-1)**ii*.46)
for at,g in [(3,.34),(6,.27),(9,.214),(10.51,.24),(12,.285),(13.5,.185),(14.62,.16),
          (15,.39),(16.5,.26),(17.62,.25),(18,.34),(19.12,.205),(19.49,.28),
          (19.87,.235),(20.24,.21),(20.44,.16),(21.47,.58),(22.98,.244),(24.46,.386),
          (26.02,.204),(27,.283),(28.04,.42),(29.18,.242),(30,.29)]:
    drum(at,g,1.6 if g>.3 else .9,1.23 if g<.23 else .92)
print('pulse',flush=True)
# Room tone, air and breaking water
for pan in (-.94,.94):
    wind=noise(ts,78,369)*.012+noise(ts,400,4600)*.0036
    voice(0,wind*(.72+.23*np.sin(ts*1.63))*fade(ts,0,.71),pan,.09)
for peak,rise,fall,l in [(2.93,1.7,.29,.045),(5.89,.84,.75,.067),(10.45,1.04,.52,.048),
                        (11.36,.75,.52,.024),(14.92,1.45,.56,.054),(19.5,1.62,.72,.067),
                        (20.89,1.47,.16,.089),(21.47,.52,1.55,.09),(24.36,1.44,.94,.043),
                        (28.02,2.02,1.04,.065),(30.,1.,1.41,.045)]:
    swell(peak,rise,fall,l,67,352)
    swell(peak,rise,fall,l*.28,555,5109)
for at,gain,d,n in [(3.,.21,.48,97),(6,.131,.74,149),(19.58,.079,.63,78),
                    (21.53,.24,1.36,275),(22.81,.131,.76,92),(28.1,.25,1.53,294),(29.27,.144,.93,98)]:
    water(at,gain,d,n)
song(6.52,3.12,.102,50,-.37)
song(11.52,2.93,.059,57,.37)
song(15.03,3.48,.098,45,-.28)
song(22.9,3.86,.092,53,.2)
song(30.91,3.73,.043,50,-.28)
print('surf',flush=True)

# Decorrelated stereo hall IR with early reflections and damping.
for ch in range(2):
    t=time(4.1)
    ir=(noise(t,180,1800)*.84+noise(t,1600,8400)*.31*np.exp(-t*2.8))*np.exp(-1.91*t)*fade(t,.028,.094)
    ir=ir/np.linalg.norm(ir)
    for ms in [45,74,109,131]:ir[round((ms+rng.uniform(-7,7))*.001*rate)]+=.18
    x=signal.fftconvolve(send[ch]*.82+send[1-ch]*.18,ir)[:len(ts)]
    dry[ch]+=.39*x
mix=signal.sosfilt(signal.butter(2,26,btype='highpass',fs=rate,output='sos'),dry)
mix=np.tanh(mix*.88)*.898*fade(ts,35.97,33.37)*fade(ts,0,.1)
for j in range(12):
    x=mix[:,j*rate*3:(j+1)*rate*3]
    print('%02ds rms %.1f peak %.1f'%(j*3,10*np.log10(np.mean(x*x)),20*np.log10(abs(x).max())))
path=Path(__file__).resolve().parent/'review'
path.mkdir(exist_ok=True)
wavfile.write(path/'score.wav',rate,(mix.T*32767).astype('int16'))
