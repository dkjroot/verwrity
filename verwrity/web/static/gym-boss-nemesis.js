import * as T from "./three.bundle.js";

const tau=Math.PI*2;
const red=[.64,.19,.14], gold=[1.05,.71,.32], jade=[.11,.43,.44], ice=[.26,.55,.77];
const ink=[.043,.063,.12], violet=[.38,.28,.56], pearl=[.88,.82,.69];
const ember=[1.8,.89,.31];

// Surface of revolution with the axis on Y. The profile is a list of
// [height,radius] pairs, bottom to top. Six sides give a pencil its facets.
function lathe(profile,sides=32) {
  const positions=[],indices=[];
  for (const [y,r] of profile) for (let i=0;i<sides;i++) {
    const angle=tau*i/sides;
    const a=positions.length/3,b=i===sides-1 ? a-sides+1 : a+1;
    positions.push(r*Math.sin(angle),y,r*Math.cos(angle));
    if (a>=sides) indices.push(a-sides,b-sides,a,b-sides,b,a);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function nemesis(mode,gem) {
  const body=new T.Group();
  const globe=new T.SphereGeometry(1,16,10);
  const crystal=new T.IcosahedronGeometry(1,0);
  const halo=new T.RingGeometry(.94,1,72);
  const materials=new Map();
  function part(parent,geometry,colour,x,y,z,r,h=r,d=r) {
    if (!materials.has(colour)) {
      const material=gem(colour);
      material.side=T.DoubleSide;
      materials.set(colour,material);
    }
    const mesh=new T.Mesh(geometry,materials.get(colour));
    mesh.position.set(x,y,z);
    mesh.scale.set(r,h,d);
    parent.add(mesh);
    return mesh;
  }
  function group(parent=body) {
    const node=new T.Group();
    parent.add(node);
    return node;
  }
  function lens(parent,x,y,z,r) {
    const node=group(parent);
    node.position.set(x,y,z);
    part(node,globe,ink,0,0,0,r,r*.62,r*.38);
    part(node,halo,ice,0,0,r*.33,r*.67,r*.51);
    part(node,crystal,ember,0,0,r*.4,r*.084,r*.49,r*.078);
    return node;
  }
  function critic() {
    const pencil=group();
    part(pencil,lathe([[-.35,.16],[.77,.16]],6),red,0,0,0,1);
    part(pencil,lathe([[-.69,.044],[-.35,.16]],6),pearl,0,0,0,1);
    part(pencil,lathe([[-.81,0],[-.69,.044]],6),ink,0,0,0,1);
    part(pencil,lathe([[.69,.17],[.8,.17]],16),gold,0,0,0,1);
    part(pencil,lathe([[.8,.15],[.96,.15],[.99,0]],12),ink,0,0,0,1);
    part(pencil,crystal,ember,0,.21,.14,.026,.35,.042);
    const orbit=part(body,halo,red,0,0,0,.8,.66,.8);
    const pilot=part(body,crystal,ice,0,0,0,.093);
    return (t,s)=>{
      const a=.42+s.progress*4.85;
      const b=s.chase*4.85;
      pilot.position.set(.79*Math.sin(a),.65*Math.cos(a),.11);
      pilot.rotation.set(t,t*1.3,t*2);
      pencil.position.set(.79*Math.sin(b),.65*Math.cos(b),.16);
      pencil.rotation.z=.65-b+Math.sin(t*6)*.13;
      pencil.rotation.y=.26*Math.sin(t*2);
      orbit.rotation.x=.12*Math.cos(t);
    };
  }
  function hourglass() {
    const glass=group();
    const sand=[];
    for (const side of [-1,1]) {
      part(glass,globe,gold,0,side*.93,0,.76,.092);
      const half=part(glass,lathe([[0,.038],[.81,.59],[.81,0]]),side>0 ? ice : violet,0,0,0,1);
      if (side<0) half.rotation.z=Math.PI;
      sand.push(half);
      part(glass,globe,pearl,side*.63,0,0,.045,.95);
    }
    const grains=Array.from({length:20},()=>part(glass,crystal,gold,0,0,0,.028));
    const seals=Array.from({length:3},(_,i)=>part(glass,crystal,red,.3*(i-1),.94,.69,.088));
    return (t,s)=>{
      glass.rotation.set(.14,.28*Math.cos(t),Math.sin(t*1.3)*.1);
      sand[1].scale.setScalar(.15+.85*s.sand);
      sand[0].scale.y=.12+.88*(1-s.sand);
      sand[0].position.y=-.81*(1-sand[0].scale.y);
      grains.forEach((grain,i)=>{
        const k=(i*.618+t*1.34)%1;
        grain.position.set(Math.sin(i*5.3)*.065,-k*.84,.08);
      });
      seals.forEach((seal,i)=>{seal.visible=i>=s.phase;});
    };
  }
  function hydra() {
    const skull=lathe([[-.31,0],[-.16,.29],[.09,.26],[.39,.115],[.44,0]],8);
    skull.rotateX(Math.PI/2);
    const plate=lathe([[-.11,.064],[.034,.134],[.052,.128],[.09,.063]],8);
    const wyrms=[-1,0,1].map((side,i)=>{
      const neck=group(),head=group(neck),tint=[jade,ice,violet][i];
      // A stack of overlapping armour plates in a single batch.
      const scales=new T.InstancedMesh(plate,gem(tint),15);
      scales.frustumCulled=false;
      neck.add(scales);
      const matrix=new T.Matrix4();
      part(head,skull,tint,0,0,0,1.14,.71,1.22);
      for(const sign of [-1,1]) {
        const slit=part(head,crystal,ember,sign*.154,.045,.375,.125,.024,.038);
        slit.rotation.set(0,sign*.66,sign*.38);
        part(head,crystal,gold,sign*.204,.208,-.12,.051,.27,.084).rotation.set(-.64,0,-sign*.52);
        part(head,crystal,ink,sign*.16,-.093,.14,.146,.062,.27).rotation.y=-sign*.6;
      }
      return (t,visible)=>{
        neck.visible=visible;
        const x=side*.78+Math.sin(t*1.73+i*2)*.084;
        const y=side ? .48 : .84;
        head.position.set(x,y,.12);
        head.rotation.set(.23,side*.58+Math.sin(t+i)*.28,side*.13);
        if (!visible) return;
        for (let j=0;j<scales.count;j++) {
          const k=j/scales.count;
          const r=1.16-.39*k;
          matrix.makeScale(r,1,r).setPosition(x*k+.135*Math.sin(k*6.28+t*2+i)*Math.sin(k*Math.PI),
            -.86+k*(y+.86),.14*Math.cos(t+k*5+i));
          scales.setMatrixAt(j,matrix);
        }
        scales.instanceMatrix.needsUpdate=true;
      };
    });
    part(body,crystal,ink,0,-.79,0,.55,.36,.35);
    part(body,crystal,gold,0,-.8,.31,.094,.17,.11);
    return (t,s)=>wyrms.forEach((draw,i)=>draw(t,s.intact[i]));
  }
  function eater() {
    // Two counter-rotating rows of cutting vanes draw each shard in.
    const jaws=[-1,1].map(side=>{
      const jaw=group();
      part(jaw,halo,side<0 ? red : gold,0,0,0,1);
      for (let i=0;i<8;i++) {
        const a=tau*i/8;
        const blade=part(jaw,crystal,side<0 ? violet : ice,.74*Math.sin(a),.74*Math.cos(a),0,.21,.5,.13);
        blade.rotation.set(.26*side,0,-a+side*.53);
      }
      return jaw;
    });
    part(body,globe,ink,0,0,-.24,.68,.68,.31);
    part(body,halo,ember,0,0,.02,.33);
    const morsels=Array.from({length:3},()=>part(body,crystal,gold,0,0,0,.096));
    return (t,s)=>{
      jaws.forEach((jaw,i)=>{
        jaw.rotation.z=t*(i ? -.31 : .28);
        jaw.scale.setScalar(i ? .83+.06*Math.sin(t*4) : 1);
      });
      morsels.forEach((item,i)=>{
        item.visible=i>=s.phase;
        const k=(t*.34+i/3)%1, a=t*2+i*2.1;
        item.position.set((1-k)*1.2*Math.cos(a),(1-k)*1.2*Math.sin(a),.24);
        item.scale.setScalar(.121*Math.sin(k*Math.PI));
        item.rotation.set(t,2*t,i);
      });
    };
  }
  function deity() {
    const sun=part(body,globe,gold,0,.15,0,.46);
    const iris=lens(body,0,.17,.41,.36);
    const wings=[];
    for (const side of [-1,1]) for(let i=0;i<3;i++) {
      const wing=group();
      wing.position.set(side*.22,.12,0);
      part(wing,crystal,pearl,side*.53,0,0,.61,.131,.101);
      wings.push(wing);
    }
    const ring=part(body,halo,gold,0,.17,-.04,.78);
    for (let i=-2;i<=2;i++) part(body,crystal,ice,i*.149,-.53,0,.064,.55-Math.abs(i)*.14);
    return (t,s)=>{
      sun.rotation.y=t;
      iris.position.x=.061*Math.sin(t*2);
      iris.scale.y=.78+.22*Math.sin(t*2);
      ring.rotation.y=.6*Math.sin(t);
      wings.forEach((wing,i)=>{
        wing.visible=i>=s.phase;
        wing.rotation.z=(i<3?-1:1)*(.53*(i%3-1)+.15*Math.sin(t*3));
      });
    };
  }
  function hole() {
    const core=part(body,globe,ink,0,0,0,.73);
    const rings=Array.from({length:5},(_,i)=>part(body,halo,i%2 ? violet : ice,0,0,0,.84+.083*i));
    const stones=Array.from({length:10},()=>part(body,crystal,gold,0,0,0,.119));
    return (t,s)=>{
      core.scale.setScalar(.73-.62*s.progress);
      rings.forEach((ring,i)=>{
        ring.rotation.set(Math.sin(t+i*.65)*.63,.62*Math.cos(t*.8+i*.75),i);
        ring.scale.setScalar((.84+.083*i)*(1-s.progress*.65));
      });
      stones.forEach((stone,i)=>{
        const angle=t*.22+i*tau/10;
        stone.visible=i<s.phase;
        stone.position.set(Math.sin(angle),Math.cos(angle),.28);
        stone.rotation.set(t,i,t*2);
      });
    };
  }
  function mirror() {
    const frame=group();
    part(frame,halo,gold,0,0,-.08,.91,1.13);
    const panes=Array.from({length:16},(_,i)=>part(frame,crystal,i%2 ? ice : pearl,0,0,0,.158,.47,.085));
    const pupil=lens(body,0,0,.26,.45);
    return (t,s)=>{
      frame.rotation.y=.32*Math.sin(t);
      frame.rotation.z=s.progress*.28;
      pupil.rotation.z=-.65*s.progress;
      panes.forEach((pane,i)=>{
        const a=tau*i/16;
        const jitter=s.progress*Math.sin(i*26+t*2);
        pane.position.set(Math.sin(a)*.52+jitter*.24,Math.cos(a)*.69,jitter*.37);
        pane.rotation.set(jitter*.5,0,-a+jitter*.64);
      });
    };
  }
  const draw=[critic,hourglass,hydra,eater,deity,hole,mirror][mode-56]();
  return {body,update(t,state,burst){
    body.visible=burst<1;
    body.rotation.z=burst*burst*tau;
    body.scale.setScalar(1-burst);
    draw(t,state);
  }};
}
