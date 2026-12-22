import * as T from "./three.bundle.js";

// Each habitat is one batch of coloured triangles and one of lights.
// Sites give the centres and depth layers of individual plants or structures.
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
        origin.y=mod(origin.y+1.2+clockTime*(.025+.067*seed),2.4)-1.2;
        origin.x+=.033*sin(phase*.72+layer*9.);
        intensity=.33+.16*sin(phase*1.5)+urge*.18;
      #elif defined(RAIN)
        origin.y=mod(origin.y+1.2-clockTime*(.035+.05*seed),2.4)-1.2;
        origin.x+=.018*sin(phase*.4+layer*7.);
        intensity=.22+.32*(.5+.5*sin(phase*1.4))+urge*.38;
      #elif defined(LIBRARY)
        origin.y=mod(origin.y+1.2+clockTime*(.014+.028*seed),2.4)-1.2;
        origin.x+=.024*sin(phase*.55+layer*11.);
        intensity=.38+.36*pow(.5+.5*sin(phase*2.6),3.)+urge*.55;
      #else
        origin.x+=.068*sin(phase*.48+layer*12.);
        origin.y+=.092*cos(phase*.62+seed*9.)+.08*urge;
        intensity=.15+.66*pow(.5+.5*sin(phase*2.1),4.)+.66*urge;
      #endif
      intensity*=smoothstep(.16,.85,max(abs(origin.x),abs(origin.y)));
      gl_PointSize=clamp(pixelSize*(.4+layer)*flex*(1.+urge*.35),2.,26.);
    #else
      #ifdef ABYSS
        if(flex<0.){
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
      #elif defined(LIBRARY)
        light*=1.+urge*.28*flex;
        v.y+=flex*.008*sin(phase*.8);
      #elif defined(AURORA)
        light+=vec3(.02,.18,.14)*flex*(.5+.5*sin(clockTime*.5+origin.x*4.+seed*6.))+vec3(.04,.12,.16)*urge*flex;
      #else
        v.x+=flex*(.009+.011*urge)*sin(clockTime*.65+origin.x*3.);
        v.z+=flex*.014*sin(phase*.93);
      #endif
    #endif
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
      #elif defined(RAIN)
        float a=halo*.38+(1.-smoothstep(.0,.28,abs(r-.68)))*.46;
      #else
        float a=halo*halo+.93*(1.-smoothstep(.03,.23,r));
      #endif
      gl_FragColor=vec4(light,intensity*a);
    #else
      gl_FragColor=vec4(light,1.);
    #endif
  }`;

function batch(uniforms,kind,motes) {
  const points=[],sites=[],tints=[],motion=[];
  function add(site,seed,flex,colour,...vertices) {
    for (const point of vertices) {
      points.push(...point);
      sites.push(...site);
      tints.push(...colour);
      motion.push(seed,flex);
    }
  }
  function quad(site,seed,flex,colour,a,b,c,d) {
    add(site,seed,flex,colour,a,b,c,a,c,d);
  }
  function finish() {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geometry.setAttribute("site",new T.Float32BufferAttribute(sites,3));
    geometry.setAttribute("tint",new T.Float32BufferAttribute(tints,3));
    geometry.setAttribute("motion",new T.Float32BufferAttribute(motion,2));
    const material=new T.ShaderMaterial({
      uniforms,
      defines:{
        AURORA:kind===1,
        ABYSS:kind===3,
        RAIN:kind===4,
        LIBRARY:kind===6,
        MOTES:motes,
      },
      vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      ...(motes ? {transparent:true,depthWrite:false,blending:T.AdditiveBlending} : {}),
    });
    const object=motes ? new T.Points(geometry,material) : new T.Mesh(geometry,material);
    object.frustumCulled=false;
    return object;
  }
  return {add,quad,finish};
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

// Aurora mountains: jagged snow peaks catching emerald-violet rim light.
function mountains(add,random) {
  for (let row=0;row<3;row++) {
    const n=22-row*4;
    for (let i=0;i<n;i++) {
      const x=((i+random()*.45)*2/(n-1)-1)*1.14;
      const edge=Math.min(1,Math.abs(x));
      const h=(.22-row*.04+.16*random()+Math.pow(edge,4)*.88);
      const w=.14+random()*.11;
      const site=[x,-1.08,.18+row*.32+random()*.06];
      const seed=random();
      const peak=[(random()-.5)*.05,h,0];
      const ridge=[0,h*.55,.04];
      const left=[-w,0,0], right=[w,0,0];
      const shade=1-row*.28;
      const dark=[.018*shade,.036*shade,.085*shade];
      const snow=[.045*shade,.16*shade,.21*shade];
      add(site,seed,1,snow,peak,left,ridge);
      add(site,seed,.35,dark,peak,ridge,right);
    }
  }
}

// Rain on glass: distant twilight gables and chimneys along the sill.
function rooftops({add,quad},random) {
  for (let row=0;row<2;row++) {
    const n=24-row*6;
    for (let i=0;i<n;i++) {
      const x=((i+random()*.35)*2/(n-1)-1)*1.12;
      const edge=Math.min(1,Math.abs(x));
      const h=.12+random()*.14+Math.pow(edge,5)*.62-row*.03;
      const w=.065+random()*.045;
      const site=[x,-1.09,.25+row*.38];
      const seed=random();
      const wall=[.016,.028+.015*row,.058+.02*row];
      quad(site,seed,0,wall,[-w,0,0],[w,0,0],[w,h,0],[-w,h,0]);
      add(site,seed,.1,wall,[-w-.01,h,0],[w+.01,h,0],[0,h+.075,0]);
      if (random()>.58) {
        const wy=h*.48, ww=w*.26;
        quad(site,seed,.4,[.28,.21,.11],[-ww,wy,.01],[ww,wy,.01],[ww,wy+.045,.01],[-ww,wy+.045,.01]);
      }
    }
  }
}

// Infinite Library: parallax wing bookcases, jewel-toned spines and ladders.
function libraryArchives({quad},random) {
  const palette=[[0.36,0.12,0.14],[0.11,0.25,0.34],[0.14,0.31,0.22],[0.38,0.27,0.11],[0.26,0.15,0.35]];
  for (const side of [-1,1]) {
    for (let tier=0;tier<3;tier++) {
      const x=side*(.74+tier*.14);
      const site=[x,-1.1,.22+tier*.3];
      const seed=random();
      const wood=[.075-.016*tier,.042-.009*tier,.028];
      const brass=[.46-.08*tier,.31-.05*tier,.12];
      const w=.17, top=2.15;
      quad(site,seed,0,wood,[-w,0,-.04],[w,0,-.04],[w,top,-.04],[-w,top,-.04]);
      quad(site,seed,0,wood,[-w,0,.02],[-w+.022,0,.02],[-w+.022,top,.02],[-w,top,.02]);
      quad(site,seed,0,wood,[w-.022,0,.02],[w,0,.02],[w,top,.02],[w-.022,top,.02]);
      for (let shelf=0;shelf<9;shelf++) {
        const y=.14+shelf*.22;
        quad(site,seed,.1,wood,[-w,y,.025],[w,y,.025],[w,y+.022,.025],[-w,y+.022,.025]);
        let cursor=-w+.026;
        while (cursor<w-.042) {
          const bw=.018+random()*.018;
          const bh=.13+random()*.055;
          const spine=palette[Math.floor(random()*palette.length)];
          quad(site,seed,.5,spine,[cursor,y+.022,.022],[cursor+bw,y+.022,.022],
            [cursor+bw,y+.022+bh,.022],[cursor,y+.022+bh,.022]);
          cursor+=bw+.004;
        }
      }
      if (tier===1) {
        const lx=-side*.11;
        for (const rail of [-.035,.035]) {
          quad(site,seed,.8,brass,[lx+rail,0,.05],[lx+rail+.012,0,.05],
            [lx+rail+.055,1.65,.03],[lx+rail+.043,1.65,.03]);
        }
        for (let r=0;r<10;r++) {
          const ry=.15+r*.15, shift=ry*.026;
          quad(site,seed,.8,brass,[lx-.035+shift,ry,.045],[lx+.047+shift,ry,.045],
            [lx+.047+shift,ry+.012,.045],[lx-.035+shift,ry+.012,.045]);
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

function habitat(uniforms,kind) {
  let seed=kind*317+353;
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  const solids=batch(uniforms,kind,false),lights=batch(uniforms,kind,true);
  if (kind===3) {
    abyssPlants(solids.add,random);
    for (const [x,y,layer,radius] of [
      [.84,-.27,.76,.103],[.66,-.43,.53,.069],[.87,.44,.44,.046],
      [-.85,.56,.51,.068],[-.68,.69,.24,.044],[-.91,-.34,.81,.078],
    ]) jellyfish(solids.add,[x,y,layer],random(),radius);
  } else if (kind===1) {
    mountains(solids.add,random);
  } else if (kind===4) {
    rooftops(solids,random);
  } else if (kind===6) {
    libraryArchives(solids,random);
  } else {
    forest(solids.add,random);
  }

  const moteCount=kind===4 ? 110 : kind===6 ? 140 : 168;
  for (let i=0;i<moteCount;i++) {
    const x=kind===6 ? (random()>.5 ? 1 : -1)*(.35+random()*.72) : random()*2-1;
    const y=kind===3 || kind===4 || kind===6 ? random()*2-1 :
      -.93+random()*(.52+Math.pow(x,4)*1.24);
    const tint=kind===3 ? [.31,.85,1] :
      kind===1 ? [.28,.95,.78] :
      kind===4 ? (i%3 ? [.95,.62,.28] : [.28,.72,1]) :
      kind===6 ? [1,.78+.18*random(),.32] :
      [1,.72+.26*random(),.19];
    const size=kind===4 ? .85+random()*.95 : .46+random()*.6;
    lights.add([x,y,.42+random()*.57],random(),size,tint,[0,0,0]);
  }
  const group=new T.Group();
  group.add(solids.finish(),lights.finish());
  return group;
}

const activeSkies=new Set([1,2,3,4,6]);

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
    if (!activeSkies.has(scenery)) {
      current=null;
      energy=0;
      return;
    }
    if (!habitats.has(scenery)) {
      const group=habitat(uniforms,scenery);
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
