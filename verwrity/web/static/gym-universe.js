import { hangar, hearts } from "./gym-fleet.js";
import { chainSky } from "./gym-chain-space.js";
import { biomes } from "./gym-biomes.js";
import { quickEffects } from "./gym-quick-space.js";
import { plotEffects } from "./gym-plot-space.js";
import { arcadeEffects } from "./gym-arcade-space.js";
import { bossEffects } from "./gym-boss-space.js";
import { atmosphereEffects } from "./gym-atmosphere-space.js";
import { regionEffects } from "./gym-regions-space.js";
import { galaxyVisuals } from "./gym-galaxy.js";
import { freeWriting } from "./gym-decks.js";
import * as T from "./three.bundle.js";
import { world, nebula, skyPass, palette } from "./gym-worlds.js";

const tau = Math.PI * 2;
const radius = 5;
const fov = 48;
const height = 2 * radius * Math.tan(fov*Math.PI/360);

// Perspective particles. A star's apparent size and its trail both depend
// on depth. The camera actually travels through this volume on every jump.
function stardust(uniforms) {
  const positions=[], seeds=[];
  for (let i=0;i<11000;i++) {
    positions.push(Math.random()*54-27, Math.random()*26-13, Math.random()*34-22);
    seeds.push(Math.random(),Math.random());
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("seed",new T.Float32BufferAttribute(seeds,2));
  return new T.Points(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec2 seed;
      uniform float time, speed, pulse, pixels, travel, scenery;
      varying float light, tail, tone;
      void main(){
        vec3 p=position;
        p.x+=.17*sin(time*.45+seed.y*35.);
        p.x=mod(p.x+27.-travel,54.)-27.;
        p.z=mod(p.z+22.+time*.23,34.)-22.;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float near=clamp(8./-mv.z, .32, 3.);
        light=(.57+.42*sin(seed.x*100.+time*1.8))*(.3+seed.y)*smoothstep(.2,2.,-mv.z);
        tone=seed.y;
        tail=1.+speed*5.;
        gl_PointSize=min(96.,(1.2+pow(seed.x,7.)*6.)*near*tail*pixels*(1.+pulse*.55));
        if(scenery>2.5 && scenery<4.5) light*=.39;
        if((scenery>1.5 && scenery<2.5 || scenery>5.5) && seed.x>.91){
          tone=1.7;
          light*=1.9;
          gl_PointSize*=2.2;
        }
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float light, tail, tone;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.y*=tail;
        float s=max(0.,1.-length(q)*2.);
        gl_FragColor=vec4(mix(vec3(.53,.76,1.),vec3(1.,.84,.6),tone),light*s*s*2.);
      }`,
  }));
}

// Short-lived, additive points. Store only positions and colours, never text.
// Project from the real caret through a raised arc to the chosen star.
function sparks(scene, camera, canvas,root) {
  const count=480;
  const geometry=new T.BufferGeometry();
  const positions=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  const colours=new T.Float32BufferAttribute(new Float32Array(count*3),3);
  geometry.setAttribute("position",positions);
  geometry.setAttribute("glow",colours);
  const points=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 glow;
      varying vec3 colour;
      void main(){
        colour=glow;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=18.;
      }`,
    fragmentShader:`
      varying vec3 colour;
      void main(){
        float a=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(colour,a*a*a);
      }`,
  }));
  points.frustumCulled=false;
  points.renderOrder=5;
  scene.add(points);
  let events=[];
  return {
    clear(){ events=[]; },
    burst(t,id,x,y,n,target) {
      const base=palette[id] || palette[0];
      for (let i=0;i<n;i++) {
        const a=Math.random()*tau, v=Math.random()*(target ? 26 : n>10 ? 210 : 44);
        const choice=[base,palette[7],palette[0],palette[4]][root.dataset.trail] || palette[0];
        events.push({x,y,t,dx:Math.cos(a)*v,dy:Math.sin(a)*v,colour:choice,
          duration:target ? .43+i*.004 : .27+Math.random()*.52, target});
      }
      if (events.length>count) events=events.slice(-count);
    },
    draw(time) {
      if (!events.length) { geometry.setDrawRange(0,0); return; }
      const width=canvas.clientWidth, height=canvas.clientHeight;
      events=events.filter(e=>time-e.t<e.duration);
      const point=new T.Vector3();
      events.forEach((e,i)=>{
        const k=(time-e.t)/e.duration, to=e.target;
        const x=e.x+e.dx*k+(to ? (to.x-e.x)*k : 0);
        const y=e.y+e.dy*k+(to ? (to.y-e.y)*k-95*Math.sin(k*Math.PI) : 0);
        point.set(x/width*2-1,1-y/height*2,.9).unproject(camera);
        positions.setXYZ(i,point.x,point.y,point.z);
        const gain=to ? 1-k*k : (1-k)*1.65;
        colours.setXYZ(i,...e.colour.map(c=>(c+.19)*gain));
      });
      geometry.setDrawRange(0,events.length);
      if (events.length) positions.needsUpdate=colours.needsUpdate=true;
    },
  };
}

