import { mac, shortcut, ariaKey, keyHint, previousKey, setupKeys } from "./gym-keys.js";
import { catalogue } from "./gym-catalogue.js";
import { expeditions, nextStage } from "./gym-expeditions.js";
import { bosses, bossDeal, bossDeck } from "./gym-boss.js";
import { homewardDeck } from "./gym-homeward.js";
import { atmosphere } from "./gym-atmosphere.js";
import { workshop, workshopDeal, workshopDeck } from "./gym-workshop.js";
import { isRegion, regionUI, regionDeal, restartRegion } from "./gym-regions.js";
import { arcade } from "./gym-arcade.js";
import { plotUI, plotDeal, plotNext, restartPlot } from "./gym-plot.js";
import { galaxy, modes } from "./gym-galaxy.js";
import { bossModes, dailyShuffle, deal, deckFor, freeWriting, shuffleBag, snapshot, anotherQuestion, games, storyRound, SECOND, DIALOGUE } from "./gym-decks.js";
import { bridgePicker } from "./gym-bridge.js";
import { starfield } from "./gym-space.js";
import { chimes } from "./gym-audio.js";
import { exerciseHistory, button } from "./gym-history.js";

const gym = document.querySelector("#gym");
const get = key => gym.querySelector("[data-" + key + "]");
const map = get("map"), play = get("play");
const input = play.querySelector("textarea");
const drawer = get("drawer"), panel = get("panel");
const opening = document.querySelector("[data-gym-open]");
setupKeys(gym,opening);
const space = starfield(gym), sound = chimes();
const book = document.querySelector("[data-workspace]").dataset.projectId;
const shelf = exerciseHistory(book, node => celebrate(node, 90));
const stage = gym.querySelector(".g-stage");
const sky = galaxy(gym,space,sound,choose,popup,dismiss,shelf);
const gamesArcade = arcade(gym,space,sound,caret,()=>start(8,true));
const boss = bosses(gym,space,sound);
const scenic = atmosphere(gym,space,sound);
const effects=[gamesArcade,boss,scenic];
const trips = expeditions(gym,start,popup,dismiss,sound,space);
const plot = plotUI({gym,input,prompt,space});
const regions = regionUI({gym,input,prompt,space,sound});
const workshopUI = workshop(gym,input,start,shelf,space,sound);
const daily=dailyShuffle(modes);
let nextGame = daily, moodTrip=false;
let round, viewport, returnFocus, lastInput, panelFocus, reviewing = false;
let reduced = false, sounding = true, classic = false;
let remaining = 0, tick = 0, clock, bonusHeld = false;

// Classify only the instantaneous insertion kind (0..8) for musical chords.
// Never store, log or transmit the writer's characters.
function tapKind(event) {
  if (!event || event.isComposing) return -1;
  const type = String(event.inputType || "");
  if (type.startsWith("delete")) return -1;
  if (type === "insertLineBreak" || type === "insertParagraph") return 8;
  const data = event.data;
  if (typeof data !== "string" || !data) return -1;
  const ch = data.length > 1 ? data.trimEnd().slice(-1) || " " : data;
  if (ch === "\n") return 8;
  if ("!！".includes(ch)) return 7;
  if ("?？".includes(ch)) return 6;
  if (".。".includes(ch)) return 5;
  if ('"“”‘’«»「」『』'.includes(ch)) return 4;
  if ("-–—()[]{}…".includes(ch)) return 3;
  if (",;:、，；：".includes(ch)) return 2;
  if (/\s/u.test(ch)) return 1;
  return 0;
}

function celebrate(node, n) {
  const rect = node.getBoundingClientRect();
  space.burst(rect.x + rect.width/2,rect.y + rect.height/2,n);
  sound.play(0,true);
}

