import * as T from "./three.bundle.js";

// Each independently moving part is a single mesh. Bake all the little
// details into coloured facets so the renderer doesn't draw each window,
// stripe, hour mark or rail sleeper separately.
const tau=Math.PI*2;
const gold=[.98,.51,.12], light=[1.7,1.16,.46], iron=[.08,.12,.23];
const cream=[.88,.89,.91], red=[.93,.12,.095], black=[.021,.025,.06];

function part(parent,shared,sway=false) {
  const positions=[],colours=[];
  function face(tint,...points) {
    for (const i of points.length===3 ? [0,1,2] : [0,1,2,0,2,3]) {
      positions.push(...points[i]);
      colours.push(...tint);
    }
  }
  function box(tint,x,y,z,w,h,d,angle=0) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const v=Array.from({length:8},(_,i)=>{
      const a=i&1?w/2:-w/2,b=i&2?h/2:-h/2;
      return [x+c*a-s*b,y+s*a+c*b,z+(i&4?d/2:-d/2)];
    });
    for (const side of [[0,1,3,2],[4,5,7,6],[0,1,5,4],[2,3,7,6],[0,2,6,4],[1,3,7,5]]) {
      face(tint,...side.map(i=>v[i]));
    }
  }
  function tube(tint,x,y,z,a,b,h,axis="y",n=20) {
    function point(i,r,u) {
      const c=Math.cos(tau*i/n)*r,s=Math.sin(tau*i/n)*r;
      return axis==="z" ? [x+c,y+s,z+u] : [x+c,y+u,z+s];
    }
    for (let i=0;i<n;i++) {
      const lo=point(i,a,-h/2),hi=point(i,b,h/2);
      const next=point(i+1,a,-h/2),end=point(i+1,b,h/2);
      face(tint,lo,next,end,hi);
      face(tint,lo,next,point(i,0,-h/2));
      face(tint,hi,end,point(i,0,h/2));
    }
  }
  function finish() {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute("pigment",new T.Float32BufferAttribute(colours,3));
    geometry.computeVertexNormals();
    const material=new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:shared,defines:{SWAY:sway},
      vertexShader:`
        attribute vec3 pigment;
        uniform float time;
        varying vec3 tint,viewNormal,eye;
        void main(){
          vec3 p=position;
          #ifdef SWAY
            p.y+=smoothstep(.34,1.46,p.x)*.16*sin(time*1.39-p.x*1.9);
            p.y+=smoothstep(.22,.78,abs(p.z))*.086*cos(time*1.4);
          #endif
          vec4 v=modelViewMatrix*vec4(p,1.);
          eye=-v.xyz;
          viewNormal=normalMatrix*normal;
          tint=pigment;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        varying vec3 tint,viewNormal,eye;
        uniform float pulse;
        void main(){
          vec3 n=normalize(viewNormal), v=normalize(eye);
          if(dot(n,v)<0.) n=-n;
          vec3 lamp=normalize(vec3(-.48,.76,.61));
          float diffuse=.49+.59*max(0.,dot(n,lamp));
          float rim=pow(1.-max(0.,dot(n,v)),2.);
          float glint=pow(max(0.,dot(n,normalize(lamp+v))),17.);
          float emission=step(1.1,max(tint.r,tint.g));
          vec3 colour=tint*(diffuse+emission*(.53+pulse));
          colour+=rim*vec3(.12,.21,.34)+glint*.38;
          gl_FragColor=vec4(colour,1.);
        }`,
    });
    const mesh=new T.Mesh(geometry,material);
    parent.add(mesh);
    return mesh;
  }
  return {face,box,tube,finish};
}

