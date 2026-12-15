in vec2 uv;
out vec4 frag;

float stars(vec2 p, float density){
    vec2 id=floor(p),g=fract(p)-.5;
    vec2 r=rnd(id);
    g+=(r-.5)*.78;
    float f=rnd(id+123.4).y;
    vec2 h=g*g;
    float b=exp(-dot(h,vec2(370)))+.1*exp(-dot(h,vec2(17)));
    b+=.38*(exp(-dot(h,vec2(3200,27)))+exp(-dot(h,vec2(24,3500))))*sm(.97,1.,f);
    return sm(1.-density,1.,f)*b*(.75+.25*sin(T*2.+r.x*64.));
}
vec3 sky(vec3 d){
    vec3 v=normalize(vec3(moon.xy,-1));
    float r=length(v-d)/moon.z;
    vec2 p=d.xy/(.66+abs(d.z)*.34);
    vec2 c=p*vec2(4.,13.)-vec2(.023*T,0);
    float haze=clouds(c+clouds(c*.53)*1.5);
    float rim=exp(-4.5*abs(d.y));
    vec3 col=mix(vec3(.002,.005,.022),vec3(.013,.068,.136),rim)*(.44+haze);
    float gl=exp(-.94*r);
    col+=vec3(1.,.335,.09)*(gl*.34+exp(-4.*r)*1.21)*(.58+haze);
    float st=.47*stars(p*144.,.115)+stars(p*57.,.089)*1.8;
    col+=vec3(.7,.8,1.)*st*sm(.012,.25,d.y)*3.;
    col+=vec3(.05,.09,.18)*sm(.41,.71,haze)*exp(-sq((p.y-.54*p.x-.21)*3.));
    if(r<1.02){
        vec2 a=(d.xy-v.xy)/moon.z;
        float cc=clouds(a*4.8+clouds(a*2.)*.7);
        vec3 m=vec3(2.24,1.14,.36)*(.33+.39*a.y+.94*cc);
        m+=vec3(1.9,1.15,.43)*pow(sat(r),19.);
        col=mix(col,m,inv(.997,1.003,r));
    }
    float nearCloud=clouds(c*vec2(2.4,3.8)+haze*1.7+T*.017);
    float veil=sm(.32,.72,haze*.46+nearCloud*.54)*exp(-max(d.y,0.)*9.);
    col=mix(col,vec3(.12,.10,.14)+vec3(.83,.32,.08)*gl,veil);
    col+=vec3(.22,.075,.035)*exp(-abs(d.y)*30.);
    return col*vec3(.79,.61,.58);
}

float ocean(vec2 p,float t,int lod){
    bool small=S<2;
    float a=small?.012:.111;
    vec2 x=p*(small?vec2(3.4,6.2):vec2(.64,1.21));
    vec2 k=vec2(.67,-.43)*t;
    float h=0.;
    for(int i=0;i<lod;i++){
        float v=N(x+k)+N(x.yx-k*.82)-1.;
        h+=a*(v+.64*v*v);
        a*=.476; x=mat2(1.7,1.14,-1.14,1.7)*x+v*.33;k*=1.23;
    }
    if (S==1){
        float l=length(p);
        float r=l-2.27*pow(U+.0001,.73);
        float w=(17.*r-1.35*r*r);
        h+=.073*cos(w)*exp(-abs(r)*1.53)*sm(0.,.12,U);
        h+=(.59*exp(-sq(l*6.))-.16*exp(-sq((l-.23)*7.)))*sin(U*9.2)*exp(-U*2.6);
    }
    if(S==6){
        float l=length((p-vec2(sign(Q)*5.,0))*vec2(.58,1.));
        float t0=Q<0.?Q+1.34:Q-.46;
        float r=l-t0*5.;
        h+=inv(1.,1.33,t0)*sm(0.,.36,t0)*.46*cos(r*4.2)*exp(-abs(r)*.66);
    }
    return h;
}

