// Link choices are local slices of the current draft. No analysis, no
// rewriting the textarea, and no carried text in the following snapshot.
import { button } from "./gym-history.js";

function options(value) {
  const words=value.match(/\S+/gu) || [];
  if (!words.length) return [];
  const n=Math.min(5,Math.max(1,Math.ceil(words.length/2)));
  const middle=Math.max(0,Math.floor((words.length-n)/2));
  // Keep a short closing sentence intact. Avoid a stray word from
  // the previous sentence when the last five words straddle a stop.
  const tail=words.slice(-5);
  const end=tail.slice(0,-1).findLastIndex(word=>/[.!?…。！？]["'”’»)]*$/u.test(word));
  const closing=end<0 ? words.slice(-n) : tail.slice(end+1);
  return [...new Set([closing,words.slice(0,n),words.slice(middle,middle+n)]
    .map(phrase=>phrase.join(" ")))];
}

export function chainReaction(gym,input,start,space,sound) {
  const get=key=>gym.querySelector("[data-"+key+"]");
  const helm=gym.querySelector(".g-helm");
  const hint=document.createElement("div");
  hint.dataset.chainHint="";
  const line=document.createElement("span");
  const preview=document.createElement("bdi");
  hint.append(line,preview);
  get("question").after(hint);
  const link=button(helm,"Alt+Y Next link",ignite);
  link.dataset.linkPhrase="";
  link.setAttribute("aria-keyshortcuts","Alt+y");
  const change=button(helm,"Alt+J Change phrase",()=>{
    if (!round) return;
    choice++;
    input.focus({preventScroll:true});
    update();
  });
  change.dataset.chainPick="";
  change.setAttribute("aria-keyshortcuts","Alt+j");
  let round, choice=0, suggested=[], phrase="", expired=false;
  function clear() {
    round=null;
    choice=0; suggested=[]; phrase=""; expired=false;
    link.hidden=change.hidden=hint.hidden=true;
    preview.textContent=line.textContent="";
    delete gym.dataset.chainReady;
    delete gym.dataset.chain;
    delete gym.dataset.chainFull;
  }
  function update() {
    if (!round) return;
    const custom=input.value.slice(input.selectionStart,input.selectionEnd).trim();
    phrase=custom || suggested[choice%suggested.length] || "";
    if (expired) get("time").textContent=phrase ? "Link ready" : "Time’s up";
    change.hidden=!!custom || suggested.length<2;
    link.textContent="Alt+Y Next link";
    line.textContent=phrase ? (expired ? "Time’s up. Press Alt+Y to start a new piece from " :
      "Alt+Y starts a new piece from ") :
      "Write a few words. Press Alt+Y to carry a phrase into the next piece.";
    preview.textContent=phrase ? "“"+(phrase.length>75 ? phrase.slice(0,72)+"…" : phrase)+"”" : "";
    hint.title="Select any phrase with Shift and the arrow keys to use your own.";
    gym.toggleAttribute("data-chain-ready",!!phrase);
    space.updateStill();
  }
  function refresh() {
    if (!round) return;
    choice=0;
    suggested=options(input.value);
    update();
  }
  function ignite() {
    if (!round) return;
    update();
    if (!phrase) {
      link.textContent="Select a phrase or write a few words · Alt+Y";
      input.focus();
      return;
    }
    const next={mode:55,link:round.id,number:(round.number || 1)+1,id:crypto.randomUUID(),
      index:0,prompts:["Write something new using this phrase."],context:phrase,answers:[""],
      untimed:!!round.untimed,duration:90};
    start(55,true,next);
    const box=get("context").getBoundingClientRect();
    space.burst(box.x+box.width/2,box.y+box.height/2,110);
  }
  function draw(next) {
    if (next.mode!==55) return;
    round=next;
    gym.dataset.chain=round.number || 1;
    get("mode").textContent="Chain Reaction · Link "+gym.dataset.chain;
    input.placeholder="Start writing. Select any phrase to carry it on.";
    link.hidden=hint.hidden=false;
    refresh();
  }
  function timeUp() {
    if (!round) return;
    expired=true;
    gym.dataset.chainFull="";
    update();
    const rect=hint.getBoundingClientRect();
    space.burst(rect.x+rect.width*.6,rect.y+rect.height*.5,165);
    sound.play(4,true);
  }
  function resetClock() {
    expired=false;
    delete gym.dataset.chainFull;
    update();
  }
  input.addEventListener("input",refresh);
  input.addEventListener("select",update);
  input.addEventListener("selectionchange",update);
  input.addEventListener("keyup",event=>{ if (event.key.startsWith("Arrow")) update(); });
  gym.addEventListener("keydown",event=>{
    if (!round || !event.altKey || event.shiftKey || event.metaKey || event.ctrlKey || event.defaultPrevented ||
        event.isComposing || event.getModifierState("AltGraph") || get("drawer").open ||
        event.key.toLowerCase()!=="j" || change.hidden) return;
    event.preventDefault();
    if (!event.repeat) change.click();
  });
  clear();
  return {clear,draw,timeUp,resetClock};
}
