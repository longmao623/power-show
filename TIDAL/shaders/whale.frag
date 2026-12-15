in vec3 wp;
in vec3 obj;
in vec3 norm;
in vec2 param;
flat in float part;
out vec4 frag;
vec3 surfaceNormal(vec3 n,vec3 p,float h){
    vec3 a=dFdx(p),b=dFdy(p);
    vec3 r1=cross(b,n),r2=cross(n,a);
    float d=dot(a,r1);
    return normalize(max(.0000000001,abs(d))*n-sign(d)*(r1*dFdx(h)+r2*dFdy(h)));
}
float wire(float phase,float w){
    float v=fwidth(phase);
    return inv(w,w+max(.012,v),abs(fract(phase+.5)-.5))*inv(.32,.67,v);
}
vec3 iris(vec2 p){
    float r=length(p);
    float a=atan(p.y,p.x);
    float streak=clouds(vec2(a*43.,r*2.8)+N(vec2(3.*a,6.*r)));
    float pupil=.51-.17*sm(.1,1.51,U);
    vec3 c=amber*(.29+.99*sm(.48,.98,r))*sq(streak*1.65);
    c+=vec3(.9,.59,.2)*exp(-abs(r-.87)*53.)*2.;
    c+=amber*exp(-abs(r-pupil-.044)*23.)*(1.+.45*sin(11.*a))*1.4;
    c*=sm(pupil,pupil+.018,r)*inv(.89,1.,r);
    c+=ice*.15*sq(r);
    c+=vec3(.42,.69,.92)*(sm(.22,.43,p.y)*inv(.48,.67,p.y))*(.21+streak*.81);
    c+=vec3(1.4,1.52,1.78)*exp(-sq(length(p-vec2(-.27,.35))*9.));
    c+=vec3(2.)*exp(-sq(length(p-vec2(-.1,.44))*22.));
    return c;
}
void main(){
    if(S==6 && wp.y<-.025)discard;
    vec3 V=normalize(eye-wp);
    float dst=length(eye-wp);
    vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
    if(length(norm)>.1)n=normalize(norm);
    n*=sign(dot(V,n));
    float x=obj.x,y=obj.y;
    float a=param.y;
    vec2 texP=part==0.?vec2(x,cos(a)*1.04+.23*sin(a)):vec2(param.x*2.8,cos(a)*.54);
    vec2 g=vec2(x,acos(clamp(cos(a),-.9999,.9999)));
    if(part>0.)g=texP*1.3;
    float ridge=clouds(g*vec2(.94,2.44));
    vec2 warped=g+vec2(.17,.28)*ridge;
    float fields=clouds(warped*vec2(2.35,6.1));
    float grain=N(g*vec2(516.,652.));
    float grain2=clouds(g*vec2(57.,163.));
    float eyeD=length((vec2(x,y)-vec2(2.385,.014))*vec2(.9,1.22));
    float gap=y-(.155+.032*(x-2.54)-.096*exp(-sq((x-2.32)*2.43))+.085*cos(x-2.05));
    float mouth=sm(2.25,2.74,x)*inv(.005,.025,abs(gap));
    float belly=part==0.?inv(-.52,-.22,cos(a)+.15*(ridge-.55))*sm(-4.8,-.43,x):sm(.11,.92,param.x)*(.48-.49*sin(a));
    if(part==3.)belly=0.;
    float ribs=part==0.?cos(a*42.):cos(param.x*90.+a*2.);
    float h=(grain2*.073+fields*.43+ridge)*.019+.009*ribs*belly;
    if(part==0.){
        h+=exp(-eyeD*7.)*.067+sin(eyeD*108.)*exp(-eyeD*10.)*.013-.004*mouth;
    }
    n=surfaceNormal(n,wp,h);
    bool night=S==6;
    vec3 l=night?normalize(vec3(-.38,.64,-.85)):normalize(vec3(.32,.84,-.48));
    vec3 r=reflect(-V,n);
    float nd=sat(dot(n,l)*.76+.24);
    float rim=pow(1.-sat(dot(n,V)),3.);
    float spec=sat(dot(r,l));
    float ca=clouds(wp.xz*vec2(1.62,2.16)+wp.y*.76+vec2(T*.40,T*.12));
    float refr=exp(-sq((ca-.54)*26.));
    vec3 blue=mix(vec3(.001,.006,.023),vec3(.009,.074,.14),sq(fields*1.22));
    vec3 light=mix(vec3(.051,.144,.21),vec3(.164,.385,.48),.5+.5*ribs)*(.54+.72*fields);
    vec3 c=mix(blue,light,belly)*(.27+nd*(.91+.72*refr));
    vec3 key=night?vec3(1.,.53,.24):vec3(.28,.88,1.);
    c+=key*(.51*pow(spec,27.)+1.14*pow(spec,243.)+.102*pow(spec,4.));
    c+=key*(.13+nd*1.23)*rim;
    c+=vec3(.027,.15,.249)*pow(sat(r.y),5.)*(.11+.89*nd);
    // Gold topographic seams, flowing along the muscles
    float wave=g.y+.084*sin(g.x*1.74+g.y*1.5)+ridge*.44+.097*fields;
    float threads=wire(10.9*wave,.022)*(.093+.68*sm(.44,.61,fields));
    threads+=wire(3.23*wave+.012,.008)*.79;
    float mask=sm(.23,.47,ridge)*inv(.58,.73,ridge)*(.51+.49*sin(g.x*2.2+wave*5.+1.1));
    float dust=sm(.86,.99,grain)*sm(.53,.686,grain2);
    float pulse=sq(.5+.5*sin(g.x*1.55+phase*1.71+ridge*4.));
    vec3 glint=mix(vec3(.14,.78,.96),vec3(1.,.512,.142),sm(.34,.58,fields+.11*pulse));
    float filaments=threads*mask*(.25+1.68*pulse)+dust*(2.+pulse*6.);
    if(part!=0.){
        filaments+=.24*sm(.94,.995,abs(cos(a)))+.38*sm(.96,.99,param.x);
        filaments+=wire(cos(a)*6.+.24*fields,.011)*sm(.43,.81,fields);
    }
    if(part>0.){c*=.42+.58*sm(.08,.6,param.x);filaments*=sm(.09,.51,param.x);}
    c+=glint*filaments*(1.-belly*.79);
    if(part==0.){
        float groove=inv(.0,.054,abs(gap))*sm(2.2,2.75,x);
        c=mix(c,vec3(.001,.002,.006),groove);
        c+=amber*sm(2.4,2.88,x)*exp(-abs(gap+.037)*134.)*1.15;
        if(eyeD<.51){
            vec2 p=(vec2(x,y)-vec2(2.385,.014))/.081;
            float eyelid= S==3?.005+sm(.04,1.19,U)*.995:1.;
            float hood=sq(p.y/eyelid)+.404*pow(abs(p.x),1.71);
            c*=.41+.59*sm(.06,.23,eyeD);
            c+=amber*(exp(-21.*abs(hood-1.06))*.43+.23*exp(-eyeD*13.));
            vec3 e=mix(vec3(.0005,.002,.006),iris(p),inv(.92,1.,length(p)));
            c=mix(c,e,inv(.94,1.,hood));
        }
    }
    if(night){
        c*=.48;
        c+=amber*(.034+.056*fields)*inv(.24,.7,wp.y);
    }else{
        float fog=1.-exp(-.021*max(0.,dst-3.));
        c=mix(c,underColor(-V)*.51,fog);
        if(S==2)c=c*.13+underColor(-V)*.21;
    }
    frag=vec4(c,1.);
}
