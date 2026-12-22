import { deal, randomGame, snapshot, anotherQuestion } from "./gym-decks.js";
import { starfield, chimes } from "./gym-space.js";
import { exerciseHistory, button } from "./gym-history.js";

const gym = document.querySelector("#gym");
const get = key => gym.querySelector("[data-" + key + "]");
const map = get("map"), play = get("play"), result = get("result");
const input = play.querySelector("textarea");
const drawer = get("drawer"), panel = get("panel");
const opening = document.querySelector("[data-gym-open]");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const space = starfield(gym), sound = chimes();
const book = document.querySelector("[data-workspace]").dataset.projectId;
const shelf = exerciseHistory(book, node => celebrate(node, 90));
const stage = gym.querySelector(".g-stage");
let round, entry, viewport, returnFocus, lastInput, panelFocus;
let reduced = motion.matches, sounding = false, classic = false;
let remaining = 0, tick = 0, clock;

function celebrate(node, n) {
  const rect = node.getBoundingClientRect();
  space.burst(rect.x + rect.width/2,rect.y + rect.height/2,n);
  sound.play(0,true);
}

function syncPlayback() {
  const active = gym.open && !drawer.open && !document.hidden && document.hasFocus();
  gym.toggleAttribute("data-still", reduced);
  get("motion").setAttribute("aria-pressed",!reduced);
  space.run(active,reduced);
  clearInterval(clock);
  if (remaining > 0 && active && !play.hidden) {
    tick = performance.now();
    clock = setInterval(() => {
      const now = performance.now();
      remaining = Math.max(0,remaining-(now-tick));
      tick = now;
      get("sprint").textContent = remaining ? Math.ceil(remaining/1000) + "s · Stop" : "Time’s up · Keep writing";
      if (!remaining) {
        clearInterval(clock);
        sound.play(3);
      }
    },100);
  }
}
function focusWriting() {
  input.focus({preventScroll:true});
  if (input.getBoundingClientRect().bottom > innerHeight) input.scrollIntoView({block:"center"});
}
function setView(view) {
  for (const section of [map,play,result]) section.hidden = section !== view;
  stage.scrollTop = 0;
  if (view === map) delete gym.dataset.modeId;
  else gym.dataset.modeId = round.mode;
  syncPlayback();
}
function clearRound() {
  round = entry = null;
  input.value = "";
  input.style.maskImage = "";
  get("question").textContent = "";
  get("progress").replaceChildren();
  get("reward").replaceChildren();
  get("reading").replaceChildren();
  remaining = 0;
  clearInterval(clock);
  space.set(null);
}
function leaveRound() {
  if (round) shelf.remember(entry || snapshot(round,false));
  clearRound();
}
function home() {
  leaveRound();
  setView(map);
  get("random").focus();
}
function exit(clear = false) {
  if (clear) { clearRound(); shelf.reset(); }
  else leaveRound();
  gym.close();
  if (sounding) get("sound").click();
  syncPlayback();
  const editor = document.querySelector("[data-rich-editor] [contenteditable=true]");
  const destination = returnFocus?.isConnected ? returnFocus : editor || opening;
  destination.focus({preventScroll:true});
  returnFocus = null;
  window.verwrityEditor?.restoreViewPosition(viewport);
}
opening.addEventListener("pointerdown", () => { lastInput = document.activeElement; });
opening.addEventListener("click", event => {
  returnFocus = event.detail && lastInput?.matches("textarea,input,[contenteditable=true]") ? lastInput : null;
  lastInput = null;
  viewport = window.verwrityEditor?.captureViewPosition();
  gym.showModal();
  home();
});
get("exit").onclick = () => exit();
get("clear-exit").onclick = async () => {
  if (shelf.busy) return;
  clearInterval(clock);
  if (await window.verwrityDialog.confirm("Clear Recent and any unsaved writing in this round? Loved will stay.", {title:"Clear and return",acceptLabel:"Clear and return"})) exit(true);
  else syncPlayback();
};
get("motion").onclick = () => { reduced = !reduced; syncPlayback(); };
motion.addEventListener("change", () => { reduced = motion.matches; syncPlayback(); });
get("sound").onclick = () => {
  sounding = !sounding;
  get("sound").setAttribute("aria-pressed",sounding);
  sound.toggle(sounding);
};
for (const event of ["blur","focus"]) window.addEventListener(event, syncPlayback);
document.addEventListener("visibilitychange", syncPlayback);
window.addEventListener("pagehide", () => {
  if (drawer.open) drawer.close();
  panel.replaceChildren();
  shelf.reset(); clearRound();
  if (gym.open) gym.close();
  syncPlayback();
});