vec3 water(vec3 d){
    float t=(S==6?Q*2.+24.:T);
    float h0=eye.y;
    float j=0.;
    float z=h0/max(.0005,-d.y);
    bool small=S<2;
    for(int i=0;i<6;i++){
        vec3 p=eye+d*z;
        float h=ocean(p.xz,t,i<4?3:5)*inv(50.,180.,z);
        z=mix(z,(h0-h)/max(.0005,-d.y),i<2?.88:.53);
        j=h;
    }
    vec3 p=eye+d*z;
    float eps=(small?.0015:.005)+.00065*z;
    vec2 m=vec2(eps,0);
    vec2 slope=vec2(ocean(p.xz+m,t,6)-ocean(p.xz-m,t,6),ocean(p.xz+m.yx,t,6)-ocean(p.xz-m.yx,t,6));
    vec3 n=normalize(vec3(-slope.x,2.*eps,-slope.y));
    vec3 ref=reflect(d,n);
    vec3 L=normalize(vec3(moon.xy,-1));
    float f=pow(1.-sat(-dot(n,d)),4.);
    vec3 deep=vec3(.0012,.008,.022);
    vec3 c=deep*(.41+max(0.,j)*(small?31.:4.)) + (f+.035)*vec3(.022,.077,.153)*(.45+.55*ref.y);
    if(!small){
        float delta=length(L-ref)/moon.z;
        c+=vec3(1.,.415,.135)*(f+.105)*(2.65*exp(-.95*sq(delta))+.22*exp(-.36*delta));
        c+=vec3(.45,.63,.92)*pow(sat(ref.y),8.)*.07;
        c+=vec3(1.,.69,.36)*sm(.03,.25,j)*.25*exp(-sq(p.x/8.));
        if(S==6){
            vec2 w=(p.xz-vec2(origin.x,0))*vec2(.45,.86);
            c*=1.-.85*exp(-dot(w,w)*.13)*inv(.48,1.35,abs(Q));
            vec2 sp=p.xz-vec2(sign(Q)*6.,0.);
            float foam=length(sp)+.32*N(sp*4.5);
            float distQ=Q<0.?Q+1.35:Q-.49;
            float wave=foam-distQ*4.81;
            float mask=sm(.0,.18,distQ)*inv(.91,1.34,distQ);
            vec3 luster=mix(ice,amber,.71)*(.11+sm(.51,.72,N(sp*23.56)));
            c+=luster*exp(-abs(wave)*1.21)*mask*sm(.23,.68,N(sp*5.6+t));
        }
        c=mix(c,vec3(.12,.091,.103)+amber*.31*exp(-abs(d.x)*5.),sm(47.,260.,z));
    } else {
        vec3 lp=(S==0?ball:vec3(0,.38,0));
        float r=length(p-lp);
        float a=length(p.xz);
        float v=length(ref-normalize(lp-p));
        float spot=exp(-v*v*5.)+exp(-v*v*30.)*2.;
        c+=vec3(.02,.096,.19)*(.13+.18*sin(6.*ref.z+1.))*pow(1.-abs(ref.x),6.);
        c=mix(c,vec3(.001,.005,.013)+ice*.038,sm(7.,44.,z));
        c+=amber*(spot+.026)*3.9/(.37+r*r)*(S==0?1.:exp(-U*2.98));
        if(S==1){
            float l=a-2.27*pow(U+.001,.73);
            float bands=sq(sat(cos(17.*l-1.35*l*l)));
            float crest=sm(0.,.18,U)*exp(-max(0.,l)*2.)*exp(-abs(l)*1.85)*(.09+bands*1.94);
            float detail=N(p.xz*139.);
            c+=mix(ice,amber,sm(-1.02,.0,l))*(crest*(.18+detail*detail*1.86)+exp(-abs(l)*16.)*1.66*sm(0.,.11,U));
            c+=ice*(.04+.095*detail)*sm(-.05,.68,-l)*exp(-.48*abs(l));
            c+=vec3(.8,.58,.25)*exp(-a*4.)*exp(-2.*U);
        }
    }
    gl_FragDepth=projectPoint(p).z/projectPoint(p).w*.5+.5;
    return c;
}

