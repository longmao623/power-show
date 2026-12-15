#version 430
const float PI=3.14159265359, TAU=6.28318530718;
uniform float T,U,A,zoom,phase,Q;
uniform int S;
uniform vec2 res,jitter;
uniform vec3 eye, rightV, upV, front, origin, ball, moon;
uniform mat3 pose;
uniform sampler2D tex;
#define sat(x) clamp(x,0.,1.)
#define sq(x) ((x)*(x))
#define sm smoothstep
#define inv(a,b,x) (1.-smoothstep(a,b,x))
const vec3 amber=vec3(1.,.443,.128), ice=vec3(.15,.72,1.);
float hash(float p) {
    vec3 a=fract(p*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z);
}
float h2(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z);
}
vec2 rnd(vec2 p){return textureLod(tex,(p+.5)/1024.,0.).rg;}
float N(vec2 p){
    vec2 f=fract(p);return rnd(floor(p)+f*f*(3.-2.*f)).x;
}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float clouds(vec2 p){
    float z=0.,amp=.51;
    for(int i=0;i<6;i++){z+=amp*N(p);p=mat2(1.68,1.18,-1.18,1.68)*p+4.38;amp*=.50;}
    return z;
}
vec4 projectPoint(vec3 p){
    p-=eye;
    float z=dot(p,front);
    return vec4(vec2(dot(p,rightV)*res.y/res.x,dot(p,upV))*zoom-jitter*z*2./res,z*1.0002-.06,z);
}
vec3 ray(vec2 uv){return normalize(front*zoom+rightV*uv.x+upV*uv.y);}
vec2 screen(vec2 uv){return (2.*(uv+jitter/res)-1.)*vec2(res.x/res.y,1.);}
vec3 underColor(vec3 d){
    float k=sm(-.55,.88,d.y);
    vec3 l=normalize(vec3(.32,.84,-.48));
    float m=pow(sat(dot(l,d)),5.);
    return mix(vec3(.0009,.004,.012),vec3(.005,.114,.212),k*k)
        +vec3(.019,.19,.245)*m;
}
