export const atmosphereNames = ["Light Speed","The Garden","Orbital Mechanics","Fireworks"];
export const atmosphereVisuals = new WeakMap();

const instructions = [
  "Type to accelerate. Pause to coast.",
  "A flower per sentence. A tree per paragraph.",
  "A moon per sentence. A planet per paragraph.",
  "Use punctuation to launch fireworks.",
];
const count = (n,label)=>n+" "+label+(n===1 ? "" : "s");
const punctuation = /[.,!?;:…。！？、，：；]/gu;

// Only counters and an instantaneous throttle reach the renderer. Input
// remains in the same native editor even through pauses and camera flights.
export function atmosphere(gym,space,sound) {
  const input = gym.querySelector("textarea");
  const status = document.createElement("div");
  status.dataset.atmosphere = "";
  status.hidden = true;
  const hint = document.createElement("span"), gauge = document.createElement("span");
  status.append(hint,gauge);
  gym.querySelector("[data-question]").after(status);
  let active, effect, throttle, last, interval, composing = false;
  function speed() {
    const next = "×"+(1+Math.round(throttle*10));
    if (gauge.textContent !== next) gauge.textContent = next;
    effect.thrust = throttle;
  }
  function coast() {
    const now = performance.now();
    throttle *= Math.exp(-Math.min(now-last,500)/900);
    last = now;
    speed();
  }
  function run(playing) {
    active = playing;
    clearInterval(interval);
    if (active && effect?.mode===32) {
      last = performance.now();
      interval = setInterval(coast,100);
    }
  }
  function update(inserted) {
    if (!effect || !active) return;
    const {mode} = effect;
    if (mode===32) {
      coast();
      throttle = Math.min(1,throttle+.18);
      speed();
      return;
    }
    if (mode===35) {
      const marks = inserted?.match(punctuation);
      if (!marks) return;
      effect.salvos += marks.length;
      effect.shape = "!?！？".includes(marks.at(-1)) ? 1 : 0;
      gauge.textContent = effect.salvos===1 ? "1 launch" : effect.salvos+" launches";
      sound.play(effect.salvos);
    } else {
      const paragraphs = input.value.split("\n").filter(line=>line.trim()).length;
      const sentences = (input.value.match(/[.!?…。！？]+/gu)||[]).length;
      if (effect.sentences===sentences && effect.paragraphs===paragraphs) return;
      if (sentences>effect.sentences) sound.play(sentences);
      effect.paragraphs = paragraphs;
      effect.sentences = sentences;
      gauge.textContent = count(sentences,mode===33 ? "flower" : "moon")+" · "+
        count(paragraphs,mode===33 ? "tree" : "planet");
    }
    space.updateStill();
  }
  input.addEventListener("compositionstart",()=>{ composing=true; });
  input.addEventListener("compositionend",event=>{ composing=false; update(event.data); });
  input.addEventListener("input",event=>{
    if (composing || event.isComposing) return;
    update(event.data ?? event.dataTransfer?.getData("text/plain"));
  });
  return {
    run,
    start(round) {
      const {mode} = round;
      if (mode<32 || mode>35) return;
      effect = {mode,paragraphs:0,sentences:0,salvos:0,thrust:0};
      atmosphereVisuals.set(gym,effect);
      hint.textContent = instructions[mode-32];
      status.hidden = false;
      if (mode===32) { throttle=0; speed(); }
      else gauge.textContent = "";
      run(active);
      space.updateStill();
    },
    clear() {
      clearInterval(interval);
      composing=false;
      effect=null;
      atmosphereVisuals.delete(gym);
      status.hidden=true;
    },
  };
}
