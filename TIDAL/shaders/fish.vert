// Each instance follows a slightly different streamline in the shoal.
in vec3 shape;
in vec4 seed;
out vec3 shade;
vec3 school(vec4 r,vec3 s,float time){
    float h=r.x;
    if(S==2){
        float phi=(h-.5)*9.6+time*.8;
        float radius=3.3+1.3*sin(3.1*h+3.7)+4.93*h;
        radius+=((s.x+s.z-.97)*1.4+.28*sin(3.*phi))*(2.03-h);
        float ht=sin(phi*2.2-.2)*1.7+2.3+1.4*(r.y+r.z+s.y-1.5);
        float spread=sm(1.,4.,time)*1.12;
        return vec3(cos(phi)*radius-.4,ht+spread,-4.43+sin(phi)*radius*.894-spread*.22);
    }else{
        float swarm=floor(r.y*3.);
        float x=(h-.5)*23.+time*2.04-3.4;
        float y=sin(x*.45+swarm*2.1)*1.28+(r.z+s.y+s.z-1.5)*1.59;
        float z=sin(x*.54)*1.27+(s.x+r.w-1.)*1.63;
        if(swarm<1.)return vec3(x,y-3.45+x*.19,z+2.);
        else if(swarm<2.)return vec3(x,y+2.14+x*.24,z-5.);
        else return vec3(x,y-1.4+x*.21,z-6.2);
    }
}
void main(){
    float id=float(gl_InstanceID);
    vec4 r=seed;
    vec3 s=vec3(hash(id+403.),hash(id+1881.),hash(id+922.));
    float t=U+.12*sin(r.y*17.+T);
    vec3 p=school(r,s,t);
    vec3 d=normalize(school(r,s,t+.018)-p);
    vec3 side=normalize(cross(d,vec3(0,1,0)));
    vec3 up=normalize(cross(side,d));
    float swing=sin(T*12.+r.x*736.+shape.x*3.2);
    vec3 v=shape;
    v.z+=.27*swing*sq(max(-shape.x,0.));
    v.y+=sin(s.x*24.+T*2.)*.062*v.x;
    v.yz=rot(sin(s.y*68.+T*2.)*.5)*v.yz;
    float scale=(S==2?.114:.092)*(.58+.95*r.w);
    vec3 w=p+(d*v.x+up*v.y+side*v.z)*scale;
    gl_Position=projectPoint(w);
    if(length(p-eye)<.86)gl_Position=vec4(-2.,-2.,0,1);
    float lit=sat(v.y*2.1+.39);
    float flash=pow(sat(cos(s.x*32.+T*2.36+p.x*.7)),14.);
    vec3 col=mix(vec3(.001,.011,.019),vec3(.011,.126,.19),lit);
    col+=(r.z<.45?amber:ice)*(.11+lit)*(.044+flash*.9);
    if(S==2)col*=.4;
    else col+=amber*pow(s.x,5.)*.31;
    shade=mix(col,underColor(normalize(p-eye))*.74,1.-exp(-.032*length(eye-p)));
}
