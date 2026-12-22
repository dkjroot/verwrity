import * as T from "./three.bundle.js";

const tau = Math.PI*2;

// A strip twists around its centre line. Only punctuation counts reach the
// renderer. The end stays open until a sentence terminator joins the tips.
function ribbon() {
  const geometry = new T.BufferGeometry();
  const edges = 256, vertices = new T.Float32BufferAttribute(new Float32Array((edges+1)*6),3);
  const colours = new T.Float32BufferAttribute(new Float32Array((edges+1)*6),3);
  const index=[];
  for (let i=0;i<edges*2;i+=2) index.push(i,i+1,i+2,i+1,i+3,i+2);
  geometry.setIndex(index);
  geometry.setAttribute("position",vertices);
  geometry.setAttribute("color",colours);
  const body = new T.Mesh(geometry,new T.MeshBasicMaterial({
    side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.88,blending:T.AdditiveBlending,
    depthWrite:false,forceSinglePass:true,
  }));
  body.frustumCulled=false;
  return {body,draw(s,t){
    const span = s.complete ? 1 : .12+.81*(1-Math.exp(-s.words/12));
    const bends = Math.min(12,s.bends+1);
    const corners = s.corners ? 2+Math.min(7,s.corners) : 0;
    const loops = Math.min(10,s.loops);
    const sides = tau/Math.max(1,corners);
    for(let i=0;i<=edges;i++) {
      const a=i/edges*tau*span;
      const r=corners ? .79*Math.cos(sides/2)/Math.cos(a-Math.round(a/sides)*sides) : .77;
      const loop=loops ? .31*Math.cos(a*(loops+3)) : 0;
      const bend=.15*Math.sin(a*bends+.34*t);
      for (let j=0;j<2;j++) {
        const edge=(j-.5)*.15;
        const radius=r+bend+edge*Math.cos(3*a+t*.42);
        vertices.setXYZ(i*2+j,
          radius*Math.cos(a)+loop*Math.cos(a*2),
          radius*Math.sin(a)+loop*Math.sin(a*2),
          .45*Math.sin(2*a)+edge*Math.sin(3*a+t*.42));
        const light=.42+.4*Math.cos(4*a-t);
        colours.setXYZ(i*2+j,light+j*.23,s.complete ? .64 : .18+light*.32,1.1-j*.54);
      }
    }
    vertices.needsUpdate=colours.needsUpdate=true;
    body.rotation.set(.52+.3*Math.cos(t*.41),Math.sin(t*.22)*.48,.35*t);
  }};
}

function volcano(jewels) {
  const {body,place,finish}=jewels(196);
  const positions=[], triangles=[];
  const slices=52;
  for (let i=0;i<slices;i++) {
    const a=i/slices*tau;
    const jag=.12*Math.sin(7*a)+.054*Math.cos(17*a);
    for (let j=0;j<4;j++) {
      const radius=[1.23,.84,.46,.23][j]+jag*(1-j*.24);
      positions.push(Math.cos(a)*radius,-1+j*.39+jag*.48,Math.sin(a)*radius);
      if (j===3) break;
      const p=4*i+j, q=4*((i+1)%slices)+j;
      triangles.push(p,q,p+1,q,q+1,p+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(triangles);
  const heat={value:0},time={value:0};
  body.add(new T.Mesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide,forceSinglePass:true,uniforms:{heat,time},
    vertexShader:`
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p;
      uniform float heat,time;
      void main(){
        float a=atan(p.z,p.x);
        float vein=pow(max(0.,sin(12.*a+sin(7.*p.y+3.*a))),9.);
        float embers=.5+.5*cos(14.*p.y+time*4.);
        float glow=vein*(.46+.54*embers)+smoothstep(-.58,.22,p.y);
        vec3 rock=vec3(.12,.11,.23)*(.9+.36*sin(a*11.));
        gl_FragColor=vec4(rock+vec3(1.8,.44,.06)*glow*(.56+1.24*heat),1.);
      }`,
  })));
  return {body,draw(s,t){
    time.value=t;
    heat.value=s.erupting ? 1 : s.pressure;
    body.count=0;
    place(0,.16,0,.25,[1.7,.44,.03],.115);
    const lava=s.erupting ? 165 : 12+Math.floor(heat.value*52);
    for (let i=0;i<lava;i++) {
      const k=(i*.618+t*(.74+(i%7)*.037))%1;
      const a=i*12.17;
      const r=k*(s.erupting ? 1.34 : .36);
      const y=.2+k*(1-k)*(.7+heat.value*4.5)-k*k*.86;
      place(r*Math.cos(a),y,r*Math.sin(a),.009+.022*(1-k),[1.65,.62*(1-k),.09]);
    }
    finish();
    body.rotation.set(.24,t*.08,0);
  }};
}