// Regional constellation sky for My galaxy (Alt+Z). Uses only completion
// counts, favourite IDs and boss crowns — zero saved prose or labels.
function constellationDome(root,scene) {
  const group=new T.Group();
  scene.add(group);
  const stars=new T.InstancedMesh(new T.IcosahedronGeometry(.042,1),
    new T.MeshBasicMaterial({color:0xffffff}),2048);
  stars.frustumCulled=false;
  const crowns=new T.InstancedMesh(new T.RingGeometry(.075,.096,32),
    new T.MeshBasicMaterial({color:0xffd884,side:T.DoubleSide}),16);
  crowns.frustumCulled=false;
  const links=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshBasicMaterial({
    color:0xffd796,transparent:true,opacity:.46,blending:T.AdditiveBlending,depthWrite:false,
  }),128);
  links.frustumCulled=false;
  group.add(stars,crowns,links);

  const dummy=new T.Object3D(), colour=new T.Color();
  let signature="";
  function rebuild() {
    const info=galaxyVisuals.get(root);
    const total=Math.min(2048,Number(root.dataset.stars || 0));
    if (!info) {
      stars.count=total;
      crowns.count=0;
      links.count=0;
      links.visible=false;
      for (let i=0;i<total;i++) {
        const a=i*2.39996, r=.8+Math.sqrt(i%128)*.135;
        dummy.position.set(Math.cos(a)*r,Math.sin(a)*r,Math.sin(a*7)*.32);
        dummy.scale.setScalar(.56+.7*Math.cos(a)**2);
        dummy.rotation.set(0,0,0);
        dummy.updateMatrix();
        stars.setMatrixAt(i,dummy.matrix);
        stars.setColorAt(i,colour.setHex(0xffdc90));
      }
      if (total) {
        stars.instanceMatrix.needsUpdate=true;
        stars.instanceColor.needsUpdate=true;
      }
      return;
    }
    const {sectors,counts,crowned,favourites}=info;
    let starIdx=0, crownIdx=0, linkIdx=0;
    const litWorlds=[];
    sectors.forEach((ids,s)=>{
      const ring=s<8 ? 1.15 : 1.72;
      const baseAngle=(s<8 ? s/8 : (s-8)/(sectors.length-8))*tau+(s>=8 ? .21 : 0);
      const cx=Math.cos(baseAngle)*ring, cy=Math.sin(baseAngle)*ring*.78;
      const cz=Math.sin(baseAngle*2+s)*.38-.25;
      let prev=null;
      ids.forEach((id,k)=>{
        if (starIdx>=2048) return;
        const sub=k*tau/Math.max(1,ids.length)+s*.7;
        const spread=.19+.03*ids.length;
        const x=cx+Math.cos(sub)*spread;
        const y=cy+Math.sin(sub)*spread*.85;
        const z=cz+Math.cos(sub+s)*.11;
        const visits=counts[id] || 0;
        const fav=favourites.includes(id);
        const rgb=palette[id] || palette[0];
        dummy.position.set(x,y,z);
        dummy.rotation.set(s,k,0);
        dummy.scale.setScalar(visits ? Math.min(1.85,.92+Math.log2(visits+1)*.32)+(fav ? .22 : 0) : .34);
        dummy.updateMatrix();
        stars.setMatrixAt(starIdx,dummy.matrix);
        if (visits) {
          stars.setColorAt(starIdx,colour.setRGB(Math.min(1,rgb[0]+.22),Math.min(1,rgb[1]+.22),Math.min(1,rgb[2]+.22)));
          litWorlds.push({x,y,z,rgb,visits});
          if (prev && linkIdx<128) {
            const dist=Math.hypot(x-prev.x,y-prev.y,z-prev.z);
            dummy.position.set((prev.x+x)*.5,(prev.y+y)*.5,(prev.z+z)*.5);
            dummy.scale.set(1,1,1);
            dummy.lookAt(x,y,z);
            dummy.scale.set(.016,.016,dist);
            dummy.updateMatrix();
            links.setMatrixAt(linkIdx++,dummy.matrix);
          }
          prev={x,y,z};
        } else {
          stars.setColorAt(starIdx,colour.setRGB(.14,.21,.36));
        }
        starIdx++;
        if (crowned.includes(id) && crownIdx<16) {
          dummy.position.set(x,y,z);
          dummy.rotation.set(.3,0,s);
          dummy.scale.setScalar(1.25);
          dummy.updateMatrix();
          crowns.setMatrixAt(crownIdx++,dummy.matrix);
        }
      });
    });
    // Distribute remaining discovery stars around explored constellations.
    const extra=Math.max(0,Math.min(2048-starIdx,total-litWorlds.length));
    for (let i=0;i<extra && litWorlds.length;i++) {
      const host=litWorlds[i%litWorlds.length];
      const a=i*2.39996, d=.09+Math.sqrt((i%29)+1)*.048;
      dummy.position.set(host.x+Math.cos(a)*d,host.y+Math.sin(a)*d,host.z+Math.sin(a*3)*.08);
      dummy.scale.setScalar(.36+.26*(i%3));
      dummy.updateMatrix();
      stars.setMatrixAt(starIdx,dummy.matrix);
      stars.setColorAt(starIdx,colour.setRGB(...host.rgb));
      starIdx++;
    }
    stars.count=starIdx;
    crowns.count=crownIdx;
    crowns.visible=crownIdx>0;
    links.count=linkIdx;
    links.visible=linkIdx>0;
    if (starIdx) {
      stars.instanceMatrix.needsUpdate=true;
      stars.instanceColor.needsUpdate=true;
    }
    if (crownIdx) crowns.instanceMatrix.needsUpdate=true;
    if (linkIdx) links.instanceMatrix.needsUpdate=true;
  }

  return (visible,elapsed,compact,w,h,still)=>{
    group.visible=visible;
    if (!visible) return;
    const info=galaxyVisuals.get(root);
    const nextSig=root.dataset.stars+":"+(info ? info.stamp : "raw");
    if (nextSig!==signature) {
      signature=nextSig;
      rebuild();
    }
    group.rotation.set(.28,.12*Math.sin((still ? 0 : elapsed)*.22),(still ? 0 : elapsed)*.075);
    group.scale.setScalar(compact ? Math.min(.48,w/h*.68) : .96);
  };
}

