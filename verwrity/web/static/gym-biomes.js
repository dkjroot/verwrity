import * as T from "./three.bundle.js";

// Each habitat is one batch of coloured triangles and one of lights.
// Sites give the centres and depth layers of individual plants or animals.
// Project their local geometry in perspective behind the writing worlds.
const vertex = `
  attribute vec3 site;
  attribute vec3 tint;
  attribute vec2 motion;
  uniform float clockTime, urge, bank, nearLayer, pixelSize;
  uniform vec2 look;
  varying vec3 light;
  varying float intensity;
  void main(){
    float seed=motion.x, flex=motion.y;
    float phase=clockTime+seed*6.283185;
    vec2 origin=site.xy;
    float layer=site.z;
    vec3 v=position;
    vec2 lens=vec2(projectionMatrix[0].x,projectionMatrix[1].y);
    float aspect=lens.y/lens.x;
    light=tint;
    intensity=1.;
    #ifdef MOTES
      #ifdef ABYSS
        // Different rise rates, with a slow cross-current.
        origin.y=mod(origin.y+1.2+clockTime*(.025+.067*seed),2.4)-1.2;
        origin.x+=.033*sin(phase*.72+layer*9.);
        intensity=.33+.16*sin(phase*1.5)+urge*.18;
      #else
        origin.x+=.068*sin(phase*.48+layer*12.);
        origin.y+=.092*cos(phase*.62+seed*9.)+.08*urge;
        intensity=.15+.66*pow(.5+.5*sin(phase*2.1),4.)+.66*urge;
      #endif
      intensity*=smoothstep(.16,.85,max(abs(origin.x),abs(origin.y)));
      gl_PointSize=clamp(pixelSize*(.4+layer)*flex*(1.+urge*.35),2.,24.);
    #else
      #ifdef ABYSS
        if(flex<0.){
          // A contracting bell pushes the jelly upwards. The arms trail
          // the bell by a phase delay that increases towards their tips.
          float beat=sin(phase*1.5);
          float lag=max(0.,-flex-1.);
          v.xz*=1.+.105*beat;
          v.y*=1.-.16*beat;
          v.x+=lag*.023*sin(phase*1.5-3.*lag);
          origin.y+=.065*sin(phase*.56)+.019*beat+.043*urge;
          origin.x+=.095*cos(phase*.26+layer*8.);
          light*=.86+.14*beat+.34*urge;
        } else {
          v.x+=flex*(.056+.031*urge)*sin(phase*.61+v.y*3.);
          v.z+=flex*.037*cos(phase*.78+v.y*4.);
        }
      #else
        v.x+=flex*(.009+.011*urge)*sin(clockTime*.65+origin.x*3.);
        v.z+=flex*.014*sin(phase*.93);
      #endif
    #endif
    // Parallax is stronger near the viewer. During flight the canopy or
    // sea bed drops away and opens a corridor to the next world.
    origin+=look*(.15+layer);
    origin.x-=bank*(.045+.21*layer);
    origin.y+=sign(origin.y)*bank*(.24+.75*layer);
    float depth=nearLayer+19.*(1.-layer);
    vec2 offset=vec2(projectionMatrix[2].x,projectionMatrix[2].y);
    vec3 center=vec3((origin+offset)*depth/lens,-depth);
    v*=depth/lens.y*clamp(aspect+.29,.65,1.);
    gl_Position=projectionMatrix*vec4(center+v,1.);
  }`;

const fragment = `
  varying vec3 light;
  varying float intensity;
  void main(){
    #ifdef MOTES
      float r=length(gl_PointCoord-.5)*2.;
      float halo=max(0.,1.-r);
      #ifdef ABYSS
        float a=halo*.24+(1.-smoothstep(.0,.22,abs(r-.61)))*.7;
      #else
        float a=halo*halo+.93*(1.-smoothstep(.03,.23,r));
      #endif
      gl_FragColor=vec4(light,intensity*a);
    #else
      gl_FragColor=vec4(light,1.);
    #endif
  }`;