function syncPlayback() {
  const live = gym.open && !document.hidden && document.hasFocus();
  const active = live && !drawer.open;
  gym.toggleAttribute("data-still", reduced);
  get("motion").setAttribute("aria-pressed",!reduced);
  space.run(live,reduced);
  for (const effect of effects) effect.run(active && !play.hidden,reduced);
  sound.active(active || (live && ["galaxy","hearts"].includes(gym.dataset.overlay)));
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
        if (round.mode===55) workshopUI.timeUp();
        else sound.play(3);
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
  for (const effect of effects) effect.clear();
  trips.clear();
  plot.clear();
  regions.clear();
  workshopUI.clear();
  delete gym.dataset.free;
  round = null;
  get("wake").hidden = true;
  input.value = "";
  input.setAttribute("aria-label","Your writing");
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
  if (round) {
    const item=snapshot(round,finished);
    if (item && (finished || round.trophy)) sky.complete(round.mode,round.trophy);
    shelf.remember(item);
  }
  clearRound();
}
function clearMood() {
  if (!moodTrip) return;
  nextGame=daily;
  moodTrip=false;
}
function home() {
  clearMood();
  leaveRound();
  space.set(null);
  sky.render();
  setView(map);
  get("random").focus();
}
function exit(clear = false, finished = false) {
  clearMood();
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
  randomRound();
}
opening.addEventListener("pointerdown", () => { lastInput = document.activeElement; });
opening.addEventListener("click", event => openGym(event.detail ? lastInput : null));
function sparkKey(event) {
  return event.key===" " && event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey &&
    !event.defaultPrevented && !event.isComposing;
}
document.addEventListener("keydown", event => {
  if (!(sparkKey(event) || (shortcut(event) && event.key.toLowerCase()==="g")) || opening.disabled ||
      document.querySelector("dialog[open]") || document.body.dataset.toolbarHidden === "true") return;
  event.preventDefault();
  if (!event.repeat) openGym(document.activeElement);
});
get("exit").onclick = () => exit();
get("clear-exit").onclick = async () => {
  if (shelf.busy) return;
  clearInterval(clock);
  for (const effect of effects) effect.run(false,reduced);
  if (await window.verwrityDialog.confirm("Clear Recent and any unsaved writing in this round? Loved will stay.", {title:"Clear and return",acceptLabel:"Clear and return"})) exit(true);
  else syncPlayback();
};
get("motion").onclick = () => { reduced = !reduced; syncPlayback(); };
get("rate").onclick = () => {
  space.toggleRate();
  if (drawer.open) dismiss();
};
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
  const free = freeWriting(mode);
  gym.toggleAttribute("data-free",free);
  sky.selection(mode);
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
  const offset=mode===22 ? Math.floor(index/10)*10 : 0;
  const visible=mode===22 ? 10 : answers.length;
  if (!free) answers.slice(offset,offset+visible).forEach((_,slot) => {
    const i=slot+offset;
    const step = button(steps,"",() => { round.index = i; prompt(); });
    const fraction = visible === 1 ? .5 : slot/(visible-1);
    step.style.left = fraction * 100 + "%";
    const arc = mode === SECOND ? 1-Math.sin(fraction*Math.PI) : Math.sin(fraction*Math.PI);
    step.style.top = (dialogue ? i%2 : mode ? arc : [.36,.98,.28,.62,0][i]) * 100 + "%";
    step.append(document.createElement("span"));
    step.setAttribute("aria-pressed",i === index);
    updateStar(i,step);
  });
  get("prev").hidden = free || index === 0;
  get("classic").hidden = mode !== 1;
  get("deal").hidden = !!round.journey || !modes.includes(mode) || (mode === 1 && classic);
  const last = index === answers.length-1;
  get("next").hidden = last;
  get("next").lastChild.textContent = answers[index].trim() ? " Next" : " Pass";
  get("bonus").hidden = ![1,SECOND].includes(mode) || !last || answers.length !== 4;
  get("meet").hidden = mode !== 1 || !last;
  get("interview").hidden = mode !== 1 || !last;
  get("review").hidden = !round.homeward || !last;
  get("forward").textContent = last && round.homeward ? "Back to novel" :
    last && mode === SECOND ? "Six lines" : "Fly on";
  get("key").textContent = free || !last ? (mac ? "⌘ ↵" : "Ctrl ↵") : "↵";
  get("finish").title = free || !last ? "Ctrl+Enter or Cmd+Enter" : "Enter";
  get("finish").setAttribute("aria-keyshortcuts",free || !last ? "Control+Enter Meta+Enter" : "Enter");
  get("finish").classList.toggle("g-primary",last);
  for (const key of ["sprint","blank","fade"]) get(key).hidden = mode!==2;
  if (mode===53 || mode===55) get("sprint").hidden=false;
  plot.draw(round);
  regions.draw(round);
  workshopUI.draw(round);
  trips.draw(round);
  if (round.journey) {
    get("sprint").hidden=get("blank").hidden=get("favourite").hidden=true;
    get("review").hidden=!last || !round.journey.last;
  }
  focusWriting();
  space.updateStill();
}

