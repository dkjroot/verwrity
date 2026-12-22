// A small perspective renderer. The distant painted sky stays fixed while the
// camera flies through the near stars and around the constellation.
const tau = Math.PI * 2;
const flightSeconds = 1.85;
const colours = ["#ffb05f", "#d2a1ff", "#86eaff"];
const paths = [
  [[-.96,.35,-.3],[-.61,-.44,.24],[0,.06,.05],[.47,-.72,-.08],[.91,.27,.31]],
  [[-.76,.45,.13],[-.28,-.49,-.4],[.42,-.68,.32],[.79,.15,-.1],[.11,.76,.1]],
];

export function starfield(root) {
  const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
  const stars = Array.from({length: 630}, () => ({
    x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), phase: Math.random() * tau,
  }));
  let w, h, frame, last = 0, elapsed = 0, surge = 0, live = false, still = false;
  let mode, count = 0, lights = [], sparks = [], formedAt = 0;
  const chart = new Image();
  const names = [...root.querySelectorAll(".g-name")].map(node => node.textContent);
  const play = root.querySelector("[data-play]");
  let flight;
  let mx = 0, my = 0, yaw = 0, pitch = 0;
  root.addEventListener("pointermove", e => {
    if (w && h) { mx = e.clientX / w - .5; my = e.clientY / h - .5; }
  });
  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 1.6);
    w = root.clientWidth; h = root.clientHeight;
    canvas.width = w * scale; canvas.height = h * scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function glow(x, y, r, colour) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0, colour); gradient.addColorStop(.18, colour + "74");
    gradient.addColorStop(1, colour + "00");
    ctx.fillStyle = gradient; ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  // Tilt two orbital planes in opposite directions. Project each ring in
  // segments so its near edge and the moons grow as they pass the camera.
  function orbits(cx, cy, unit, colour) {
    const amount = still ? 1 : Math.min(1,(elapsed-formedAt)*1.4);
    const lit = lights.filter(Boolean).length;
    ctx.strokeStyle = colour;
    for (let j=0; j<2; j++) {
      const tilt = (j ? 1 : -1) * (.67 + .11*Math.sin(elapsed*.42)) + pitch*.42;
      const twist = .34 + yaw*.45 + j*.15;
      const phase = elapsed * (j ? -.25 : .32) + j*2.6;
      const size = unit * (j ? 1.16 : 1.02);
      for (let i=0; i<=120; i++) {
        const angle = phase + i*tau/120;
        const z = Math.sin(angle)*Math.sin(tilt);
        const k = 4/(4+z);
        const u = Math.cos(angle)*size*k, v = Math.sin(angle)*Math.cos(tilt)*size*k;
        const x = cx + u*Math.cos(twist) - v*Math.sin(twist);
        const y = cy + u*Math.sin(twist) + v*Math.cos(twist);
        if (i === 0) {
          ctx.globalAlpha = amount;
          glow(x,y,14*k,colour);
          ctx.beginPath();
          ctx.fillStyle = "#fff";
          ctx.arc(x,y,2.1*k,0,tau); ctx.fill();
        } else {
          ctx.globalAlpha = amount * (.16 + lit*.04) * k;
          ctx.lineWidth = k;
          ctx.lineTo(x,y); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x,y);
      }
    }
    ctx.globalAlpha = 1;
  }
  function constellation() {
    if (!count || w <= 850 || h <= 590 || mode === 2) return;
    const colour = colours[mode], unit = Math.min(w * .125, h * .19);
    orbits(w*.8,h*.48,unit,colour);
    const t = .28 * Math.sin(elapsed * .33) + yaw * .6;
    const points = paths[mode].slice(0,count).map(([x,y,z]) => {
      const depth = z * Math.cos(t) - x * Math.sin(t);
      const k = 3 / (3 + depth);
      return [w * .8 + (x * Math.cos(t) + z * Math.sin(t)) * unit * k,
        h * .48 + (y + depth * pitch) * unit * k, k];
    });
    ctx.strokeStyle = colour; ctx.lineWidth = 1.4;
    points.forEach(([x,y,k], i) => {
      if (i) {
        ctx.globalAlpha = lights[i] && lights[i-1] ? .93 : .3;
        ctx.beginPath(); ctx.moveTo(...points[i-1].slice(0,2)); ctx.lineTo(x,y); ctx.stroke();
      }
      ctx.globalAlpha = .62;
      ctx.beginPath(); ctx.arc(x,y,11*k,0,tau); ctx.stroke();
      if (!lights[i]) return;
      ctx.globalAlpha = 1;
      const r = k * (27 + 6 * Math.sin(i + elapsed * 2));
      glow(x,y,r * 1.6,colour);
      ctx.fillStyle = "white";
      ctx.beginPath();
      for (let j=0; j<8; j++) {
        const a = j*tau/8, size = j%2 ? 3 : r;
        ctx.lineTo(x + Math.sin(a)*size, y + Math.cos(a)*size);
      }
      ctx.closePath(); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  // Travel one sector of a tilted circular orbit. Both worlds, the
  // luminous trail and its waypoints share the camera's perspective.
  function passage(t) {
    if (t >= 1) { land(); return; }
    const u = (1-Math.cos(t*Math.PI))/2;
    const turn = tau / names.length;
    const bank = Math.sin(u*Math.PI);
    const unit = Math.min(w*.32,h*.41);
    function project(angle) {
      const depth = 1-Math.cos(angle);
      const k = 1/(1+depth*1.5);
      return [w*(.5+.63*k*Math.sin(angle)),
        h*.41+unit*k*(.55*depth-.4*Math.sin(angle)+bank*.18), k];
    }
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(1,t*7,(1-t)*4.5);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#ffdfadbb";
    ctx.beginPath();
    for (let i=0; i<=120; i++) {
      const [x,y] = project((i/120-u)*turn);
      ctx.lineTo(x,y);
    }
    ctx.stroke();
    for (let i=1; i<24; i++) {
      const [x,y,k] = project((i/24-u)*turn);
      glow(x,y, k*(i%4 ? 5 : 13),"#ffe6bc");
    }
    for (const [id,angle] of [[flight.from,-turn*u],[mode,turn*(1-u)]]) {
      const [x,y,k] = project(angle);
      const r = unit*.49*k;
      ctx.save();
      ctx.translate(x,y);
      ctx.shadowColor = colours[id];
      ctx.shadowBlur = 30*k;
      ctx.fillStyle = colours[id];
      ctx.beginPath(); ctx.arc(0,0,r,0,tau); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.save();
      ctx.clip();
      if (chart.naturalHeight) {
        const size = chart.naturalWidth/3;
        ctx.drawImage(chart,id*size,0,size,chart.naturalHeight,-r,-r,r*2,r*2);
      }
      const shade = ctx.createRadialGradient(-r*.36,-r*.4,0,0,0,r);
      shade.addColorStop(0,"#ffffff10");
      shade.addColorStop(.5,"#06092010");
      shade.addColorStop(.96,"#020514cd");
      shade.addColorStop(1,colours[id]);
      ctx.fillStyle = shade; ctx.fillRect(-r,-r,2*r,2*r);
      ctx.restore();
      ctx.fillStyle = "#fff9ed";
      ctx.shadowColor = "#020919"; ctx.shadowBlur = 8;
      ctx.font = Math.max(16, unit*.11*k)+"px Georgia,serif";
      ctx.textAlign = "center";
      const maxWidth = Math.min(w*.4,2*Math.min(x,w-x)-12);
      ctx.fillText(names[id],0,r+Math.max(21,unit*.14*k),maxWidth);
      ctx.restore();
    }
    ctx.restore();
    // The next input already has focus. A keystroke ends the flight early.
    const arrival = Math.max(0,(t-.72)/.28);
    play.style.opacity = arrival;
    play.style.transform = "translate3d("+((1-arrival)*22)+"vw,"+((arrival-1)*8)+"vh,0) scale("+(.42+.58*arrival)+")";
  }
  function land() {
    flight = null;
    delete root.dataset.flying;
    play.style.removeProperty("opacity");
    play.style.removeProperty("transform");
  }
  function paint(now) {
    const dt = last ? Math.min(.05,(now-last)/1000) : 0;
    last = now; elapsed += dt;
    surge *= Math.exp(-dt*3.8);
    yaw += (mx-yaw)*dt*3; pitch += (my-pitch)*dt*3;
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation = "lighter";
    const progress = flight ? Math.min(1,(elapsed-flight.start)/flightSeconds) : 0;
    const sweep = Math.sin(progress*Math.PI);
    for (const s of stars) {
      s.z -= dt*(.022 + surge);
      if (s.z < 0) s.z += 1;
      const depth = s.z + .1, x = (s.x - yaw*.055)*w/depth, y = (s.y - pitch*.055)*h/depth;
      if (Math.abs(x) > w*.51 || Math.abs(y) > h*.51) continue;
      const px = w/2+x, py = h/2+y;
      ctx.globalAlpha = Math.min(.95,(.65+.29*Math.sin(elapsed*1.7+s.phase))*(1-s.z)*1.7);
      ctx.strokeStyle = s.phase > 4 ? "#ffdb98" : "#b5e2ff";
      ctx.lineWidth = Math.min(2.4,.7/depth);
      ctx.beginPath(); ctx.moveTo(px,py);
      const speed = (.0009+surge*.11)/depth;
      ctx.lineTo(px+x*speed+.65+sweep*13/depth,py+y*speed-sweep*5/depth); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (flight) passage(progress);
    else constellation();
    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) {
      const k = (1-s.life) * s.v;
      ctx.globalAlpha = s.life;
      glow(s.x+Math.cos(s.a)*k,s.y+Math.sin(s.a)*k,4*s.life+1,s.colour);
    }
    ctx.globalAlpha = 1;
    if (live && !still) frame = requestAnimationFrame(paint);
  }
  function refresh() {
    cancelAnimationFrame(frame); last = 0;
    if (live) { resize(); paint(performance.now()); }
  }
  window.addEventListener("resize", refresh);
  return {
    fly(from,to) {
      if (still) return;
      flight = {from,start:elapsed};
      root.dataset.flying = names[to];
      surge = .6;
      play.style.opacity = 0;
    },
    land,
    run(active, reduced) {
      if (root.open && !chart.src) chart.src = new URL("gym-realms.png",import.meta.url).href;
      live = active; still = reduced;
      if (still || !root.open) { land(); surge = 0; sparks = []; }
      refresh();
    },
    set(nextMode, slots = []) {
      if (nextMode == null) land();
      if (mode !== nextMode && !still) {
        surge = .88;
        formedAt = elapsed;
      }
      mode = nextMode; count = slots.length; lights = slots;
      if (still) refresh();
    },
    burst(x,y,n) {
      if (still) return;
      for (let i=0; i<n; i++) sparks.push({x,y,life:1,a:Math.random()*tau,
        v:(Math.random()+.2)*(n>12 ? 280 : 55),colour:colours[mode] || "#ffda97"});
      if (n>50) surge = .52;
    },
  };
}

export function chimes() {
  let audio;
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
    toggle(on) {
      if (on) { audio = new AudioContext(); note(0,0); }
      else { audio?.close(); audio = null; }
    },
    play(step, completed = false) {
      if (!audio) return;
      if (completed) [0,2,3,4].forEach((n,i) => note(n,i*.09));
      else note(step,0);
    },
  };
}
