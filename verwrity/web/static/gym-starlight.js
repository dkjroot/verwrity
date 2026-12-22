// Common light for the small foreground models. All colours are in
// display space. A narrow solar reflection and a cool horizon on the
// night side need no environment texture, extra lights or glow pass.
export const starlight=`
  vec3 starlight(vec3 tint,vec3 normal,vec3 eye) {
    vec3 n=normalize(normal), v=normalize(eye);
    vec3 key=normalize(vec3(-.63,.74,.43));
    float sun=max(0.,dot(n,key));
    float edge=1.-clamp(dot(n,v),0.,1.);
    float glint=pow(max(0.,dot(n,normalize(key+v))),36.);
    vec3 light=vec3(.105,.155,.26)+sun*vec3(1.,.94,.84);
    vec3 rim=mix(vec3(.29,.33,.67),vec3(.61,.88,1.),n.y*.5+.5);
    return tint*light + rim*(edge*edge*edge) + vec3(.94,.88,.78)*glint;
  }
`;