function batch(uniforms,abyss,motes) {
  const points=[],sites=[],tints=[],motion=[];
  function add(site,seed,flex,colour,...vertices) {
    for (const point of vertices) {
      points.push(...point);
      sites.push(...site);
      tints.push(...colour);
      motion.push(seed,flex);
    }
  }
  function finish() {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geometry.setAttribute("site",new T.Float32BufferAttribute(sites,3));
    geometry.setAttribute("tint",new T.Float32BufferAttribute(tints,3));
    geometry.setAttribute("motion",new T.Float32BufferAttribute(motion,2));
    const material=new T.ShaderMaterial({
      uniforms,defines:{ABYSS:abyss,MOTES:motes},vertexShader:vertex,fragmentShader:fragment,
      side:T.DoubleSide, ...(motes ? {transparent:true,depthWrite:false,blending:T.AdditiveBlending} : {}),
    });
    const object=motes ? new T.Points(geometry,material) : new T.Mesh(geometry,material);
    object.frustumCulled=false;
    return object;
  }
  return {add,finish};
}

const tau=Math.PI*2;
function forest(add,random) {
  for (let row=0;row<3;row++) {
    const n=40-row*9;
    for (let tree=0;tree<n;tree++) {
      const x=((tree+random()*.54)*2/(n-1)-1)*1.09;
      const edge=Math.min(1,Math.abs(x));
      const height=(.26-row*.054+.13*random()+Math.pow(edge,5)*1.45)*(.77+.34*random());
      const site=[x,-1.07,.14+row*.35+random()*.08];
      const seed=random();
      const tilt=(random()-.5)*.13*height;
      const radius=height*.26+.038;
      // Staggered skirts with broken, drooping outer boughs.
      for (let tier=0;tier<5;tier++) {
        const u=tier/5;
        const scale=(1-u*.79)*radius;
        const apex=[tilt*(u+.25),height*Math.min(1,u+.41),0];
        const ring=[];
        for (let i=0;i<10;i++) {
          const a=tau*i/10+seed+tier*.48;
          const r=scale*((i%2 ? .65 : .95)+random()*.12);
          ring.push([tilt*u+Math.cos(a)*r,height*(u+.044*(i%2)+random()*.043),Math.sin(a)*r]);
        }
        for (let i=0;i<10;i++) {
          const shade=(1-row*.35)*(.6+.38*random())*(.7+u*.45);
          const colour=[.012,.028+.218*shade,.069+.157*shade];
          add(site,seed,height*u,colour,apex,ring[i],ring[(i+1)%10]);
        }
      }
    }
  }
}

function abyssPlants(add,random) {
  for (let i=0;i<100;i++) {
    const x=(random()*2-1)*1.08;
    const depth=random();
    const site=[x,-1.08,depth], seed=random();
    const height=.18+random()*.23+Math.pow(Math.abs(x),6)*.75;
    const r=.01+random()*.034;
    const tilt=(random()-.5)*.28;
    function blade(t,side) {
      const span=side*r*Math.sin(t*Math.PI);
      return [t*tilt+span,t*height,span*Math.sin(seed*16+t*6)];
    }
    const colour=[.012,.26-.175*depth,.28-.102*depth];
    for (let j=0;j<7;j++) {
      const t=j/7,u=(j+1)/7;
      const lower=[blade(t,1),blade(t,-1)], upper=[blade(u,1),blade(u,-1)];
      for (const k of [0,1,2,2,1,3]) {
        add(site,seed,k<2?t:u,colour,k<2 ? lower[k] : upper[k-2]);
      }
    }
  }
}

