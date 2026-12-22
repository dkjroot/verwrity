import * as T from "./three.bundle.js";

// Flat-cut surfaces with a cool fill, sun reflection and a warm edge.
// Each mesh carries its own normals so the same craft can bank in flight.
function enamel(colour) {
  return new T.ShaderMaterial({
    uniforms:{paint:{value:new T.Vector3(...colour)}},side:T.DoubleSide,
    vertexShader:`
      varying vec3 v;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        v=p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 v;
      uniform vec3 paint;
      void main(){
        vec3 n=normalize(cross(dFdx(v),dFdy(v)));
        vec3 light=normalize(vec3(-.58,.87,.41));
        vec3 eye=normalize(-v);
        float rim=pow(1.-abs(dot(n,eye)),2.);
        vec3 spec=vec3(1.,.95,.83)*pow(max(0.,dot(n,normalize(eye+light))),32.);
        vec3 body=paint*(vec3(.17,.21,.38)+max(0.,dot(n,light))*.98);
        gl_FragColor=vec4(body+spec+rim*vec3(.36,.72,1.),1.);
      }`,
  });
}

const tau=2*Math.PI;
function faces(vertices) {
  const result=new T.BufferGeometry();
  result.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  return result;
}
// A solid cut from a closed outline, with a bevel leading to a raised ridge.
function jewel(outline,depth,centre=[0,0]) {
  const vertices=[];
  for (const side of [-1,1]) {
    const ridge=[...centre,depth*side];
    const ring=outline.map(([x,y])=>[x*.77+centre[0]*.23,y*.77+centre[1]*.23,depth*.64*side]);
    for (let i=0;i<outline.length;i++) {
      const j=(i+1)%outline.length;
      const a=[...outline[i],0], b=[...outline[j],0];
      vertices.push(...ridge,...ring[i],...ring[j],...ring[i],...a,...b,...b,...ring[i],...ring[j]);
    }
  }
  return faces(vertices);
}

function mesh(parent,geo,material,x=0,y=0,z=0,a=1,b=a,c=a) {
  const obj=new T.Mesh(geo,material);
  obj.position.set(x,y,z);
  obj.scale.set(a,b,c);
  parent.add(obj);
  return obj;
}