vec3 submerged(vec3 d){
    vec3 L=normalize(vec3(.32,.84,-.48));
    vec3 base=underColor(d);
    vec2 p=vec2(dot(d,normalize(cross(L,vec3(0,0,1)))),dot(d,normalize(cross(L,vec3(1,0,0)))));
    float mu=dot(L,d);
    float fall=exp(-2.7*(1.-mu));
    vec3 c=base*.54;
    float shafts=0.;
    vec2 start=eye.xz*.042;
    for(int i=0;i<10;i++){
        float s=(float(i)+.5)*.1;
        vec2 q=(p+start*.05)*vec2(11.,5.)*(.24+s*1.8)+start;
        shafts+=pow(max(0.,N(q+T*.16)*.72+N(q*2.83-T*.27)*.28),3.);
    }
    c+=vec3(.06,.49,.68)*fall*shafts*.126;
    c+=vec3(.055,.24,.31)*pow(sat(mu),13.);
    if(d.y>.04){
        vec2 at=(d.xz/d.y+eye.xz*.04)*vec2(3.,5.);
        float l=N(1.22*at+T*.17);
        vec2 warp=at+rnd(at*.72+T*.24)*.42;
        float ca=clouds(warp*2.5+vec2(0,T*.56));
        float shine=sm(.63,.89,l*.43+ca*.57);
        float g=.26*pow(l*.43+ca*.57,2.)+shine*1.6+.079*sm(.53,.58,ca);
        c+=vec3(.25,.87,1.)*g*(.12+fall*1.8)*sm(.065,.74,d.y);
        c+=vec3(.63,.91,1.)*(.18+1.8*ca)*exp(-115.*(1.-mu));
    }
    return c;
}
void main(){
    vec3 d=ray(screen(uv));
    gl_FragDepth=1.;
    vec3 c;
    if(S>=2 && S<=5){c=submerged(d);}
    else if(S>=6){c=d.y<-.001?water(d):sky(d);}
    else{
        c=d.y<-.001?water(d):vec3(.001,.005,.013)+ice*.038*exp(-4.*abs(d.y));
        if(S==0){
            vec3 w=ball-eye;
            float b=dot(w,d);
            vec3 delta=d*b-w;
            float r=.178;
            float m=length(delta)/r;
            c+=amber*.16*exp(-m*.87);
            if(m<1.){
                vec3 n=normalize(delta-d*r*sqrt(1.-m*m));
                float a=clouds(n.xy*4.+T*.72);
                float v=clouds(n.zx*12.+a+T);
                vec3 ref=reflect(d,n);
                c=amber*(.08+sq(v)*1.12+1.6*pow(m,5.));
                c+=vec3(1.,.79,.4)*(exp(-sq((m-.945)*54.))*7.+5.*pow(sat(dot(ref,normalize(vec3(-.4,.8,.44)))),42.));
                c+=amber*(sm(.54,.7,a)*v*2.1+3.*exp(-m*5.));
                vec3 p=eye+d*(b-sqrt(r*r-dot(delta,delta)));
                gl_FragDepth=projectPoint(p).z/projectPoint(p).w*.5+.5;
            }
        }
    }
    if(S<2){
        vec3 loc=(S==0?ball:vec3(0,.04,0));
        vec4 k=projectPoint(loc);
        vec2 pos=screen(uv)-vec2(k.x*res.x/res.y,k.y)/k.w;
        float f=exp(-sq(pos.y*122.)-sq(pos.x*1.44))+.32*exp(-sq(17.*pos.y)-sq(1.64*pos.x));
        c+=amber*(f*.48+.16*exp(-length(pos)*4.))*(S==0?.4+.6*A:exp(-5.*U));
        c+=amber*exp(-abs(T-3.)*13.)*.46;
    }
    if(S==1)c+=vec3(.034,.38,.55)*pow(sm(2.57,3.03,U),3.)*exp(-dot(screen(uv),screen(uv))*.96);
    frag=vec4(c,1.);
}
