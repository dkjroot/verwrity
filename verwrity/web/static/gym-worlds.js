// All the light and terrain is generated in object space. The same geometry
// works at map scale, in transit and close enough to see the moons passing.
import * as T from "./three.bundle.js";
import { doorway } from "./gym-doorway.js";

const vertex = `
  varying vec3 p, n, eye;
  void main(){
    p = position;
    vec4 v = modelViewMatrix * vec4(position,1.);
    n = normalMatrix * normal;
    eye = -v.xyz;
    gl_Position = projectionMatrix * v;
  }`;

const noise = `
  float hash(vec3 a){
    a=fract(a*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise3(vec3 p){
    vec3 a=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    vec3 u=vec3(1,0,0), v=u.yxz, w=u.yzx;
    return mix(mix(mix(hash(a),hash(a+u),f.x),mix(hash(a+v),hash(a+v+u),f.x),f.y),
      mix(mix(hash(a+w),hash(a+w+u),f.x),mix(hash(a+w+v),hash(a+1.),f.x),f.y),f.z);
  }
  float clouds(vec3 p){
    float a=0., b=.53;
    for(int i=0;i<5;i++){
      a+=b*noise3(p);
      p=p.yzx*2.07+vec3(11.2,2.1,3.);
      b*=.51;
    }
    return a;
  }`;

function material(uniforms, shader, options = {}) {
  return new T.ShaderMaterial({
    uniforms, vertexShader:vertex,
    fragmentShader: `
      varying vec3 p, n, eye;
      uniform float time, pulse, scenery;
      uniform vec3 tint;
      ${noise}
      void main(){ ${shader} }
    `, ...options,
  });
}

export function nebula(uniforms) {
  return new T.Mesh(new T.SphereGeometry(90,32,16),material(uniforms,`
    vec3 d=normalize(p);
    vec3 q=d*4.+vec3(.012*time,0.,0.);
    float gas=clouds(q*1.6);
    float dust=clouds(q*4.+4.*gas);
    float w=abs(d.y-d.x*.32+.42*(gas-.47));
    float band=exp(-w*6.);
    float veins=pow(max(0.,dust+.25*gas-.19),3.)*band;
    vec3 ink=mix(vec3(.17,.24,.59),tint,gas);
    vec3 sky=vec3(.008,.015,.05)+ink*(.14*gas+veins*3.2)+vec3(.31,.23,.36)*veins;
    if (scenery>.5 && scenery<1.5) {
      float y=d.y-.16*sin(d.x*6.+time*.15)-.05*noise3(q*3.)+.22;
      float curtain=pow(noise3(vec3(d.x*90.,q.z*2.,time*.1)),2.);
      sky=sky*.64+mix(vec3(.03,.9,.61),vec3(.56,.3,.93),smoothstep(.0,.3,y))*
          exp(-abs(y)*6.)*smoothstep(-.024,.01,y)*(.28+curtain);
    } else if (scenery>5.5) {
      // Infinite Library: vaulted mahogany-indigo dome and warm lantern shafts.
      float arch=pow(max(0.,sin(d.x*11.)),6.)*smoothstep(-.35,.55,d.y);
      float glow=exp(-abs(d.y+.12)*3.2)*(.35+.65*gas);
      sky=sky*.28+vec3(.045,.022,.038)+vec3(.42,.22,.09)*glow+vec3(.55,.34,.14)*arch*.42;
      sky+=vec3(.78,.52,.22)*veins*1.35;
    } else if (scenery>4.5) {
      vec2 arc=d.xy-vec2(-.11,.12);
      float angle=atan(arc.y,arc.x);
      float edge=length(arc)-.235;
      float flare=noise3(vec3(cos(angle)*22.,sin(angle)*22.,time*.13));
      sky*=.63;
      sky+=vec3(1.,.49,.19)*exp(-abs(edge)*(15.-10.*flare))*(.36+flare);
      sky=mix(vec3(.009,.012,.039),sky,smoothstep(-.005,.004,edge));
      sky+=vec3(1.,.77,.43)*exp(-abs(edge)*190.);
    } else if (scenery>3.5) {
      sky=sky*.49+vec3(.04,.11,.23)*gas;
      for(int i=0;i<2;i++) {
        float layer=float(i);
        vec2 cell=d.xy*vec2(56.,8.)*(1.+layer*.6);
        cell.y+=time*(.64+.34*layer);
        float seed=hash(vec3(floor(cell),layer));
        vec2 drop=fract(cell)-vec2(.25+seed*.5,.27);
        drop.x+=.08*sin(seed*50.+drop.y*7.);
        float bead=length(drop*vec2(1.,6.));
        float run=exp(-abs(drop.x)*36.)*smoothstep(.0,.03,drop.y)*(1.-smoothstep(.06,.64,drop.y));
        sky+=vec3(.26,.54,.78)*step(.59,seed)*(exp(-abs(bead-.135)*26.)*.44+.18*run);
      }
    } else if (scenery>2.5) {
      float wave=d.x+.31*d.y+sin(d.y*4.+time*.26)*.023;
      float rays=pow(noise3(vec3(wave*36.,q.z,time*.06)),2.);
      vec3 sea=mix(vec3(.0,.022,.09),vec3(.01,.49,.57),smoothstep(-.26,.53,d.y));
      sky=sky*.19+sea*(.44+gas*.46+rays*.82);
    } else if (scenery>1.5) {
      sky=sky*.42+vec3(.0,.22,.14)*gas*gas;
    }
    gl_FragColor=vec4(sky,1.);
  `,{side:T.BackSide,depthWrite:false}));
}

