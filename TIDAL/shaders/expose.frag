uniform sampler2D photo;
uniform float weight;
out vec4 frag;
in vec2 uv;
void main(){
    vec3 rgb=texture(photo,uv).rgb;
    frag=vec4(rgb*weight,1.);
}
