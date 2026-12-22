import { deal, shuffleBag, snapshot, anotherQuestion, games, storyRound, SECOND, DIALOGUE } from "./gym-decks.js";
import { bridgePicker } from "./gym-bridge.js";
import { starfield, chimes } from "./gym-space.js";
import { exerciseHistory, button } from "./gym-history.js";

const gym = document.querySelector("#gym");
const get = key => gym.querySelector("[data-" + key + "]");
const map = get("map"), play = get("play");
const input = play.querySelector("textarea");
const drawer = get("drawer"), panel = get("panel");
const opening = document.querySelector("[data-gym-open]");
const space = starfield(gym), sound = chimes();
const book = document.querySelector("[data-workspace]").dataset.projectId;
const shelf = exerciseHistory(book, node => celebrate(node, 90));
const stage = gym.querySelector(".g-stage");
const modes = [...map.querySelectorAll("[data-game]")].map(node => Number(node.dataset.game));
let nextGame = shuffleBag(modes);
let round, viewport, returnFocus, lastInput, panelFocus, reviewing = false;
let reduced = false, sounding = true, classic = false;
let remaining = 0, tick = 0, clock, bonusHeld = false;

function celebrate(node, n) {
  const rect = node.getBoundingClientRect();
  space.burst(rect.x + rect.width/2,rect.y + rect.height/2,n);
  sound.play(0,true);
}

