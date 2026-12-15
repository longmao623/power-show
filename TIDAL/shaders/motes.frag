in vec3 tint;
in float mist;
in float spark;
out vec4 frag;
void main(){
    vec2 p=gl_PointCoord*2.-1.;
    vec2 a=p*p;
    float d=dot(p,p);
    float value=mix(exp(-4.1*d),.53*inv(.45,.86,d),mist);
    value+=spark*(exp(-a.x*128.-a.y*4.)+exp(-a.y*128.-a.x*4.));
    frag=vec4(tint*value,1.);
}
