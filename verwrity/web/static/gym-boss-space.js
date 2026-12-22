import * as T from "./three.bundle.js";
import { bossVisuals } from "./gym-boss.js";
import { nemesis } from "./gym-boss-nemesis.js";

// Triangles share their neighbours' edges until a fracture reaches them.
// Each then contracts around its own centre and can tumble independently.
function page() {
  const vertices = [], centres = [], seeds = [];
  const rows = Array.from({length:11},(_,y)=>Array.from({length:8},(_,x)=>
    new T.Vector3((x-3.5+(x && x<7 ? Math.random()*.62-.31 : 0))*.2,
      (y-5+(y && y<10 ? Math.random()*.62-.31 : 0))*.2,0)));
  function shard(a,b,c) {
    const centre = a.clone().add(b).add(c).multiplyScalar(1/3);
    const seed = Math.random();
    for (const v of [a,b,c]) {
      vertices.push(v.x,v.y,0);
      centres.push(centre.x,centre.y);
      seeds.push(seed);
    }
  }
  for (let i=0;i<10;i++) for (let j=0;j<7;j++) {
    const [a,b] = rows[i].slice(j), [c,d] = rows[i+1].slice(j);
    if (Math.random()>.5) { shard(a,b,c); shard(c,b,d); }
    else { shard(a,b,d); shard(c,a,d); }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("centre",new T.Float32BufferAttribute(centres,2));
  geometry.setAttribute("seed",new T.Float32BufferAttribute(seeds,1));
  const uniforms = {time:{value:0},damage:{value:0},burst:{value:0}};
  const body = new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec2 centre;
      attribute float seed;
      uniform float time, damage, burst;
      varying float light;
      void main(){
        float d=length(centre)*.6+seed*.28;
        float crack=smoothstep(d-.04,d+.08,damage);
        vec2 q=(position.xy-centre)*(1.-crack*(.055+.17*seed))*(1.-burst);
        float angle=burst*(14.+seed*19.);
        vec3 p=vec3(q.x,cos(angle)*q.y,sin(angle)*q.y)+vec3(centre,0.);
        p.z+=.11*sin(p.x*4.+p.y*2.+time)+.035*crack*seed;
        p+=burst*vec3(centre*(2.+seed*3.),seed*2.-1.);
        p.y-=burst*burst*2.;
        light=.92-.15*p.x-.13*sin(p.y+p.x*4.+time)+crack*(seed-.5)*.32;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float light;
      void main(){gl_FragColor=vec4(vec3(.9,.95,1.)*light,1.);}
    `,
  }));
  return {body,update(time,effect,burst){
    body.visible = burst<1;
    body.rotation.set(-.08,.23*Math.sin(time*.7),-.18+.05*Math.sin(time*.9));
    uniforms.time.value = time;
    uniforms.damage.value = Math.min(1,effect.peak/50);
    uniforms.burst.value = burst;
  }};
}

function gem(colour) {
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Vector3(...colour)}},
    vertexShader:`
      varying vec3 n, view;
      void main(){
        n=normalMatrix*normal;
        #ifdef USE_INSTANCING
          vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        #else
          vec4 p=modelViewMatrix*vec4(position,1.);
        #endif
        view=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying vec3 n, view;
      void main(){
        vec3 normal=normalize(n), eye=normalize(view);
        vec3 key=normalize(vec3(-.7,.65,.6));
        float rim=pow(1.-max(0.,dot(normal,eye)),3.);
        float shine=pow(max(0.,dot(normal,normalize(key+eye))),22.);
        vec3 colour=tint*(.22+max(0.,dot(key,normal)))+vec3(.43,.78,1.)*rim+shine;
        gl_FragColor=vec4(colour,1.);
      }`,
  });
}

function kraken() {
  const body = new T.Group();
  const skin = gem([.79,.21,.75]);
  const head = new T.Mesh(new T.SphereGeometry(1,40,32),skin);
  head.scale.set(.6,.73,.54);
  head.position.y = .3;
  body.add(head);
  const globe = new T.SphereGeometry(1,24,16);
  for (const side of [-1,1]) {
    const eye = new T.Mesh(globe,new T.MeshBasicMaterial({color:0xffcb60}));
    eye.position.set(side*.42,-.18,.86);
    eye.scale.set(.34,.16,.19);
    eye.rotation.z = side*.38;
    const pupil = new T.Mesh(globe,new T.MeshBasicMaterial({color:0x240533}));
    pupil.position.set(-.4*side,0,.85);
    pupil.scale.set(.19,.88,.43);
    eye.add(pupil);
    head.add(eye);
  }
  const segments = 40;
  const arms = [0,1,2].map(()=>{
    const arm = new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshBasicMaterial(),segments);
    arm.frustumCulled = false;
    for (let j=0;j<segments;j++) {
      const k=j/segments;
      arm.setColorAt(j,new T.Color(.55-.5*k,.025+.36*k,.49+.46*k));
    }
    body.add(arm);
    return arm;
  });
  const matrix = new T.Matrix4();
  return {body,update(time,effect,burst){
    body.visible = burst<1;
    body.scale.setScalar(1-burst);
    body.rotation.y = Math.sin(time*.8)*.26;
    head.rotation.z = Math.sin(time*1.25)*.08;
    arms.forEach((arm,i)=>{
      arm.visible = effect.intact[i] || burst>0;
      if (!arm.visible) return;
      const side = i-1;
      for (let j=0;j<segments;j++) {
        const k = j/(segments-1);
        const r = .165-.137*k;
        const x = side*(.23+.93*k)+Math.sin(time*2-k*6+i)*k*.28;
        const y = -.11-1.24*k+Math.abs(side)*.92*k*k+.26*k*Math.sin(time*1.5+k*6+i);
        const z = .06+.29*Math.cos(k*6+i+time);
        arm.setMatrixAt(j,matrix.makeScale(r,r,r).setPosition(x,y,z));
      }
      arm.instanceMatrix.needsUpdate = true;
    });
  }};
}

function crown() {
  const body = new T.Group();
  const gold = gem([1,.63,.15]);
  const band = new T.Mesh(new T.RingGeometry(.59,.76,60),gold);
  band.rotation.x = -Math.PI/2;
  band.position.y = -.33;
  body.add(band);
  const crystal = new T.IcosahedronGeometry(1,0);
  const adornment = gem([.12,.91,1]);
  for (let i=0;i<10;i++) {
    const spoke = new T.Group();
    spoke.rotation.y = i*Math.PI/5;
    const point = new T.Mesh(crystal,gold);
    point.position.z = .67;
    point.scale.set(.36,i%2 ? .52 : .71,.17);
    point.rotation.x = .22;
    const stone = new T.Mesh(crystal,adornment);
    stone.position.set(0,i%2 ? .45 : .61,.8);
    stone.scale.setScalar(.105);
    spoke.add(point,stone);
    body.add(spoke);
  }
  return body;
}

export function bossEffects(root,scene,camera,canvas) {
  const group = new T.Group();
  const edge = new T.Vector3();
  const actors = new Map();
  let previous, actor, trophy, wonAt;
  scene.add(group);
  return (time,inFlight,still)=>{
    const effect = bossVisuals.get(root);
    group.visible = !!effect && !inFlight;
    if (!group.visible) return;
    if (effect !== previous) {
      if (actor) actor.body.visible = false;
      previous = effect;
      wonAt = null;
      if (!actors.has(effect.mode)) {
        const model = effect.mode === 18 ? page() : effect.mode===19 ? kraken() : nemesis(effect.mode,gem);
        actors.set(effect.mode,model);
        group.add(model.body);
      }
      actor = actors.get(effect.mode);
      if (!trophy) { trophy = crown(); group.add(trophy); }
    }
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const compact = w<=850 || h<=590;
    const x=compact ? .5 : .84, y=compact ? .21 : .43;
    const size = compact ? Math.min(w*.125,h*.087) : Math.min(w*.097,h*.18);
    group.position.set(x*2-1,1-y*2,.91).unproject(camera);
    edge.set(x*2-1+size*2/w,1-y*2,.91).unproject(camera);
    group.scale.setScalar(edge.distanceTo(group.position));
    if (effect.won && wonAt == null) wonAt = time;
    const burst = wonAt == null ? 0 : still ? 1 : Math.min(1,(time-wonAt)/.85);
    actor.update(time,effect,burst);
    trophy.visible = burst>.35;
    trophy.rotation.set(.25,time*.75,.13);
    trophy.scale.setScalar(Math.max(.01,(burst-.35)/.65));
  };
}
