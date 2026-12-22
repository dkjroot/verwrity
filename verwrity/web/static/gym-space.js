// The native writing surface is usable before WebGL starts, and independent
// of context availability. Never wait for the renderer to deal a prompt.
export function starfield(root) {
  const canvas = root.querySelector("canvas");
  const play = root.querySelector("[data-play]");
  let scene, loading, frame, last, flight, mode, live, still;
  let landing, approach, revealStart=-Infinity;
  // Count real animation frames, excluding synchronous redraws, hidden
  // time and paused panels. No history or reporting outside this page.
  const rate=root.querySelector("[data-fps]");
  const toggle=root.querySelector("[data-rate]");
  let since=0, previous=0, peak=0, frames=0;
  function resetRate() {
    since=previous=peak=frames=0;
    if (!rate.hidden) rate.textContent=still ? "Motion off" :
      root.dataset.renderer==="unavailable" ? "3D unavailable" : "Measuring…";
  }
  function measure(now) {
    if (!since) { since=previous=now; return; }
    peak=Math.max(peak,now-previous);
    previous=now;
    frames++;
    if (now-since>=1000) {
      rate.textContent=Math.round(1000*frames/(now-since))+" fps · slowest frame "+Math.round(peak)+" ms";
      since=now;
      frames=peak=0;
    }
  }
  let elapsed = 0, pulse = 0, mx = 0, my = 0, yaw = 0, pitch = 0;
  let due=0, lastTick=0, activity=0;
  const wake=()=>{
    const now=performance.now();
    if (now-activity>12000) due=0;
    activity=now;
  };
  for (const event of ["keydown","input","pointerdown"]) root.addEventListener(event,wake,true);
  root.addEventListener("pointermove", e => {
    mx=e.clientX/innerWidth-.5; my=e.clientY/innerHeight-.5;
  });
  function land() {
    // Typing can finish the camera move early. Let the model keep coming
    // into view without holding up the caret or restarting on each key.
    revealStart=Math.min(revealStart,elapsed);
    approach = null;
    flight = null;
    delete root.dataset.flying;
    play.style.removeProperty("opacity");
    play.style.removeProperty("transform");
  }
  function paint(now,immediate=false) {
    // Keep input native. Only pace WebGL submissions. A quiet scene
    // needs fewer frames than a jump or a moving gameplay target.
    const interval=lastTick ? Math.max(0,now-lastTick) : 0;
    lastTick=now;
    if (!immediate) {
      scene?.sample();
      const quiet=now-activity;
      const chase=!root.dataset.overlay && (mode===8 || mode===9 || mode===10 || mode===56);
      const action=flight || approach || (chase && quiet<12000);
      const fps=action ? scene.frameRate(true) : quiet>45000 ? 6 : quiet>12000 ? 12 : scene.frameRate(false);
      const period=1000/fps;
      if (now+1<due) { frame=requestAnimationFrame(paint); return; }
      due=Math.max(now-period*.25,Math.min(now,due || now))+period;
      if (!rate.hidden && !root.dataset.overlay) measure(now);
    }
    // A frame timestamp can predate a synchronous refresh in that frame.
    const dt = last ? Math.max(0,Math.min(.1,(now-last)/1000)) : 0;
    last=now;
    elapsed+=dt;
    pulse*=Math.exp(-dt*3.8);
    yaw+=(mx-yaw)*dt*3;
    pitch+=(my-pitch)*dt*3;
    if (flight) {
      const t=Math.min(1,(elapsed-flight.start)/1.85);
      if (t===1) land();
      else {
        flight.progress=t;
        const k=Math.max(0,(t-.68)/.32);
        play.style.opacity=k;
        play.style.transform="translate3d("+((1-k)*12)+"vw,"+((k-1)*5)+"vh,0) scale("+(.65+.35*k)+")";
      }
    }
    if (approach) {
      const k=Math.min(1,(elapsed-approach.start)/.72);
      if (k===1) land();
      else {
        approach.progress=k*k*(3-2*k);
        play.style.opacity=Math.max(0,(k-.4)/.6);
      }
    }
    const k=Math.min(1,Math.max(0,(elapsed-revealStart)/.83));
    scene?.draw({elapsed,mode,flight,pulse,yaw,pitch,still,approach,dt,interval,reveal:k*k*(3-2*k)});
    if (live && !still && root.dataset.renderer==="three") frame=requestAnimationFrame(paint);
  }
  // Only the 3D canvas follows the player out of the modal. No text is
  // copied to the desk, which already has focus and accepts the first key.
  function endArrival() {
    if (!landing) return;
    landing.abort();
    landing = null;
    cancelAnimationFrame(frame);
    canvas.classList.remove("g-landing");
    canvas.style.removeProperty("opacity");
    root.prepend(canvas);
  }
  function arrive() {
    if (still || !scene || root.dataset.renderer!=="three" || document.hidden) return;
    landing = new AbortController();
    for (const name of ["keydown","pointerdown","wheel"]) {
      window.addEventListener(name,endArrival,{capture:true,passive:true,signal:landing.signal});
    }
    canvas.classList.add("g-landing");
    document.body.append(canvas);
    const start = performance.now();
    function approach(now) {
      const home = Math.max(0,(now-start)/760);
      if (home>=1) { endArrival(); return; }
      canvas.style.opacity = 1-home*home;
      scene.draw({elapsed:elapsed+home*.76,mode,pulse:0,yaw,pitch,home});
      frame = requestAnimationFrame(approach);
    }
    approach(start);
  }
  function refresh() {
    endArrival();
    cancelAnimationFrame(frame); last=lastTick=due=0;
    if (live) {
      scene?.resize();
      paint(performance.now(),true);
    }
  }
  function load() {
    if (loading) return;
    loading=true;
    import("./gym-universe.js").then(({ universe }) => {
      const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"low-power"});
      if (!gl) { root.dataset.renderer="unavailable"; resetRate(); return; }
      scene=universe(root,canvas,gl);
      root.dataset.renderer="three";
      refresh();
    }).catch(() => { root.dataset.renderer="unavailable"; resetRate(); });
  }
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    endArrival();
    delete root.dataset.renderer;
    scene?.clear();
    land(); cancelAnimationFrame(frame);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    if (scene) { root.dataset.renderer="three"; refresh(); }
  });
  window.addEventListener("resize", refresh);
  root.querySelector(".g-stage").addEventListener("scroll",refresh);
  return {
    approach(rect) {
      if (still || !scene || !rect?.width || root.dataset.renderer!=="three") return;
      approach={rect,start:elapsed,progress:0};
      revealStart=elapsed+.43;
      play.style.opacity=0;
      pulse=.52;
    },
    fly(from,to) {
      if (still || !scene || root.dataset.renderer!=="three") return;
      flight={from,start:elapsed,progress:0};
      revealStart=elapsed+1.53;
      root.dataset.flying=to;
      play.style.opacity=0;
      pulse=.75;
    },
    land, arrive,
    toggleRate() {
      rate.hidden=!rate.hidden;
      toggle.setAttribute("aria-pressed",!rate.hidden);
      resetRate();
    },
    updateStill() { if (still && live) refresh(); },
    run(active,reduced) {
      live=active; still=reduced;
      resetRate();
      if (live) load();
      if (still || !root.open) {
        land(); revealStart=-Infinity; pulse=0; yaw=pitch=0; scene?.clear();
      }
      refresh();
    },
    set(nextMode) {
      wake();
      land();
      revealStart=-Infinity;
      mode=nextMode;
    },
    burst(x,y,n,target) {
      if (still) return;
      pulse=Math.min(.95,pulse+(n>6 ? .72 : .16));
      scene?.burst(elapsed,mode,x,y,n,target);
    },
  };
}
