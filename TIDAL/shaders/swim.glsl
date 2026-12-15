float bend(float x, float f){
    float a=sat((1.8-x)*.147);
    float p=f+(.65*x);
    float stroke=1.29*a*a*sin(p)+.18*a*sin(p+.7);
    if(S==6) stroke=mix(stroke,-1.46*a*a+.24*sin(p)*a*a,.86);
    return stroke;
}
vec3 swim(vec3 p,vec2 param,float kind,float f){
    if(kind==1.){
        float a=param.x;
        float lift=sin(f-.8-.73*a);
        if(S==6)lift-=1.38*exp(-3.8*Q*Q);
        p.y+=a*(.17+.86*lift)+(.084-.083*a)*sin(param.y);
        p.x+=.31*a*lift;
    }
    float z=sin(f*.6+p.x*.32)*.028-.035;
    if(kind==2.)z+=.14*cos(f);
    if(S==6)z-=.32*sm(3.71,5.06,-p.x)*inv(.21,.67,Q);
    p.yz=rot(z)*p.yz;
    float v=bend(p.x,f);
    float slope=(bend(p.x+.025,f)-v)*40.;
    p.xy=vec2(p.x,v)+vec2(-slope,1.)*p.y*inversesqrt(1.+slope*slope);
    return pose*p+origin;
}
