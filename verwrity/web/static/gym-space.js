// The native writing surface is usable before WebGL starts, and independent
// of context availability. Never wait for the renderer to deal a prompt.
export function starfield(root) {
  const canvas = root.querySelector("canvas");
  const play = root.querySelector("[data-play]");
  let scene, loading, frame, last, flight, mode, live, still;
  let landing, approach;
  let elapsed = 0, pulse = 0, mx = 0, my = 0, yaw = 0, pitch = 0;
  root.addEventListener("pointermove", e => {
    mx=e.clientX/innerWidth-.5; my=e.clientY/innerHeight-.5;
  });
  function land() {
    approach = null;
    flight = null;
    delete root.dataset.flying;
    play.style.removeProperty("opacity");
    play.style.removeProperty("transform");
  }
  function paint(now) {
    const dt = last ? Math.min(.1,(now-last)/1000) : 0;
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
    scene?.draw({elapsed,mode,flight,pulse,yaw,pitch,still,approach,dt});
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
    cancelAnimationFrame(frame); last=0;
    if (live) {
      scene?.resize();
      paint(performance.now());
    }
  }
  function load() {
    if (loading) return;
    loading=true;
    import("./gym-universe.js").then(({ universe }) => {
      const gl=canvas.getContext("webgl2",{alpha:false,antialias:false});
      if (!gl) { root.dataset.renderer="unavailable"; return; }
      scene=universe(root,canvas,gl);
      root.dataset.renderer="three";
      refresh();
    }).catch(() => { root.dataset.renderer="unavailable"; });
  }
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    endArrival();
    delete root.dataset.renderer;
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
      play.style.opacity=0;
      pulse=.52;
    },
    fly(from,to) {
      if (still || !scene || root.dataset.renderer!=="three") return;
      flight={from,start:elapsed,progress:0};
      root.dataset.flying=to;
      play.style.opacity=0;
      pulse=.75;
    },
    land, arrive,
    updateStill() { if (still && live) refresh(); },
    run(active,reduced) {
      live=active; still=reduced;
      if (live) load();
      if (still || !root.open) {
        land(); pulse=0; yaw=pitch=0; scene?.clear();
      }
      refresh();
    },
    set(nextMode) {
      land();
      mode=nextMode;
    },
    burst(x,y,n,target) {
      if (still) return;
      pulse=Math.min(.95,pulse+(n>6 ? .72 : .16));
      scene?.burst(elapsed,mode,x,y,n,target);
    },
  };
}

export function chimes() {
  let audio, pad, timer, phrase=0, music=false, playing=false;
  function score() {
    if (!audio || !music || !playing) {
      clearInterval(timer);
      timer=null;
      pad?.disconnect();
      pad=null;
      return;
    }
    if (timer) return;
    pad=audio.createGain();
    pad.connect(audio.destination);
    function chord() {
      const root=[146.83,110,130.81,98][phrase++ % 4];
      [1,1.5,2,2.25].forEach((ratio,i)=>{
        const wave=audio.createOscillator(), gain=audio.createGain();
        wave.frequency.value=root*ratio;
        const t=audio.currentTime+.42*i;
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(.013,t+1.8);
        gain.gain.linearRampToValueAtTime(0,t+7);
        wave.connect(gain).connect(pad);
        wave.start(t); wave.stop(t+7);
      });
    }
    chord();
    timer=setInterval(chord,5900);
  }
  function note(index, delay) {
    const wave = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + delay;
    wave.frequency.value = [293.66,369.99,440,554.37,659.25][index%5];
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.048,t+.016);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.85);
    wave.connect(gain).connect(audio.destination);
    wave.start(t); wave.stop(t+.9);
  }
  return {
    music(on) { music=on; score(); },
    active(on) { playing=on; score(); },
    toggle(on) {
      if (!on) {
        audio?.close();
        audio = null;
      } else if (!audio) {
        // Audio is optional even when enabled by default. A browser that
        // blocks Web Audio must never block the first prompt.
        try { audio = new AudioContext(); }
        catch { return false; }
      }
      score();
      return !!audio;
    },
    play(step, completed = false) {
      if (!audio) return;
      if (completed) [0,2,3,4].forEach((n,i) => note(n,i*.09));
      else note(step,0);
    },
  };
}
