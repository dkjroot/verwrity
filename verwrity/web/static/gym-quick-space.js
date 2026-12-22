import * as T from "./three.bundle.js";
import { starlight } from "./gym-starlight.js";
import { express } from "./gym-express.js";

const tau=Math.PI*2;
const {sin,cos}=Math;
const gold=[1.14,.78,.39], ice=[.38,.81,1.09], copper=[.83,.39,.28], plum=[.34,.29,.53];
const teal=[.16,.57,.61], ink=[.035,.066,.125], silver=[.51,.64,.79], white=[1.38,1.36,1.17];
const pearl=[.94,.88,.74], coral=[1.04,.46,.56];
const hues=[gold,ice,copper,teal,plum,silver];
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>x*x*(3-2*x);

function block() {
  const points=[];
  for (let axis=0;axis<3;axis++) for (const side of [-1,1]) {
    for (const corner of side===1 ? [0,1,2,2,1,3] : [0,2,1,2,3,1]) {
      const p=[];
      p[axis]=side;
      p[(axis+1)%3]=corner&1 ? 1 : -1;
      p[(axis+2)%3]=corner&2 ? 1 : -1;
      points.push(...p);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.computeVertexNormals();
  return geometry;
}

// All games share a small pool of geometry. One draw per occupied shape,
// even for hundreds of particles or a very deep run through the caverns.
function pieces() {
  const body=new T.Group(), instance=new T.Object3D(), colour=new T.Color();
  const material=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 n,eye,tint;
      void main(){
        mat4 model=modelViewMatrix*instanceMatrix;
        n=transpose(inverse(mat3(model)))*normal;
        vec4 p=model*vec4(position,1.);
        eye=-p.xyz;
        tint=instanceColor;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n,eye,tint;
      ${starlight}
      void main(){ gl_FragColor=vec4(starlight(tint,n,eye),1.); }`,
  });
  function shape(geometry,capacity) {
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.frustumCulled=false;
    body.add(mesh);
    return (x,y,z,tint,w,h=w,d=w,roll=0,pitch=0,yaw=0)=>{
      if (Math.min(w,h,d)<.0001 || mesh.count===capacity) return;
      instance.position.set(x,y,z);
      instance.scale.set(w,h,d);
      instance.rotation.set(pitch,yaw,roll,"ZYX");
      instance.updateMatrix();
      mesh.setMatrixAt(mesh.count,instance.matrix);
      mesh.setColorAt(mesh.count++,colour.setRGB(...tint));
    };
  }
  const gem=shape(new T.IcosahedronGeometry(1,0),520);
  const ball=shape(new T.IcosahedronGeometry(1,2),72);
  const box=shape(block(),180);
  const ring=shape(new T.RingGeometry(.944,1,72),18);
  const instances=body.children.slice();
  function begin() {
    for (const mesh of instances) mesh.count=0;
  }
  function end() {
    for (const mesh of instances) {
      mesh.visible=mesh.count>0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }
  }
  return {body,gem,ball,box,ring,begin,end};
}

function chain({ball,gem},{t,lit,age}) {
  for(let i=0;i<=6;i++) {
    const n=i*16;
    const active=!i || lit[i-1];
    const a=n*.102+t*.46;
    const x=1.26*cos(a), y=n*.022-1.056, z=.67*sin(a);
    ball(x,y,z,active ? hues[i%6] : ink,active ? .17 : .078);
    if (i===6) continue;
    for(let j=1;j<16;j++) {
      const p=a+j*.102;
      const r=lit[i] ? .03+.012*sin(j*.27-t*4) : .012;
      gem(1.26*cos(p),y+j*.022,.67*sin(p),lit[i] ? ice : silver,r);
    }
    if (lit[i] && age[i]<.6) {
      const p=a+age[i]*1.632/.6;
      ball(1.26*cos(p),y+age[i]*.352/.6,.67*sin(p),white,.1);
    }
  }
  if (lit.length===7) for(let j=1;j<36;j++) {
    const u=j/36;
    const a=t*.46+9.792*u;
    gem(1.26*cos(a),u*2.112-1.056,-.67*sin(a),lit[6]?gold:plum,.039);
  }
}

function fleet({gem,ball,ring},{t,lit,age,tiny}) {
  ring(0,0,.05,ice,1.45,1.45,1,.22,.92);
  for (let i=0;i<5;i++) {
    const lift=lit[i] ? ease(clamp(age[i]/1.35)) : 0;
    const orbit=i*tau/5+t*.31;
    const from=(i-2)*.42;
    const x=from*(1-lift)+1.42*cos(orbit)*lift;
    const y=-.78*(1-lift)+(.84*sin(orbit)+x*.22)*lift+.31*sin(lift*Math.PI);
    const z=.28+.71*sin(orbit)*lift;
    const angle=Math.atan2(1.42*sin(orbit),.84*cos(orbit))*lift;
    const size=(tiny ? .58 : 1)*(lit[i] ? 1 : .7);
    const dx=cos(angle)*size,dy=sin(angle)*size;
    const tint=lit[i] ? hues[i] : silver;
    gem(x,y,z,tint,size*.101,size*.235,size*.1,angle);
    ball(x-dy*.043,y+dx*.043,z+.084*size,ink,.043*size);
    for(const side of [-1,1]) {
      const px=x+dx*side*.106+dy*.095,py=y+dy*side*.106-dx*.095;
      gem(px,py,z,tint,size*.052,size*.129,size*.061,angle+side*.42);
    }
    if (!lit[i]) continue;
    const burn=.11+.22*sin(lift*Math.PI)+.04*sin(t*18);
    gem(x+dy*(.19+burn*.5),y-dx*(.19+burn*.5),z,white,.044*size,burn*size,.05*size,angle);
    for(let j=0;j<12;j++) {
      const u=(t*2+j/12)%1;
      const d=.24+burn+u*.52;
      gem(x+dy*d+dx*.07*sin(j*13),y-dx*d,z,ice,(1-u)*.024*size);
    }
  }
}

function cavern({gem,ball},{t,stage}) {
  const first=Math.floor(stage);
  ball(0,0,-.93,ink,1.31,1.31,.08);
  for(let layer=0;layer<9;layer++) {
    const id=first+layer;
    const depth=id-stage+1;
    const span=1.43*Math.exp(-depth*.285);
    const tint=hues[Math.floor(id/2)%6];
    const x=.17*sin(id*.86)*span, y=.16*cos(id*1.17)*span;
    for(let j=0;j<32;j++) {
      const a=j*tau/32+id*.375+.035*t;
      const r=span*(1+.075*cos(j*14+id));
      const z=.91-.19*depth+.05*sin(j*91);
      const stone=[.035+tint[0]*.13,.035+tint[1]*.13,.06+tint[2]*.18];
      gem(x+r*cos(a),y+r*sin(a),z,stone,.28*r,.31*r,.16*r,a+.11,id+j);
      if ((j+id)%4===0) {
        gem(x+r*.77*cos(a),y+r*.77*sin(a),z+.094,tint,.22*r,.064*r,.05*r,a);
      }
    }
  }
  ball(0,0,-.73,ice,.064+.009*sin(t*4));
}

function seed({ball,gem},{t,length}) {
  const glow=1-Math.exp(-length/4);
  const r=.11+glow*.39;
  ball(0,0,.35,white,r);
  for(let i=0;i<12;i++) {
    const a=t*.31+tau*i/12;
    const size=glow*(i%2 ? .47 : .81)+.09;
    gem(cos(a)*size,sin(a)*size,.26, i%2 ? gold : ice,size*.72,.077,.043,a);
  }
}

function ripple({ring,gem},{t,matches,since}) {
  if (!matches) {
    gem(0,0,0,ice,.14,.32,.16,t*.19,.2,t*.55);
    ring(0,0,0,teal,.78,.78,1,t*.18,1.16);
    ring(0,0,0,silver,.94,.94,1,-t*.13,-1.03);
    return;
  }
  const fade=clamp(since/1.28);
  for (let i=0;i<5;i++) {
    const p=clamp(fade*1.42-i*.101);
    if (p<=0 || p>=1) continue;
    const r=.25+p*1.35;
    const light=2*sin(p*Math.PI);
    ring(0,0,.33,[light,light*.23,light*.31],r,r,1,.34,-.46);
  }
  for (let i=0;i<matches;i++) {
    const r=.84+.12*i+.025*cos(t*3);
    ring(0,0,.12,copper,r,r,1,.11*i,-.22);
  }
}

const cuts=[[1,2,3,4,4,3,2,1],[4,3,2,1,1,2,3,4],[1,2,3,2,1,2,3,2]];
function diamond({gem,ring},{t,lit,age,pattern}) {
  const sizes=cuts[pattern] || cuts[0];
  const spin=.36*sin(t*.52);
  ring(0,0,-.52,ice,1.2,1.2,1,0,0,1.05);
  for (let i=0;i<8;i++) {
    const k=lit[i] ? ease(clamp(age[i]/.45)) : 0;
    const row=sizes[i];
    for(let j=0;j<row;j++) {
      const x=pattern===2 ? (i-3.5)*.31 : (j-(row-1)*.5)*.42;
      const y=pattern===2 ? .52*cos(i*tau/4+Math.PI)+(j-(row-1)*.5)*.35 : (3.5-i)*.317;
      const z=.33*Math.cos(x*2.2);
      const tint=lit[i] ? [.15+.08*i,.96-.06*i,1.7] : [.07,.16,.42];
      const r=.09+(pattern===2 ? .12 : .18)*k;
      gem(x*cos(spin)+z*sin(spin),y,z*cos(spin)-x*sin(spin),tint,r,r*1.4,r,.14*i,t*.21,spin);
    }
  }
}

function galaxy({ball,gem},{t,stage}) {
  const r=1-clamp(stage/4);
  ball(0,0,0,white,.11+.17*(1-r));
  for(let i=0;i<420;i++) {
    const u=(i+1)/420;
    const angle=u*6.4+(i%3)*tau/3+.27*t+.14*sin(i*13.2);
    const d=r*(.15+1.27*u);
    const x=cos(angle)*d;
    gem(x,sin(angle)*d*.61+.3*x+.09*cos(74*i)*r,sin(angle)*d*.5,
      hues[i%6],(.017+.024*(i%9===0))*r);
  }
}

function glyph({box,ball},{t,lit,length}) {
  for(let i=0;i<4;i++) {
    const a=t*.22+i*tau/4;
    const x=.84*cos(a), y=.84*sin(a);
    ball(x,y,0,lit[i]?hues[i]:silver,.091);
    if(!lit[i]) continue;
    for(let j=0;j<4;j++) {
      const b=a+j*.76+.48*sin(length*.24+i);
      box(x+.26*cos(b),y+.26*sin(b),.1,hues[i],.31,.036,.038,b+(i%2)*.69);
    }
  }
}

function trophy({ball,box,ring,gem},{t,lit,filled}) {
  const brass=filled===3 ? gold : [.65,.45,.25];
  box(0,-.97,0,ink,.65,.16,.25);
  box(0,-.86,.25,brass,.59,.018,.032);
  gem(0,-.63,0,brass,.22,.43,.18);
  for(const side of [-1,1]) {
    ring(side*.53,.24,-.18,brass,.33,.48,1,-side*.44);
    gem(side*.34,.04,0,brass,.15,.74,.17,-side*.69);
  }
  const spin=t*.64;
  ring(0,.55,0,gold,.73,.72,.73,.24,1.29,spin);
  gem(0,.56+.055*sin(2*t),0,ice,.27,.59,.27,.12,.18,spin);
  lit.forEach((on,i)=>ball((i-1)*.32,-.97,.27,on ? gold : plum,.048));
}

function seal({ring,gem,box},{t,lit}) {
  for(let i=0;i<4;i++) {
    const tint=lit[i]?gold:plum;
    const r=1.3-i*.235;
    const a=t*.48*(i%2?-1:1);
    ring(0,0,i*.14,tint,r,r,1,a,lit[i]?0:.74);
    for(let j=0;j<6;j++) {
      const b=tau*j/6+a;
      gem(cos(b)*r,sin(b)*r,i*.14,tint,.096,.096,.11,b);
    }
  }
  box(0,0,.69,gold,.24,.051,.062);
  box(0,0,.69,gold,.051,.24,.062);
}

function headset({box,ball,gem},{t,length,filled}) {
  for (let i=0;i<=32;i++) {
    const a=tau*.5*i/32;
    gem(1.34*cos(a),1.32*sin(a),0,ice,.1,.145,.1,a);
  }
  for(const side of [-1,1]) {
    ball(side*1.27,-.026,0,ink,.29,.47,.285);
    ball(side*1.29,-.026,.16,ice,.211,.39,.22);
  }
  box(.9,-.62,.43,silver,.55,.05,.054,.65);
  ball(.46,-.94,.45,copper,.184,.088,.09);
  for(let i=-7;i<=7;i++) {
    const height=.043+(.065+.22*(length>0))*Math.abs(sin(i*1.12+t*5+length));
    box(i*.125,0,.83,hues[filled],.039,height,.059);
  }
}

function candles({ball,box,gem},{t,lit}) {
  lit.forEach((on,i)=>{
    const x=(i-1.5)*.53,y=.23*cos(i*2);
    box(x,y-.14,0,on?white:silver,.16,.42,.16);
    box(x,y+.33,0,ink,.016,.052,.016);
    if (!on) return;
    const size=.17+.04*sin(t*9+i);
    gem(x,y+.51,0,gold,.12,size,.12,.14*sin(t*5+i));
    ball(x,y+.46,.072,white,.058,.112,.059);
    for(let j=0;j<9;j++) {
      const u=(t*.52+j*.618)%1;
      gem(x+.1*sin(t+j),y+.59+.48*u,.12,gold,.024*(1-u));
    }
  });
}

function train(art,state) {
  if (!art.express) {
    art.express=express();
    art.body.add(art.express.body);
  }
  art.express.body.visible=true;
  art.express.draw(state);
}

function senses({gem,ball,ring},{t,length}) {
  const focus=1-Math.exp(-length/28);
  const r=1.15-.44*focus;
  for(let i=0;i<5;i++) {
    const a=tau*i/5+.15*t;
    const x=r*sin(a), y=r*cos(a);
    const aperture=i===0 ? .24+.22*focus : .24-.22*focus;
    ring(x,y,.42,hues[i],.27,aperture,1,-a);
    ball(x,y,.43,ink,.238,aperture*.93,.12,-a);
    gem(x,y,.55,i===0?white:hues[i],aperture*.48,aperture*.48,.069,t*.49);
  }
}

function storm({ball,gem},{t,length}) {
  const rain=1-Math.exp(-length/26);
  for(let i=0;i<12;i++) {
    const x=(i-5.5)*.187;
    const y=.48+.133*sin(t*.77+i*.52)+.38*(1-x*x);
    const light=.48+.17*cos(i*8)-.26*rain;
    ball(x,y,sin(i*11)*.39,[light,light+.1,light+.25],.33,.21+.16*cos(i*8)**2,.29);
  }
  for(let i=0;i<rain*140;i++) {
    const k=(t*(.81+.18*sin(i*73))+i*.618)%1;
    const x=sin(i*7.3)*1.07-k*.23;
    gem(x,.58-k*1.65,sin(i*4.1)*.61,ice,.019,.126*(1-k*.52),.019,-.14);
  }
}

function radio({box,ball,gem,ring},{t,length}) {
  const tilt=.26*sin(t*.77);
  box(0,-.55,0,silver,.096,.54,.092);
  box(0,-1,0,ink,.52,.072,.26);
  for(let j=-8;j<=8;j++) {
    const x=j*.126, y=.27*x*x;
    box(x,y+.21*x,0,silver,.075,.078,.34,.21+x*.5,tilt);
  }
  box(-.066,.245,.11,ice,.034,.34,.048,.24);
  ball(-.16,.54,.11,length ? gold : copper,.117);
  const signal=1-Math.exp(-length/11);
  for(let i=0;i<4;i++){
    const k=(t*.54+i/4)%1;
    const light=(1-k)*signal;
    const r=.18+k*.84;
    ring(-.16-k*.33,.54+k*.75,.14,[.42*light,light,1.5*light],r,r,.1,.22,1.36);
  }
  for(let i=0;i<length%17;i++) gem((i-8)*.086,-.99,.32,ice,.03);
}

function translator({box,gem,ring},{t,length}) {
  const arrival=1-Math.exp(-length/32);
  for(const side of [-1,1]) {
    const cx=.57*side;
    ring(cx,0,-.1,side<0 ? ice:gold,.8,1.02,.2,0,.41*side);
    for(let i=0;i<9;i++) {
      const a=i*tau/9+t*.36*side;
      const x=cx+.62*sin(a), y=.84*cos(a);
      const r=side<0 ? (1-arrival) : arrival;
      box(x,y,0,side<0?ice:gold,.051*r,.135*r,.05*r,a+side*i);
      gem(x+.079,y,.085,white,.032*r,.087*r,.04*r,a+.74);
    }
  }
  for(let i=0;i<42;i++) {
    const u=(i*.618+t*.31)%1;
    gem(u*1.08-.54,.26*sin(tau*u+i),.29,u<.5 ? ice:gold,.03*sin(u*Math.PI));
  }
}

function discovery({ball,gem,ring},{t,stage,length}) {
  const uncover=clamp((stage+Math.min(1,length/23))/3);
  const open=.06+.55*uncover;
  ball(0,0,0,ink,1.07,1.07,.25);
  ring(0,0,.21,silver,1.06,1.06,1);
  ring(0,0,.28,gold,open,open,1);
  gem(0,0,.32,ice,open*.53,open*.53,.09,t*.32);
  for(let i=0;i<16;i++) {
    const a=tau*i/16+t*.13, r=.56+.43*open;
    gem(r*cos(a),r*sin(a),.29,i%2 ? plum : teal,.61-open*.43,.19,.064,a+.48+open*.36);
  }
}

function partners({ball,gem,ring},{t,lit,stage}) {
  const tilt=.38*sin(t*.34);
  for(const side of [-1,1]) {
    const a=t*.34+(side===1 ? Math.PI : 0);
    const tint=side===1 ? copper : ice;
    const pulse=.37+.074*side*cos(stage*Math.PI);
    const x=cos(a)*1.01,y=sin(a)*.74+x*tilt;
    ball(x,y,sin(a)*.41,tint,pulse);
    ring(x,y,sin(a)*.41,tint,pulse*1.44,pulse*1.44,.1,side*.47,1.32);
    for(let i=0;i<lit.length;i++) {
      if(!lit[i] || i%2!==(side===1?0:1)) continue;
      const k=(t*.23+i/3)%1;
      gem(x*(1-k),y*(1-k)+side*.32*sin(k*Math.PI),.57,tint,.11,.075,.044,i+.72*t);
    }
  }
}

function interview({box,ball,ring},{t,lit,length}) {
  box(0,-.63,.13,silver,.064,.56,.062);
  ball(0,-1.07,.13,ink,.59,.11,.38);
  ball(0,.31,.22,silver,.41,.7,.35);
  for(let j=-4;j<=4;j++) {
    const r=Math.sqrt(1-(j*.19)**2);
    box(0,.31+j*.128,.22+.31*r,ink,.29*r,.033,.058);
  }
  ring(0,.2,.12,gold,.57,.91,.18);
  for(const side of [-1,1]) for(let i=0;i<lit.length;i++) {
    const h=.084+.31*Math.abs(sin(t*3+i*2+length*.28));
    box(side*(.76+i*.13),.29,0,lit[i]?gold:ice,.034,lit[i]?h:h*.42,.047);
  }
}

function paradox({box,gem,ring},{t,lit,filled}) {
  for(let i=0;i<5;i++) {
    const a=i*tau/5+t*.39;
    const b=.51+.23*cos(t*.54+i*1.4);
    const tint=lit[i]?hues[i]:silver;
    const r=1.27-.14*i;
    ring(0,0,0,tint,r,r,.11,a,b,1.03);
    box(r*cos(a),r*sin(a),.24*cos(b),tint,.136,.089,.139,a,t+i,b);
  }
  gem(0,0,.22,ice,.26+.077*filled,.55,.33,t*.75,1.14,t);
}

function genres({box,gem},{t,length}) {
  const close=1-Math.exp(-length/33);
  for(const side of [-1,1]) {
    const x=side*(.92-.48*close);
    const tilt=side*(.37-.21*close);
    const y=.17*sin(t*.79)*side*(1-close);
    const colour=side<0?ice:copper;
    box(x,y,.11,colour,.416,.63,.201,tilt,0,side*.33);
    box(x,y,.29,pearl,.373,.59,.14,tilt,0,side*.31);
    for(let j=-3;j<=3;j++) {
      const u=j*.127;
      box(x-u*sin(tilt),y+u*cos(tilt),.48,ink,.24-.07*cos(j*7),.018,.017,tilt);
    }
  }
  for(let i=0;i<close*60;i++) {
    const k=(i*.612+t*.32)%1;
    gem(.44*k*sin(i*4.7),.39+k,.21*cos(i),hues[i%6],.039*(1-k));
  }
}

// Mode 64 · The Redactor: 5x4 monolith grid; redacted tiles sink into shadow,
// surviving tiles step forward in gold like a constellation cipher.
function redactorModel({box,gem,ring},{t,stage,length,redacted,redactTotal}) {
  const activeStage=stage>.5;
  const total=Math.max(1,redactTotal || 20);
  const cutRatio=activeStage ? clamp(redacted/total) : 0;
  const draftFill=clamp(length/90);
  box(0,0,-.18,ink,1.18,.94,.06);
  ring(0,0,-.12,activeStage ? gold : silver,1.34,1.34,1,t*.12,.35);
  for (let row=0;row<4;row++) {
    for (let col=0;col<5;col++) {
      const idx=row*5+col;
      const x=(col-2)*.42, y=(1.5-row)*.38;
      const order=((idx*7+3)%20)/20;
      const struck=activeStage && order<cutRatio;
      const ready=activeStage || order<draftFill+.08;
      const z=struck ? -.09 : activeStage ? .16+.04*sin(t*2+idx) : .04;
      const tint=struck ? [.03,.05,.09] : activeStage ? gold : ready ? ice : plum;
      box(x,y,z,tint,.16,.095,.055,0,0,struck ? 0 : .05*sin(t+idx));
      if (activeStage && !struck) gem(x,y,z+.09,white,.036);
    }
  }
}

// Mode 65 · Margin Notes: open diptych codex with printed bars and biro sparks.
function marginModel({box,gem},{t,lit,stage}) {
  const marginTurn=Math.round(stage)%2===1;
  const sway=.12*sin(t*.6)+(marginTurn ? -.14 : .14);
  for (const side of [-1,1]) {
    const x=side*.56;
    box(x,0,0,ink,.52,.84,.05,0,0,side*-.28+sway*.3);
    box(x,0,.04,side<0 ? pearl : [.98,.92,.82],.48,.78,.035,0,0,side*-.28+sway*.3);
  }
  for (let i=0;i<3;i++) {
    const y=.44-i*.44;
    const printed=!!lit[i*2];
    const scribbled=!!lit[i*2+1];
    box(-.54,y+.06,.12,printed ? ice : silver,.32,.038,.025);
    box(-.54,y-.05,.12,printed ? silver : plum,.25,.028,.022);
    const tilt=.14*(i-1);
    box(.56,y,.14,scribbled ? coral : plum,.3,.036,.028,tilt);
    if (scribbled) {
      for (let k=0;k<4;k++) {
        const a=t*1.6+i*2+k*1.5;
        gem(.58+.24*cos(a),y+.11*sin(a),.22,gold,.038,.062,.032,a);
      }
    }
  }
}

// Mode 66 · The Alibi: twin balance scales and intersecting searchlight rings.
function alibiModel({box,ball,gem,ring},{t,lit,stage}) {
  const tilt=lit[2] ? 0 : lit[1] ? -.26 : lit[0] ? .26 : .14*sin(t*1.1);
  box(0,-.52,0,silver,.06,.64,.06);
  box(0,-1.1,0,ink,.58,.08,.28);
  box(0,.14,0,gold,1.18,.042,.048,tilt);
  ball(0,.14,.06,white,.09);
  for (const side of [-1,1]) {
    const idx=side<0 ? 0 : 1;
    const px=side*1.04*cos(tilt), py=.14+side*1.04*sin(tilt)-.44;
    const tint=lit[idx] ? (side<0 ? ice : copper) : silver;
    box(px,py+.22,0,silver,.018,.22,.018);
    ring(px,py,0,tint,.32,.32,1,0,1.35);
    if (lit[idx] || Math.round(stage)===idx) {
      gem(px,py+.1,0,tint,.14,.21,.14,t*.5*side);
    }
    ring(side*.34,-.18,-.12,tint,.88,.88,1,t*.22*side,.78*side);
  }
  if (lit[2] || Math.round(stage)===2) {
    const pulse=.22+.03*sin(t*3);
    gem(0,.54,.12,gold,pulse,pulse*1.55,pulse,t*.7,.3,t*.5);
    ring(0,.54,.12,white,.42,.42,1,-t*.4,.4);
  }
}

// Mode 67 · Empty Room: stone doorway arch & sundial orb sweeping three eras.
function emptyRoomModel({box,ball,gem,ring},{t,stage,lit}) {
  const era=clamp(stage/2);
  const sunAngle=Math.PI*(1-era);
  const sx=1.18*cos(sunAngle), sy=-.18+1.06*sin(sunAngle);
  const sunTint=era<.35 ? ice : era<.7 ? gold : [.78,.52,1.15];
  ball(sx,sy,-.12,sunTint,.19+.02*sin(t*2.4));
  ring(sx,sy,-.12,white,.31,.31,1,t*.4,.5);
  // Plinth and empty doorway threshold.
  box(0,-.88,0,ink,.98,.08,.56);
  ring(0,-.82,0,gold,.76,.76,1,0,1.52);
  for (const side of [-1,1]) {
    box(side*.42,-.24,0,silver,.095,.62,.12);
    if (era>.65 || lit[2]) {
      for (let v=0;v<4;v++) {
        gem(side*(.48+.05*sin(v*2)),-.68+v*.26,.12,teal,.055,.09,.045,side*.4);
      }
    }
  }
  box(0,.42,0,silver,.56,.085,.14);
  // Shadow beam sweeping across the floor as the decades pass.
  box(-.48*cos(sunAngle),-.81,.08,plum,.44,.014,.065,0,0,sunAngle*.5);
  for (let i=0;i<3;i++) {
    const a=Math.PI*(1-i/2);
    ball(.76*cos(a),-.8,.48*sin(a),lit[i] ? hues[i] : silver,lit[i] ? .068 : .038);
  }
}

const models={20:chain,21:fleet,22:cavern,23:seed,24:ripple,25:diamond,26:galaxy,
  27:glyph,28:trophy,29:seal,30:headset,31:candles,36:senses,37:storm,38:train,
  39:radio,40:translator,41:discovery,42:partners,43:interview,44:paradox,45:genres,
  64:redactorModel,65:marginModel,66:alibiModel,67:emptyRoomModel};

export function quickEffects(root,scene,camera,canvas) {
  const progress=root.querySelector("[data-progress]");
  const input=root.querySelector("textarea");
  const tally=root.querySelector("[data-tally]");
  const context=root.querySelector("[data-context]");
  const edge=new T.Vector3();
  let art,state,last;
  return (time,travelling,still)=>{
    const mode=Number(root.dataset.modeId);
    if (art) art.body.visible=false;
    if (state?.mode!==mode) state=null;
    if (!models[mode] || travelling) {last=null; return;}
    if (!art) {
      art=pieces();
      scene.add(art.body);
    }
    if (!state) state={mode,t:0,stage:0,since:2,lit:[],age:[]};
    const dt=still || last==null ? 0 : Math.min(.1,time-last);
    last=time;
    state.t+=dt;
    state.filled=0;
    const steps=progress.children;
    state.lit.length=steps.length;
    let index=0;
    for(let i=0;i<steps.length;i++) {
      const lit=steps[i].classList.contains("lit");
      if (steps[i].getAttribute("aria-pressed")==="true") index=i;
      if (!lit || !state.lit[i]) state.age[i]=0;
      state.age[i]=still ? 2 : state.age[i]+dt;
      state.lit[i]=lit;
      if (lit) state.filled++;
    }
    const target=mode===22 ? Number(root.dataset.depth ?? index) : index;
    state.stage+=(target-state.stage)*(still ? 1 : 1-Math.exp(-dt*5));
    state.tiny=!context.hidden;
    state.pattern=Number(root.dataset.pattern || 0);
    state.length=input.textLength;
    state.redacted=Number(root.dataset.redacted || 0);
    state.redactTotal=Number(root.dataset.redactTotal || 0);
    if (mode===24) {
      const n=Number(tally.dataset.matches ?? !tally.matches(":empty"));
      state.since=n>(state.matches||0) && !still ? 0 : state.since+dt;
      state.matches=n;
    }
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const compact=w<=850 || h<=590;
    const x=compact ? .5 : .765,y=compact ? .215 : .354;
    const size=compact ? Math.min(w*.133,h*.074) : Math.min(w*.117,h*(mode===25 ? .125 : .164));
    const {body}=art;
    body.position.set(2*x-1,1-2*y,.91).unproject(camera);
    edge.set(2*x-1+2*size/w,1-2*y,.91).unproject(camera);
    body.scale.setScalar(body.position.distanceTo(edge));
    body.visible=true;
    if (art.express) art.express.body.visible=false;
    art.begin();
    models[mode](art,state);
    art.end();
  };
}
