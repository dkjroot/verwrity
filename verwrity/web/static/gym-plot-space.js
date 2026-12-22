import * as T from "./three.bundle.js";
import { starlight } from "./gym-starlight.js";
import { plotVisuals } from "./gym-plot.js";

const tau=Math.PI*2;
const {sin,cos}=Math;
const gold=[1.16,.79,.38], ice=[.38,.82,1.1], coral=[1.05,.46,.54], emerald=[.22,.86,.64];
const violet=[.66,.46,.98], silver=[.52,.65,.8], ink=[.035,.066,.13], white=[1.38,1.35,1.18];
const palette=[coral,ice,emerald,gold,violet];

// Shared instanced pool for the standalone Plot worlds. Only structural
// indices, counts and tree topology cross this boundary — never prose.
function pool() {
  const body=new T.Group(), item=new T.Object3D(), colour=new T.Color();
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 n,eye,tint;
      void main(){
        mat4 model=modelViewMatrix*instanceMatrix;
        n=transpose(inverse(mat3(model)))*normal;
        vec4 p=model*vec4(position,1.);
        eye=-p.xyz;
        tint=instanceColor;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n,eye,tint;
      ${starlight}
      void main(){ gl_FragColor=vec4(starlight(tint,n,eye),1.); }`,
  });
  function shape(geometry,capacity) {
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.frustumCulled=false;
    body.add(mesh);
    return (x,y,z,tint,w,h=w,d=w,roll=0,pitch=0,yaw=0)=>{
      if (Math.min(w,h,d)<.0001 || mesh.count===capacity) return;
      item.position.set(x,y,z);
      item.scale.set(w,h,d);
      item.rotation.set(pitch,yaw,roll,"ZYX");
      item.updateMatrix();
      mesh.setMatrixAt(mesh.count,item.matrix);
      mesh.setColorAt(mesh.count++,colour.setRGB(...tint));
    };
  }
  const gem=shape(new T.IcosahedronGeometry(1,0),420);
  const ball=shape(new T.IcosahedronGeometry(1,2),120);
  const ring=shape(new T.RingGeometry(.935,1,72),32);
  const meshes=body.children.slice();
  return {
    body,gem,ball,ring,
    begin(){ for (const m of meshes) m.count=0; },
    end(){
      for (const m of meshes) {
        m.visible=m.count>0;
        if (m.visible) m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
      }
    },
  };
}

// Mode 12 · Borrowed Eyes: rotating three-lens prism around an event core.
function prism({gem,ball,ring},{t,angle,lit,length}) {
  const glow=1-Math.exp(-length/24);
  ball(0,0,0,white,.18+.05*glow);
  ring(0,0,-.08,silver,1.24,1.24,1,t*.12,1.18);
  for (let i=0;i<3;i++) {
    const a=i*tau/3-angle+Math.PI/2;
    const x=1.02*cos(a), z=.64*sin(a), y=.16*cos(a+t*.5);
    const active=sin(a)>.45;
    const tint=palette[i];
    const scale=active ? .48+.05*glow : .32;
    ring(x,y,z,lit[i] || active ? tint : silver,scale,scale,1,0,.35*(1-sin(a)),-a+Math.PI/2);
    ball(x,y,z,lit[i] ? tint : ink,scale*.82,scale*.82,.08,0,0,-a+Math.PI/2);
    gem(x,y,z+.06,lit[i] ? white : tint,scale*.28,scale*.44,.07,t*.4+i);
    if (active || lit[i]) {
      for (let j=1;j<=7;j++) {
        const u=j/8;
        gem(x*u,y*u,z*u+.08*sin(u*Math.PI),tint,.038+.024*glow*(1-u));
      }
    }
  }
}

// Mode 13 · Five Sentences: five concentric astrolabe rings unlocking in order.
function astrolabe({gem,ball,ring},{t,revealed,lit,stage}) {
  const allLit=lit.length===5 && lit.every(Boolean);
  ball(0,0,0,allLit ? white : gold,allLit ? .23+.03*sin(t*3) : .13);
  for (let i=0;i<5;i++) {
    const open=i<revealed;
    const done=!!lit[i];
    const r=.38+i*.22;
    const tint=done ? palette[i] : open ? gold : ink;
    const spin=open ? t*(.28-i*.038)*(i%2 ? -1 : 1) : 0;
    const tilt=open ? .32+.28*sin(t*.45+i*1.1) : 1.42;
    ring(0,0,0,tint,r,r,1,spin,tilt,i*.42);
    const count=open ? 4+i : 2;
    for (let j=0;j<count;j++) {
      const a=spin+j*tau/count;
      const x=r*cos(a), y=r*sin(a)*cos(tilt), z=r*sin(a)*sin(tilt);
      gem(x,y,z,done ? white : tint,done ? .068 : .038,done ? .095 : .042,.045,a);
    }
    if (Math.round(stage)===i && open) {
      ring(0,0,.04,ice,r+.045,r+.045,1,-spin,tilt,i*.42);
    }
  }
}

// Mode 15 · The Butterfly Effect: faceted butterfly wings + 10-step cascade arc.
function butterflyModel({gem,ball,ring},{t,stage,lit,target}) {
  const beat=.38+.24*sin(t*3.1);
  const power=lit.filter(Boolean).length/10;
  for (let k=0;k<5;k++) {
    gem(-.46,.28-k*.15,.1,gold,.045,.11,.055);
  }
  for (const side of [-1,1]) {
    const flap=side*beat;
    for (let feather=0;feather<5;feather++) {
      const u=feather/4;
      const span=.52+.36*(1-u*.55);
      const lift=.46-u*.58;
      const wx=-.46+side*span*cos(flap*.7), wz=.1+Math.abs(side*span)*sin(Math.abs(flap));
      const tint=lit[feather*2+(side>0 ? 1 : 0)] ? palette[feather] : silver;
      gem(wx*.5-.23,lift*.6+.12,wz*.5,tint,span*.48,.135,.04,side*(.42-u*.38),0,flap);
    }
  }
  // Ten-step domino cascade arcing towards the outcome star.
  for (let i=0;i<10;i++) {
    const u=i/9;
    const x=-.95+u*2.05;
    const y=-.78+.48*sin(u*Math.PI*1.15);
    const z=.22*cos(u*Math.PI);
    const tipped=lit[i] || i<stage-.15;
    const active=Math.abs(stage-i)<.55;
    const tilt=tipped ? -.68 : active ? -.24*sin(t*4) : 0;
    const tint=lit[i] ? palette[i%5] : active ? gold : silver;
    gem(x,y,z,tint,.048,.19,.085,tilt,.18*u);
    if (lit[i]) ball(x,y+.16,z+.05,white,.036);
  }
  const dx=1.24, dy=-.48;
  if (target) {
    ball(dx,dy,0,power>=.9 ? white : gold,.16+.08*power);
    ring(dx,dy,0,coral,.34+.08*power,.34+.08*power,1,t*.5,.65);
  } else {
    ring(dx,dy,0,ice,.29,.29,1,-t*.35,.95);
  }
}

// Mode 16 · The Fractal Tree: real 3D recursive crystal branches from topology.
function fractalTree({gem,ball,ring},{t,nodes,focusDepth}) {
  const shift=Math.min(1.05,focusDepth*.32);
  ball(0,-1.18-shift*.3,0,gold,.13);
  for (let step=0;step<8;step++) {
    const u=step/8;
    gem(0,-1.15+u*.52-shift*.3,0,silver,.058-u*.018,.09,.058-u*.018);
  }
  const positions=[{x:0,y:-.62-shift*.3,z:0,spread:.92,angle:0}];
  for (const node of nodes) {
    const parent=positions[node.parent];
    if (!parent) { positions.push(null); continue; }
    const lane=(node.slot-1.5);
    const span=parent.spread;
    const sway=.025*sin(t*1.4+node.depth*2+node.slot);
    const x=parent.x+lane*span*.58+sway;
    const y=parent.y+.46*Math.pow(.82,node.depth);
    const z=parent.z+(node.slot%2 ? .18 : -.18)*Math.pow(.78,node.depth);
    positions.push({x,y,z,spread:span*.52,angle:lane*.35});
    const tint=node.lit ? palette[(node.depth+node.slot)%5] : node.active ? ice : silver;
    for (let s=1;s<=5;s++) {
      const k=s/5;
      const bx=parent.x+(x-parent.x)*k;
      const by=parent.y+(y-parent.y)*k+.04*sin(k*Math.PI);
      const bz=parent.z+(z-parent.z)*k;
      const thick=(.036-.006*node.depth)*(1.15-.35*k);
      gem(bx,by,bz,tint,thick,thick*1.9,thick,(x-parent.x)*-.45);
    }
    ball(x,y,z,node.lit ? white : tint,node.active ? .086 : node.lit ? .068 : .042);
    if (node.active) ring(x,y,z,gold,.17,.17,1,t*.8,.35);
    else if (node.branched) ring(x,y,z,tint,.13,.13,1,-t*.4,.85);
  }
}

// Mode 17 · Evolution: twisting double-helix spire that forks on branches.
function helixSpire({gem,ball,ring},{t,nodes,stage}) {
  const rungs=18;
  for (let i=0;i<rungs;i++) {
    const u=i/(rungs-1);
    const a=u*tau*1.35+t*.48;
    const y=-1.08+u*2.16;
    const r=.58+.08*sin(u*Math.PI);
    const slot=Math.min(4,Math.floor(u*5));
    const mainNode=nodes[slot];
    const lit=mainNode?.lit;
    const tint=lit ? palette[slot] : silver;
    for (const side of [-1,1]) {
      const x=side*r*cos(a), z=side*r*sin(a);
      ball(x,y,z,side>0 ? tint : ice,lit ? .068 : .046);
    }
    if (i%3===1) {
      for (let k=-2;k<=2;k++) {
        const f=k/2.5;
        gem(f*r*cos(a),y,f*r*sin(a),lit ? gold : ink,.032,.032,.032,a);
      }
    }
  }
  // Mutated satellite shards for branches beyond the root generation.
  const extras=nodes.slice(5);
  extras.forEach((node,idx)=>{
    const a=t*.42+idx*1.35;
    const r=.96+.14*Math.min(3,node.depth-1);
    const y=-.72+(node.slot/4)*1.45;
    const x=r*cos(a), z=r*sin(a);
    const tint=node.lit ? palette[(node.depth+node.slot)%5] : violet;
    gem(x,y,z,tint,.085,.16,.085,t+idx,a);
    if (node.active) ring(x,y,z,white,.2,.2,1,t,.5);
  });
  const focusY=-.86+Math.min(4,stage)/4*1.72;
  ring(0,focusY,0,gold,.76,.76,1,t*.3,1.25);
}

const builders={12:prism,13:astrolabe,15:butterflyModel,16:fractalTree,17:helixSpire};

export function plotEffects(root,scene,camera,canvas) {
  const edge=new T.Vector3();
  let art,state,last;
  return (time,travelling,still)=>{
    if (art) art.body.visible=false;
    const info=plotVisuals.get(root);
    if (!info || !builders[info.mode] || travelling) { last=null; return; }
    if (!art) {
      art=pool();
      scene.add(art.body);
    }
    if (state?.mode!==info.mode) state={mode:info.mode,t:0,stage:info.index,angle:info.index*tau/3,focusDepth:0};
    const dt=still || last==null ? 0 : Math.min(.1,time-last);
    last=time;
    const ease=still ? 1 : 1-Math.exp(-dt*6);
    state.t+=dt;
    state.stage+=(info.index-state.stage)*ease;
    state.angle+=(info.index*tau/3-state.angle)*ease;
    state.focusDepth+=((info.depth || 0)-state.focusDepth)*ease;
    state.lit=info.lit;
    state.revealed=info.revealed || 1;
    state.target=!!info.target;
    state.length=info.length || 0;
    state.nodes=info.nodes || [];
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const compact=w<=850 || h<=590;
    const x=compact ? .5 : .77, y=compact ? .215 : .36;
    const size=compact ? Math.min(w*.132,h*.075) : Math.min(w*.118,h*.168);
    const {body}=art;
    body.position.set(2*x-1,1-2*y,.91).unproject(camera);
    edge.set(2*x-1+2*size/w,1-2*y,.91).unproject(camera);
    body.scale.setScalar(body.position.distanceTo(edge));
    body.visible=true;
    art.begin();
    builders[info.mode](art,state);
    art.end();
  };
}
