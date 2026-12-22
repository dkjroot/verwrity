import * as T from "./three.bundle.js";
import { arcadeVisuals } from "./gym-arcade.js";

const additive = {transparent:true,blending:T.AdditiveBlending,depthWrite:false};

// Each object lives in the same perspective scene as the planets. These
// particles leave in local space along -Y, following the pitch of the ship.
function exhaust(cold) {
  const points = [];
  for (let i=0;i<480;i++) points.push(Math.random(),Math.random(),Math.random());
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  const material = new T.ShaderMaterial({
    ...additive,
    uniforms:{time:{value:0},size:{value:1},colour:{value:new T.Vector3(...(cold?[.03,.6,1]:[1,.18,.02]))}},
    vertexShader:`
      uniform float time, size;
      varying float heat;
      void main(){
        float age=fract(position.y+time*(.5+position.x*.9));
        float a=position.z*6.28318+age*2.;
        vec3 p=vec3(cos(a),0.,sin(a))*(.3+age*.95)*position.x;
        p.y=-age*7.;
        heat=(1.-age)*(1.-.4*position.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=1.+heat*size;
      }`,
    fragmentShader:`
      uniform vec3 colour;
      varying float heat;
      void main(){
        float s=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(mix(colour,vec3(1.),heat*heat),s*s*heat);
      }`,
  });
  const trail = new T.Points(geometry,material);
  trail.frustumCulled = false;
  return trail;
}

function blackHole() {
  const body = new T.Mesh(new T.SphereGeometry(1,32,24),new T.MeshBasicMaterial({color:0x01000c}));
  const disc = new T.Mesh(new T.RingGeometry(1,2.65,72),new T.ShaderMaterial({
    ...additive,side:T.DoubleSide,forceSinglePass:true,uniforms:{time:{value:0}},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float time;
      void main(){
        float d=length(p)-1.;
        float wave=sin(5.*atan(p.y,p.x)-time*6.+d*32.);
        float heat=(1.3+.5*wave)*exp(-2.*d);
        gl_FragColor=vec4(1.,.1+heat*.65,.05+heat*.5,heat);
      }`,
  }));
  const orbit = disc.clone();
  orbit.rotation.x = 1.23;
  orbit.scale.setScalar(1.35);
  body.add(disc,orbit);
  return {body,update(t){
    disc.material.uniforms.time.value = t;
    body.rotation.z = .4+Math.sin(t*2)*.16;
  }};
}

function skiff() {
  const body = new T.Group();
  const vertex = new T.BufferGeometry();
  vertex.setAttribute("position",new T.Float32BufferAttribute([
    0,1.8,0, -.75,-1,0, 0,-.6,.6, .75,-1,0, 0,-.6,-.6,
  ],3));
  vertex.setIndex([0,1,2, 0,2,3, 0,3,4, 0,4,1, 1,2,3, 3,4,1]);
  vertex.setAttribute("color",new T.Float32BufferAttribute([
    1,1,1, .04,.34,.49, .42,1,.86, .025,.04,.24, .03,.16,.22,
  ],3));
  const ship = new T.Mesh(vertex,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  body.add(ship);
  for (const side of [-1,1]) {
    const fin = ship.clone();
    fin.scale.set(.32,.6,.33);
    fin.position.set(side*.79,-.8,0);
    fin.rotation.z = side*.32;
    ship.add(fin);
  }
  const trail = exhaust(true);
  trail.position.y = -.78;
  body.add(trail);
  return {body,update(t,effect,size){
    const thrust = effect.lift = (effect.lift || 0)*.88+effect.thrust*.12;
    ship.rotation.y = Math.sin(t*1.8)*.4;
    body.rotation.z = -.32+.13*Math.sin(t);
    trail.material.uniforms.time.value = t+thrust*.15;
    trail.material.uniforms.size.value = size*.64;
    trail.scale.y = .3+Math.min(1.3,(effect.thrust-thrust)*.75)+Math.min(.55,thrust/64);
    return thrust;
  }};
}

function fireball() {
  const body = new T.Group();
  const stone = new T.Mesh(new T.IcosahedronGeometry(1,1),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 heat;
      void main(){
        float crack=fract(sin(dot(position,vec3(4.,76.,9.)))*350.);
        heat=mix(vec3(.1,.012,.025),vec3(2.,.75,.08),pow(crack,3.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(.66+.3*crack),1.);
      }`,
    fragmentShader:`
      varying vec3 heat;
      void main(){gl_FragColor=vec4(heat,1.);}
    `,
  }));
  const trail = exhaust(false);
  body.rotation.z = Math.PI-.66;
  body.add(stone,trail);
  return {body,update(t,size){
    stone.rotation.set(t*.64,t*1.4,t);
    trail.material.uniforms.time.value = t;
    trail.material.uniforms.size.value = size*.83;
  }};
}

export function arcadeEffects(root,scene,camera,canvas) {
  const point = new T.Vector3();
  const objects = new Map();
  let object, previous, implosion;
  return (time,inFlight,still)=>{
    const effect = arcadeVisuals.get(root);
    if (object) object.body.visible = false;
    if (!effect || inFlight || still) return;
    if (effect !== previous) {
      previous = effect;
      implosion = null;
      object = objects.get(effect.mode);
      if (!object) {
        object = effect.mode === 8 ? blackHole() : effect.mode === 9 ? skiff() : fireball();
        scene.add(object.body);
        objects.set(effect.mode,object);
      }
    }
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const compact = w<=850 || h<=590;
    let x,y,size = Math.min(32,h*.036,w*.042);
    if (effect.mode === 8) {
      if (effect.capture && implosion == null) implosion = time;
      const collapse = implosion == null ? 0 : (time-implosion)/.54;
      if (collapse >= 1 || !effect.point && !effect.capture) return;
      ({x,y} = effect.capture || effect.point);
      size = 10*(1+3*Math.sin(collapse*Math.PI))*(1-collapse);
      object.update(time);
    } else if (effect.mode === 9) {
      const height = 1-Math.exp(-object.update(time,effect,size)/24);
      x = compact ? w*(.3+.41*height) : w*(.74+.14*height);
      y = h*(compact ? .26-.105*height : .74-.54*height)+Math.sin(time*1.7)*4;
    } else {
      if (!effect.visible) return;
      const p = effect.progress;
      x = compact ? w*(.8-.5*p) : w*(.92-.22*p);
      y = h*(compact ? .12+.16*p : .2+.54*p)+Math.sin(time*1.1)*6;
      effect.point = {x,y};
      object.update(time,size);
    }
    const {body} = object;
    body.visible = true;
    body.position.set(2*x/w-1,1-2*y/h,.93).unproject(camera);
    point.set(2*(x+size)/w-1,1-2*y/h,.93).unproject(camera);
    body.scale.setScalar(point.distanceTo(body.position));
  };
}
