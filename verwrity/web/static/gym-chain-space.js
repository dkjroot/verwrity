import * as T from "./three.bundle.js";

// A helix of miniature suns. Only the link number and two boolean flags
// reach this scene. Light runs down the chain when a piece is handed on.
export function chainSky(root,scene) {
  const group=new T.Group();
  scene.add(group);
  const count=9;
  const globe=new T.IcosahedronGeometry(1,3);
  const ring=new T.RingGeometry(1.34,1.38,72);
  const shell=new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec3 n,p;
      void main() {
        p=position;
        n=normalize(normalMatrix*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 n,p;
      void main() {
        float f=sin(p.x*9.+sin(p.y*8.+time*2.)*2.3+time);
        float curl=sin(f*2.+p.z*7.-time*2.);
        float edge=pow(1.-abs(n.z),1.5);
        vec3 col=mix(vec3(.88,.12,.015),vec3(1.,.85,.21),.5+.24*(curl+f));
        gl_FragColor=vec4(col+edge*vec3(.61,.78,1.),1.);
      }`,
  });
  const ready=new T.MeshBasicMaterial({color:0x99fcff});
  const faint=new T.MeshBasicMaterial({color:0x536997});
  const orbit=new T.MeshBasicMaterial({color:0xffda92,side:T.DoubleSide});
  const stars=Array.from({length:count},()=>{
    const star=new T.Mesh(globe,shell);
    group.add(star);
    star.add(new T.Mesh(ring,orbit));
    return star;
  });
  const thread=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({
    color:0xffdf9d,transparent:true,opacity:.73,blending:T.AdditiveBlending,
  }));
  const segments=16;
  const strand=new T.Float32BufferAttribute(new Float32Array(((count-1)*segments+1)*3),3);
  thread.geometry.setAttribute("position",strand);
  thread.frustumCulled=false;
  group.add(thread);
  const point=new T.Vector3();
  const spark=new T.Mesh(globe,ready);
  group.add(spark);
  let last=0, since=0, lit=false;
  return (time,show,compact,still)=>{
    group.visible=show;
    if (!show) { last=0; return; }
    const level=Number(root.dataset.chain || 1);
    const full=root.hasAttribute("data-chain-full");
    if (level!==last || full!==lit) { since=time; last=level; lit=full; }
    const t=still ? 0 : time;
    const surge=still ? 1 : Math.max(0,Math.min(1,(t-since)*1.55));
    const active=Math.min(level-1,count-2);
    const carry=root.hasAttribute("data-chain-ready");
    group.rotation.z=compact ? Math.PI*.47 : -.12;
    group.scale.setScalar(compact ? Math.min(.62,innerWidth/innerHeight*.9) : Math.min(.84,innerWidth/innerHeight*.58));
    group.position.y=compact ? -.18 : -.27;
    shell.uniforms.time.value=t;
    stars.forEach((star,i)=>{
      const d=i-active;
      const a=i*1.68+t*.52;
      star.position.set(.49*Math.sin(a),1.61-.407*i,.55*Math.cos(a));
      const r=d===0 ? .235+.024*Math.sin(3*t) : d<0 ? .113 : d===1 && carry ? .135 : .063;
      star.scale.setScalar(r*(1+.42*Math.exp(-Math.abs(surge*count-i)*2)));
      star.material=d<=0 ? shell : carry && d===1 ? ready : faint;
      star.rotation.set(.17*Math.cos(a),t*.55,i);
      star.children[0].visible=d<=0 || (d===1 && carry);
      star.children[0].rotation.x=1.05+.26*Math.cos(a);
      if (!i) return;
      const before=stars[i-1].position;
      for (let j=0;j<=segments;j++) {
        const k=j/segments;
        const arc=Math.sin(k*Math.PI)*(.034+.06*Number(full));
        point.copy(before).lerp(star.position,k);
        strand.setXYZ((i-1)*segments+j,point.x+arc*Math.sin(17*j+t*12),point.y,point.z);
      }
    });
    strand.needsUpdate=true;
    const progress=surge<1 ? surge*(active+1) : active+(t*(full ? 2.3 : .86))%1;
    const slot=Math.floor(progress);
    spark.visible=carry || surge<1;
    spark.scale.setScalar(full ? .088 : .054);
    spark.position.copy(stars[slot].position).lerp(stars[slot+1].position,progress-slot);
  };
}
