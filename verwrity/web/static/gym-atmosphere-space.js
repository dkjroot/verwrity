import * as T from "./three.bundle.js";
import { atmosphereVisuals } from "./gym-atmosphere.js";
import { vortexModel } from "./gym-atmosphere-vortex.js";

const tau = Math.PI*2;
const additive = {transparent:true,depthWrite:false,blending:T.AdditiveBlending};

function warp() {
  const rays = [];
  for (let i=0;i<600;i++) {
    const angle = Math.random()*tau;
    const seed = Math.random();
    for (const corner of [-1,0,1]) rays.push(angle,seed,corner);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(rays,3));
  const phase = {value:0}, thrust={value:0};
  const body = new T.Mesh(geometry,new T.ShaderMaterial({
    ...additive,side:T.DoubleSide,forceSinglePass:true,uniforms:{phase,thrust},
    vertexShader:`
      uniform float phase, thrust;
      varying vec3 light;
      void main(){
        float t=fract(phase+position.y);
        float a=position.x+.11*phase+position.z*(.0015+.003*t);
        float r=.21+t*t*1.11;
        if(position.z==0.) r+=.02+t*.38*thrust;
        vec3 p=vec3(cos(a)*r,sin(a)*r*1.38,t-.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        light=mix(vec3(.25,.58,1.),vec3(.88,.38,1.),position.y);
        light*=sin(t*3.14159)*(.35+thrust*1.6);
      }`,
    fragmentShader:`
      varying vec3 light;
      void main(){gl_FragColor=vec4(light,1.);}
    `,
  }));
  body.frustumCulled=false;
  return {body,draw(state,time,dt,still){
    phase.value += dt*(.14+state.thrust*1.5);
    thrust.value = still ? .38 : state.thrust;
  }};
}