// Shade the slowly drifting gas less often and at a lower resolution
// than the silhouettes, stars, ship and game. Keep the same animated
// sphere, camera and noise, including during a turn or a jump.
export function skyPass(sky,scene,renderer) {
  const distant=new T.Scene();
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const screen=new T.BufferGeometry();
  screen.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const background=new T.Mesh(screen,new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms:{gas:{value:target.texture}},
    vertexShader:`
      varying vec2 uvSky;
      void main(){uvSky=position.xy*.5+.5; gl_Position=vec4(position,1.);}
    `,
    fragmentShader:`
      uniform sampler2D gas;
      varying vec2 uvSky;
      void main(){gl_FragColor=texture2D(gas,uvSky);}
    `,
  }));
  background.frustumCulled=false;
  background.renderOrder=-10;
  scene.add(background);
  distant.add(sky);
  let last=-Infinity, previousMode, previousSky, previousOffset;
  const {time,scenery}=sky.material.uniforms;
  return (camera,quality,w,h,mode,moving)=>{
    const scale=quality<=.625 ? .42 : quality<1 ? .6 : .82;
    const width=Math.max(1,Math.round(w*scale)), height=Math.max(1,Math.round(h*scale));
    const offset=camera.view?.enabled ? camera.view.offsetX : 0;
    if (!moving && offset===previousOffset && scenery.value!==4 && previousMode===mode && previousSky===scenery.value &&
        target.width===width && target.height===height && time.value-last<.12) return;
    previousOffset=offset;
    previousMode=mode;
    previousSky=scenery.value;
    last=moving ? -Infinity : time.value;
    target.setSize(width,height);
    renderer.setRenderTarget(target);
    renderer.render(distant,camera);
    renderer.setRenderTarget(null);
  };
}

// Colours in display space, shared with the trail and particle shaders.
export const palette = [[1,.39,.075],[.69,.39,1],[.08,.79,1],
  [1,.37,.57],[.24,1,.74],[1,.72,.34],[.76,.61,1],[.35,.82,1],
  [1,.2,.055],[.12,.98,.87],[1,.63,.11],[.93,.13,.42],[.5,.86,1],
  [.92,.57,.2],[.4,.43,1],[.18,.98,.56],[1,.49,.81],[.6,.45,.96],
  [.93,.95,1],[.41,1,.74],[.77,.94,.15],[.88,.3,.08],[.13,.34,.98],[1,.54,.59],
  [.77,.09,1],[.07,.8,1],[.38,.94,.9],[.21,.46,1],[1,.72,.07],[.22,.97,.44],
  [.87,.05,.08],[.62,.4,.71],
  [.13,.55,1],[.04,.42,.25],[.75,.32,.83],[.32,.13,.51],
  [.35,.55,.81],[.16,.79,.79],[.76,.57,.38],[.55,.31,.88],
  [.61,.82,.3],[.1,.37,.65],[1,.27,.49],[.39,.73,1],
  [.19,.74,1],[.95,.58,.22],[.98,.26,.13],[.15,.88,.39],
  [.27,.11,.62],[.56,.11,.07],[.07,.3,.58],[.09,.54,.62],
  [1,.37,.26],[.99,.68,.52],[.48,.28,.78],[1,.69,.2],
  [.96,.11,.18],[1,.57,.08],[.19,.92,.47],[.71,.22,.99],
  [.19,.69,1],[.19,.24,.71],[.96,.75,.3],
  [.96,.64,.38],[.95,.78,.24],[.98,.46,.56],[.34,.88,.76],[.66,.58,1]];

