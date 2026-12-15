out vec3 tint;
out float mist;
out float spark;
uniform int layer;
in vec4 seed;
vec3 rng3(float i){
    return vec3(hash(i),hash(i+1.),hash(i+2.));
}
void main(){
    float id=float(gl_VertexID);
    vec4 r=seed;
    vec3 a=rng3(id+1257.);
    vec3 b=rng3(id+9899.);
    vec3 p=vec3(0);
    float rad=0.,opacity=1.;
    mist=0.;
    spark=0.;
    float flicker=.54+.46*sin(T*(1.+a.x*2.)+b.x*TAU);
    tint=mix(ice,vec3(1.,.8,.48),r.z);
    if(layer==0){
        // Defocused particles, with an independent parallax at each depth
        if(S<2){
            p=vec3((r.x-.5)*10.,r.y*5.,r.z*10.-6.);
            p.y+=.17*sin(T+p.x);
            rad=.004+.009*pow(r.w,9.);
            tint=mix(ice,amber,b.x);
            opacity=(.34+1.38*pow(a.x,8.))*flicker;
            spark=sm(.985,1.,a.z);
            mist=inv(.91,2.24,length(p-eye));
        }else if(S<6){
            p=(r.xyz-.5)*vec3(27.,20.,24.)+vec3(0,1.,1.);
            p.x+=.17*cos(a.z*32.+T*.75)-U*1.2;
            p.y+=.32*sin(a.z*13.+T*.46)+U*.42;
            if(S==3){p*=.23;p+=vec3(.56,0,1.7);}
            if(S==5)p.y-=2.36*U;
            rad=.006+.041*pow(r.w,7.);
            if(S==3)rad*=.102;
            tint=mix(vec3(.18,.69,1.),amber,sm(.72,.91,a.x));
            float d=length(p-eye)*(S==3?6.5:1.);
            opacity=(.18+.9*pow(a.z,3.))*(.14+flicker)*exp(-d*.074);
            spark=sm(.99,1.,r.w);
            mist=inv(1.4,5.,d);
        }else{
            p=vec3((r.x-.5)*44.,r.y*r.y*17.+.1,r.z*32.-15.);
            p+=vec3(.66*sin(3.*a.y+T*.68),.27*sin(T+14.*a.x),.5*cos(T+a.z));
            rad=.009+.032*pow(r.w,7.);
            opacity=(.14+1.65*pow(a.x,4.))*flicker;
            tint=mix(amber,vec3(1.,.82,.42),a.z);
            mist=inv(2.,12.,length(p-eye));
            spark=sm(.95,1.,r.w);
            if(S==7)opacity*=.47*sm(.6,4.,abs(p.x)+abs(p.y-6.));
        }
    }else if(layer==1){
        // Golden threads wind around the pearl and follow its fall
        float strand=floor(r.x*5.);
        float angle=TAU*r.z+T*(.85+strand*.18);
        float radius=.196+strand*.014+r.y*.017;
        float tail=pow(r.w,5.);
        radius+=.081*tail;
        p=vec3(radius*cos(angle),.014*(r.y-.5),sin(angle)*radius);
        p.xy=rot(.4+.72*strand+sin(T*.69)*.47)*p.xy;
        p.yz=rot(.16+.16*strand)*p.yz;
        p+=ball+vec3(.078*sin(T+tail*3.)*tail,tail*(.3+1.12*A*A),0);
        p+=(a-.5)*(.003+.16*tail);
        tint=amber*vec3(1.,1.17,1.33);
        rad=.0019+.005*pow(b.y,17.);
        opacity=(.35+flicker)*(.66+1.8*b.z)*(1.-tail)*(1.-.45*A);
        spark=sm(.992,1.,r.z);
    }else if(layer==2){
        // Crown and rebound, driven by the initial impact
        float th=r.x*TAU;
        float flight=U-r.y*.091;
        vec2 dir=vec2(cos(th),sin(th));
        float v=.42+.52*pow(.5+.5*sin(th*19.),2.)+.27*cos(th*7.);
        float R=.166+(r.w*.21+.19)*flight+.77*flight*v;
        float y=flight*((1.62+1.35*v)*(.81+.42*a.y)-3.52*flight);
        if(b.y<.15){
            flight=U-.14-r.z*.14;
            R=.023+.36*r.w*flight;
            y=flight*((2.13+2.*a.y)-4.04*flight);
        }
        p=vec3(dir.x*R,y,dir.y*R)+(b-.5)*.039;
        rad=.003+.013*pow(r.z,9.);
        opacity=sm(0.,.12,flight)*sm(-.05,.06,y)*(.37+2.*a.z);
        tint=mix(amber,vec3(.5,.86,1.),r.w);
        spark=sm(.994,1.,a.y);
        if(b.z<.39){
            float w=2.27*pow(U+.0001,.73)+.48*(a.z-.5);
            p=vec3(dir.x*w,.036+r.y*r.y*.133,dir.y*w);
            rad*=.72;
            tint=amber;
            opacity=sm(.11,.44,U)*(.3+2.*flicker);
        }
    }else if(layer==3){
        // Two ballistic fans. Emission follows the successive intersections
        // of snout, body and tail with the water plane.
        bool leaving=id<140000.;
        float birth=leaving?mix(-1.318,-.411,r.x):mix(.49,1.384,r.x);
        float age=(Q-birth)*1.56;
        float th=r.y*TAU;
        vec2 dir=vec2(cos(th),sin(th));
        float m=(leaving?-1.:1.);
        float x=m*(5.24+1.24*sin(PI*(leaving?1.-r.x:r.x)))+m*1.04*(r.x-.5);
        float amp=(.57+.49*sq(sin(th*6.+r.x*5.))+.24*sin(th*18.-r.x*2.));
        float speed=(.77+amp*1.05)*(.86+r.z*r.z*2.02);
        float spread=.52+.48*sin(PI*r.x);
        float height=mix(1.42,8.43,pow(a.y,1.71))*amp;
        float reach=spread*(.81+.33*b.y)+speed*age;
        float dy=age*(height-age*6.91);
        float offset=(b.x-.5)*.54;
        p=vec3(x+dir.x*reach*.89+age*1.18,dy,dir.y*reach+offset);
        p+=(a-.5)*.19;
        if(!leaving) p.x+=.33;
        rad=(.011+.043*pow(r.w,8.))*(1.+.43*age);
        tint=mix(vec3(.28,.58,.84),vec3(1.,.62,.26),a.z*.82+.18);
        opacity=sm(-.085,.09,p.y)*sm(0.,.035,age)*(.26+2.1*pow(b.z,3.));
        if(b.z<.065){
            // Fine vapour
            rad*=7.1;opacity*=.073;mist=1.;
        }
        spark=sm(.985,1.,r.w);
    }else if(layer==4){
        // Glitter shed by the leading edge and flukes
        float side=r.y<.5?-1.:1.;
        float span=r.z;
        float age=r.w;
        vec3 pt;
        if(a.x<.52){
            pt=vec3(-4.98-.95*span,.17-.24*span,2.24*side*span);
        }else{
            pt=vec3(1.1-2.42*span-.93*span*span,-.39-1.51*span+.212*sin(span*5.7),
                side*(.7+3.2*span-.41*span*span));
        }
        float delay=age*(S==6?1.34:2.9);
        float f=phase-delay;
        float kind=a.x<.52?2.:1.;
        p=swim(pt,vec2(span,0),kind,f);
        if(S==6){
            p+=vec3(-2.4*age,-5.6*age*age+(.35-Q)*3.2*age,age*(b.y-.5)*1.5);
            opacity*=sm(-.06,.33,p.y)*inv(.78,1.,age);
        }else{
            p+=pose*vec3(-6.8*age, .46*age*cos(span*5.-phase),.24*age*sin(span*5.+phase));
        }
        p+=(a-.5)*(.049+age*age*1.7);
        rad=.008+.018*pow(r.x,5.);
        opacity*=sq(1.-age)*(.32+1.68*flicker);
        tint=mix(ice,amber,sm(.22,.77,span+.2*a.y));
        if(S==6)tint=mix(tint,amber,.65);
    }
    vec4 proj=projectPoint(p);
    float size=res.y*zoom*rad/max(.01,proj.w);
    float pix=max(1.45,size*(1.+mist*5.));
    gl_PointSize=min(145.,pix);
    gl_Position=proj;
    tint*=opacity*min(1.,size*size*.54+.028)/(1.+mist*4.);
    if(opacity<.0001 || proj.w<.25 || (layer==3 && p.y<-.04))gl_Position=vec4(-2,-2,0,1);
}
