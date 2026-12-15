uniform sampler2D img;
uniform sampler2D b0,b1,b2,b3,b4,b5;
uniform sampler2D lettering;
in vec2 uv;
out vec4 frag;
vec3 grade(vec3 x){
    // A soft shoulder with hue retention in the highlights
    x*=1.4;
    vec3 y=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    y=mix(y,vec3(dot(y,vec3(.22,.66,.12))),.056);
    return pow(sat(y),vec3(.458));
}
void main(){
    vec2 p=uv-.5;
    vec2 c=p*pow(length(p),2.)*.0032;
    vec3 l=vec3(texture(img,uv+c).r,texture(img,uv).g,texture(img,uv-c).b);
    vec3 b=texture(b0,uv).rgb*.08+texture(b1,uv).rgb*.095+texture(b2,uv).rgb*.12+texture(b3,uv).rgb*.15+texture(b4,uv).rgb*.2+texture(b5,uv).rgb*.32;
    l=(l+b*(S==6?.26:.41))*(1.10-1.42*dot(p,p));
    if(S==2 || S==5) l*=.75;
    if(S==3) l*=.72;
    if(S==6) l*=.68;
    if(S==5)l+=vec3(.18,.54,.67)*sq(sm(1.09,1.66,U));
    if(S==6)l+=vec3(1.,.62,.31)*.12*exp(-7.*U);
    if(S==3){
        vec2 p=screen(uv)-vec2(.11,.143);
        l+=amber*.24*exp(-sq((U-1.15)*3.86)-sq(p.y*48.)-sq(p.x*1.24));
    }
    vec3 v=grade(l);
    v*=1.-sm(29.57,30.,T)*inv(30.,30.6,T);
    if(S==7){
        float textMask=texture(lettering,.5+p*(1.035-.066*A)).r;
        v=mix(v,vec3(1.,.91,.73),textMask*sm(.35,1.87,U));
    }
    float noise=h2(gl_FragCoord.xy+fract(T*5.72)*400.);
    v+=.017*(noise-.5);
    v*=sm(-.14,.68,T)*inv(34.74,35.95,T);
    frag=vec4(v,1.);
}
