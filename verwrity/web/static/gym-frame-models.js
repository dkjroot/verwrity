import * as T from "./three.bundle.js";

// Each independently moving part is a single mesh. Bake all the little
// details into coloured facets so the renderer doesn't draw each window,
// stripe, hour mark or rail sleeper separately.
const tau=Math.PI*2;
const gold=[.98,.51,.12], light=[1.7,1.16,.46], iron=[.08,.12,.23];
const cream=[.88,.89,.91], red=[.93,.12,.095], black=[.021,.025,.06];
const glass=[.12,.56,.62], leaf=[.16,.84,.52], timber=[.34,.2,.13];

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

// Single-batch orbital glass conservatory overgrown with luminous vines.
export function conservatory(shared) {
  const group=new T.Group(), dome=part(group,shared);
  dome.tube(iron,0,-.48,0,1.08,1.02,.14,"y",24);
  dome.tube(gold,0,-.39,0,1.01,.99,.045,"y",24);
  const sides=12, tiers=6;
  const ringPoint=(tier,i,inset=1)=>{
    const v=tier/tiers;
    const r=(v<.34 ? .94 : .94*Math.cos((v-.34)/.66*Math.PI*.48))*inset;
    const y=-.36+v*1.18;
    const a=tau*i/sides;
    return [r*Math.cos(a),y,r*Math.sin(a)];
  };
  for (let tier=0;tier<tiers;tier++) {
    for (let i=0;i<sides;i++) {
      const a=ringPoint(tier,i), b=ringPoint(tier,i+1);
      const c=ringPoint(tier+1,i+1), d=ringPoint(tier+1,i);
      const pane=(tier+i)%3===0 ? [.18,.68,.72] : glass;
      dome.face(pane,a,b,c,d);
      const r1=ringPoint(tier,i,1.025), r2=ringPoint(tier+1,i,1.025);
      const r3=ringPoint(tier+1,i+.09,1.025), r4=ringPoint(tier,i+.09,1.025);
      dome.face(tier===2 ? gold : iron,r1,r4,r3,r2);
    }
  }
  dome.tube(gold,0,.86,0,.22,.19,.12,"y",12);
  dome.tube(light,0,.97,0,.12,.12,.18,"y",12);
  dome.tube(iron,0,1.11,0,.21,.02,.14,"y",12);
  dome.box(gold,0,-.06,.96,.34,.58,.06);
  dome.box(light,0,-.06,.98,.24,.48,.04);
  // Curving bioluminescent vines pressing against the inside of the glass.
  for (let v=0;v<7;v++) {
    const start=v*tau/7;
    for (let s=0;s<9;s++) {
      const u=s/9, u2=(s+1)/9;
      const a1=start+u*1.7, a2=start+u2*1.7;
      const r1=.22+.58*Math.sin(u*Math.PI*.82), r2=.22+.58*Math.sin(u2*Math.PI*.82);
      const y1=-.34+u*.98, y2=-.34+u2*.98;
      dome.face(s%3===2 ? [1.22,1.42,.58] : leaf,
        [r1*Math.cos(a1),y1,r1*Math.sin(a1)],
        [r1*Math.cos(a1+.11),y1,r1*Math.sin(a1+.11)],
        [r2*Math.cos(a2+.09),y2,r2*Math.sin(a2+.09)],
        [r2*Math.cos(a2),y2,r2*Math.sin(a2)]);
    }
  }
  dome.finish();
  const flora=part(group,shared);
  flora.tube([.58,1.35,.88],0,.12,0,.18,.04,.68,"y",10);
  flora.tube(light,0,.48,0,.09,.09,.12,"y",10);
  const core=flora.finish();
  return {group,update(t){
    group.rotation.set(.2+.04*Math.sin(t*.42),t*.14,.03*Math.cos(t*.5));
    core.rotation.y=-t*.35;
    core.position.y=.04*Math.sin(t*1.6);
  }};
}

// Single-batch elevated railway signal box at a starlit junction.
export function signal(shared) {
  const group=new T.Group(), model=part(group,shared);
  // Crossing star-rails below the stilts.
  for (const angle of [-.46,.46]) {
    const c=Math.cos(angle), s=Math.sin(angle);
    const pt=(u,w,y)=>[u*c-w*s,y,u*s+w*c];
    for (const railOffset of [-.11,.11]) {
      model.face(cream,pt(-1.35,railOffset-.018,-.62),pt(1.35,railOffset-.018,-.62),
        pt(1.35,railOffset+.018,-.62),pt(-1.35,railOffset+.018,-.62));
    }
    for (let i=-7;i<=7;i++) {
      const u=i*.175;
      model.face(timber,pt(u-.03,-.18,-.635),pt(u+.03,-.18,-.635),
        pt(u+.03,.18,-.635),pt(u-.03,.18,-.635));
    }
  }
  // Iron stilts & cross-braces supporting the cabin.
  for (const x of [-.38,.38]) for (const z of [-.26,.26]) {
    model.box(iron,x,-.24,z,.055,.74,.055);
  }
  model.box(iron,0,-.24,.26,.78,.035,.035,.64);
  model.box(iron,0,-.24,-.26,.78,.035,.035,-.64);
  // Brick & timber cabin with lit wrap-around windows and pulled levers.
  model.box([.52,.19,.14],0,.22,0,.92,.26,.62);
  model.box(gold,0,.36,0,.96,.04,.66);
  model.box(timber,0,.56,0,.88,.36,.58);
  for (const side of [-1,1]) {
    for (const wx of [-.26,0,.26]) model.box(light,wx,.57,side*.295,.2,.22,.02);
    model.box(light,side*.445,.57,0,.02,.22,.38);
  }
  // Pitched slate roof and chimney.
  const ridge=[0,.98,0];
  const corners=[[-.52,.73,-.36],[.52,.73,-.36],[.52,.73,.36],[-.52,.73,.36]];
  for (let i=0;i<4;i++) model.face(iron,ridge,corners[i],corners[(i+1)%4]);
  model.box([.52,.19,.14],-.28,.96,-.14,.11,.26,.11);
  // Tall semaphore post beside the junction.
  model.box(cream,.78,.12,.22,.055,1.48,.055);
  model.tube([.32,1.5,.88],.78,.72,.26,.055,.055,.04,"z",12);
  model.finish();

  const armBuilder=part(group,shared);
  armBuilder.box(red,.22,0,0,.48,.085,.028);
  armBuilder.box(cream,.31,0,.005,.07,.086,.03);
  armBuilder.tube(light,0,0,.02,.048,.048,.04,"z",10);
  const arm=armBuilder.finish();
  arm.position.set(.78,.72,.25);
  return {group,update(t){
    group.rotation.set(.21+.035*Math.sin(t*.38),-.32+.18*Math.sin(t*.31),0);
    arm.rotation.z=-.38+.28*Math.sin(t*1.15);
  }};
}
