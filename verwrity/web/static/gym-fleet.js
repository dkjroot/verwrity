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
  const orb=new T.IcosahedronGeometry(1,2);
  const fleet=new T.Group();
  scene.add(fleet);
  const paint=enamel([1,1,1]), brass=enamel([1,.58,.14]), glass=enamel([.035,.64,.93]);
  const steel=enamel([.18,.22,.38]), snow=enamel([.95,.98,1]), violet=enamel([.7,.28,.93]);
  const amber=new T.MeshBasicMaterial({color:0xffd381});
  const neon=new T.MeshBasicMaterial({color:0x86faff});
  const engine=new T.MeshBasicMaterial({color:0x2d8aff,transparent:true,opacity:.62,
    depthWrite:false,blending:T.AdditiveBlending});
  const colours=[[.95,.93,.86],[1,.32,.12],[.035,.68,.98],[1,.38,.59],[.08,.89,.51]];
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
  const [,whale,rabbit,saucer,squid]=pets;
  ell(whale,glass,0,0,0,.37,.21,.23);
  ell(whale,snow,.05,-.09,0,.31,.14,.2);
  ell(rabbit,snow,0,0,0,.22,.24,.21);
  ell(saucer,brass,0,0,0,.36,.063,.35);
  ell(saucer,glass,0,.06,0,.21,.16,.21);
  ell(saucer,neon,0,-.055,0,.26,.031,.26);
  ell(squid,violet,0,0,0,.23,.32,.23);
  for (const k of [-1,1]) {
    ell(whale,glass,-.36,.05,k*.087,.16,.04,.1).rotation.y=k*.55;
    ell(rabbit,snow,-.05,.27,k*.1,.055,.21,.074).rotation.x=k*.26;
    for (const pet of [whale,rabbit,squid]) ell(pet,steel,.134,.024,k*.168,.047);
    for (const x of [-.1,.015,.13]) ell(squid,violet,x,-.3,k*.113,.039,.2,.047);
  }
  return (t,flight,overlay,compact,travel,bank,still)=>{
    fleet.visible=!!flight || overlay==="galaxy";
    if (!fleet.visible) return;
    const {ship,paint:colour,hat,pet}=root.dataset;
    paint.uniforms.paint.value.set(...colours[colour]);
    for (const [list,which] of [[craft,ship],[hats,hat],[pets,pet]]) {
      list.forEach((group,i)=>{group.visible=i===Number(which);});
    }
    hats[hat].position.set(.09,[.41,.31,.47,.03][ship],0);
    const time=still ? 0 : t;
    pets[pet].position.set(-1.32,.55+.11*Math.sin(time*2),.4*Math.cos(time));
    prop.rotation.y=time*12;
    for (const flame of engineFlares) flame.scale.x=(flight ? .68 : .28)+.05*Math.sin(time*32);
    if (flight) {
      fleet.scale.setScalar(.34*bank);
      fleet.position.set(travel,-bank*.64,bank*4+.22);
      fleet.rotation.set(.47,-.53*Math.cos(flight.progress*Math.PI),-.21*Math.cos(flight.progress*Math.PI));
    } else {
      fleet.scale.setScalar(compact ? Math.min(.36,innerWidth/innerHeight*.51) : .84);
      fleet.position.set(0,compact ? 0 : -.15+.07*Math.sin(time),0);
      fleet.rotation.set(.34+.14*Math.cos(time*.79),-.53+.37*Math.sin(time*.68),.12);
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
