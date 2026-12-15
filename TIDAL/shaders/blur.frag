uniform sampler2D src;
uniform vec2 stepUV;
uniform int first;
in vec2 uv;
out vec4 frag;
void main(){
    vec3 s=texture(src,uv).rgb*.227027;
    for(int i=-1;i<=1;i+=2){
        s+=texture(src,uv+stepUV*float(i)*1.384615).rgb*.316216;
        s+=texture(src,uv+stepUV*float(i)*3.230769).rgb*.070270;
    }
    if(first==1)s*=sm(.045,.42,max(s.r,max(s.g,s.b)));
    frag=vec4(s,1.);
}
