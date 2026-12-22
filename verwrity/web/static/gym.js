import { deal, randomGame, snapshot, anotherQuestion } from "./gym-decks.js";
import { starfield, chimes } from "./gym-space.js";
import { exerciseHistory, button } from "./gym-history.js";

const gym = document.querySelector("#gym");
const get = key => gym.querySelector("[data-" + key + "]");
const map = get("map"), play = get("play");
const input = play.querySelector("textarea");
const drawer = get("drawer"), panel = get("panel");
const opening = document.querySelector("[data-gym-open]");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const space = starfield(gym), sound = chimes();
const book = document.querySelector("[data-workspace]").dataset.projectId;
const shelf = exerciseHistory(book, node => celebrate(node, 90));
const stage = gym.querySelector(".g-stage");
const games = [...gym.querySelectorAll(".g-name")].map(node => node.textContent);
let round, viewport, returnFocus, lastInput, panelFocus;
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
      get("sprint").textContent = remaining ? Math.ceil(remaining/1000) + "s · Stop" : "Time’s up · Restart";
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
  get("games").hidden = view === map;
  for (const section of [map,play]) section.hidden = section !== view;
  stage.scrollTop = 0;
  if (view === map) delete gym.dataset.modeId;
  else gym.dataset.modeId = round.mode;
  syncPlayback();
}
function clearRound() {
  round = null;
  get("wake").hidden = true;
  input.value = "";
  input.style.maskImage = "";
  get("question").textContent = "";
  get("progress").replaceChildren();
  get("reward").replaceChildren();
  get("reread").textContent = "";
  remaining = 0;
  clearInterval(clock);
  space.set(null);
}
function leaveRound(finished = false) {
  if (round) shelf.remember(snapshot(round,finished));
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
  get("mode").textContent = games[mode]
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
  const last = index === answers.length-1;
  get("next").hidden = last;
  get("next").textContent = "Next ↵";
  get("bonus").hidden = mode !== 1 || !last || answers.length !== 4;
  get("finish").textContent = "Fly on  →  " + games[(mode+1)%games.length];
  get("finish").title = free || !last ? "Ctrl+Enter or Cmd+Enter" : "Enter";
  get("finish").classList.toggle("g-primary",last);
  for (const key of ["sprint","blank","fade"]) get(key).hidden = !free;
  space.set(mode, answers.map(a => !!a.trim()));
  focusWriting();
}

function start(mode, finished = false) {
  const from = round?.mode;
  leaveRound(finished);
  round = deal(mode,classic);
  setView(play);
  get("sprint").textContent = "60s sprint";
  get("fade").setAttribute("aria-pressed",false);
  get("blank").textContent = "Blank page";
  renderWake();
  prompt();
  if (from !== undefined && from !== mode) space.fly(from,mode);
  sound.play(mode, finished);
}
get("random").onclick = () => start(randomGame());
for (const card of gym.querySelectorAll("[data-game]")) card.onclick = () => start(+card.dataset.game);
get("games").onclick = home;
get("deal").onclick = () => start(round.mode);
get("classic").onclick = () => {
  classic = !classic;
  get("classic").setAttribute("aria-pressed",classic);
  start(1);
};
get("prev").onclick = () => { round.index--; prompt(); };
get("next").onclick = () => {
  sound.play(round.index);
  round.index++;
  prompt();
};
input.onkeydown = event => {
  if (event.isComposing || event.key !== "Enter" || event.shiftKey) return;
  const advance = event.ctrlKey || event.metaKey;
  if (!advance && round.mode === 2 && !event.repeat) return;
  event.preventDefault();
  if (event.repeat) return;
  if (advance || round.index === round.answers.length-1) finish();
  else get("next").click();
};
input.oninput = () => {
  space.land();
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

// The previous heart belongs to the snapshot in Recent, never the live
// textarea. Rebuild it after browsing, deleting or saving history entries.
function renderWake() {
  const item = shelf.last;
  const reward = get("reward");
  reward.replaceChildren();
  get("wake").hidden = !item;
  if (!item) return;
  get("reread").textContent = "Last stop · " + item.game;
  shelf.controls(reward,item,() => {
    if (item.busy || !round || drawer.open) return;
    if (item === shelf.last) renderWake();
    if (document.activeElement === document.body) focusWriting();
  },true);
}
get("reread").onclick = () => {
  const item = shelf.last;
  if (!item || shelf.busy) return;
  popup(item.game);
  const text = document.createElement("pre");
  text.dataset.reading = "";
  text.dir = "auto";
  text.textContent = item.text;
  panel.append(text);
  const controls = document.createElement("div");
  panel.append(controls);
  shelf.controls(controls,item);
};
function finish() {
  start((round.mode+1)%games.length,true);
}
get("finish").onclick = finish;
get("bonus").onclick = () => {
  round.index = round.answers.length;
  round.prompts.push(anotherQuestion());
  round.answers.push("");
  prompt();
};

function popup(title) {
  space.land();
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
  if (round) renderWake();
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
  if (shelf.busy) return;
  popup("History");
  shelf.show(panel);
};
function escape() {
  if (drawer.open) { dismiss(); return; }
  if (!round) { exit(); return; }
  popup("Take a breather");
  button(panel,"Resume",dismiss);
  button(panel,"Fly on",() => { dismiss(); finish(); });
  button(panel,"Star map",() => { dismiss(); home(); });
  button(panel,"Back to my novel",() => { dismiss(); exit(); });
}
for (const dialog of [gym,drawer]) dialog.addEventListener("cancel", e => {
  e.preventDefault(); escape();
});
gym.addEventListener("keydown", event => {
  event.stopPropagation();
  if (event.key === "Tab") space.land();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") event.preventDefault();
  if (event.altKey && event.key.toLowerCase() === "h") {
    event.preventDefault();
    if (drawer.open) dismiss(); else get("history").click();
  }
});
