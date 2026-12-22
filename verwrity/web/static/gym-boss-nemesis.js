import * as T from "./three.bundle.js";

const tau=Math.PI*2;
const red=[1,.07,.12], gold=[1,.63,.14], jade=[.12,.85,.56], ice=[.32,.89,1];
const ink=[.018,.014,.056], violet=[.71,.25,1], pearl=[.94,.86,.65];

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
  function eye(parent,x,y,z,r) {
    const node=group(parent);
    node.position.set(x,y,z);
    part(node,globe,pearl,0,0,0,r,r*.67,r*.48);
    part(node,globe,ink,0,0,r*.4,r*.38,r*.53,r*.2);
    part(node,globe,ice,-r*.11,r*.24,r*.59,r*.087);
    return node;
  }
  function critic() {
    const pencil=group();
    part(pencil,lathe([[-.35,.16],[.77,.16]],6),red,0,0,0,1);
    part(pencil,lathe([[-.69,.044],[-.35,.16]],6),pearl,0,0,0,1);
    part(pencil,lathe([[-.81,0],[-.69,.044]],6),ink,0,0,0,1);
    part(pencil,lathe([[.69,.17],[.8,.17]],16),gold,0,0,0,1);
    part(pencil,globe,[1,.34,.58],0,.8,0,.157,.195);
    for (const side of [-1,1]) eye(pencil,side*.085,.22,.148,.096).rotation.z=side*.45;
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
    const wyrms=[-1,0,1].map((side,i)=>{
      const neck=group(),head=group(neck),tint=[jade,ice,violet][i];
      // One batch for the fifteen equally sized scales of each neck.
      const scales=new T.InstancedMesh(new T.SphereGeometry(.129,10,7),gem(tint),15);
      scales.frustumCulled=false;
      neck.add(scales);
      const matrix=new T.Matrix4();
      part(head,globe,tint,0,0,0,.315,.244,.35);
      for(const sign of [-1,1]) {
        eye(head,sign*.138,.055,.287,.116).rotation.z=sign*.42;
        part(head,crystal,gold,sign*.2,.229,0,.063,.18).rotation.z=-sign*.46;
        part(head,crystal,pearl,sign*.128,-.178,.241,.046,.116);
      }
      return (t,visible)=>{
        neck.visible=visible;
        const x=side*.78+Math.sin(t*1.73+i*2)*.084;
        const y=side ? .48 : .84;
        head.position.set(x,y,.12);
        head.rotation.y=Math.sin(t+i)*.34;
        if (!visible) return;
        for (let j=0;j<scales.count;j++) {
          const k=j/scales.count;
          scales.setMatrixAt(j,matrix.makeTranslation(x*k+.135*Math.sin(k*6.28+t*2+i)*Math.sin(k*Math.PI),
            -.86+k*(y+.86),.14*Math.cos(t+k*5+i)));
        }
        scales.instanceMatrix.needsUpdate=true;
      };
    });
    part(body,globe,jade,0,-.82,0,.45,.26);
    return (t,s)=>wyrms.forEach((draw,i)=>draw(t,s.intact[i]));
  }
  function eater() {
    const jaws=[-1,1].map(side=>{
      const jaw=group();
      part(jaw,globe,red,0,side*.26,0,.78,.36,.59);
      for (let i=-3;i<=3;i++) {
        part(jaw,crystal,pearl,i*.19,-side*(.055-.016*i*i),.31,.1,.208);
      }
      if (side>0) for (const dir of [-1,1]) eye(jaw,dir*.32,.45,.445,.228).rotation.z=dir*.42;
      return jaw;
    });
    const morsels=Array.from({length:3},()=>part(body,crystal,gold,0,0,0,.096));
    return (t,s)=>{
      jaws[0].position.y=-.22-.088*Math.sin(t*6);
      jaws[1].position.y=.22+.068*Math.sin(t*6);
      morsels.forEach((item,i)=>{
        item.visible=i>=s.phase;
        item.position.set(.92*Math.cos(t+i*2.1),.052*Math.sin(t*2),.6*Math.sin(t+i*2.1));
        item.rotation.set(t,2*t,i);
      });
    };
  }
  function deity() {
    const sun=part(body,globe,gold,0,.15,0,.46);
    const iris=eye(body,0,.17,.41,.36);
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
    const pupil=eye(body,0,0,.26,.45);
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
