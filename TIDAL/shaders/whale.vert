in vec3 bind;
in vec3 st;
in vec3 dU,dV;
out vec3 norm;
out vec3 wp;
out vec3 obj;
out vec2 param;
flat out float part;
void main(){
    obj=bind;
    param=st.xy;part=st.z;
    wp=swim(bind,param,part,phase);
    vec3 u=swim(bind+.0009*dU,param+vec2(.0009,0),part,phase)-wp;
    vec3 v=swim(bind+.0032*dV,param+vec2(0,.0032),part,phase)-wp;
    norm=normalize(cross(u,v));
    gl_Position=projectPoint(wp);
}