const planet = `
  vec3 normal=normalize(n);
  float rim=1.-max(dot(normal,normalize(eye)),0.);
  vec3 dir=normalize(vec3(-.83,.54,-.22));
  float light=max(0.,dot(normal,dir));
  vec3 q=normalize(p);
  vec3 col;
  #ifdef SUN
    float heat=clouds(q*4.+time*.026);
    float flame=clouds(q*12.+heat*4.-time*.05);
    float cracks=pow(1.-abs(2.*flame-1.),9.);
    col=mix(vec3(.19,.016,.025),vec3(1.5,.37,.025),smoothstep(.26,.73,heat));
    col+=vec3(1.,.55,.15)*(cracks*.75+flame*flame*1.5+rim*rim);
    col*=.6+.62*light;
  #elif defined(VOID)
    col=vec3(.002,.004,.018)+tint*pow(rim,5.)*.5;
  #else
    float height=clouds(q*3.7);
    float cloud=clouds(q*vec3(6.,17.,6.)+height*4.+time*.013);
    float shoreline=smoothstep(.43,.53,height+cloud*.08);
    col=mix(vec3(.055,.099,.32),tint*.72,shoreline);
    col=mix(col,mix(tint,vec3(1.),.72),smoothstep(.47,.76,cloud));
    col*=.083+1.18*light;
    col+=vec3(1.,.67,.36)*smoothstep(.72,.85,noise3(q*135.))*shoreline*(1.-light)*.9;
    col+=vec3(.21,.32,.9)*pow(rim,2.)*(.28+light);
  #endif
  col+=(tint+.4)*pow(rim,3.)*(1.+pulse);
  gl_FragColor=vec4(col,1.);
`;

const ring = `
  float r=length(p.xy);
  float s=(r-1.06)/1.12;
  float a=atan(p.y,p.x);
  float swirl=a-time*(.29/r)+r*5.;
  float streak=noise3(vec3(cos(swirl)*2.,sin(swirl)*2.,r*79.));
  float bands=.5+.5*sin(r*213.+streak*2.);
  float opacity=(.17+.7*bands)*pow(streak+.19,2.);
  #ifdef VOID
    opacity+=1.8*exp(-s*5.)+.6*exp(-s*1.5)*bands;
  #else
    opacity*=smoothstep(.14,.3,s)*(1.-smoothstep(.46,.48,s)+smoothstep(.51,.52,s));
  #endif
  opacity*=1.-smoothstep(.64,1.,s);
  vec3 col=mix(tint,vec3(1.),min(1.,opacity*.58));
  gl_FragColor=vec4(col,min(1.,opacity)*(.85+pulse));
`;

const additive = {transparent:true, blending:T.AdditiveBlending, depthWrite:false};

// Two bodies share an orbit. On each new line the speaker's world brightens
// and the partner recedes. The text and its hit targets remain stationary.
function binary(shared, triple, root) {
  const group = new T.Group();
  const pair = (triple ? [1,3,4] : [1,3]).map(id=>{
    const uniforms = {...shared,tint:{value:new T.Vector3(...palette[id])}};
    const body = new T.Group();
    body.add(new T.Mesh(new T.SphereGeometry(1,56,32),material(uniforms,planet)));
    body.add(new T.Mesh(new T.SphereGeometry(1.38,40,28),material(uniforms,`
      float r=length(cross(normalize(n),normalize(eye)))*1.38;
      gl_FragColor=vec4(tint,exp(-max(0.,r-1.)*10.)*(.85+pulse));
    `,{...additive,side:T.BackSide})));
    group.add(body);
    return body;
  });
  const orbit = new T.Group();
  orbit.rotation.order="ZXY";
  orbit.rotation.x=1.19;
  orbit.rotation.z=.35;
  group.add(orbit);
  for (const id of [1,3]) {
    const ringMesh=new T.Mesh(new T.RingGeometry(1.07,2.18,160),material({
      ...shared,tint:{value:new T.Vector3(...palette[id])},
    },ring,{...additive,side:T.DoubleSide,forceSinglePass:true}));
    ringMesh.scale.setScalar(.86);
    ringMesh.position.z=id===1 ? .08 : -.08;
    orbit.add(ringMesh);
  }
  const spin=[0,0,0];
  if (triple) root.addEventListener("gym-spin",()=>{ spin[Number(root.dataset.spin)]=1; });
  let emphasis=0, last=0;
  return {group,update(t,turn,still) {
    emphasis=still ? turn : turn+(emphasis-turn)*Math.exp(-8*(t-last));
    const dt=t-last;
    last=t;
    orbit.rotation.z=.35+.1*Math.sin(t*.6);
    pair.forEach((body,i)=>{
      if (triple) {
        spin[i]=still ? 0 : Math.max(0,spin[i]-dt*1.4);
        const a=2.0944*i+1.57+.13*Math.sin(t*.44);
        body.position.set(Math.cos(a)*1.01,Math.sin(a)*.85,Math.sin(spin[i]*Math.PI)*.6);
        body.rotation.y=t*.22+spin[i]*Math.PI*2;
        body.scale.setScalar(.53+.11*Math.sin(spin[i]*Math.PI));
        return;
      }
      const side=i ? 1 : -1;
      const active=i ? emphasis : 1-emphasis;
      body.position.set(.77*side,side*(.28+.12*Math.sin(t*.52)),active*.37-.2);
      body.rotation.y=t*.13*side;
      body.scale.setScalar(.48+.2*active);
    });
  }};
}