function prompt() {
  const {mode, prompts, answers, index} = round;
  const free = mode === 2;
  get("mode").textContent = ["Five Words","Character in a Flash","Into the Void"][mode]
    + (free ? "" : "   /   " + (index+1) + " of " + answers.length);
  get("question").textContent = prompts[mode === 1 ? index : 0] || "A blank page";
  input.value = answers[index];
  input.placeholder = free ? "Start anywhere…" : "Write something or press Enter to pass…";
  input.setAttribute("aria-label",get("question").textContent);
  const steps = get("progress");
  steps.replaceChildren();
  if (!free) answers.forEach((answer,i) => {
    const step = button(steps,"",() => { round.index = i; prompt(); });
    const label = document.createElement("span");
    label.textContent = (answer.trim() ? "✦ " : "◇ ") + (mode === 0 && answer ? answer.slice(0,60) : i+1);
    step.append(label);
    step.setAttribute("aria-label","Answer " + (i+1));
    step.setAttribute("aria-pressed",i === index);
    step.classList.toggle("lit",!!answer.trim());
  });
  get("prev").hidden = free || index === 0;
  get("classic").hidden = mode !== 1;
  get("deal").hidden = mode === 1 && classic;
  get("next").hidden = free;
  get("next").textContent = index === answers.length-1 ? "Finish ↵" : "Next ↵";
  get("finish").hidden = !free && index === answers.length-1;
  get("finish").classList.toggle("g-gold",free);
  for (const key of ["sprint","blank","fade"]) get(key).hidden = !free;
  space.set(mode, answers.map(a => !!a.trim()));
  focusWriting();
}

function start(mode) {
  leaveRound();
  round = deal(mode,classic);
  setView(play);
  get("sprint").textContent = "60s sprint";
  get("fade").setAttribute("aria-pressed",false);
  get("blank").textContent = "Blank page";
  prompt();
  sound.play(mode);
}
get("random").onclick = () => start(randomGame());
for (const card of gym.querySelectorAll("[data-game]")) card.onclick = () => start(+card.dataset.game);
for (const item of gym.querySelectorAll("[data-games]")) item.onclick = home;
get("deal").onclick = get("again").onclick = () => start(round.mode);
get("classic").onclick = () => {
  classic = !classic;
  get("classic").setAttribute("aria-pressed",classic);
  start(1);
};
get("prev").onclick = () => { round.index--; prompt(); };
get("next").onclick = () => {
  if (round.index === round.answers.length-1) { finish(); return; }
  sound.play(round.index);
  round.index++;
  prompt();
};
input.onkeydown = event => {
  if (round.mode !== 2 && event.key === "Enter" && !event.isComposing && !event.shiftKey) {
    event.preventDefault();
    if (!event.repeat) get("next").click();
  }
};
input.oninput = () => {
  const { index, answers, mode } = round;
  answers[index] = input.value;
  if (mode !== 2) {
    const step = get("progress").children[index];
    step.classList.toggle("lit", !!input.value.trim());
    step.firstChild.textContent = (input.value.trim() ? "✦ " : "◇ ") + (mode === 0 && input.value ? input.value.slice(0,60) : index+1);
    space.set(mode,answers.map(a => !!a.trim()));
  }
  const rect = input.getBoundingClientRect();
  space.burst(rect.right,rect.top+rect.height*.5,4);
  fadeLines();
};