function beacon(group,shared) {
  const tower=part(group,shared);
  tower.tube(iron,0,.18,0,.24,.21,.08);
  for (let i=0;i<5;i++) {
    const r=.182-i*.017;
    tower.tube(i%2 ? red : cream,0,.28+i*.125,0,r,r-.017,.125);
  }
  tower.tube(gold,0,.85,0,.18,.18,.048);
  tower.tube(light,0,.97,0,.092,.092,.19);
  for(let i=0;i<6;i++) {
    const a=tau*i/6;
    tower.box(iron,.118*Math.cos(a),.97,.118*Math.sin(a),.019,.19,.019);
  }
  tower.box(iron,0,.31,.168,.073,.17,.026);
  tower.tube(red,0,1.13,0,.19,.018,.14);
  tower.tube(gold,0,1.22,0,.018,.012,.12);
  tower.finish();
  const vertices=[];
  for (let i=0;i<16;i++) {
    for (const j of [i,i+1]) vertices.push(1.17,.14*Math.cos(tau*j/16),.14*Math.sin(tau*j/16));
    vertices.push(0,0,0);
  }
  const cone=new T.BufferGeometry();
  cone.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  const ray=new T.Mesh(cone,new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:shared,
    vertexShader:`varying float d; void main(){
      d=position.x;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying float d; uniform float pulse; void main(){
      gl_FragColor=vec4(1.,.71,.25, (.29+pulse*.28)*max(0.,1.-d/1.17));
    }`,
  }));
  ray.position.y=.97;
  group.add(ray);
  return ray;
}

export function whale(shared) {
  const group=new T.Group();
  const skin=part(group,shared,true);
  // Cross-sections from the rounded head to the narrow tail stock.
  const rings=[[-1.24,-.13,.11],[-1.16,-.12,.22],[-.88,-.11,.32],
    [-.46,-.13,.37],[.02,-.15,.34],[.44,-.14,.22],[.81,-.08,.114],[1.1,.07,.065]];
  const count=24, blue=[.065,.34,.59];
  function point([x,y,r],i) {
    const a=tau*i/count;
    return [x,y+r*Math.sin(a),r*.93*Math.cos(a)];
  }
  for (let i=0;i<count;i++) {
    for (let j=0;j<rings.length-1;j++) {
      const p=rings[j],q=rings[j+1];
      const colour=i>=14 && i<22 ? [.47,.82,.91] : i===13 || i===22 ? iron : blue;
      skin.face(colour,point(p,i),point(q,i),point(q,i+1),point(p,i+1));
    }
    for (const edge of [rings[0],rings.at(-1)]) {
      skin.face(blue,point(edge,i),point(edge,i+1),[edge[0],edge[1],0]);
    }
  }
  for (const sign of [-1,1]) {
    const base=[-.54,-.15,.29*sign],hip=[-.18,-.09,.28*sign],tip=[.31,-.68,.71*sign];
    skin.face([.12,.57,.74],base,hip,tip);
    skin.face(blue,base,tip,[-.13,-.56,.57*sign]);
    const root=[1.04,.05,0],tail=[1.37,.26,.51*sign];
    skin.face(blue,root,[.92,.21,.43*sign],tail);
    skin.face([.11,.52,.73],root,tail,[1.23,.09,0]);
    skin.tube(light,-.94,-.13,.303*sign,.054,.054,.035,"z",14);
    skin.tube(black,-.95,-.13,.323*sign,.031,.031,.012,"z",14);
    for(let i=0;i<8;i++) {
      skin.tube([.61,1.38,1.55],-.49+i*.065,.04-.009*i,
        sign*(.316+.027*Math.sin(i*.43)),.009,.009,.012,"z",6);
    }
  }
  skin.finish();
  const lamp=beacon(group,shared);
  return {group,update(t) {
    group.rotation.set(.16+.046*Math.sin(t),.25+.21*Math.cos(.57*t),.034*Math.cos(t*.6));
    lamp.rotation.y=-.51*t;
  }};
}