function updateStar(i,step=get("progress").querySelector('[aria-pressed="true"]')) {
  const answer = round.answers[i].trim();
  step.classList.toggle("lit", !!answer);
  step.firstChild.dir = "auto";
  step.firstChild.textContent = round.mode === DIALOGUE ? round.prompts[i] :
    answer && i !== round.index ? answer.slice(0,64) : i+1;
  step.setAttribute("aria-label","Answer " + (i+1) + (answer ? " " + answer.slice(0,64) : ""));
}
function exhausted(title,restart) {
  if (!round) home();
  popup(title);
  const note = document.createElement("p");
  note.textContent="You’ve seen all the prompts in this pack.";
  panel.append(note);
  button(panel,"Choose another game",()=>{ dismiss(); home(); }).focus();
  button(panel,"Replay this pack",()=>{ dismiss(); restart(); });
}

function prepare(mode) {
  if (bossModes.includes(mode)) return bossDeal(mode);
  if (isRegion(mode)) return regionDeal(mode);
  if (mode>=52) return workshopDeal(mode);
  if (deckFor(mode)) return deal(mode,classic);
  if (mode>=11 && mode<=17) return plotDeal(mode);
  if (mode===10) return {mode,id:crypto.randomUUID(),prompts:["Use each word as it arrives."],answers:[""],index:0};
  throw new Error("Unknown Gym mode");
}
function randomRound(finished=false) {
  let last;
  for (let i=0;i<2*modes.length;i++) {
    const id=nextGame();
    if (id===round?.mode || (id===10 && !catalogue.available("meteors"))) continue;
    const next=prepare(id);
    if (next) return start(id,finished,next);
    last=id;
  }
  start(last ?? 0,finished);
}
function start(mode, finished = false, prepared = null) {
  const next = prepared || prepare(mode);
  get("temporary").hidden = !catalogue.temporary;
  if (!next) {
    exhausted(games[mode],()=>{
      if (bossModes.includes(mode)) catalogue.restart(bossDeck(mode));
      else if (isRegion(mode)) restartRegion(mode);
      else if (mode>=52) catalogue.restart(workshopDeck(mode));
      else if (mode>=11 && mode<=17) restartPlot(mode);
      else catalogue.restart(deckFor(mode));
      start(mode,finished);
    });
    return;
  }
  const from = round?.mode;
  const planet = !map.hidden && map.querySelector('[data-game="'+mode+'"] .g-art');
  const approach = planet && planet.getBoundingClientRect();
  leaveRound(finished);
  round = next;
  space.set(mode);
  if (!round.untimed && round.duration && mode!==8 && mode!==55) remaining=round.duration*1000;
  get("time").textContent = remaining ? round.duration+"s" : "";
  get("sprint").textContent = "60s sprint";
  if (mode===53 || mode===55) get("sprint").textContent="Stop timer";
  if (mode===55) {
    get("time").textContent=round.untimed ? "Untimed" : "90s from first word";
    if (round.untimed) get("sprint").textContent="90s sprint";
  }
  get("fade").setAttribute("aria-pressed",false);
  get("blank").textContent = "Blank page";
  renderWake();
  if (from !== undefined && from !== mode) {
    space.fly(from,games[mode]);
    if (!reduced) sound.fly();
  }
  else if (approach) space.approach(approach);
  setView(play);
  for (const effect of effects) effect.start(round);
  get("temporary").hidden = !catalogue.temporary;
  sound.play(mode, finished);
}
function choose(mode,pool=[]) {
  moodTrip=pool.length>0;
  nextGame = shuffleBag(modes,mode,pool);
  start(mode);
}
get("random").onclick = () => randomRound();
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
  if (!advance && freeWriting(round.mode) && !event.repeat) return;
  event.preventDefault();
  if (event.repeat) return;
  space.land();
  if (advance || round.index === round.answers.length-1) finish(advance);
  else get("next").click();
};
input.addEventListener("keyup", () => { bonusHeld = false; });
input.addEventListener("blur", () => { bonusHeld = false; });
input.addEventListener("compositionend", event => {
  const kind = tapKind({data:event.data, inputType:"insertCompositionText"});
  if (kind >= 0) sound.tap(kind);
});
input.oninput = event => {
  space.land();
  const { index, answers, mode } = round;
  answers[index] = input.value;
  const kind = tapKind(event);
  if (kind >= 0) sound.tap(kind);
  if (mode===55 && !round.untimed && !round.started && input.value.trim()) {
    round.started=true;
    remaining=round.duration*1000;
    get("time").textContent=round.duration+"s";
    syncPlayback();
  }
  if (!freeWriting(mode)) {
    updateStar(index);
    get("next").lastChild.textContent = input.value.trim() ? " Next" : " Pass";
  }
  if (!reduced) {
    const {x,y} = caret();
    space.burst(x,y,5);
  }
  fadeLines();
  if (reduced && isRegion(mode)) space.updateStill();
};
function sendStar() {
  const {mode,index,answers} = round;
  if (reduced || freeWriting(mode) || !answers[index].trim()) return;
  const slot = get("progress").querySelector('[aria-pressed="true"]').getBoundingClientRect();
  const {x,y} = caret();
  space.burst(x,y,38,{x:slot.x+slot.width/2,y:slot.y+slot.height/2});
}