// Mask only above the caret's visual line, including soft wraps. Measuring a
// hidden mirror avoids changing the textarea, its undo stack or IME selection.
function fadeLines() {
  input.style.maskImage = "";
  if (round?.mode !== 2 || get("fade").getAttribute("aria-pressed") !== "true") return;
  const mirror = document.createElement("div");
  const style = getComputedStyle(input);
  Object.assign(mirror.style,{visibility:"hidden",position:"fixed",top:"0",left:"0",
    font:style.font,lineHeight:style.lineHeight,padding:style.padding,whiteSpace:"pre-wrap",
    overflowWrap:"anywhere",width:input.clientWidth+"px"});
  mirror.textContent = input.value.slice(0,input.selectionStart) + "\u200b";
  play.append(mirror);
  const y = mirror.offsetHeight - parseFloat(style.paddingBottom) - parseFloat(style.lineHeight) - input.scrollTop;
  mirror.remove();
  if (y > 0) input.style.maskImage = "linear-gradient(transparent " + (y-24) + "px, black " + y + "px)";
}
for (const event of ["scroll","select","keyup","click"]) input.addEventListener(event,fadeLines);
window.addEventListener("resize",fadeLines);
get("fade").onclick = () => {
  const fade = get("fade");
  fade.setAttribute("aria-pressed",fade.getAttribute("aria-pressed") !== "true");
  fadeLines(); focusWriting();
};
get("blank").onclick = () => {
  if (round.prompts[0]) {
    round.original = round.prompts[0];
    round.prompts[0] = "";
  } else round.prompts[0] = round.original;
  get("blank").textContent = round.prompts[0] ? "Blank page" : "Show prompt";
  get("question").textContent = round.prompts[0] || "A blank page";
  input.setAttribute("aria-label",get("question").textContent);
  focusWriting();
};
get("sprint").onclick = () => {
  remaining = remaining ? 0 : 60000;
  get("sprint").textContent = remaining ? "60s · Stop" : "60s sprint";
  syncPlayback(); focusWriting();
};

function finish() {
  entry = snapshot(round,true);
  if (!entry) { home(); return; }
  setView(result);
  get("result-game").textContent = entry.game;
  get("result-heading").textContent = ["Stars aligned","A character is born","Back from the void"][round.mode];
  const reading = get("reading");
  reading.textContent = entry.text;
  reading.dir = "auto";
  reading.scrollTop = 0;
  reading.classList.add("drift");
  const reward = get("reward");
  const update = () => {
    for (const item of gym.querySelectorAll("[data-clear-exit], [data-result] button:not(.g-heart), [data-exit], [data-history]")) {
      item.disabled = !!entry?.busy;
    }
    get("continue").hidden = !!entry?.saved || !!entry?.failed;
  };
  shelf.controls(reward,entry,update);
  update();
  get("bonus").hidden = round.mode !== 1 || round.answers.length !== 4;
  celebrate(reading,130);
  reading.focus({preventScroll:true});
  if (reward.getBoundingClientRect().bottom > innerHeight) reward.scrollIntoView({block:"center"});
}
get("finish").onclick = finish;
function resume() {
  entry = null;
  setView(play);
  prompt(); fadeLines();
}
get("bonus").onclick = () => {
  if (entry.busy) return;
  if (entry.saved || entry.failed) {
    shelf.remember(entry);
    round = {id:crypto.randomUUID(),mode:1,prompts:[],answers:[]};
  }
  round.index = round.answers.length;
  round.prompts.push(anotherQuestion());
  round.answers.push("");
  resume();
};
get("continue").onclick = resume;
get("reading").onanimationend = () => get("reading").classList.remove("drift");

function popup(title) {
  panelFocus = !play.hidden ? input : document.activeElement;
  document.querySelector("#gym-panel-title").textContent = title;
  drawer.showModal();
  drawer.scrollTop = 0;
  syncPlayback();
}
function dismiss() {
  if (shelf.busy) return;
  drawer.close();
  panel.replaceChildren();
  panelFocus?.focus({preventScroll:true});
  panelFocus = null;
  syncPlayback();
}
get("dismiss").onclick = dismiss;
get("mood").onclick = () => {
  popup("How are you feeling?");
  ["I can’t be arsed","I fancy meeting someone","I need a bit of peace and quiet"].forEach((label,i) => {
    button(panel,label,() => { dismiss(); start(i); });
  });
};
get("history").onclick = () => {
  popup("History");
  shelf.show(panel);
};
function escape() {
  if (drawer.open) { dismiss(); return; }
  if (entry?.busy) return;
  if (!round) { exit(); return; }
  popup("Take a breather");
  button(panel,"Resume",dismiss);
  if (!entry) button(panel,"Finish",() => { dismiss(); finish(); });
  button(panel,"Change game",() => { dismiss(); home(); });
  button(panel,"Back to my novel",() => { dismiss(); exit(); });
}
for (const dialog of [gym,drawer]) dialog.addEventListener("cancel", e => {
  e.preventDefault(); escape();
});
gym.addEventListener("keydown", event => {
  event.stopPropagation();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") event.preventDefault();
  if (event.altKey && event.key.toLowerCase() === "h") {
    event.preventDefault();
    if (drawer.open) dismiss(); else get("history").click();
  }
});
