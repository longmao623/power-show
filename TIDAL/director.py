"""The camera, pose and effects share a single time source in seconds."""
import numpy as np
from math import sin, cos, radians, tan, pi
from bisect import bisect_right

cuts = (0., 3., 6., 10.5, 15., 19.5, 21., 30., 36.)
def unit(x):
    return x/np.linalg.norm(x)
def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)
def ry(a):
    c,s=cos(a),sin(a)
    return np.array([[c,0,-s],[0,1,0],[s,0,c]])
def rz(a):
    c,s=cos(a),sin(a)
    return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def rx(a):
    c,s=cos(a),sin(a)
    return np.array([[1,0,0],[0,c,-s],[0,s,c]])

def shot(t):
    sc=min(7,bisect_right(cuts,t)-1)
    u=t-cuts[sc]
    a=u/(cuts[sc+1]-cuts[sc])
    e=smooth(a)
    roll=0
    pos=[0,0,0]
    pose=np.eye(3)
    phase=t*1.55
    ball=(0,.18+1.72*(1-a*a*a),0)
    sun=(0,.28,.183)
    q=0
    if sc==0:
        eye=[1.9-2.6*a,1.05+.25*a,5.-1.55*a]
        target=[0,1.42-.8*a*a,0]
        fov=39-11*a
    if sc==1:
        h=.4+1.11*e
        d=3.55+3.45*a-6.65*(a**8)
        eye=[sin(u*.48)*cos(h)*d,sin(h)*d,cos(u*.48)*cos(h)*d]
        target=[0,.21*(1-a),0]
        fov=33+22*e
        roll=-.42*e
    if sc==2:
        eye=[0,-3.5+2.85*a,5-6*a]
        target=[1.4-3*a,5-3.8*a,-5]
        roll=-.24+.44*a
        fov=62-17*a
        pos=[-7+12*a,8,-8.6]
        pose=rz(.13)@ry(.45)@rx(-.28)
    if sc==3:
        # Track the cornea, then sweep back across the pleats.
        x=2.385-.7*a*a-3.99*a**4
        eye=[x+.46-.51*a, .19-.62*a, 1.78+.82*a+2.65*a**3]
        target=[x,.019-.102*a,1.093-.4*a]
        roll=.14-.26*e
        fov=29+19*a
        phase=1.2+u*1.46
    if sc==4:
        pos=[-1.6+3.1*a, -.75+2.3*a, 0]
        pose=rz(.12+.44*a*a)@ry(.65-.79*a)@rx(.23-.58*a)
        eye=[.8-2.8*a,-2.3+1.4*a,12.7-3.8*a**3]
        target=[-.5+1.48*a,0+.92*a,0]
        fov=44-6*e
        roll=-.06-.21*a*a
        phase=1.65+u*2.15
    if sc==5:
        pos=[0,-2+6*a,0]
        pose=rz(1.32)@ry(-.75)@rx(1.01)
        eye=[1.3-1.2*a,-6.8+.53*a,4.7-1.65*a]
        target=[-.44,.8,-.88]
        fov=62+9*a
        roll=.3-1.03*a
        phase=5+u*2.4
    if sc==6:
        s=(u-4.5)/4.5
        q=.55*s+1.10*s**3
        pos=[q*6.75, 5.15-5.6*q*q, 0.]
        pitch=-np.arctan(q*1.48)+.145*np.exp(-4.*q*q)
        pose=rz(pitch)@ry(-.19+.23*s)@rx(-.31-.39*q-.67*smooth((q-.02)*2.))
        eye=[3.6-7.2*a,1.33+.7*e,18.8+3*cos(s*3.14)]
        target=[q*2.67,1.14+2.86*np.exp(-1.19*q*q)+.75*np.exp(-10*(q-.72)**2),0]
        fov=34-4.75*cos(s*3.14)
        sun=(0,.162,.148)
        phase=2.65+2.8*q
    if sc==7:
        eye=[0,1.2+.54*e,16+7*a]
        target=[0,4.4+1.*a,0]
        sun=(0,.077-.044*a,.056-.023*a)
        fov=32+3*e
    eye=np.array(eye)
    fwd=unit(np.array(target)-eye)
    right=unit(np.cross(fwd,[0,1,0]))
    up=np.cross(right,fwd)
    right,up=right*cos(roll)+up*sin(roll),-right*sin(roll)+up*cos(roll)
    return dict(T=t,S=sc,U=u,A=a,eye=tuple(eye),rightV=tuple(right),upV=tuple(up),front=tuple(fwd),
        zoom=1/tan(radians(fov/2)),origin=tuple(pos),pose=tuple(pose.T.flatten()),phase=phase,
        ball=ball,moon=sun,Q=q)