function syncPlayback() {
  const active = gym.open && !drawer.open && !document.hidden && document.hasFocus();
  gym.toggleAttribute("data-still", reduced);
  get("motion").setAttribute("aria-pressed",!reduced);
  space.run(gym.open && !document.hidden && document.hasFocus(),reduced);
  clearInterval(clock);
  if (remaining > 0 && active && !play.hidden) {
    tick = performance.now();
    clock = setInterval(() => {
      const now = performance.now();
      remaining = Math.max(0,remaining-(now-tick));
      tick = now;
      get("time").textContent = remaining ? Math.ceil(remaining/1000) + "s" : "Time’s up";
      if (!remaining) {
        get("sprint").textContent = "Restart sprint";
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
  get("settings").hidden = view === map;
  get("games").hidden = view === map;
  for (const section of [map,play]) section.hidden = section !== view;
  stage.scrollTop = 0;
  if (view === map) delete gym.dataset.modeId;
  else {
    gym.dataset.modeId = round.mode;
    prompt();
  }
  syncPlayback();
}
function clearRound() {
  round = null;
  get("wake").hidden = true;
  input.value = "";
  input.style.maskImage = "";
  get("question").textContent = "";
  get("context").textContent = "";
  get("previous-line").textContent = "";
  get("progress").replaceChildren();
  get("reward").replaceChildren();
  get("reread").textContent = "";
  remaining = 0;
  clearInterval(clock);
}
function leaveRound(finished = false) {
  if (round) shelf.remember(snapshot(round,finished));
  clearRound();
}
function home() {
  leaveRound();
  space.set(null);
  setView(map);
  get("random").focus();
}
function exit(clear = false, finished = false) {
  if (clear) { clearRound(); shelf.reset(); }
  else leaveRound(finished);
  gym.close();
  sound.toggle(false);
  syncPlayback();
  const editor = document.querySelector("[data-rich-editor] [contenteditable=true]");
  const destination = returnFocus?.isConnected ? returnFocus : editor || opening;
  destination.focus({preventScroll:true});
  returnFocus = null;
  window.verwrityEditor?.restoreViewPosition(viewport);
  if (finished) space.arrive();
}
function openGym(origin) {
  returnFocus = origin?.matches("textarea,input,[contenteditable=true]") ? origin : null;
  lastInput = null;
  viewport = window.verwrityEditor?.captureViewPosition();
  gym.showModal();
  setSound(sounding);
  start(nextGame());
}
opening.addEventListener("pointerdown", () => { lastInput = document.activeElement; });
opening.addEventListener("click", event => openGym(event.detail ? lastInput : null));
function altShortcut(event) {
  return event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey &&
    !event.getModifierState("AltGraph") && !event.isComposing && !event.defaultPrevented;
}
document.addEventListener("keydown", event => {
  if (!altShortcut(event) || event.key.toLowerCase() !== "g" || opening.disabled ||
      document.querySelector("dialog[open]") || document.body.dataset.toolbarHidden === "true") return;
  event.preventDefault();
  if (!event.repeat) openGym(document.activeElement);
});
get("exit").onclick = () => exit();
get("clear-exit").onclick = async () => {
  if (shelf.busy) return;
  clearInterval(clock);
  if (await window.verwrityDialog.confirm("Clear Recent and any unsaved writing in this round? Loved will stay.", {title:"Clear and return",acceptLabel:"Clear and return"})) exit(true);
  else syncPlayback();
};
get("motion").onclick = () => { reduced = !reduced; syncPlayback(); };
function setSound(on) {
  sounding = sound.toggle(on);
  get("sound").setAttribute("aria-pressed",sounding);
}
get("sound").onclick = () => {
  setSound(!sounding);
  if (sounding) sound.play(0);
};
for (const event of ["blur","focus"]) window.addEventListener(event, syncPlayback);
document.addEventListener("visibilitychange", syncPlayback);
window.addEventListener("pagehide", () => {
  sound.toggle(false);
  reviewing = false;
  delete gym.dataset.overlay;
  get("options").hidden = get("keys").hidden = true;
  if (drawer.open) drawer.close();
  panel.replaceChildren();
  shelf.reset(); clearRound();
  if (gym.open) gym.close();
  syncPlayback();
});

function prompt() {
  const {mode, prompts, answers, index} = round;
  const free = mode === 2;
  const dialogue = mode === DIALOGUE;
  get("mode").textContent = games[mode];
  get("step").textContent = free ? "" : (index+1) + " / " + answers.length;
  const context = get("context"), previous = get("previous-line");
  context.textContent = round.context || (mode === SECOND ? "Next up · six lines using just the two names" : "");
  context.hidden = !context.textContent;
  previous.hidden = !dialogue || !index || !answers[index-1].trim();
  previous.textContent = previous.hidden ? "" : prompts[index-1] + " · " + answers[index-1];
  const question = prompts[mode === 0 ? 0 : index] || "A blank page";
  get("question").textContent = question;
  gym.dataset.turn = index%2;
  input.value = answers[index];
  input.placeholder = dialogue ? "Write their line" : free ? "Start typing…" : "Type your answer";
  input.setAttribute("aria-label",get("question").textContent);
  const steps = get("progress");
  steps.replaceChildren();
  steps.hidden = free;
  if (!free) answers.forEach((answer,i) => {
    const step = button(steps,"",() => { round.index = i; prompt(); });
    const fraction = answers.length === 1 ? .5 : i/(answers.length-1);
    step.style.left = fraction * 100 + "%";
    const arc = mode === SECOND ? 1-Math.sin(fraction*Math.PI) : Math.sin(fraction*Math.PI);
    step.style.top = (dialogue ? i%2 : mode ? arc : [.36,.98,.28,.62,0][i]) * 100 + "%";
    step.append(document.createElement("span"));
    step.setAttribute("aria-pressed",i === index);
    updateStar(i);
  });
  get("prev").hidden = free || index === 0;
  get("classic").hidden = mode !== 1;
  get("deal").hidden = mode >= SECOND || (mode === 1 && classic);
  const last = index === answers.length-1;
  get("next").hidden = last;
  get("next").lastChild.textContent = answers[index].trim() ? " Next" : " Pass";
  get("bonus").hidden = ![1,SECOND].includes(mode) || !last || answers.length !== 4;
  get("meet").hidden = mode !== 1 || !last;
  get("review").hidden = !round.homeward || !last;
  get("forward").textContent = last && round.homeward ? "Back to novel" :
    last && mode === SECOND ? "Six lines" : "Fly on";
  get("key").textContent = free || !last ? (/Mac/.test(navigator.platform) ? "⌘ ↵" : "Ctrl ↵") : "↵";
  get("finish").title = free || !last ? "Ctrl+Enter or Cmd+Enter" : "Enter";
  get("finish").setAttribute("aria-keyshortcuts",free || !last ? "Control+Enter Meta+Enter" : "Enter");
  get("finish").classList.toggle("g-primary",last);
  for (const key of ["sprint","blank","fade"]) get(key).hidden = !free;
  focusWriting();
  space.updateStill();
}

function updateStar(i) {
  const step = get("progress").children[i];
  const answer = round.answers[i].trim();
  step.classList.toggle("lit", !!answer);
  step.firstChild.dir = "auto";
  step.firstChild.textContent = round.mode === DIALOGUE ? round.prompts[i] :
    answer && i !== round.index ? answer.slice(0,64) : i+1;
  step.setAttribute("aria-label","Answer " + (i+1) + (answer ? " " + answer.slice(0,64) : ""));
}
function start(mode, finished = false, prepared = null) {
  const from = round?.mode;
  leaveRound(finished);
  round = prepared || deal(mode,classic);
  space.set(mode);
  get("time").textContent = "";
  get("sprint").textContent = "60s sprint";
  get("fade").setAttribute("aria-pressed",false);
  get("blank").textContent = "Blank page";
  renderWake();
  if (from !== undefined && from !== mode) space.fly(from,games[mode]);
  setView(play);
  sound.play(mode, finished);
}
function choose(mode) {
  nextGame = shuffleBag(modes,mode);
  start(mode);
}
get("random").onclick = () => start(nextGame());
for (const card of gym.querySelectorAll("[data-game]")) card.onclick = () => choose(+card.dataset.game);
get("games").onclick = home;
get("deal").onclick = () => { dismiss(); start(round.mode); };
get("classic").onclick = () => {
  dismiss();
  classic = !classic;
  get("classic").setAttribute("aria-pressed",classic);
  start(1);
};
get("prev").onclick = () => { round.index--; prompt(); };
get("next").onclick = () => {
  sendStar();
  sound.play(round.index);
  round.index++;
  prompt();
};
input.onkeydown = event => {
  if (event.isComposing || event.defaultPrevented) return;
  // Both Shift+= and the number pad produce "+". Only reserve it while
  // the extra question is offered. A held key must not fill the next answer.
  if (event.key === "+" && !event.ctrlKey && !event.metaKey && !event.altKey &&
      (!get("bonus").hidden || (event.repeat && bonusHeld))) {
    event.preventDefault();
    if (!event.repeat) {
      bonusHeld = true;
      get("bonus").click();
    }
    return;
  }
  if (event.key !== "Enter" || event.shiftKey || event.altKey) return;
  const advance = event.ctrlKey || event.metaKey;
  if (!advance && round.mode === 2 && !event.repeat) return;
  event.preventDefault();
  if (event.repeat) return;
  space.land();
  if (advance || round.index === round.answers.length-1) finish(advance);
  else get("next").click();
};
input.addEventListener("keyup", () => { bonusHeld = false; });
input.addEventListener("blur", () => { bonusHeld = false; });
input.oninput = () => {
  space.land();
  const { index, answers, mode } = round;
  answers[index] = input.value;
  if (mode !== 2) {
    updateStar(index);
    get("next").lastChild.textContent = input.value.trim() ? " Next" : " Pass";
  }
  if (!reduced) {
    const {x,y} = caret();
    space.burst(x,y,5);
  }
  fadeLines();
};
function sendStar() {
  const {mode,index,answers} = round;
  if (reduced || mode === 2 || !answers[index].trim()) return;
  const slot = get("progress").children[index].getBoundingClientRect();
  const {x,y} = caret();
  space.burst(x,y,38,{x:slot.x+slot.width/2,y:slot.y+slot.height/2});
}

// Mirror only to measure the native caret, including wrapping. Never rewrite
// the textarea or move selection to animate the ink.
function caret() {
  const mirror = document.createElement("div");
  const style = getComputedStyle(input);
  const rect = input.getBoundingClientRect();
  Object.assign(mirror.style,{visibility:"hidden",position:"fixed",top:"0",left:"0",
    font:style.font,lineHeight:style.lineHeight,padding:style.padding,whiteSpace:"pre-wrap",
    direction:style.direction,overflowWrap:"anywhere",width:input.clientWidth+"px"});
  const tip = document.createElement("span");
  tip.textContent = "\u200b";
  mirror.append(input.value.slice(0,input.selectionStart),tip);
  play.append(mirror);
  const line = tip.offsetTop-input.scrollTop;
  const x = rect.x+tip.offsetLeft-input.scrollLeft;
  const y = rect.y+line+tip.offsetHeight*.72;
  mirror.remove();
  return {x,y,line};
}
function fadeLines() {
  input.style.maskImage = "";
  if (round?.mode !== 2 || get("fade").getAttribute("aria-pressed") !== "true") return;
  const {line} = caret();
  if (line > 0) input.style.maskImage = "linear-gradient(transparent " + (line-24) + "px, black " + line + "px)";
}
for (const event of ["scroll","select","keyup","click"]) input.addEventListener(event,fadeLines);
window.addEventListener("resize",fadeLines);
get("fade").onclick = () => {
  const fade = get("fade");
  fade.setAttribute("aria-pressed",fade.getAttribute("aria-pressed") !== "true");
  dismiss(); fadeLines();
};
get("blank").onclick = () => {
  if (round.prompts[0]) {
    round.original = round.prompts[0];
    round.prompts[0] = "";
  } else round.prompts[0] = round.original;
  get("blank").textContent = round.prompts[0] ? "Blank page" : "Show prompt";
  get("question").textContent = round.prompts[0] || "A blank page";
  input.setAttribute("aria-label",get("question").textContent);
  dismiss();
};
get("sprint").onclick = () => {
  remaining = remaining ? 0 : 60000;
  get("sprint").textContent = remaining ? "Stop sprint" : "60s sprint";
  get("time").textContent = remaining ? "60s" : "";
  dismiss();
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
function readRound(item) {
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
  if (reviewing) {
    const back = button(panel,"Back to my novel",dismiss);
    (controls.querySelector(".g-heart") || back).focus();
  }
}
get("reread").onclick = () => readRound(shelf.last);
get("meet").onclick = () => {
  sendStar();
  const second = deal(SECOND,classic);
  // Resolve the first name from Recent only if that round still exists.
  second.partner = round.id;
  start(SECOND,true,second);
};
function finish(skip = false) {
  sendStar();
  const last = round.index === round.answers.length-1;
  if (last && !skip && round.homeward) {
    exit(false,true);
    return;
  }
  if (last && !skip && round.mode === SECOND) {
    const names = [shelf.characterName(round.partner),round.answers[0]];
    start(DIALOGUE,true,storyRound(DIALOGUE,names,false));
    return;
  }
  start(nextGame(),true);
}
get("finish").onclick = () => finish();
get("review").onclick = () => {
  if (shelf.busy) return;
  const item = snapshot(round,true);
  if (!item) { finish(); return; }
  shelf.remember(item);
  reviewing = true;
  readRound(item);
};
function openBridge() {
  if (shelf.busy) return;
  popup("One last exercise","bridge");
  bridgePicker(panel,book,exercise => {
    dismiss();
    start(exercise.mode,false,exercise);
  },() => { dismiss(); exit(); });
}
get("bridge").onclick = openBridge;
get("bonus").onclick = () => {
  sendStar();
  round.index = round.answers.length;
  round.prompts.push(anotherQuestion());
  round.answers.push("");
  prompt();
};

function popup(title, view = "menu") {
  space.land();
  gym.dataset.overlay = view;
  panelFocus = !play.hidden ? input : document.activeElement;
  document.querySelector("#gym-panel-title").textContent = title;
  drawer.showModal();
  drawer.scrollTop = 0;
  syncPlayback();
  queueMicrotask(space.updateStill);
}
function dismiss() {
  if (shelf.busy) return;
  drawer.close();
  delete gym.dataset.overlay;
  get("options").hidden = true;
  get("keys").hidden = true;
  panel.replaceChildren();
  if (reviewing) {
    reviewing = false;
    panelFocus = null;
    // The reviewed snapshot (and any save acknowledgement) is already
    // in Recent. Never replace it with a second, unsaved snapshot.
    clearRound();
    exit(false,true);
    return;
  }
  if (round) renderWake();
  panelFocus?.focus({preventScroll:true});
  panelFocus = null;
  syncPlayback();
}
get("dismiss").onclick = dismiss;
get("mood").onclick = () => {
  popup("How are you feeling?");
  ["I can’t be arsed","I fancy meeting someone","I need a bit of peace and quiet"].forEach((label,i) => {
    button(panel,label,() => { dismiss(); choose(i); });
  });
  button(panel,"I’m stuck on my novel",() => { dismiss(); openBridge(); });
};
get("history").onclick = () => {
  if (shelf.busy) return;
  popup("History","history");
  shelf.show(panel);
};
drawer.addEventListener("scroll",space.updateStill);
drawer.addEventListener("keydown", event => {
  if (event.isComposing || event.defaultPrevented || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.altKey || event.target.matches("input,textarea,pre")) return;
  const {key} = event;
  if (gym.dataset.overlay === "history" && ["ArrowLeft","ArrowRight"].includes(key)) {
    event.preventDefault();
    if (!event.repeat && !shelf.busy) shelf.show(panel,key==="ArrowRight");
    return;
  }
  if (!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight"].includes(key)) return;
  const browsing = gym.dataset.overlay === "history";
  const list = [...drawer.querySelectorAll(browsing ? "summary" : "button:not(:disabled)")].filter(node=>node.offsetWidth);
  if (!list.length) return;
  event.preventDefault();
  const dir = key==="ArrowDown" || key==="ArrowRight" ? 1 : -1;
  const idx = list.indexOf(browsing ? document.activeElement.closest("details")?.querySelector("summary") : document.activeElement);
  list[idx<0 ? (dir>0 ? 0 : list.length-1) : (idx+dir+list.length)%list.length].focus();
});
function escape() {
  if (drawer.open) { dismiss(); return; }
  if (!round) { exit(); return; }
  get("options").hidden = false;
  get("keys").hidden = false;
  popup("Game options");
  button(panel,"Resume",dismiss);
  button(panel,"Fly on",() => { dismiss(); finish(true); });
  button(panel,"One last exercise · Alt+B",() => { dismiss(); openBridge(); });
  button(panel,"Star map",() => { dismiss(); home(); });
  button(panel,"Back to my novel",() => { dismiss(); exit(); });
}
get("settings").onclick = escape;
for (const dialog of [gym,drawer]) dialog.addEventListener("cancel", e => {
  e.preventDefault(); escape();
});
const controls = {g:"exit",s:"sound",m:"motion",r:"reread",arrowup:"prev",h:"history",l:"reward",
  b:"bridge",c:"meet",k:"review"};
// Focus moves to the novel on keydown. Keep a held submit key from
// continuing into the manuscript before the writer releases it.
gym.addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.repeat || event.isComposing) return;
  const held = new AbortController();
  const options = {capture:true,signal:held.signal};
  window.addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    if (!e.repeat) held.abort();
    else if (!gym.open) { e.preventDefault(); e.stopPropagation(); }
  },options);
  window.addEventListener("keyup", e => { if (e.key === "Enter") held.abort(); },options);
  window.addEventListener("blur", () => held.abort(), {signal:held.signal});
},true);
gym.addEventListener("keydown", event => {
  event.stopPropagation();
  if (event.isComposing || event.defaultPrevented) return;
  if (event.key === "Tab") space.land();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") event.preventDefault();
  const key = event.key.toLowerCase();
  const bridgeKey = event.ctrlKey && key === "b" && !event.shiftKey && !event.metaKey && !event.altKey;
  if (!altShortcut(event) && !bridgeKey) return;
  if (!Object.hasOwn(controls,key)) return;
  if (drawer.open && get("options").hidden) {
    if (key === "l") {
      event.preventDefault();
      const piece = document.activeElement.closest("details") || panel.querySelector("details[open]") ||
        (get("reading") && panel);
      if (!event.repeat) piece?.querySelector(".g-heart")?.click();
      return;
    }
    if (key === "g") {
      event.preventDefault();
      if (!event.repeat && !shelf.busy) {
        dismiss();
        if (gym.open) exit();
      }
    } else if (key === "h") {
      event.preventDefault();
      if (!event.repeat) dismiss();
    }
    return;
  }
  const control = get(controls[key]);
  if (control.closest("[hidden]")) return;
  event.preventDefault();
  if (event.repeat) return;
  // These shortcuts are shown in Game options. Dismissing it rebuilds
  // the last heart, so resolve that particular button afterwards.
  if (drawer.open) dismiss();
  if (drawer.open) return;
  if (key === "l") control.querySelector(".g-heart")?.click();
  else control.click();
});
