import * as T from "./three.bundle.js";
import { regionVisuals } from "./gym-regions.js";

// Each scene shares one instanced mesh. No canvas text or writing is
// sampled. Only the current step, fork choices and word count are needed.
function shapes(detail, limit) {
  const body = new T.InstancedMesh(new T.IcosahedronGeometry(1,detail),new T.ShaderMaterial({
    vertexShader:`
      varying vec3 light;
      void main() {
        mat4 view = modelViewMatrix*instanceMatrix;
        // The instance has rotation and separate axis scales, no shear.
        mat3 m=mat3(view);
        vec3 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        float sun = max(0.,dot(n,normalize(vec3(-.4,.8,.6))));
        float rim = pow(1.-max(0.,n.z),2.);
        light = instanceColor*(.28+sun)+rim*(instanceColor+.25);
        gl_Position = projectionMatrix*view*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 light;
      void main() { gl_FragColor=vec4(light,1.); }
    `,
  }),limit);
  body.frustumCulled = false;
  const item = new T.Object3D(), matrix=new T.Matrix4(), color = new T.Color();
  function place(x,y,z,r,g,b,size,stretch=1,angle=0) {
    if (angle) {
      item.position.set(x,y,z);
      item.rotation.set(angle*.65,angle*.25,angle);
      item.scale.set(size*stretch,size,size);
      item.updateMatrix();
      body.setMatrixAt(body.count,item.matrix);
    } else body.setMatrixAt(body.count,matrix.makeScale(size*stretch,size,size).setPosition(x,y,z));
    body.setColorAt(body.count++,color.setRGB(r,g,b));
  }
  return {body,place};
}

// Eleven bands of rock peel off the planet one after another. Moving
// back through the answers puts the corresponding bands back together.
function fracture(place,t,stage) {
  const count = 220;
  for (let i=0;i<count;i++) {
    const y = (i+.5)*2/count-1;
    const radius = Math.sqrt(1-y*y);
    const angle = i*2.39996+t*.14;
    const split = Math.min(1,Math.max(0,stage-(i%11)));
    const spread = 1+split*(.22+.56*Math.abs(Math.sin(i*37)));
    const drift = angle+split*(.56+.2*Math.sin(t*.85+i));
    const x = Math.cos(drift)*radius*spread, z = Math.sin(drift)*radius*spread;
    const heat = .04+split*(.32+.52*Math.pow(Math.sin(i*27),2));
    place(x,y*spread,z,heat+.12,.26+heat*.18,.54-heat*.34,.144-split*.065,1.28,angle+split*t*.9);
    if (split>.05) place(x*.95,y*spread*.94,z*.93,1,.37,.08,.026*split);
  }
}

// A coiled creature lengthens from its tail. Each bend follows a chosen
// fork and keeps its new direction while the writer finishes the piece.
function serpent(place,t,length,turn) {
  const count = 12+Math.round(156*(1-Math.exp(-length/72)));
  const sign = turn&1 ? -1 : 1;
  const tilt = turn&2 ? -.32 : .32;
  for (let i=0;i<count;i++) {
    const u = i/count;
    const a = i*.075*sign+t*.52;
    const r = 1.06+.12*Math.sin(a*2+t);
    const x = r*Math.cos(a);
    const y = Math.sin(a)*.46+x*tilt+.79-u*1.58;
    const z = Math.sin(a)*.73;
    const scale = .04+.072*Math.sin(u*2.2)+.009*Math.sin(i*2);
    const crest = i%5===0;
    const blue = turn&4 ? .94 : .52;
    // A round scale doesn't need a separate rotation or an object
    // transform. Keep the distinctive gold crest on every fifth bead.
    place(x,y,z,crest ? .98 : .10,.67+.18*Math.cos(a*2),blue,scale);
    if (i===count-1) {
      place(x,y,z,.20,.83,blue,.177,1.16);
      for (const side of [-1,1]) {
        place(x+side*.084,y+.038,z+.145,1.4,1.1,.46,.047);
        place(x+side*.084,y+.038,z+.187,.03,.01,.05,.017);
      }
    }
  }
}

export function regionEffects(root,scene,camera,canvas) {
  const models = new Map(), edge = new T.Vector3();
  let active, last, stage=0, length=0, elapsed=0;
  return (time,inFlight,still)=>{
    if (active) active.body.visible = false;
    const state = regionVisuals.get(root);
    if (!state || inFlight) { last = null; return; }
    const ruins = state.mode===46;
    if (!models.has(state.mode)) {
      const model = ruins ? shapes(0,440) : shapes(1,180);
      models.set(state.mode,model);
      scene.add(model.body);
    }
    active = models.get(state.mode);
    const {body,place} = active;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const compact=w<=850 || h<=590;
    const x=compact ? .5 : .765, y=compact ? .215 : .37;
    const size=compact ? Math.min(w*.131,h*.078) : Math.min(w*.12,h*.177);
    body.position.set(x*2-1,1-y*2,.91).unproject(camera);
    edge.set(x*2-1+size*2/w,1-y*2,.91).unproject(camera);
    body.scale.setScalar(edge.distanceTo(body.position));
    const dt=last===null || last===undefined || still ? 0 : Math.min(.1,time-last);
    last=time;
    elapsed+=dt;
    const ease=dt ? 1-Math.exp(-dt*6) : 1;
    body.visible = true;
    body.count = 0;
    if (ruins) {
      stage+=(state.stage-stage)*ease;
      fracture(place,elapsed,stage);
    } else {
      length+=(state.length-length)*ease;
      serpent(place,elapsed,length,state.turn);
    }
    body.instanceMatrix.needsUpdate=true;
    body.instanceColor.needsUpdate=true;
  };
}