function caret(offset = input.selectionStart) {
  const mirror = document.createElement("div");
  const style = getComputedStyle(input);
  const rect = input.getBoundingClientRect();
  Object.assign(mirror.style,{visibility:"hidden",position:"fixed",top:"0",left:"0",
    font:style.font,lineHeight:style.lineHeight,padding:style.padding,whiteSpace:"pre-wrap",
    direction:style.direction,overflowWrap:"anywhere",width:input.clientWidth+"px"});
  const tip = document.createElement("span");
  const suffix = input.value.slice(offset);
  const first = suffix && String.fromCodePoint(suffix.codePointAt(0));
  tip.textContent = first || "\u200b";
  mirror.append(input.value.slice(0,offset),tip,suffix.slice(first.length));
  play.append(mirror);
  const line = tip.offsetTop-input.scrollTop;
  const x = rect.x+tip.offsetLeft-input.scrollLeft;
  const y = rect.y+line+tip.offsetHeight*.72;
  mirror.remove();
  return {x,y,line};
}
function fadeLines() {
  if (round?.mode===8) return;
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
  const duration=round.duration || 60;
  const waiting=round.mode===55 && !round.started && !round.untimed;
  remaining = remaining || waiting ? 0 : duration*1000;
  if (round.mode===55) {
    round.started=true;
    round.untimed=!remaining;
    workshopUI.resetClock();
  }
  get("sprint").textContent = remaining ? "Stop sprint" : duration+"s sprint";
  get("time").textContent = remaining ? duration+"s" : round.mode===55 ? "Untimed" : "";
  dismiss();
};