// The clock's miniature stays red to match the text of the Frame.
function carriage(shared,engine) {
  const group=new T.Group(), unit=part(group,shared);
  const enamel=[.71,.108,.083];
  const end=engine ? .078 : .199;
  // A rolled roof over a band of lit windows. On the locomotive the
  // roof curves down towards a brass lamp over the front bogie.
  const sections=[[-.2,.203,.081],[end,.203,.081]];
  if (engine) sections.push([.146,.171,.079],[.212,.104,.056]);
  const profile=[[0,1],[.75,.97],[1,.79],[1,.34],[1,.24],[.95,0]];
  const colours=[iron,enamel,enamel,gold,enamel];
  for (const side of [-1,1]) {
    const at=([x,h,r],j)=>[x,.039+h*profile[j][1],side*r*profile[j][0]];
    for (let i=1;i<sections.length;i++) {
      const a=sections[i-1], b=sections[i];
      for (let j=0;j<colours.length;j++) {
        unit.face(colours[j],at(a,j),at(b,j),at(b,j+1),at(a,j+1));
      }
    }
    for (const section of [sections[0],sections.at(-1)]) {
      const [x]=section;
      for(let j=0;j<profile.length-1;j++) unit.face(enamel,[x,.039,0],at(section,j),at(section,j+1));
    }
    for (const x of engine ? [-.113,-.024] : [-.124,0,.124]) {
      unit.box(light,x,.159,side*.082,.067,.057,.008);
    }
    for (const x of [-.116,.116]) {
      unit.tube(iron,x,0,side*.083,.054,.054,.037,"z",8);
      unit.tube(gold,x,0,side*.104,.021,.021,.01,"z",6);
    }
  }
  unit.box(iron,0,.026,0,.4,.046,.15);
  if (engine) unit.box(light,.215,.097,0,.016,.039,.081);
  unit.finish();
  return group;
}

export function clock(shared) {
  const group=new T.Group(), dial=part(group,shared);
  dial.tube(gold,0,.4,0,.788,.736,.22,"z",64);
  dial.tube(iron,0,.4,.115,.69,.69,.02,"z",64);
  for (let i=0;i<60;i++) {
    const a=tau*i/60;
    const hour=i%5===0;
    dial.box(hour ? light : gold,.607*Math.cos(a),.4+.607*Math.sin(a),.136,
      hour ? .136 : .05,hour ? .033 : .015,.019,a);
  }
  dial.tube(red,0,.4,.2,.074,.074,.066,"z");
  dial.finish();
  function hand(length,width,z,tint) {
    const hand=part(group,shared);
    hand.box(tint,0,length/2-.055,0,width,length,.021);
    const mesh=hand.finish();
    mesh.position.set(0,.4,z);
    return mesh;
  }
  const minute=hand(.588,.039,.177,cream),hour=hand(.416,.062,.149,gold);
  const pendulum=part(group,shared);
  pendulum.box(gold,0,-.609,0,.042,1.218,.04);
  pendulum.tube(gold,0,-1.22,0,.165,.183,.077,"z");
  pendulum.tube(light,0,-1.22,.046,.088,.088,.027,"z");
  const bob=pendulum.finish();
  bob.position.set(0,.4,-.18);

  const track=new T.Group(),rail=part(track,shared);
  const radius=1.14;
  for(let i=0;i<96;i++) {
    const point=(u,r,y)=>[r*Math.sin(tau*u/96),y,r*Math.cos(tau*u/96)];
    for(const r of [radius-.081,radius+.081]) {
      rail.face(gold,point(i,r,0),point(i+1,r,0),point(i+1,r,-.032),point(i,r,-.032));
    }
    if (!(i%2)) rail.face([.29,.19,.11],point(i,radius-.14,-.023),point(i+.6,radius-.14,-.023),
      point(i+.6,radius+.14,-.023),point(i,radius+.14,-.023));
  }
  rail.finish();
  track.position.y=-.31;
  group.add(track);
  const cars=Array.from({length:4},(_,i)=>carriage(shared,i===0));
  track.add(...cars);
  return {group,update(t) {
    group.rotation.set(.245+.048*Math.sin(t*.35),-.16+.14*Math.sin(t*.29),0);
    minute.rotation.z=-.94-t*.29;
    hour.rotation.z=.98-t*.29/12;
    bob.rotation.z=.41*Math.cos(t*2.42);
    cars.forEach((car,i)=>{
      const a=.97+t*.41-i*.402;
      car.position.set(radius*Math.sin(a),.062,radius*Math.cos(a));
      car.rotation.y=a;
    });
  }};
}
