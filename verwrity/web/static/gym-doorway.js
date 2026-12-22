import * as T from "./three.bundle.js";
import { whale, clock, conservatory, signal } from "./gym-frame-models.js";

// Keep the last miniature visible during departure and on the map.
// Only visiting another Frame builds a different model.
export function doorway(shared,root) {
  const group=new T.Group();
  const builders={island,whale,clock,conservatory,signal};
  const models=new Map();
  let current;
  return {group,update(t,turn,still) {
    const target=root?.dataset.frame || current || "island";
    if (current!==target) {
      if (current) models.get(current).group.visible=false;
      if (!models.has(target)) {
        const model=(builders[target] || island)(shared);
        models.set(target,model);
        group.add(model.group);
      }
      current=target;
      models.get(current).group.visible=true;
    }
    models.get(current).update(still ? 0 : t);
  }};
}

// A little stage in place of the usual globe. The steps lead away from
// the viewer. The horizon is open behind the door, even on the map.
function island(shared) {
  const group=new T.Group();
  const rock=new T.IcosahedronGeometry(1,0);
  const cube=new T.BufferGeometry();
  const vertices=[];
  for (let side=0;side<6;side++) {
    const axis=side%3;
    for (const point of [0,1,3,0,3,2]) {
      const xyz=[];
      xyz[axis]=side<3 ? .5 : -.5;
      xyz[(axis+1)%3]=point&1 ? .5 : -.5;
      xyz[(axis+2)%3]=point&2 ? .5 : -.5;
      vertices.push(...xyz);
    }
  }
  cube.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  cube.computeVertexNormals();
  const stone=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:shared,
    vertexShader:`
      varying vec3 n,p;
      void main(){
        n=normalMatrix*normal;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n,p;
      uniform float pulse;
      void main(){
        vec3 norm=normalize(n);
        float face=abs(dot(norm,normalize(vec3(-.35,.91,.14))));
        vec3 colour=mix(vec3(.055,.045,.17),vec3(.54,.65,.98),pow(face,4.));
        float facet=.66+.33*sin(15.*dot(norm,vec3(.39,.93,.1)));
        colour*=facet;
        colour+=vec3(1.,.48,.09)*pow(face,9.)*(.5+pulse);
        gl_FragColor=vec4(colour,1.);
      }`,
  });
  const gold=new T.MeshBasicMaterial({color:0xffdb85,side:T.DoubleSide});
  function mesh(shape,material,x,y,z,sx,sy,sz) {
    const m=new T.Mesh(shape,material);
    m.position.set(x,y,z);
    m.scale.set(sx,sy,sz);
    group.add(m);
    return m;
  }
  const debris=new T.InstancedMesh(rock,new T.MeshBasicMaterial(),95);
  group.add(debris);
  const chip=new T.Object3D();
  for (let i=0;i<95;i++) {
    const angle=i*2.4;
    const h=(i%25)/25;
    const size=.055+.135*(1-h);
    const radius=.54*(1-h)+.045;
    chip.position.set(.19+radius*Math.cos(angle),.06-.92*h,radius*Math.sin(angle)-.23);
    chip.rotation.set(4*i,3*angle,i);
    chip.scale.set(size,size*(.9+Math.sin(angle)*.32),size);
    chip.updateMatrix();
    debris.setMatrixAt(i,chip.matrix);
    debris.setColorAt(i,new T.Color(i%11===0 ? 0xffae5e : 0x798ed9).multiplyScalar(.085+.52*(1-h)*(.5+.5*Math.sin(i))));
  }
  mesh(cube,stone,.18,.18,-.2,1.12,.16,.86);
  for (const x of [-.12,.48]) {
    mesh(cube,stone,x,.76,-.28,.09,1,.16);
    mesh(cube,gold,x,.76,-.194,.024,1,.015);
  }
  mesh(cube,stone,.18,1.25,-.28,.8,.1,.2);
  mesh(cube,gold,.18,1.22,-.17,.76,.027,.015);
  mesh(cube,new T.ShaderMaterial({
    uniforms:shared,side:T.DoubleSide,
    vertexShader:`varying vec3 p;void main(){
      p=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec3 p;uniform float time;void main(){
      float wave=.04*sin(p.x*9.+time*.7)+.03*sin(p.x*17.-time);
      vec3 c=mix(vec3(1.,.54,.14),vec3(.41,.12,.58),smoothstep(-.35,.45,p.y+wave));
      c+=exp(-abs(p.y+.21-wave)*13.)*.45;
      c+=1.-smoothstep(.09,.125,length(p.xy-vec2(.03,-.02)));
      gl_FragColor=vec4(c,1.);
    }`,
  }),.18,.75,-.29,.56,.97,.03);
  const steps=[];
  for (let i=0;i<10;i++) {
    const stair=new T.Group();
    stair.position.set(-.17-.095*i,.2-i*.105,.33+i*.114);
    const slab=new T.Mesh(cube,stone);
    slab.scale.set(.52,.06,.19);
    const edge=new T.Mesh(cube,gold);
    edge.scale.set(.52,.011,.011);
    edge.position.set(0,.028,.096);
    stair.add(slab,edge);
    group.add(stair);
    steps.push(stair);
  }
  return {group,update(t) {
    group.rotation.y=-.26+.09*Math.sin(t*.48);
    group.rotation.x=.08;
    steps.forEach((stair,i)=>{
      stair.position.y=.2-i*.105+.024*Math.sin(2*t-.9*i);
    });
  }};
}