export function hangar(root,scene) {
  const orb=new T.IcosahedronGeometry(1,1);
  const fleet=new T.Group();
  scene.add(fleet);
  const paint=enamel([1,1,1]), brass=enamel([.86,.57,.29]), glass=enamel([.055,.39,.63]);
  const steel=enamel([.12,.18,.29]), snow=enamel([.82,.87,.95]), violet=enamel([.46,.35,.67]);
  const amber=new T.MeshBasicMaterial({color:0xffd381});
  const neon=new T.MeshBasicMaterial({color:0x86faff});
  const engine=new T.MeshBasicMaterial({color:0x2d8aff,transparent:true,opacity:.62,
    depthWrite:false,blending:T.AdditiveBlending});
  const colours=[[.89,.88,.84],[.83,.38,.22],[.12,.53,.78],[.86,.46,.58],[.11,.59,.44]];
  const option=()=>{ const group=new T.Group(); fleet.add(group); return group; };
  const craft=[option(),option(),option(),option()];
  const hats=[option(),option(),option(),option(),option()];
  const pets=[option(),option(),option(),option(),option()];
  const [swift,manta,bee,paper]=craft;
  const engineFlares=[];
  const ell=(group,mat,...params)=>mesh(group,orb,mat,...params);
  function thruster(group,x,y,z) {
    ell(group,steel,x,y,z,.21,.14,.14);
    ell(group,neon,x-.15,y,z,.1,.103,.103);
    engineFlares.push(ell(group,engine,x-.36,y,z,.33,.1,.1));
  }
  function wing(parent,outline,mat,z) {
    const blade=mesh(parent,jewel(outline,.07),mat,0,0,z);
    blade.rotation.x=Math.PI/2;
    return blade;
  }
  for (const k of [-1,1]) {
    wing(swift,[[.5,0],[-.65,1.24*k],[-.86,1.2*k],[-.56,.25*k]],paint,0);
    thruster(swift,-.64,0,k*.66);
    ell(swift,amber,-.74,0,1.18*k,.13,.038,.045);
    wing(manta,[[.85,0],[.24,.87*k],[-.65,1.46*k],[-.32,.45*k],[-.91,.22*k]],paint,0);
    thruster(manta,-.52,.01,k*.34);
    ell(manta,neon,.11,.061,k*.51,.32,.029,.049).rotation.y=-k*.85;
    ell(bee,glass,-.16,.23,k*.79,.49,.054,.69).rotation.x=-k*.42;
    ell(bee,steel,.42,.48,k*.22,.032,.23,.029).rotation.z=-.62;
    ell(bee,amber,.55,.68,k*.22,.082);
    wing(paper,[[1.49,0],[-.93,1.19*k],[-.61,.14*k]],paint,0);
    wing(paper,[[1.49,0],[-.61,.14*k],[-.86,0]],brass,0).rotation.x+=k*.91;
  }
  ell(swift,paint,.02,0,0,1.13,.26,.3);
  ell(swift,steel,-.36,.04,0,.5,.28,.29);
  ell(swift,glass,.27,.2,0,.47,.235,.245);
  mesh(swift,jewel([[-.29,.13],[-.93,.6],[-.77,.08]],.06,[-.66,.24]),brass);
  ell(manta,glass,.18,.06,0,.66,.27,.32);
  ell(bee,brass,0,0,0,.89,.49,.56);
  for (const x of [-.38,.03]) ell(bee,steel,x,0,0,.16,.51-x*x*.63,.57-x*x*.66);
  ell(bee,paint,.43,0,0,.53,.49,.54);
  ell(bee,glass,.67,.06,0,.36,.29,.51);
  thruster(bee,-.82,0,0);
  thruster(paper,-.69,-.08,0);

  // Hats and travelling companions have their own pivot and orbit.
  const [,top,wizard,cap,crown]=hats;
  ell(top,steel,0,0,0,.4,.055,.4);
  ell(top,steel,0,.22,0,.29,.32,.29);
  ell(top,brass,0,.12,0,.31,.07,.31);
  ell(top,steel,0,.46,0,.32,.066,.32);
  ell(wizard,violet,0,0,0,.46,.075,.46);
  mesh(wizard,jewel([[-.3,0],[-.26,.64],[-.49,.79],[-.06,.68],[.3,0]],.29,[0,.22]),violet);
  ell(wizard,amber,-.49,.78,0,.068);
  ell(cap,brass,0,0,0,.33,.21,.32);
  ell(cap,steel,0,.25,0,.024,.12,.024);
  const prop=ell(cap,neon,0,.36,0,.42,.023,.078);
  ell(crown,brass,0,.04,0,.41,.15,.41);
  for (let i=0;i<8;i++) {
    const a=i*tau/8, x=.32*Math.cos(a), z=.32*Math.sin(a);
    ell(crown,brass,x,.18,z,.08,.21,.08);
    ell(crown,amber,x,.38,z,.046);
  }
  // Each form inherits the previous one's markings and silhouette.
  const [,whale,rabbit,saucer,squid]=pets;
  const layers=pets.map(pet=>Array.from({length:3},()=>{
    const part=new T.Group();
    pet.add(part);
    return part;
  }));
  const [,fins,ears,discs,tendrils]=layers;
  ell(whale,glass,0,0,0,.37,.21,.23);
  ell(whale,snow,.05,-.09,0,.31,.14,.2);
  ell(rabbit,snow,0,0,0,.22,.24,.21);
  ell(rabbit,snow,-.21,-.06,0,.092);
  ell(saucer,brass,0,0,0,.36,.063,.35);
  ell(saucer,glass,0,.06,0,.21,.16,.21);
  ell(saucer,neon,0,-.055,0,.26,.031,.26);
  ell(squid,violet,0,0,0,.23,.32,.23);
  for (const k of [-1,1]) {
    ell(whale,glass,-.36,.05,k*.087,.16,.04,.1).rotation.y=k*.55;
    ell(rabbit,snow,-.05,.27,k*.1,.055,.21,.074).rotation.x=k*.26;
    for (const pet of [whale,rabbit,squid]) {
      ell(pet,steel,.138,.024,k*.184,.046,.025,.041);
      ell(pet,neon,.149,.032,k*.218,.021,.008,.009);
    }
    for (const x of [-.1,.015,.13]) ell(squid,violet,x,-.3,k*.113,.039,.2,.047);
    ell(fins[0],glass,-.09,-.05,k*.23,.17,.046,.14).rotation.y=k*.55;
    ell(fins[1],neon,-.14,-.08,k*.34,.19,.022,.071).rotation.y=k*.55;
    ell(fins[2],violet,-.2,0,k*.375,.32,.04,.096).rotation.y=k*.67;
    ell(ears[0],violet,-.007,.32,k*.142,.026,.136,.037).rotation.x=k*.26;
    ell(ears[1],glass,-.18,.088,k*.176,.21,.052,.1).rotation.z=-.65;
    ell(ears[2],neon,-.24,.024,k*.18,.19,.045,.07).rotation.z=-.29;
    ell(discs[0],amber,.08,.01,k*.32,.055);
    ell(discs[1],glass,-.08,.01,k*.392,.24,.042,.08);
    ell(discs[2],neon,-.13,.025,k*.456,.33,.014,.035);
    ell(tendrils[0],glass,-.02,.09,k*.204,.08,.129,.14).rotation.z=.33;
    ell(tendrils[1],violet,-.2,-.32,k*.14,.038,.306,.04).rotation.z=-.5;
    ell(tendrils[1],amber,-.342,-.58,k*.14,.059);
    ell(tendrils[2],neon,0,.13,k*.306,.051,.09,.08);
  }
  for (const part of [fins,ears,discs,tendrils]) {
    const halo=mesh(part[2],new T.RingGeometry(.196,.246,32),amber,0,part===ears ? .6 : .431,0);
    halo.rotation.x=1.01;
  }
  for (let i=0;i<5;i++) ell(fins[1],amber,-.23+i*.085,.18-.014*(i-2)**2,0,.022);

  // Bake rigid groups once, keeping animated parts and paint independent.
  // A crown with sixteen gems needs only two draw calls.
  function combine(group) {
    const batches=new Map();
    for (const child of group.children) {
      if (!child.isMesh || child===prop || child.material===engine || child.geometry.index) continue;
      if (!batches.has(child.material)) batches.set(child.material,[]);
      batches.get(child.material).push(child);
    }
    const vertex=new T.Vector3();
    for (const [material,parts] of batches) {
      if (parts.length<2) continue;
      const vertices=[];
      for (const part of parts) {
        part.updateMatrix();
        const attr=part.geometry.attributes.position;
        for (let i=0;i<attr.count;i++) {
          vertex.fromBufferAttribute(attr,i).applyMatrix4(part.matrix);
          vertices.push(vertex.x,vertex.y,vertex.z);
        }
        group.remove(part);
      }
      mesh(group,faces(vertices),material);
    }
  }
  for (const group of [...craft,...hats,...pets,...layers.flat()]) combine(group);

  const offset=new T.Vector3(), unbank=fleet.quaternion.clone();
  let active="";
  return (t,flight,overlay,compact,travel,bank,still,port)=>{
    fleet.visible=!!flight || overlay==="galaxy" || !!port;
    if (!fleet.visible) return;
    const {ship,paint:colour,hat,pet}=root.dataset;
    const stage=Number(root.dataset.petStage);
    const key=ship+colour+hat+pet+stage;
    if (active!==key) {
      active=key;
      paint.uniforms.paint.value.set(...colours[colour]);
      for (const [list,which] of [[craft,ship],[hats,hat],[pets,pet]]) {
        list.forEach((group,i)=>{group.visible=i===Number(which);});
      }
      hats[hat].position.set(.09,[.41,.31,.47,.03][ship],0);
      layers[pet].forEach((part,i)=>{ part.visible=i<stage; });
    }
    const time=still ? 0 : t;
    const companion=pets[pet];
    const fitted=overlay==="galaxy";
    companion.scale.setScalar((fitted ? 1.03 : 1.44)+stage*.21);
    companion.position.set(fitted ? -1.36 : -1.77,.73+.16*Math.sin(time*2.3),.29*Math.cos(time*1.4));
    companion.rotation.set(.17*Math.sin(time*2),.23*Math.cos(time*1.4),.12*Math.sin(time*2.3));
    prop.rotation.y=time*12;
    for (const flame of engineFlares) flame.scale.x=(flight ? .68 : .28)+.05*Math.sin(time*32);
    if (fitted) {
      fleet.scale.setScalar(compact ? Math.min(.36,innerWidth/innerHeight*.51) : .78);
      fleet.position.set(0,compact ? 0 : -.15+.07*Math.sin(time),0);
      fleet.rotation.set(.34+.14*Math.cos(time*.79),-.53+.37*Math.sin(time*.68),.12,"XYZ");
      return;
    }
    // Orbit the actual globe, banking across its near side and clearing
    // the far horizon. On a standalone stage, patrol beside the model.
    const {radius,free,solo,aspect,chain}=port;
    const a=time*.36-.38, c=Math.cos(a), s=Math.sin(a);
    const r=radius*(free ? .84 : 1);
    const size=compact ? Math.min(.113,aspect*.22) : Math.min(.188,aspect*.125);
    let x=1.21*s*r, y=(.33-.85*c+.14*s)*r, z=1.37*c*r;
    let yaw=a, roll=.23+.24*s;
    if (solo) {
      x=compact ? -aspect*1.12 : free ? .42*s : -.66*aspect+.123*s;
      y=compact ? .08*s : (chain ? -1.84 : free ? -1.31 : .92)+.06*Math.sin(a*2);
      z=.16*c;
      yaw=-.4+.34*s;
      roll=.06+.1*c;
    }
    const mix=flight ? Math.min(1,bank*3) : 0;
    fleet.scale.setScalar(size*(1-mix)+(.19+.22*bank)*mix);
    fleet.position.set(travel+x*(1-mix),y*(1-mix)-bank*.64,z*(1-mix)+(bank*4+.85)*mix);
    const tilt=flight ? Math.cos(flight.progress*Math.PI) : 0;
    const turn=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    fleet.rotation.set(.42+.18*Math.cos(time),turn*(1-mix)-.53*tilt*mix,roll*(1-mix)-.21*tilt*mix,"YXZ");
    if (pet!=="0" && !solo && mix<1) {
      // When the ship turns towards us, its wake points into the camera.
      // Let the companion rise above it, independent of the ship's bank.
      offset.set(-1.88*c-.45*s*s,companion.position.y+1.15*s*s,1.45*s+companion.position.z);
      offset.applyQuaternion(unbank.copy(fleet.quaternion).invert());
      companion.position.lerp(offset,1-mix);
    }
  };
}

