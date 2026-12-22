import * as T from "./three.bundle.js";
import { starlight } from "./gym-starlight.js";

const steel=[.46,.58,.69], pearl=[.76,.82,.85], brass=[.98,.64,.27];
const blue=[.054,.22,.29], iron=[.068,.099,.15], glass=[.026,.073,.12];
const warm=[1.4,.88,.45], frost=[.46,.88,1.25];

// Build the express once along a straight X axis. The vertex shader
// bends the rails continuously but turns each car as a single rigid hull.
// One mesh, including the moving sleepers and all nine window lights.
export function express() {
  const vertices=[], colours=[], tags=[];
  let car=0, lamp=0;
  function face(tint,a,b,c,d) {
    for (const point of [a,b,c,a,c,d]) {
      vertices.push(...point);
      colours.push(...tint);
      tags.push(car,lamp);
    }
  }
  // Cross sections run from the nose to the tail. Broad flat sides
  // meet a rolled shoulder, a narrow brass waist and a clipped keel.
  const profile=[
    [0,1],[.62,.98],[.87,.87],[.99,.66],[1,.53],[1,-.2],
    [1,-.28],[.99,-.73],[.79,-.96],[0,-1],
  ];
  function hull(sections) {
    const panels=[steel,pearl,steel,brass,glass,brass,blue,steel,iron];
    for (const side of [-1,1]) {
      const at=([x,y,w,h],j)=>[x,y+h*profile[j][1],side*w*profile[j][0]];
      for (let i=1;i<sections.length;i++) {
        const a=sections[i-1],b=sections[i];
        for (let j=0;j<profile.length-1;j++) {
          const tint=j<3 && b[5] || b[4] || panels[j];
          face(tint,at(a,j),at(b,j),at(b,j+1),at(a,j+1));
        }
      }
    }
  }
  function panel(tint,x,y,z,w,h) {
    face(tint,[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z]);
  }
  function wheel(x,z,side) {
    const point=(i,r,d)=>[x+Math.cos(i)*r,-.225+Math.sin(i)*r,z+side*d];
    for (let j=0;j<12;j++) {
      const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
      face(steel,point(a,.095,0),point(b,.095,0),point(b,.07,0),point(a,.07,0));
      face(iron,point(a,.07,0),point(b,.07,0),point(b,0,0),point(a,0,0));
      face(brass,point(a,.028,.006),point(b,.028,.006),point(b,0,.006),point(a,0,.006));
    }
  }
  function bogies(a,b) {
    for (const side of [-1,1]) {
      panel(iron,(a+b)*.5,-.185,.184*side,(b-a)*.5+.09,.053);
      wheel(a,.19*side,side);
      wheel(b,.19*side,side);
    }
  }
  car=1;
  hull([[-1.78,-.036,0,0],[-1.76,-.036,.144,.102,steel],
    [-1.67,-.015,.219,.165],[-1.48,.024,.255,.214],
    [-1.28,.07,.271,.251,null,glass],[-1.06,.096,.275,.277],
    [-.58,.096,.275,.277],[-.54,.096,.24,.243,steel],[-.54,.096,0,0,iron]]);
  bogies(-1.47,-.75);
  for (const side of [-1,1]) {
    // Side windows, vents and coach lines.
    panel([.16,.4,.52],-.97,.146,side*.278,.112,.079);
    for (let j=0;j<5;j++) panel(steel,-.807+.048*j,.145,side*.277,.009,.071);
    for (let j=0;j<3;j++) {
      const y=-.04-j*.031;
      face(j===0 ? brass : steel,[-1.59,y,.249*side],[-.58,y,.277*side],
        [-.58,y+.011,.277*side],[-1.59,y+.011,.249*side]);
    }
  }
  // Concentric metal bezel and luminous headlamp in the nose.
  const point=(a,r,x)=>[x,.008+r*Math.cos(a),r*Math.sin(a)];
  for (let j=0;j<20;j++) {
    const a=j*Math.PI/10,b=(j+1)*Math.PI/10;
    face(brass,point(a,.09,-1.74),point(b,.09,-1.74),point(b,.067,-1.798),point(a,.067,-1.798));
    lamp=10;
    face(warm,point(a,.064,-1.80),point(b,.064,-1.80),point(b,0,-1.814),point(a,0,-1.814));
    lamp=0;
  }
  for (let i=0;i<3;i++) {
    car=i+2;
    const x=-.115+i*.78;
    hull([[x-.4,.059,0,0],[x-.4,.059,.184,.18,iron],[x-.347,.059,.247,.244,steel],
      [x+.347,.059,.247,.244],[x+.38,.059,.174,.18,steel],[x+.38,.059,0,0,iron]]);
    bogies(x-.226,x+.226);
    for (const side of [-1,1]) {
      for (let j=0;j<3;j++) {
        const cx=x+(j-1)*.201;
        panel(steel,cx,.101,side*.249,.084,.075);
        lamp=i*3+j+1;
        panel([.115,.31,.43],cx,.101,side*.251,.072,.064);
        lamp=0;
        panel(iron,cx,.126,side*.253,.072,.006);
      }
      panel(steel,x,-.103,side*.248,.341,.011);
    }
  }
  car=0;
  for(const side of [-1,1]) {
    const z=side*.175;
    for (let i=0;i<48;i++) {
      const a=-2.49+i*.12, b=a+.12;
      face(steel,[a,-.314,z],[b,-.314,z],[b,-.361,z],[a,-.361,z]);
      lamp=10;
      face(frost,[a,-.316,z-.014],[b,-.316,z-.014],[b,-.316,z+.014],[a,-.316,z+.014]);
      lamp=0;
    }
  }
  car=-1;
  for(let i=0;i<32;i++) {
    const x=-2.49+i*.18;
    face(steel,[x,-.36,-.25],[x,-.36,.25],[x+.046,-.36,.25],[x+.046,-.36,-.25]);
  }

  // A single translucent wedge mounted on the engine. Draw it last
  // so its transparent edges never cut a hole in the rails.
  car=1;
  lamp=-1;
  face(warm,[-1.8,.008,-.05],[-2.39,.008,-.19],[-2.39,.008,.19],[-1.8,.008,.05]);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("pigment",new T.Float32BufferAttribute(colours,3));
  geometry.setAttribute("tag",new T.Float32BufferAttribute(tags,2));
  const lights=new Float32Array(9);
  const uniforms={time:{value:0},lights:{value:lights}};
  const body=new T.Mesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec3 pigment;
      attribute vec2 tag;
      uniform float time,lights[9];
      varying vec3 eye,tint;
      varying float light,fade;
      varying vec2 beam;
      void main() {
        vec3 p=position;
        if (tag.x<0.) p.x+=mod(time*1.3,.18);
        float centre=tag.x<=0. ? p.x : tag.x==1. ? -1.16 : -.115+.78*(tag.x-2.);
        float heading=.54+.14*sin(time*.44);
        float bend=.34+.06*cos(time*.31);
        float a=heading-bend*centre;
        vec2 tangent=vec2(cos(a),-sin(a));
        vec2 path=vec2(sin(heading)-sin(a),cos(heading)-cos(a))/bend;
        p.xz=path+tangent*(p.x-centre)+vec2(-tangent.y,tangent.x)*p.z;
        vec4 v=modelViewMatrix*vec4(p,1.);
        eye=-v.xyz;
        tint=pigment;
        light=tag.y==10. ? 1. : 0.;
        if(tag.y>0. && tag.y<10.){
          light=lights[int(tag.y)-1];
          tint=mix(tint,vec3(1.6,.87,.34),light);
        }
        fade=tag.x<=0. ? 1.-smoothstep(1.84,2.52,abs(position.x)) : 1.;
        beam=tag.y<0. ? vec2((-position.x-1.8)/.59,position.z) : vec2(-1.,0.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 eye,tint;
      varying float light,fade;
      varying vec2 beam;
      ${starlight}
      void main(){
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 metal=starlight(tint,n,eye)+tint*.21;
        if(beam.x>=0.){
          float power=1.-smoothstep(0.,.05+.14*beam.x,abs(beam.y));
          gl_FragColor=vec4(tint,power*(1.-beam.x)*(1.-beam.x)*.86);
        } else gl_FragColor=vec4(mix(metal,tint,light),fade);
      }`,
    transparent:true,forceSinglePass:true,
  }));
  body.frustumCulled=false;
  return {body,draw({t,lit,age}) {
    uniforms.time.value=t;
    body.rotation.set(.36+.046*Math.cos(t*.53),0,.16);
    for(let i=0;i<9;i++) lights[i]=lit[i] ? Math.min(1,age[i]*4) : 0;
  }};
}