// Each word adds one storey. Buildings fill the first street before the
// skyline expands into the distance. The camera pulls back as it grows.
function city() {
  const vertices = [];
  for (const [axis,side] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]) {
    for (const i of [0,1,2,2,1,3]) {
      const v = [];
      v[axis]=side;
      v[(axis+1)%3]=(i&1) ? 1 : -1;
      v[(axis+2)%3]=(i&2) ? 1 : -1;
      vertices.push(...v);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  const body=new T.InstancedMesh(geometry,new T.ShaderMaterial({
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec3 p, tint;
      void main(){
        p=position;
        tint=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 p,tint;
      void main(){
        // The platform and every storey still share a single batch.
        if (tint.r<.05) {
          vec2 lane=abs(fract(p.xz*4.5)-.5);
          float line=1.-smoothstep(.008,.029,min(lane.x,lane.y));
          gl_FragColor=vec4(tint+vec3(.09,.24,.31)*line,1.);
        } else {
          float glass=step(abs(p.y),.54)*step(.45,sin((p.x+p.z)*10.));
          vec3 facade=tint*(.46+.24*p.y+.28*p.z);
          vec3 windowLight=mix(vec3(.29,.69,.89),vec3(1.,.74,.39),step(.19,tint.r));
          gl_FragColor=vec4(facade+windowLight*glass,1.);
        }
      }`,
  }),800);
  body.frustumCulled=false;
  const matrix=new T.Matrix4(), colour=new T.Color();
  let previous;
  return {body,draw(s,t,dt,still){
    if (s.words!==previous) {
      previous=s.words;
      const width=9, heights=Array(width*width).fill(0);
      body.count=1+Math.min(799,s.words);
      body.setMatrixAt(0,matrix.makeScale(1.17,.025,1.17).setPosition(0,-.84,0));
      body.setColorAt(0,colour.setRGB(.029,.068,.126));
      for(let i=1;i<body.count;i++) {
        const street=Math.min(width,1+Math.floor(Math.sqrt(i)/3));
        const id=(i*37+Math.floor(i/11)*13)%(street*width);
        const x=id%width, z=Math.floor(id/width);
        const rank=heights[id]++;
        body.setMatrixAt(i,matrix.makeScale(.109,.055,.108).setPosition(
          (x-4)*.26,-.75+rank*.113,(4-z)*.26));
        body.setColorAt(i,colour.setRGB(.11+.013*((rank*7+id)%9),.29,.39+.04*(id%4)));
      }
      body.instanceMatrix.needsUpdate=true;
      body.instanceColor.needsUpdate=true;
    }
    const zoom=1/(1+Math.min(1,s.words/370)*.68);
    s.zoom=still ? zoom : (s.zoom || 1)+(zoom-(s.zoom || 1))*Math.min(1,dt*4);
    body.rotation.set(.29,.26+.16*Math.sin(t*.35),0);
    body.scale.multiplyScalar(s.zoom);
  }};
}

function tide(jewels) {
  const {body,place,finish}=jewels(130);
  return {body,draw(s,t,dt,still){
    const lift=s.sentences*.47;
    s.lift=still ? lift : (s.lift || 0)+(lift-(s.lift || 0))*Math.min(1,dt*3);
    body.count=0;
    const oak=[.46,.23,.14];
    const wreck=-.62-s.lift;
    if (wreck>-2) {
      place(-.14,wreck,0,.24,oak,.94,1.35);
      place(.07,wreck+.5,.05,.038,oak,.64,-.24);
      place(.17,wreck+.74,.05,.03,oak,.35,1.35);
      for(let i=0;i<5;i++) place(i*.23-.62,wreck+i*.05-.085,.22,.069,[.93,.71,.26]);
    }
    for (let i=0;i<4;i++) {
      const y=((i*.95+5-(s.lift%3.8))%3.8)-1.9;
      const side=i%2 ? -1 : 1;
      const x=.77*Math.sin(t*.56+i*2.4);
      const face= Math.cos(t*.56+i*2.4)>0 ? 1 : -1;
      const tint=i%2 ? [.8,.54,.32] : [.19,.59,.67];
      place(x,y,side*.28,.115,tint,.26,Math.PI/2);
      place(x+face*.14,y+.025,side*.28+.09,.015,[1.6,1.1,.57]);
      for(const fin of [-1,1]) place(x-face*.26,y+fin*.055,side*.28,.045,tint,.11,fin*face*.8);
    }
    for(let i=0;i<Math.min(80,s.sentences*4);i++) {
      const k=(i*.618+t*.17)%1;
      place(Math.sin(i*1.7+t*.58)*.85,-1.4+k*2.8,.56,.016+.04*k,[.19,.83,1]);
    }
    finish();
  }};
}

export function vortexModel(mode,jewels) {
  return [ribbon,volcano,city,tide][mode-48](jewels);
}