// Align the jewels with their native keyboard targets at varying depths.
// No titles or saved text cross into Three.js.
export function hearts(root,scene,camera) {
  const group=new T.Group();
  scene.add(group);
  const outline=Array.from({length:32},(_,i)=>{
    const a=i*tau/32;
    return [Math.sin(a)**3,(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2)/16];
  });
  const cut=jewel(outline,.52);
  const ruby=enamel([1,.15,.38]), rose=enamel([1,.51,.63]);
  const gems=Array.from({length:7},()=>mesh(group,cut,rose));
  const orbit=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0xffb8da,transparent:true,opacity:.64,depthWrite:false,
  }));
  const points=new T.Float32BufferAttribute(new Float32Array(7*3),3);
  orbit.geometry.setAttribute("position",points);
  orbit.frustumCulled=false;
  group.add(orbit);
  const rim=mesh(group,new T.RingGeometry(1.26,1.28,96),new T.MeshBasicMaterial({
    color:0xffca91,transparent:true,opacity:.84,side:T.DoubleSide,
  }));
  return (t,overlay,w,h,still)=>{
    group.visible=overlay==="hearts";
    if (!group.visible) return;
    const slots=root.querySelectorAll("[data-heart-star]");
    rim.visible=false;
    gems.forEach((gem,i)=>{
      const node=slots[i];
      gem.visible=!!node;
      if (!node) return;
      const r=node.getBoundingClientRect();
      const chosen=node.getAttribute("aria-current")==="true";
      const phase=i*1.41+(still ? 0 : t);
      const y=r.top+r.height*(.39+.07*Math.sin(phase));
      const x=r.left+r.width*.5;
      const depth=chosen ? 3 : 5+.35*Math.sin(phase);
      const pixel=2*depth*Math.tan(camera.fov*Math.PI/360)/h;
      gem.position.set((x-w/2)*pixel,(h/2-y)*pixel,camera.position.z-depth);
      gem.scale.setScalar(Math.min(r.width,r.height)*pixel*(chosen ? .31 : .21));
      gem.rotation.set(.12,.53*Math.sin(phase),.1*Math.cos(phase));
      gem.material=chosen ? ruby : rose;
      points.setXYZ(i,gem.position.x,gem.position.y,gem.position.z);
      if (chosen) {
        rim.visible=true;
        rim.position.copy(gem.position);
        rim.scale.copy(gem.scale);
        rim.rotation.y=.38*Math.sin(phase);
      }
    });
    points.needsUpdate=true;
    orbit.geometry.setDrawRange(0,slots.length);
  };
}