// Share one geometry, shader and draw call across the branches, petals,
// planets and moons of each scene. Leave the distant hemisphere dark.
function jewels(limit) {
  // The largest of these spheres is a small moon. Keep the silhouettes
  // round without tessellating every petal or bubble like a planet.
  const body = new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 colour, n, eye;
      void main(){
        colour=instanceColor;
        mat4 m=modelViewMatrix*instanceMatrix;
        n=transpose(inverse(mat3(m)))*normal;
        vec4 v=m*vec4(position,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 colour, n, eye;
      void main(){
        vec3 normal=normalize(n);
        float rim=1.-max(0.,dot(normal,normalize(eye)));
        float light=max(0.,dot(normal,normalize(vec3(-.5,.6,.5))));
        gl_FragColor=vec4(colour*(.18+light)+pow(rim,2.)*(colour+.45),1.);
      }`,
  }),limit);
  body.frustumCulled=false;
  const item = new T.Object3D(), colour = new T.Color();
  function place(x,y,z,r,tint,height=r,angle=0) {
    item.position.set(x,y,z);
    item.scale.set(r,height,r);
    item.rotation.z = angle;
    item.updateMatrix();
    body.setMatrixAt(body.count,item.matrix);
    body.setColorAt(body.count++,colour.setRGB(...tint));
  }
  function finish() {
    body.instanceMatrix.needsUpdate = true;
    body.instanceColor.needsUpdate = true;
  }
  return {body,place,finish};
}

function garden() {
  const {body,place,finish}=jewels(490);
  const greens = [[.11,.68,.51],[.21,.89,.38],[.11,.73,.89]];
  const pinks = [[1,.26,.59],[1,.57,.23],[.54,.43,1]];
  return {body,draw(s,t,dt,still){
    body.count=0;
    const trees = Math.min(5,s.paragraphs);
    const flowers = Math.min(30,s.sentences);
    // The first seed is visible before the first word.
    place(0,-1.22,0,.11,[.72,1,.68]);
    for (let i=0;i<trees;i++) {
      const side = i%2 ? -1 : 1;
      const base = Math.ceil(i/2)*side*.5;
      const height = Math.min(2.3,1.45+flowers*.14)*(.99-i*.09);
      const spread = j=>base*(.62+j*.44)+.08*Math.sin(t*.74+i+j*4.5);
      const z = -i*.13;
      for (let j=0;j<28;j++) {
        const h=j/28;
        place(spread(h),-1.24+h*height,z,.042-h*.022,[.16,.61,.37],.095);
        if (j%3===2) {
          const dir=j%2 ? 1 : -1;
          place(spread(h)+dir*.11,-1.17+h*height,z,.055,greens[(j+i)%3],.185,-dir*1.04);
        }
      }
      for (let k=i;k<flowers;k+=trees) {
        const ratio = 1-(Math.floor(k/trees)*.29)%.86;
        const x = spread(ratio)+(ratio<1 ? (k%2 ? 1 : -1)*.17 : 0);
        const y = -1.23+height*ratio;
        const size = .094+.013*Math.sin(t*2+k);
        for (let petal=0;petal<6;petal++) {
          const angle=petal*tau/6+k+.13*Math.sin(t);
          place(x+Math.cos(angle)*size,y+Math.sin(angle)*size,z+.07,size*.48,
            pinks[k%3],size*.96,angle-Math.PI/2);
        }
        place(x,y,z+.13,.06,[1.4,1.2,.46]);
      }
    }
    finish();
  }};
}

function orbit() {
  const {body,place,finish}=jewels(100);
  const colours = [[.21,.86,1],[1,.38,.23],[.97,.6,.23],[.34,1,.5],[.74,.42,1],[.98,.92,.87]];
  return {body,draw(s,t){
    body.count=0;
    const count = Math.min(6,s.paragraphs);
    const moons = Math.min(72,s.sentences);
    place(0,0,0,.14,[1.7,.89,.34]);
    for (let i=0;i<count;i++) {
      const phi = t*(.33-i*.032)+tau*i/count;
      const r = .79+i*.055;
      const x = Math.cos(phi)*r;
      const y = Math.sin(phi)*r*.91+.27*x;
      const z = .41*Math.sin(phi);
      place(x,y,z,.19-i*.011,colours[i]);
      for (let j=i;j<moons;j+=count) {
        const p = t*1.24+Math.floor(j/count)*2.4;
        const a = .28+(j%3)*.042;
        place(x+Math.cos(p)*a,y+Math.sin(p)*a*.7,z+Math.sin(p)*.15,.044,[.93,.93,1.2]);
      }
    }
    finish();
  }};
}

function fireworks() {
  const body = new T.Group();
  const geometry = new T.BufferGeometry();
  const rays=[];
  for (let i=0;i<200;i++) {
    const azimuth = Math.random()*tau;
    const elevation = Math.random()*2-1;
    for (let trail=0;trail<6;trail++) rays.push(azimuth,elevation,trail/6);
  }
  geometry.setAttribute("position",new T.Float32BufferAttribute(rays,3));
  const shells = Array.from({length:6},()=>{
    const spark = new T.Points(geometry,new T.ShaderMaterial({
      ...additive,uniforms:{age:{value:0},ring:{value:0},colour:{value:new T.Vector3()}},
      vertexShader:`
        uniform float age, ring;
        varying float energy;
        void main(){
          float t=max(0.,age-position.z*.15);
          float blast=max(0.,t-.5);
          float a=position.x, z=position.y;
          float r=sqrt(1.-z*z);
          vec3 dir=vec3(r*cos(a),r*sin(a),z);
          if(ring>0.) dir=vec3(cos(a),sin(a),z*.12);
          vec3 p=dir*.88*(1.-exp(-blast*3.));
          p.y-=pow(1.-min(t*2.,1.),2.)*1.51+blast*blast*.66;
          energy=(1.-position.z)*max(0.,1.-blast*.7);
          gl_PointSize=2.+energy*7.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        uniform vec3 colour;
        varying float energy;
        void main(){
          float a=max(0.,1.-2.*length(gl_PointCoord-.5));
          gl_FragColor=vec4(colour,a*a*energy*.7);
        }`,
    }));
    spark.frustumCulled=false;
    body.add(spark);
    return spark;
  });
  const colours = [[1,.23,.41],[.08,.82,1],[1,.65,.2],[.56,.45,1],[.19,1,.51]];
  let total, current;
  return {body,draw(state,t,dt,still){
    if (current!==state) {
      current=state;
      total=0;
      for (const shell of shells) shell.visible=false;
    }
    if (total!==state.salvos) {
      // Group pasted punctuation into one small volley.
      for (let i=total;i<Math.min(total+3,state.salvos);i++) {
        const s = shells[i%shells.length];
        s.position.set(Math.sin(i*4)*.55,.25+Math.sin(i)*.52,.21*Math.cos(i));
        s.visible=true;
        s.material.uniforms.age.value=0;
        s.material.uniforms.ring.value=state.shape;
        s.material.uniforms.colour.value.set(...colours[i%colours.length]);
      }
      total=state.salvos;
    }
    for (const shell of shells) {
      if (!shell.visible) continue;
      const age = shell.material.uniforms.age;
      age.value = still ? 1 : age.value+dt;
      if (age.value>2.2) shell.visible=false;
    }
  }};
}

export function atmosphereEffects(root,scene,camera,canvas) {
  const effects = new Map(), edge = new T.Vector3();
  let object, last;
  return (time,inFlight,still)=>{
    if (object) object.body.visible=false;
    const state = atmosphereVisuals.get(root);
    if (!state || inFlight) { last=null; return; }
    if (!effects.has(state.mode)) {
      const model = state.mode>=48 ? vortexModel(state.mode,jewels) :
        [warp,garden,orbit,fireworks][state.mode-32]();
      effects.set(state.mode,model);
      scene.add(model.body);
    }
    object=effects.get(state.mode);
    const {body}=object;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const compact = w<=850 || h<=590;
    const x=compact ? .5 : .84, y=compact ? .21 : .46;
    const size = compact ? Math.min(w*.145,h*.075) : Math.min(w*.092,h*.182);
    body.visible=true;
    body.position.set(x*2-1,1-y*2,.91).unproject(camera);
    edge.set(x*2-1+size*2/w,1-y*2,.91).unproject(camera);
    body.scale.setScalar(edge.distanceTo(body.position));
    const dt=still || last==null ? 0 : Math.min(.1,time-last);
    last=time;
    state.elapsed = (state.elapsed || 0)+dt;
    object.draw(state,state.elapsed,dt,still);
  };
}
