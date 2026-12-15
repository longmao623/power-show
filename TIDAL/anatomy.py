"""Whale in bind pose. X nose, Y dorsal. Each section is closed around the spine."""
import numpy as np

def curve(x,points):
    # Hermite interpolation with slope limiting
    s,v=np.array(points).T
    d=np.diff(v)/np.diff(s)
    q=(np.sign(d[1:])+np.sign(d[:-1]))*np.minimum(abs(d[1:]),abs(d[:-1]))*.5
    m=np.r_[d[0],q,d[-1]]
    k=(s.searchsorted(x)-1).clip(0,len(d)-1)
    w=s[k+1]-s[k]
    a=((x-s[k])/w).clip(0,1)
    return v[k]+a*w*(m[k]+a*((3-2*a)*d[k]+(a-2)*m[k]+(a-1)*m[k+1]))

def whale():
    vertices=[]
    indices=[]
    def grid(k,n,m,fn):
        a,b=np.mgrid[0:1:complex(0,n+1),0:1:complex(0,m+1)]
        x,y,z,tx,ty=fn(a,b)
        ids=np.arange(a.size).reshape(a.shape)+sum(map(len,vertices))
        coord=np.stack([x,y,z],axis=-1)
        du,dv=np.gradient(coord,axis=(0,1))
        dv[:,-1]=dv[:,0]=(dv[:,0]+dv[:,-1])/2
        du[-1],dv[-1]=du[-2],dv[-2]
        du*=n
        dv*=m/(2*np.pi)
        v=np.concatenate([coord,np.stack([tx,ty,np.full_like(x,k)],axis=-1),du,dv],axis=-1)
        vertices.append(v.reshape(-1,12))
        indices.extend([np.stack(ends,-1).ravel() for ends in (
            (ids[:-1,:-1],ids[1:,:-1],ids[1:,1:]),
            (ids[:-1,:-1],ids[1:,1:],ids[:-1,1:]))])
    def hump(a,b):
        x=-5.16+10.66*(1-(1-a)**1.36)
        c=np.cos(b*2*np.pi)
        s=np.sin(b*2*np.pi)
        top=curve(x,[(-5.16,.04),(-4.82,.18),(-4,.37),(-3.3,.56),(-2.65,.86),(-1.6,1.05),(.78,1.23),(1.96,1.15),(2.95,.947),(3.66,.71),(4.9,.49),(5.35,.38),(5.5,.242)])
        low=curve(x,[(-5.16,.04),(-4.82,-.19),(-4,-.31),(-2.83,-.49),(-1.53,-.77),(.25,-1.11),(1.63,-1.19),(2.9,-1.07),(4.14,-.774),(5.13,-.414),(5.42,-.17),(5.5,.242)])
        width=curve(x,[(-5.16,.02),(-4.81,.14),(-3.9,.19),(-3,.39),(-2,.68),(-1,.85),(.79,1.118),(1.86,1.14),(2.8,1.052),(3.85,.872),(4.75,.625),(5.25,.35),(5.47,.16),(5.5,0)])
        y=(top+low)*.5+(top-low)*.5*c
        z=width*s
        # The lips turn up just behind the eye.
        gap=y-(.155+.032*(x-2.54)-.096*np.exp(-((x-2.32)*2.43)**2)+.085*np.cos(x-2.05))
        active=((x-2.05)*3.6).clip(0,1)
        z*=1+active*(.021*np.exp(-((gap+.11)*8)**2)-.036*np.exp(-(gap*44)**2))
        # Paired tubercles on the rostrum
        bumps=np.exp(-((x*3.72-np.rint(x*3.72))*4.26)**2)*((x-3)*1.8).clip(0,1)
        bumps*=np.exp(-((c-.56)*10)**2)+np.exp(-((c-1)*32)**2)
        y+=.043*bumps
        z+=.036*bumps*s
        # Rorqual throat grooves
        pleat=np.exp(-((x-2.8)*.288)**4)*np.clip(-c*4,0,1)
        k=1+.008*pleat*np.cos(b*2*np.pi*42)
        return x,y*k,z*k,x,b*2*np.pi
    grid(0,455,292,hump)
    for side in (-1,1):
        def fin(a,b):
            f=np.cos(b*np.pi*2)
            th=np.sin(b*np.pi*2)
            w=curve(a,[(0,.55),(.16,.58),(.28,.50),(.48,.399),(.63,.342),(.82,.21),(.967,.105),(1,0)])
            w*=1+.048*np.cos(53*a+.3)*np.clip(f,0,1)
            x=1.45-2.42*a-.93*a*a+w*f
            z=side*(.7+3.2*a-.41*a*a+.29*f*w)
            y=-.35-1.51*a+.212*np.sin(a*5.7)+th*w*(.43-.33*a)+w*f*.22
            return x,y,z,a,b*2*np.pi
        grid(1,198,100,fin)
        def fluke(a,b):
            f=np.cos(b*2*np.pi)
            th=np.sin(b*2*np.pi)
            fore=curve(a,[(0,-4.51),(.26,-4.654),(.58,-5),(.82,-5.47),(1,-6.18)])
            back=curve(a,[(0,-5.14),(.09,-5.68),(.38,-5.61),(.57,-5.70),(.83,-5.95),(1,-6.18)])
            x=(fore+back)*.5+.5*f*(fore-back)
            y=.085+(.025+.142*(1-a))*th*(1-a**8)+.17*np.sin(4*a)-.22*a*a
            z=side*(2.28*a)
            return x,y,z,a,b*2*np.pi
        grid(2,142,76,fluke)
    def dorsal(a,b):
        x=-2.35-.75*a+.57*np.cos(b*2*np.pi)*(1-a)**1.5
        return x,.61+.64*a,.124*np.sin(b*2*np.pi)*(1-a),a,b*2*np.pi
    grid(3,64,32,dorsal)
    return np.vstack(vertices).astype('f4'),np.concatenate(indices).astype('i4')
