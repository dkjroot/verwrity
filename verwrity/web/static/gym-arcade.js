import { shortcut, ariaKey, keyHint } from "./gym-keys.js";
import { catalogue } from "./gym-catalogue.js";
import "./gym-arcade-words.js";
import { button } from "./gym-history.js";

// WebGL may load late, fail entirely or be stopped by the player. Only motion
// and positions cross this boundary. The games run independently either way.
export const arcadeVisuals = new WeakMap();
const words = /[\p{L}\p{M}\p{N}_]+(?:[’'][\p{L}\p{M}\p{N}_]+)*/gu;
const segmenter = Intl.Segmenter && new Intl.Segmenter(undefined,{granularity:"grapheme"});

function boundaries(text) {
  if (segmenter) return Array.from(segmenter.segment(text),part=>part.index);
  return Array.from(text.matchAll(/./gsu),match=>match.index);
}

export function arcade(gym,space,sound,caret,retry) {
  const input = gym.querySelector("textarea");
  const question = gym.querySelector("[data-question]");
  const helm = gym.querySelector(".g-helm");
  const status = document.createElement("div");
  status.dataset.arcade = "";
  status.hidden = true;
  const message = document.createElement("span");
  message.role = "status";
  const gauge = document.createElement("span");
  gauge.dataset.arcadeCount = "";
  status.append(message,gauge);
  question.after(status);

  let game, active = false, still = false, composing = false, timer, last;
  let speed = 0, interval = 0;
  const actions = new Map();
  function action(key,name,click) {
    const control = button(helm,"",()=>{
      space.land();
      input.focus({preventScroll:true});
      click();
    });
    control.dataset[name] = "";
    control.hidden = true;
    control.setAttribute("aria-keyshortcuts",ariaKey(key));
    actions.set(key,control);
    return control;
  }
  const pace = action("p","pace",()=>game.pace());
  const jump = action("j","jump",()=>game.jump());
  const blind = action("v","blind",()=>{
    const reveal = gym.hasAttribute("data-blind-writing");
    gym.toggleAttribute("data-blind-writing",!reveal);
    blind.setAttribute("aria-pressed",!reveal);
    blind.textContent = reveal ? keyHint("Alt+V Blind writing") : keyHint("Alt+V Show writing");
  });
  gym.addEventListener("keydown",event=>{
    if (!shortcut(event) || event.target.closest("[data-drawer]")) return;
    const button = actions.get(event.key.toLowerCase());
    if (!button || button.hidden) return;
    event.preventDefault();
    if (!event.repeat) button.click();
  });

  function run(playing,reduced) {
    active = playing;
    still = reduced;
    clearInterval(timer);
    game?.position?.();
    if (!game?.tick || !active || composing) return;
    last = performance.now();
    timer = setInterval(()=>{
      const now = performance.now();
      // Don't charge the player for an interrupted frame or an OS sleep.
      if (document.hasFocus() && !document.hidden && !gym.querySelector("dialog[open]")) {
        game.tick(Math.min(.5,(now-last)/1000));
      }
      last = now;
    },80);
  }
  input.addEventListener("input",event=>{
    if (!game || composing || event.isComposing) return;
    space.land();
    game.input();
  });
  input.addEventListener("compositionstart",()=>{
    composing = true;
    clearInterval(timer);
  });
  input.addEventListener("compositionend",()=>{
    composing = false;
    game?.input();
    run(active,still);
  });
  const reposition = ()=>game?.position?.();
  input.addEventListener("scroll",reposition);
  gym.querySelector(".g-stage").addEventListener("scroll",reposition);
  window.addEventListener("resize",reposition);

  function pursuit(round,effect) {
    const speeds = ["Gentle","Adaptive","Accelerating","Frantic","Untimed"];
    let paceIndex = round.untimed ? 4 : round.duration && speed === 4 ? 0 : speed;
    let elapsed = 0, distance = -10, end = 0, target = 0, stopped = false;
    let breaks = [];
    pace.hidden = !!round.untimed;
    pace.title = keyHint("Change chase speed (Alt+P)");
    function update() {
      const timed = paceIndex !== 4;
      const label = keyHint("Alt+P Pace · ")+speeds[paceIndex];
      if (pace.textContent !== label || !message.textContent) {
        pace.textContent = label;
        message.textContent = timed ? "Keep ahead of the black hole." : "Chase off";
      }
      const time = round.duration ? Math.ceil(round.duration-elapsed)+"s · " : "";
      const text = timed ? time + Math.ceil(target-distance)+" letters ahead" : "";
      if (gauge.textContent !== text) gauge.textContent = text;
    }
    function position() {
      effect.point = null;
      input.style.maskImage = "";
      if (stopped || still || paceIndex === 4 || !end) return;
      const offset = breaks[Math.max(0,Math.floor(distance))] ?? end;
      const {x,y,line} = caret(offset);
      const rect = input.getBoundingClientRect();
      const rtl = getComputedStyle(input).direction === "rtl";
      const sign = rtl ? -1 : 1;
      if (y >= rect.top && y < rect.bottom) {
        effect.point = {x:x-sign*(12+Math.max(0,-distance)*2),y};
      }
      if (distance <= 0) return;
      // Two additive masks. Show the trailing part of this line plus all
      // later lines, even when the chaser is outside the scrolled viewport.
      const height = parseFloat(getComputedStyle(input).lineHeight);
      const edge = rtl ? rect.right-x : x-rect.left;
      input.style.maskSize = "100% 100%, 100% "+height+"px";
      input.style.maskRepeat = "no-repeat";
      input.style.maskPosition = "0 0, 0 "+line+"px";
      input.style.maskImage = "linear-gradient(transparent "+(line+height)+"px, black 0),"+
        "linear-gradient(to "+(rtl?"left":"right")+", transparent "+edge+"px, black 0)";
    }
    function stop(caught) {
      clearInterval(timer);
      stopped = true;
      game.tick = null;
      if (caught && effect.point && !still) {
        effect.capture = effect.point;
        space.burst(effect.point.x,effect.point.y,62);
      }
      position();
      status.dataset.result = caught ? "caught" : "time";
      message.textContent = caught ? "Caught! Your writing is still here." : "Time’s up.";
      gauge.textContent = round.journey?.last ? keyHint("Alt+K Read & keep") :
        keyHint("Fly on, then Alt+L to keep");
      sound.play(caught ? 0 : 4);
      pace.hidden = true;
      jump.hidden = !!round.duration;
      jump.textContent = keyHint("Alt+J Try again");
    }
    update();
    return {
      input() {
        if (stopped) return;
        // Use committed editing positions, not pixels. Selecting a passage
        // to copy or resizing the window cannot cause a capture.
        end = input.selectionStart;
        breaks = boundaries(input.value.slice(0,end));
        target = breaks.length;
        if (!input.value) { elapsed = 0; distance = -10; }
        update();
        position();
      },
      position,
      tick(dt) {
        if (stopped || paceIndex === 4 || (!end && !elapsed)) return;
        elapsed += dt;
        const before = Math.floor(distance);
        const adaptive = Math.max(.8,Math.min(6,.86*target/Math.max(3,elapsed)));
        distance += dt*[1.5,adaptive,Math.min(8,1.7+elapsed*.1),8][paceIndex];
        if (round.duration && elapsed >= round.duration) stop(false);
        else if (distance >= target) stop(true);
        else {
          update();
          if (before !== Math.floor(distance)) position();
        }
      },
      pace() {
        paceIndex = speed = (paceIndex+1)%speeds.length;
        update();
        position();
      },
      jump:retry,
    };
  }

  function velocity(effect) {
    let peak = 0, stage = 0;
    effect.thrust = 0;
    message.textContent = "Write to launch.";
    gauge.textContent = "0 km";
    return { input() {
      const count = (input.value.match(words) || []).length;
      if (count <= peak) return;
      peak = effect.thrust = count;
      const next = count < 5 ? 1 : count < 8 ? 2 : count < 32 ? 3 : count < 64 ? 4 : 5;
      const km = count < 8 ? count**2*2 : count < 32 ?
        Math.round(128+384272*((count-8)/24)**2) : 384400+(count-32)*25000;
      gauge.textContent = km.toLocaleString()+" km";
      if (next !== stage) {
        stage = next;
        message.textContent = ["","Lift-off","Above the clouds","In orbit","Past the moon","Deep space"][stage];
        sound.play(stage-1,stage===5);
        const {x,y} = caret();
        space.burst(x,y,45);
      }
    }};
  }

  function meteors(round,effect) {
    const intervals = [30,15,8,0];
    let paceIndex = round.untimed ? 3 : interval;
    let elapsed = 0, running = false, word, previous, exhausted, dealt = 0;
    const offered = [];
    const prompt = round.prompts[0];
    pace.title = keyHint("Change meteor interval (Alt+P)");
    function update() {
      const seconds = intervals[paceIndex];
      const label = keyHint("Alt+P Pace · ")+(seconds ? seconds+"s" : "Untimed");
      if (pace.textContent !== label) pace.textContent = label;
      effect.progress = seconds ? elapsed/seconds : 0;
      const text = seconds ? Math.ceil(seconds-elapsed)+"s" : "";
      if (gauge.textContent !== text) gauge.textContent = text;
    }
    function matches() {
      const tokens = input.value.match(words) || [];
      return tokens.filter(token=>token.toLowerCase()===word).length;
    }
    function next() {
      elapsed = 0;
      jump.hidden = false;
      const card = dealt < 8 ? catalogue.take("meteors") : undefined;
      exhausted = card === null;
      word = card?.steps[0];
      effect.visible = !!word;
      pace.hidden = !word || !!round.untimed;
      if (word) {
        offered.push(word);
        round.prompts[0] = prompt+"\n"+offered.join(" · ");
        previous = matches();
        question.textContent = "Use “"+word+"”";
        message.textContent = "Meteor "+(++dealt)+" of 8";
        jump.textContent = keyHint("Alt+J Pass");
        update();
      } else {
        question.textContent = exhausted ? "You’ve seen every word." : "Eight meteors down.";
        message.textContent = "Write on or fly on.";
        gauge.textContent = "";
        jump.textContent = exhausted ? keyHint("Alt+J Replay words") : keyHint("Alt+J Eight more");
      }
      input.setAttribute("aria-label",question.textContent);
    }
    next();
    return {
      input() {
        running = !!input.value;
        if (!word) return;
        const found = matches();
        if (found > previous) {
          const point = effect.point || caret();
          space.burst(point.x,point.y,125);
          sound.play(dealt,dealt===8);
          next();
        } else previous = found;
      },
      tick(dt) {
        if (!word || !running || !intervals[paceIndex]) return;
        elapsed += dt;
        if (elapsed >= intervals[paceIndex]) next();
        else update();
      },
      pace() {
        paceIndex = interval = (paceIndex+1)%intervals.length;
        elapsed = 0;
        update();
      },
      jump() {
        if (exhausted) catalogue.restart("meteors");
        if (!word) dealt = 0;
        next();
      },
    };
  }

  return {
    run,
    start(round) {
      const {mode} = round;
      if (mode === 2) {
        blind.hidden = false;
        blind.setAttribute("aria-pressed",false);
        blind.textContent = keyHint("Alt+V Blind writing");
      }
      if (![8,9,10].includes(mode)) return;
      status.hidden = false;
      const effect = {mode};
      arcadeVisuals.set(gym,effect);
      game = mode === 8 ? pursuit(round,effect) : mode === 9 ? velocity(effect) : meteors(round,effect);
      run(active,still);
    },
    clear() {
      clearInterval(timer);
      arcadeVisuals.delete(gym);
      composing = false;
      game = null;
      status.hidden = true;
      message.textContent = gauge.textContent = "";
      delete status.dataset.result;
      for (const button of actions.values()) button.hidden = true;
      gym.removeAttribute("data-blind-writing");
      input.style.maskImage = input.style.maskRepeat = input.style.maskSize = input.style.maskPosition = "";
    },
  };
}