function renderWake() {
  const item = shelf.last;
  const reward = get("reward");
  reward.replaceChildren();
  get("wake").hidden = !item;
  if (!item) return;
  get("reread").textContent = "Last stop · " + item.game;
  shelf.controls(reward,item,moveFocus => {
    if (!round || drawer.open) return;
    if (moveFocus) focusWriting();
    if (!item.busy && item === shelf.last) renderWake();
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
  const back=reviewing ? button(panel,"Back to my novel",dismiss) : get("dismiss");
  const copyReturn = button(panel,keyHint("Alt+C · Copy & return to novel"),async()=>{
    if (shelf.busy) return;
    try { await navigator.clipboard?.writeText(item.text); } catch {}
    const fromReview = reviewing;
    dismiss();
    if (!fromReview && gym.open) exit();
  });
  copyReturn.dataset.copyReturn = "";
  copyReturn.setAttribute("aria-keyshortcuts",ariaKey("c"));
  shelf.controls(controls,item,moveFocus=>{
    if (moveFocus) back.focus({preventScroll:true});
  });
  if (reviewing) (controls.querySelector(".g-heart") || back).focus();
}
get("reread").onclick = () => readRound(shelf.last);
get("meet").onclick = () => {
  sendStar();
  const second = deal(SECOND,classic);
  if (!second) return exhausted(games[1],()=>{ catalogue.restart("character"); get("meet").click(); });
  second.partner = round.id;
  start(SECOND,true,second);
};
get("interview").onclick = () => {
  sendStar();
  const interview = regionDeal(43);
  if (!interview) return exhausted(games[43],()=>{ restartRegion(43); get("interview").click(); });
  const chosenName = round.answers[0].trim();
  if (chosenName) {
    interview.interviewFrom = round.id;
    interview.context = chosenName+" · Answer in their voice.";
    interview.regionCue = chosenName;
  }
  start(43,true,interview);
};
function finish(skip = false) {
  sendStar();
  const last = round.index === round.answers.length-1;
  if (round.journey) {
    const next=nextStage(round);
    if (next) start(next.mode,true,next);
    else exit(false,true);
    return;
  }
  if (last && !skip && round.homeward) {
    exit(false,true);
    return;
  }
  if (last && !skip && round.mode === SECOND) {
    const names = [shelf.characterName(round.partner),round.answers[0]];
    const scene=storyRound(DIALOGUE,names,false);
    if (!scene) return exhausted(games[DIALOGUE],()=>{
      catalogue.restart(homewardDeck(DIALOGUE,false));
      finish();
    });
    start(DIALOGUE,true,scene);
    return;
  }
  const linked=plotNext(round,skip);
  if (linked) start(linked.mode,true,linked);
  else randomRound(true);
}
get("finish").onclick = () => finish();
get("review").onclick = () => {
  if (shelf.busy) return;
  const item = snapshot(round,true);
  if (!item) { finish(); return; }
  sky.complete(round.mode);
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
  const extra=anotherQuestion();
  if (!extra) return exhausted("Extra questions",()=>{ catalogue.restart("bonus"); get("bonus").click(); });
  round.index = round.answers.length;
  round.prompts.push(extra);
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
    clearRound();
    exit(false,true);
    return;
  }
  workshopUI.restore(round);
  regions.restore(round,shelf);
  if (round) renderWake();
  panelFocus?.focus({preventScroll:true});
  panelFocus = null;
  syncPlayback();
}
get("dismiss").onclick = dismiss;
get("mood").onclick = () => {
  popup("How are you feeling?");
  const moods = [
    ["I can’t be arsed",0,23,20],["I fancy meeting someone",1,43,12,11,66],
    ["I need a bit of peace and quiet",2,33,34,67],["I’ve got absolutely no ideas",14,16,44,20],
    ["I keep editing every bloody sentence",8,2,48],["Give me a challenge",10,15,17,24,64],
    ["I want to write a whole story",13,46,47,66],
    ["Everything I write is rubbish",28,53,21],["Entertain me",29,30,31,65],
    ["I’m stuck on a scene",52,39,12,67],
  ];
  const hint=document.createElement("p");
  hint.textContent=keyHint("Start with a few games to suit you, then back to random. Alt+T leaves the route.");
  panel.append(hint);
  for (const [label,...pool] of moods) {
    button(panel,label,()=>{
      dismiss();
      if (drawer.open) return;
      const first=pool.filter(id=>id!==round?.mode);
      choose(first[Math.floor(Math.random()*first.length)],pool);
    });
  }
  panel.querySelector("button").focus();
  button(panel,"I’m stuck on my novel",() => { dismiss(); if (!drawer.open) openBridge(); });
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
  button(panel,keyHint("One last exercise · Alt+B"),() => { dismiss(); openBridge(); });
  button(panel,"Star map",() => { dismiss(); home(); });
  button(panel,"Back to my novel",() => { dismiss(); exit(); });
}
get("settings").onclick = escape;
for (const dialog of [gym,drawer]) dialog.addEventListener("cancel", e => {
  e.preventDefault(); escape();
});
const controls = {g:"exit",s:"sound",m:"motion",r:"reread",[previousKey.toLowerCase()]:"prev",h:"history",l:"reward",
  b:"bridge",e:"expeditions",x:"path",c:"meet",i:"interview",k:"review",t:"games",f:"favourite",y:"link-phrase"};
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
  if (event.key === "Escape") {
    event.preventDefault();
    if (!event.repeat) escape();
    return;
  }
  if (event.key === "Tab") space.land();
  const modified=shortcut(event);
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") event.preventDefault();
  const spark=sparkKey(event);
  const key = spark ? "g" : event.key.toLowerCase();
  const bridgeKey = event.ctrlKey && key === "b" && !event.shiftKey && !event.metaKey && !event.altKey;
  if (key==="f" && shortcut(event,true) && (!drawer.open || !get("options").hidden)) {
    event.preventDefault();
    if (!event.repeat) get("rate").click();
    return;
  }
  if (!spark && !modified && !bridgeKey) return;
  if (key==="q" && !drawer.open) {
    event.preventDefault();
    if (!event.repeat) get("mood").click();
    return;
  }
  if (drawer.open && get("options").hidden) {
    if (key === "c" && panel.querySelector("[data-copy-return]")) {
      event.preventDefault();
      if (!event.repeat) panel.querySelector("[data-copy-return]").click();
      return;
    }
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
  if (!Object.hasOwn(controls,key)) return;
  const control = get(controls[key]);
  if (key==="f" ? !round || control.hidden : control.closest("[hidden]")) return;
  event.preventDefault();
  if (event.repeat) return;
  if (drawer.open) dismiss();
  if (drawer.open) return;
  if (key === "l") control.querySelector(".g-heart")?.click();
  else control.click();
});