// These exercises have their own focal object instead of a permanent globe.
function standalone(mode) {
  return [12,13,15,16,17].includes(mode) || (mode>=18 && mode<=31) || mode===33 || mode===34 ||
    (mode>=36 && mode<=51) || (mode>=55 && mode!==63);
}

export function universe(root,canvas,context) {
  const renderer=new T.WebGLRenderer({canvas,context,antialias:false,alpha:false});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(fov,1,.06,125);
  const uniforms={scenery:{value:0},time:{value:0},pulse:{value:0},speed:{value:0},pixels:{value:1},travel:{value:0},
    tint:{value:new T.Vector3(...palette[2])}};
  const worlds=new Map();
  function load(id) {
    if (worlds.has(id)) return;
    const body=world(id,uniforms,root);
    worlds.set(id,body);
    scene.add(body.group);
  }
  const arcadeDraw=arcadeEffects(root,scene,camera,canvas);
  const stage=new T.Group();
  scene.add(stage);
  let stageMode, departureScale=1;
  const focus=new T.Vector3();
  const bossDraw=bossEffects(root,stage,camera,canvas);
  const atmosphereDraw=atmosphereEffects(root,stage,camera,canvas);
  const regionDraw=regionEffects(root,stage,camera,canvas);
  const plotDraw=plotEffects(root,stage,camera,canvas);
  const drawGalaxyDome=constellationDome(root,scene);
  const sky=nebula(uniforms);
  const dust=stardust(uniforms);
  const trail=sparks(scene,camera,canvas,root);
  scene.add(dust);
  const paintSky=skyPass(sky,scene,renderer);
  const mapNodes = () => [...root.querySelectorAll(root.dataset.overlay ? "[data-planet]" : ".g-art")];
  const path=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0xffcf92,transparent:true,opacity:.57,blending:T.AdditiveBlending,
  }));
  scene.add(path);
  const span=12;
  const route=Array.from({length:97},(_,i)=>{
    const u=i/96;
    return new T.Vector3(span*u,-Math.sin(Math.PI*u)*.64,Math.sin(Math.PI*u)*4);
  });
  path.geometry.setFromPoints(route);
  const beacons=new T.InstancedMesh(new T.IcosahedronGeometry(.035,1),
    new T.MeshBasicMaterial({color:0xffda97}),25);
  route.forEach((p,i)=>{ if (i%4===0) beacons.setMatrixAt(i/4,new T.Matrix4().makeTranslation(p.x,p.y,p.z)); });
  path.add(beacons);
  const drawFleet=hangar(root,scene);
  const drawHearts=hearts(root,scene,camera);
  const drawChain=chainSky(root,stage);
  const biomeDraw=biomes(root,scene,camera);
  const quickDraw=quickEffects(root,stage,camera,canvas);

  const progress=root.querySelector("[data-progress]");
  const chain=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({
    transparent:true,opacity:.48,depthWrite:false,
  }));
  const links=new T.Float32BufferAttribute(new Float32Array(64*3),3);
  chain.geometry.setAttribute("position",links);
  chain.renderOrder=4;
  chain.frustumCulled=false;
  scene.add(chain);
  function constellation(id,map) {
    chain.visible=!freeWriting(id);
    if (!chain.visible) return;
    if (id==null) {
      chain.material.color.set(0xffcf92);
      map.forEach(({id},i)=>{
        const {position}=worlds.get(id).group;
        links.setXYZ(i,position.x,position.y,0);
      });
      links.needsUpdate=true;
      chain.geometry.setDrawRange(0,map.length);
      return;
    }
    chain.material.color.setRGB(...(palette[id] || palette[0]));
    const point=new T.Vector3();
    [...progress.children].forEach((star,i)=>{
      const r=star.getBoundingClientRect();
      point.set((r.x+r.width/2)/w*2-1,1-(r.y+r.height/2)/h*2,.88).unproject(camera);
      links.setXYZ(i,point.x,point.y,point.z);
    });
    links.needsUpdate=true;
    chain.geometry.setDrawRange(0,progress.childElementCount);
  }

  let w,h,origin=0,previousFlight,mapSlew=0,targetSlew=0,lastSector=0;
  let quality=.625, total=0, frames=0, fast=0, pending, late=0;
  function sample() {
    if (!pending) return;
    if (context.isContextLost()) { pending=null; return; }
    if (context.clientWaitSync(pending,0,0)===context.TIMEOUT_EXPIRED) late++;
    context.deleteSync(pending);
    pending=null;
  }
  function adapt(dt) {
    if (!dt) return;
    total+=dt;
    if (++frames<12) return;
    const mean=total/frames;
    const behind=late>=7 || mean>.032;
    fast=mean<.020 && late<=1 ? fast+1 : 0;
    total=frames=late=0;
    if (behind && quality>.5) quality=Math.max(.5,quality-(mean>.046 ? .25 : .125));
    else if (fast>=6 && quality<1) quality+=.125;
    else return;
    fast=0;
    resize();
  }
  function resize() {
    w=canvas.clientWidth; h=canvas.clientHeight;
    if (!w || !h) return;
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(1900000/(w*h)))*quality;
    uniforms.pixels.value=scale;
    if (renderer.getPixelRatio()!==scale) renderer.setPixelRatio(scale);
    if (canvas.width!==Math.floor(w*scale) || canvas.height!==Math.floor(h*scale)) renderer.setSize(w,h,false);
  }
  function draw({elapsed,mode,flight,pulse,yaw,pitch,still,approach,dt=0,interval=0,home=0,reveal=1}) {
    if (!w || !h || context.isContextLost()) return;
    if (!still) adapt(Math.min(.1,interval/1000));
    const overlay = root.dataset.overlay;
    const chart=overlay==="bridge" || overlay==="expeditions";
    const map = (chart || (!overlay && mode == null)) ? mapNodes().filter(node=>node.offsetWidth).map((node,i)=>({
      node,id:Number(node.dataset.planet ?? node.parentElement.dataset.game ?? i)
    })) : [];
    if (overlay) {
      mode = chart ? null : overlay === "history" ? 5 : 1;
      flight = null;
    }
    // Smoothly pan across the starfield when paging regions on the Star Map.
    const sector=Number(root.dataset.sector || 0);
    const totalSectors=Number(root.dataset.sectorTotal || 17);
    if (sector!==lastSector) {
      let diff=sector-lastSector;
      if (diff>totalSectors/2) diff-=totalSectors;
      if (diff<-totalSectors/2) diff+=totalSectors;
      targetSlew+=diff*3.2;
      lastSector=sector;
    }
    const slewBefore=mapSlew;
    mapSlew=still ? targetSlew : mapSlew+(targetSlew-mapSlew)*(1-Math.exp(-(dt || .016)*7));
    const slewSpeed=still ? 0 : Math.min(1,Math.abs(targetSlew-slewBefore)*.28);

    const t=flight?.progress || 0;
    const u=(1-Math.cos(Math.PI*t))/2;
    const bank=Math.sin(u*Math.PI);
    const compact=w<=850 || h<=590;
    const free=flight ? (freeWriting(flight.from) ? 1-u : 0)+(freeWriting(mode) ? u : 0) : Number(freeWriting(mode));
    let aimX=compact ? .5 : .765+.052*free;
    let aimY=compact ? .215 : .37+.07*free;
    if (approach) {
      const {rect,progress}=approach;
      aimX=aimX*progress+(rect.x+rect.width/2)/w*(1-progress);
      aimY=aimY*progress+(rect.y+rect.height/2)/h*(1-progress);
    }
    const distance=radius+bank*Math.max(8,14*h/w-5);
    const travel=span*u;
    camera.setViewOffset(w,h,(.5-aimX)*w*(1-bank),(.5-aimY)*h*(1-bank),w,h);
    camera.position.set(travel+yaw*.17-home*1.9,bank*.85+pitch*.12,distance-4.5*home*home);
    camera.rotation.z=bank*.16-home*.23;
    if (mode==null || overlay==="hearts") {
      camera.clearViewOffset();
      camera.position.set(mode==null && !overlay ? yaw*.14 : 0,mode==null && !overlay ? pitch*.1 : 0,radius);
    }
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    dust.position.x=travel;
    dust.geometry.setDrawRange(0,quality<=.75 ? 4600 : 11000);
    if (previousFlight && previousFlight!==flight) origin=(origin+span)%54;
    if (flight && flight!==previousFlight) departureScale=stage.scale.x;
    previousFlight=flight;
    uniforms.travel.value=(origin+travel+mapSlew)%54;
    uniforms.scenery.value=Number(root.dataset.sky||0);
    uniforms.time.value=elapsed;
    uniforms.speed.value=bank+home+slewSpeed+(approach ? .68*Math.sin(approach.progress*Math.PI) : 0);
    uniforms.pulse.value=pulse;
    uniforms.tint.value.set(...(palette[mode ?? 2] || palette[2]));
    path.visible=!!flight;
    if (flight) {
      uniforms.tint.value.lerp(new T.Vector3(...(palette[flight.from] || palette[2])),1-u);
    }
    const travelling = flight || approach || home || overlay;
    const solo=standalone(mode);
    const departing=flight && standalone(flight.from);
    const retreat=solo ? reveal : 0;
    if (mode==null) map.forEach(item=>load(item.id));
    else if (retreat<1) load(mode);
    if (flight && !departing) load(flight.from);
    worlds.forEach(({group,update},id)=>{
      group.visible=mode==null ? map.some(item=>item.id===id) :
        (id===mode && retreat<1) || (id===flight?.from && !departing);
      if (overlay==="galaxy" || overlay==="hearts") group.visible=false;
      if (!group.visible) return;
      update(elapsed,Number(root.dataset.turn || 0),still,quality);
      if (mode==null) {
        const r=map.find(item=>item.id===id).node.getBoundingClientRect();
        group.position.set((r.x+r.width/2-w/2)*height/h,(h/2-r.y-r.height/2)*height/h,0);
        group.scale.setScalar(r.width*.5*height/h);
      } else {
        const size=compact ? Math.min(.46,w/h*.65) : Math.min(1,w/h*.69);
        const targetSize=size*(freeWriting(id) || id===54 ? .84 : 1);
        group.scale.setScalar(!approach ? targetSize :
          targetSize*approach.progress+approach.rect.width*.5*height/h*(1-approach.progress));
        group.position.set(flight && id===mode ? span : 0,0,0);
        if (id===mode && retreat>0) {
          group.position.x+=size*retreat*3.8;
          group.position.y=size*retreat*2.7;
          group.position.z=-18*retreat*retreat;
          group.scale.multiplyScalar(1-retreat*retreat);
        }
      }
    });
    if (approach || flight || (overlay && mode != null) || (overlay && w<701)) chain.visible=false;
    else constellation(mode,map);
    if (still) trail.clear();
    trail.draw(elapsed);
    drawGalaxyDome(overlay==="galaxy",elapsed,compact,w,h,still);
    const port=mode!=null && !overlay && !home && !approach ? {
      radius:compact ? Math.min(.46,w/h*.65) : Math.min(1,w/h*.69),
      free:!!free, solo:solo || mode===54, chain:mode===55, aspect:w/h,
    } : null;
    drawFleet(elapsed,flight,overlay,compact,travel,bank,still,port);
    drawHearts(elapsed,overlay,w,h,still);
    arcadeDraw(elapsed,travelling,still);
    const leaving=departing && stageMode===flight.from && t<.27;
    const hidden=solo ? !reveal || overlay || home : travelling;
    if (!leaving) {
      drawChain(elapsed,mode===55 && !hidden,compact,still);
      bossDraw(elapsed,hidden,still);
      atmosphereDraw(elapsed,hidden,still);
      regionDraw(elapsed,hidden,still);
      plotDraw(elapsed,hidden,still);
      quickDraw(elapsed,hidden,still);
      stageMode=hidden ? null : mode;
    }
    const zoom=leaving ? departureScale*(1-t/.27)**2 : solo ? reveal : 1;
    stage.visible=!!leaving || !hidden;
    stage.scale.setScalar(zoom);
    stage.position.set(0,0,0);
    if (stage.visible && zoom<1) {
      if (stageMode===55) stage.position.x=leaving ? 0 : travel;
      else {
        focus.set(0,0,.91).unproject(camera);
        stage.position.set(leaving ? 0 : travel,0,leaving ? radius-(distance-focus.z) : focus.z);
        stage.position.multiplyScalar(1-zoom);
      }
    }
    biomeDraw(elapsed,overlay && overlay!=="galaxy" ? -1 : uniforms.scenery.value,still,w,h,flight);
    paintSky(camera,quality,canvas.width,canvas.height,mode,!!(flight || approach || home || still || slewSpeed>.01));
    renderer.render(scene,camera);
    if (!still && !home && !pending) pending=context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0);
  }
  function clear() {
    if (pending && !context.isContextLost()) context.deleteSync(pending);
    pending=null;
    trail.clear();
  }
  function frameRate(action) {
    if (action) return quality<=.75 ? 30 : 60;
    return quality<=.625 ? 20 : 30;
  }
  return {draw,resize,sample,burst:trail.burst,clear,frameRate};
}