function jellyfish(add,site,seed,size) {
  const point=(i,j)=>{
    const a=tau*i/14, theta=j*.27;
    const r=size*Math.sin(theta)*(1+.038*Math.sin(a*5));
    return [Math.cos(a)*r,Math.cos(theta)*size*.92,Math.sin(a)*r];
  };
  for (let j=0;j<6;j++) {
    for (let i=0;i<14;i++) {
      const shine=(i%2 ? .55 : .76)*(.35+.65*j/5);
      const colour=j===5 ? [.35,.91,.94] : [.09+.45*shine,.19+.52*shine,.42+.49*shine];
      const a=point(i,j), b=point(i+1,j), c=point(i,j+1), d=point(i+1,j+1);
      add(site,seed,-1,colour,a,b,c,c,b,d);
    }
  }
  for(let i=0;i<7;i++) {
    const a=tau*i/7;
    const arm=(v,side)=>[
      size*(Math.cos(a)*(.71-v*.32)+.12*Math.sin(v*8+a)+side*.028*(1-v)),
      -size*v*(1.8+.65*Math.sin(a*3)),
      size*Math.sin(a)*.56,
    ];
    for(let j=0;j<8;j++) {
      const t=j/8,u=(j+1)/8;
      const colour=[.18,.56-t*.34,.78-t*.39];
      for (const k of [0,1,2,2,1,3]) {
        const f=k<2?t:u;
        add(site,seed,-1-f,colour,arm(f,k%2 ? 1 : -1));
      }
    }
  }
}

function habitat(uniforms,abyss) {
  let seed=abyss ? 731 : 973;
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const solids=batch(uniforms,abyss,false),lights=batch(uniforms,abyss,true);
  if (abyss) {
    abyssPlants(solids.add,random);
    for (const [x,y,layer,radius] of [
      [.84,-.27,.76,.103],[.66,-.43,.53,.069],[.87,.44,.44,.046],
      [-.85,.56,.51,.068],[-.68,.69,.24,.044],[-.91,-.34,.81,.078],
    ]) jellyfish(solids.add,[x,y,layer],random(),radius);
  } else forest(solids.add,random);
  for (let i=0;i<168;i++) {
    const x=random()*2-1;
    const y=abyss ? random()*2-1 : -.93+random()*(.52+Math.pow(x,4)*1.24);
    const tint=abyss ? [.31,.85,1] : [1,.72+.26*random(),.19];
    lights.add([x,y,.42+random()*.57],random(),.46+random()*.6,tint,[0,0,0]);
  }
  const group=new T.Group();
  group.add(solids.finish(),lights.finish());
  return group;
}

export function biomes(root,scene,camera) {
  const uniforms={
    clockTime:{value:0}, urge:{value:0}, bank:{value:0}, nearLayer:{value:23},
    look:{value:[0,0]}, pixelSize:{value:12},
  };
  const habitats=new Map();
  let current,energy=0,previous=0;
  // React to the act of writing. No access to the text or individual keys.
  root.querySelector("[data-play] textarea").addEventListener("input",()=>{
    if (current) energy=Math.min(1,energy+.17);
  });
  return (time,scenery,still,w,h,flight)=>{
    if (current) current.visible=false;
    if (scenery!==2 && scenery!==3) {
      current=null;
      energy=0;
      return;
    }
    if (!habitats.has(scenery)) {
      const group=habitat(uniforms,scenery===3);
      habitats.set(scenery,group);
      scene.add(group);
    }
    current=habitats.get(scenery);
    current.visible=true;
    const dt=Math.min(.1,Math.max(0,time-previous));
    previous=time;
    energy=still ? 0 : energy*Math.exp(-dt*2.7);
    uniforms.clockTime.value=still ? 0 : time;
    uniforms.urge.value=energy;
    uniforms.bank.value=still ? 0 : Math.sin((flight?.progress || 0)*Math.PI);
    uniforms.nearLayer.value=Math.max(23,camera.position.z+6);
    const look=uniforms.look.value;
    look[0]=still ? 0 : -.16*Math.max(-.1,Math.min(.1,camera.position.x));
    look[1]=still ? 0 : -.16*Math.max(-.1,Math.min(.1,camera.position.y));
    uniforms.pixelSize.value=Math.min(16,Math.min(w,h)*.021);
  };
}
