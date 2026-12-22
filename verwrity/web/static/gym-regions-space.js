import * as T from "./three.bundle.js";
import { regionVisuals } from "./gym-regions.js";
import { starlight } from "./gym-starlight.js";

// Only the current step, fork choices and word count reach the models.
function shapes() {
  const body = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.ShaderMaterial({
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
  }),440);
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

// A single tapered spine with a raised dorsal ridge. Grow the sweep of
// the coil instead of rebuilding individual scales as the word count rises.
function serpent() {
  const sides=12, rings=100, positions=[], indices=[];
  for (let i=0;i<=rings;i++) for (let j=0;j<sides;j++) {
    const angle=j*2*Math.PI/sides, p=i*sides+j, q=i*sides+(j+1)%sides;
    positions.push(Math.sin(angle),Math.cos(angle),i);
    if (i<rings) indices.push(p,p+sides,q,q,p+sides,q+sides);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  const uniforms={time:{value:0},sweep:{value:0},tilt:{value:0},tint:{value:new T.Vector3()}};
  const body=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      uniform float time,sweep,tilt;
      uniform vec3 tint;
      varying vec3 light;
      ${starlight}
      void main(){
        float row=position.z, u=min(row/96.,1.);
        float angle=u*sweep+time*.52, a=sin(angle), b=cos(angle);
        float wave=2.*angle+time;
        float radius=1.06+.12*sin(wave);
        float x=radius*b, dx=.24*cos(wave)*b-radius*a;
        vec3 p=vec3(x,a*.46+x*tilt+.79-u*1.58,a*.73);
        vec3 forward=normalize(vec3(dx,.46*b+dx*tilt-1.58/sweep,.73*b)*sign(sweep));
        vec3 side=normalize(cross(vec3(0.,1.,0.),forward));
        vec3 up=cross(forward,side);
        vec3 n=side*position.x+up*position.y;
        float width=.008+.106*sin(2.21*u);
        float height=width;
        vec3 colour=tint*(.66+.34*position.y);
        bool ridge=position.y>.99;
        if (row>96.) {
          // Flared cheek plates taper to a narrow muzzle.
          float k=row-96.;
          p+=forward*(k*.106);
          width=k==1. ? .22 : k==2. ? .175 : k==3. ? .10 : .002;
          height=width*.62;
          if(k==1. && abs(position.x)>.8) p-=forward*.14;
          if(k==2. && abs(position.y-.5)<.02) colour=vec3(2.,.98,.31);
        } else if (ridge && mod(row,5.)==0.) {
          height*=1.68;
          p-=forward*width*.68;
          colour=vec3(.95,.67,.34);
        }
        p+=side*position.x*width+up*position.y*height;
        vec4 v=modelViewMatrix*vec4(p,1.);
        light=starlight(colour,normalMatrix*n,-v.xyz);
        if (ridge) light+=vec3(.19,.41,.5);
        if (row==98. && abs(position.y-.5)<.02) light+=vec3(1.,.55,.14);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 light;
      void main(){ gl_FragColor=vec4(light,1.); }`,
  }));
  body.frustumCulled=false;
  return {body,draw(t,length,turn) {
    uniforms.time.value=t;
    uniforms.sweep.value=(turn&1 ? -1 : 1)*(.9+11.7*(1-Math.exp(-length/72)));
    uniforms.tilt.value=turn&2 ? -.32 : .32;
    uniforms.tint.value.set(.13,.51,turn&4 ? .84 : .59);
  }};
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
      const model = ruins ? shapes() : serpent();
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
    if (ruins) {
      body.count = 0;
      stage+=(state.stage-stage)*ease;
      fracture(place,elapsed,stage);
      body.instanceMatrix.needsUpdate=true;
      body.instanceColor.needsUpdate=true;
    } else {
      length+=(state.length-length)*ease;
      active.draw(elapsed,length,state.turn);
    }
  };
}