export function world(id, shared, root) {
  if (id===54) return doorway(shared,root);
  if ([6,11,14].includes(id)) return binary(shared,id===14,root);
  const tintRGB = palette[id] || palette[0];
  const uniforms = {...shared, tint:{value:new T.Vector3(...tintRGB)}};
  const defines = id === 0 ? {SUN:1} :
    (id>=56 && id!==63) || [2,8,18,19,22,33,35,48,49,50,51].includes(id) ? {VOID:1} : {};
  const group = new T.Group();
  const globe = new T.Mesh(new T.SphereGeometry(1,80,48),material(uniforms,planet,{defines}));
  globe.rotation.z = -.24;
  group.add(globe);
  const halo = new T.Mesh(new T.SphereGeometry(1.65,56,40),material(uniforms,`
    float r=length(cross(normalize(n),normalize(eye)))*1.65;
    float k=max(0.,r-1.);
    float energy=exp(-k*6.)*.52+exp(-k*27.);
    #ifdef SUN
      energy*=.28+1.45*clouds(normalize(p)*9.-time*.13);
    #endif
    gl_FragColor=vec4(tint+.12,energy*(.7+pulse)*(1.-smoothstep(1.36,1.65,r)));
  `,{...additive,defines,side:T.BackSide}));
  group.add(halo);
  const belt = new T.Group();
  belt.rotation.order = "ZXY";
  belt.rotation.z = id === 1 ? -.43 : .36;
  belt.rotation.x = id === 2 ? 1.39 : 1.23;
  group.add(belt);
  if (id !== 0 && id !== 4 && id !== 7) {
    belt.add(new T.Mesh(new T.RingGeometry(1.06,2.18,192),material(uniforms,ring,
      {...additive,defines,side:T.DoubleSide,forceSinglePass:true})));
  }
  const rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshBasicMaterial(),id === 2 ? 550 : 1250);
  const fullCount=rocks.count;
  const rock = new T.Object3D();
  for (let i=0;i<rocks.count;i++) {
    const a=Math.random()*Math.PI*2;
    const r=1.3+Math.random()**1.5*1.08;
    rock.position.set(r*Math.cos(a),r*Math.sin(a),(Math.random()-.5)*(id === 0 ? .24 : .075));
    rock.rotation.set(a,r,i);
    const size=.0015+Math.random()**7*(id === 0 ? .034 : .01);
    rock.scale.set(size*1.5,size,size*.8);
    rock.updateMatrix();
    rocks.setMatrixAt(i,rock.matrix);
    rocks.setColorAt(i,new T.Color(...tintRGB).multiplyScalar(.04+Math.random()**3));
  }
  belt.add(rocks);
  const moons = new T.Group();
  if (![2,8,22].includes(id)) {
    const lunar = material(uniforms,`
      float light=max(0.,dot(normalize(n),normalize(vec3(-1.,.7,.1))));
      float rock=clouds(p*7.);
      gl_FragColor=vec4(vec3(.034,.02,.063)+(tint+.42)*light*(.25+rock),1.);
    `);
    for (const [x,y,size] of [[-1.42,.26,.14],[1.25,-1.05,.075]]) {
      const moon=new T.Mesh(new T.SphereGeometry(1,20,14),lunar);
      moon.scale.setScalar(size);
      moon.position.set(x,y,.24);
      moons.add(moon);
    }
    group.add(moons);
  }
  return {group, update(t,turn,still,quality) {
    rocks.count=quality<=.75 ? 180 : fullCount;
    globe.rotation.y=t*.065+id*1.1;
    belt.rotation.z=(id === 1 ? -.43 : id === 5 ? 1.1 : .36)+.07*Math.sin(t*.39);
    rocks.rotation.z=t*(id === 2 ? .46 : .16);
    moons.rotation.y=t*.19;
    moons.rotation.z=.3*Math.sin(t*.22);
  }};
}
