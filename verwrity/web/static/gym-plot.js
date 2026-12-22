import { shortcut, ariaKey, keyHint, branchKey } from "./gym-keys.js";
import { catalogue } from "./gym-catalogue.js";
import "./gym-plot-cards.js";

export const plotGames = ["Subtext","Borrowed Eyes","Five Sentences","Colliding Worlds",
  "The Butterfly Effect","The Fractal Tree","Evolution"];
export const plotVisuals = new WeakMap();
const SUBTEXT = 11, EYES = 12, FIVE = 13, WORLDS = 14, BUTTERFLY = 15, TREE = 16, EVOLUTION = 17;
const slots = ["plot14.person","plot14.place","plot14.problem"];

export function plotDeck(mode) {
  return mode === WORLDS ? slots.find(id => !catalogue.available(id)) || slots[0] : "plot"+mode;
}
export function restartPlot(mode) {
  for (const id of mode === WORLDS ? slots : [plotDeck(mode)]) {
    if (!catalogue.available(id)) catalogue.restart(id);
  }
}

function make(mode, context, prompts) {
  return { id:crypto.randomUUID(), mode, context, prompts, index:0,
    answers:prompts.map(()=>""), plotCue:context || prompts[0] };
}

function collision() {
  if (slots.some(id=>!catalogue.available(id))) return null;
  const parts = slots.map(id=>catalogue.take(id)?.steps[0]);
  if (parts.includes(undefined)) return null;
  return { ...make(WORLDS,parts.join(" · "),["Write the scene"]), parts, locks:[false,false,false] };
}

const branches = [
  ["What’s strange about it?","What’s funny about it?","What problem does it cause?","What’s frightening about it?"],
  ["Who gains from this?","Who loses out?","What goes wrong?","What does nobody say?"],
  ["Who tries to stop it?","Who sees a chance?","What does it cost?","What can’t be undone?"],
  ["What changes overnight?","What becomes illegal?","Who breaks a promise?","What survives in secret?"],
];
const mutations = [
  ["Make it sinister.","Use a narrator who lies.","Set it a century from now.","Write a police statement.","Turn it into a confession."],
  ["Tell it as a rumour.","Make it a threat.","Use only short words.","Set it in a fairy tale.","Write it as an apology."],
  ["Make it sound expensive.","Put it in a diary.","Tell it as a child.","Make it a headline.","Rewrite it as a warning."],
];

function openBranch(round, node, index) {
  round.node = node;
  round.prompts = node.prompts;
  round.answers = node.answers;
  round.index = index;
  round.context = node.parent ? node.parent.answers[node.slot] || "Previous answer skipped" : round.plotCue;
}
function fork(round) {
  const {mode,node,index} = round;
  const groups = mode === TREE ? branches : mutations;
  if (!node.children[index]) {
    if (!node.answers[index].trim()) return;
    const depth = node.depth+1;
    const prompts = groups[depth%groups.length];
    node.children[index] = {prompts, answers:prompts.map(()=>""), depth, parent:node, slot:index, children:[]};
  }
  openBranch(round,node.children[index],0);
}

function butterfly(round) {
  round.context = round.begin + (round.target ? " End with this outcome — "+round.end : "");
}

// Extract only topology and boolean occupancy for the 3D tree/helix models.
function treeTopology(round) {
  if (!round.root) return [];
  const result=[];
  const queue=[{node:round.root,parentIndex:0}];
  while (queue.length && result.length<64) {
    const {node,parentIndex}=queue.shift();
    for (let slot=0;slot<node.answers.length && result.length<64;slot++) {
      const child=node.children[slot];
      const idx=result.length+1;
      result.push({
        depth:node.depth,
        slot,
        parent:parentIndex,
        lit:!!node.answers[slot].trim(),
        active:node===round.node && slot===round.index,
        branched:!!child,
      });
      if (child && node.depth<3) queue.push({node:child,parentIndex:idx});
    }
  }
  return result;
}

export function plotDeal(mode) {
  if (mode === WORLDS) return collision();
  const steps = catalogue.take(plotDeck(mode))?.steps;
  if (!steps) return null;
  const [first,second,topic,issue,witness] = steps;
  switch (mode) {
    case SUBTEXT: {
      const context = first+" and "+second+" · Talk about "+topic+". Don’t mention "+issue+".";
      const prompts = Array.from({length:6},(_,i)=>steps[i%2]);
      return { ...make(mode,context,prompts), scene:first+" and "+second+" are discussing "+topic+".",
        witness, workout:false };
    }
    case EYES:
      return make(mode,first,steps.slice(1).map(person=>"Describe it as "+person+"."));
    case FIVE:
      return make(mode,"",steps);
    case BUTTERFLY: {
      const prompts = Array.from({length:10},(_,i)=>i === 0 ? "What happens because of this?" : "What happens as a result?");
      const round = { ...make(mode,first,prompts), begin:first, end:second, target:true };
      butterfly(round);
      return round;
    }
    case TREE:
    case EVOLUTION: {
      const prompts = (mode === TREE ? branches : mutations)[0];
      const round = make(mode,first,prompts);
      round.root = round.node = {prompts, answers:round.answers, children:[], depth:0};
      return round;
    }
  }
}

export function plotNext(round, skip) {
  if (!round.workout || skip || round.index !== round.answers.length-1) return null;
  if (round.mode === SUBTEXT) {
    const people = [round.prompts[0],round.prompts[1],round.witness];
    return { ...make(EYES,round.scene,people.map(name=>"Describe the conversation as "+name+".")), workout:true };
  }
  if (round.mode === EYES) {
    return { ...make(FIVE,round.context,[
      "What happens after the conversation?","Who leaves first?","What do they leave behind?",
      "Who finds it?","Reveal what it means.",
    ]), workout:true };
  }
  return null;
}

function treeText(round) {
  const lines = [round.plotCue];
  const pending = [{node:round.root, index:0}];
  let written = false;
  while (pending.length) {
    const {node,index} = pending.pop();
    if (index === node.prompts.length) continue;
    pending.push({node,index:index+1});
    const answer = node.answers[index];
    const child = node.children[index];
    if (!child && !answer.trim()) continue;
    if (answer.trim()) written = true;
    const indent = "  ".repeat(Math.min(node.depth,32));
    lines.push(indent+node.prompts[index]+"\n"+indent+answer.replaceAll("\n","\n"+indent));
    if (child) pending.push({node:child,index:0});
  }
  return written ? lines.join("\n\n") : "";
}

export function plotText(round) {
  const {mode,context,prompts,answers} = round;
  if (mode < SUBTEXT || mode > EVOLUTION) return "";
  if (round.root) return treeText(round);
  if (!answers.some(answer=>answer.trim())) return "";
  const prefix = context ? context+"\n\n" : "";
  if (mode === FIVE) {
    const beats = prompts.slice(0,round.revealed || round.index+1);
    return prefix+answers.filter(Boolean).join(" ")+"\n\n"+beats.join("\n");
  }
  if (mode === SUBTEXT) return prefix+prompts.map((name,i)=>name+": "+answers[i]).join("\n");
  if (mode === BUTTERFLY) return prefix+"Ten consequences\n"+answers.map((text,i)=>(i+1)+". "+text).join("\n");
  return prefix+prompts.map((question,i)=>question+"\n"+answers[i]).join("\n\n");
}

export function plotUI({gym,input,prompt,space}) {
  const find = key=>gym.querySelector("[data-"+key+"]");
  const actions = document.createElement("div");
  actions.className = "g-plot-actions";
  gym.querySelector(".g-helm").after(actions);
  const wheels = document.createElement("div");
  wheels.className = "g-plot-wheels";
  find("context").after(wheels);
  const keys = new Map();
  let current = null;

  function syncVisual() {
    if (!current || current.mode < SUBTEXT || current.mode > EVOLUTION) {
      plotVisuals.delete(gym);
      return;
    }
    plotVisuals.set(gym,{
      mode:current.mode,
      index:current.index,
      revealed:current.revealed || current.index+1,
      target:!!current.target,
      length:input.textLength,
      lit:current.answers.map(a=>!!a.trim()),
      depth:current.node?.depth || 0,
      nodes:treeTopology(current),
    });
    space?.updateStill();
  }
  input.addEventListener("input",syncVisual);

  function control(parent, key, label, act) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    const hint = document.createElement("span");
    hint.textContent = keyHint("Alt+")+(key === "ArrowDown" ? "↓" : key.toUpperCase());
    button.prepend(hint);
    button.setAttribute("aria-keyshortcuts",ariaKey(key));
    keys.set(key.toLowerCase(),button);
    button.onclick = () => {
      const from = input.selectionStart, to = input.selectionEnd, previous = input.value;
      act();
      if (previous === input.value) input.setSelectionRange(from,to);
      input.focus({preventScroll:true});
    };
    parent.append(button);
    return button;
  }

  gym.addEventListener("keydown",event=>{
    if (!shortcut(event) || find("drawer").open) return;
    const button = keys.get(event.key.toLowerCase());
    if (!button) return;
    event.preventDefault();
    if (!event.repeat) button.click();
  });

  function clear() {
    current = null;
    plotVisuals.delete(gym);
    actions.replaceChildren();
    wheels.replaceChildren();
    keys.clear();
    delete gym.dataset.spin;
    delete gym.dataset.plot;
  }

  function showWheels(round) {
    find("context").hidden = true;
    const {parts,locks} = round;
    parts.forEach((part,i)=>{
      const lock = control(wheels,String(i+1),part,()=>{
        locks[i] = !locks[i];
        round.replay = false;
        roll.lastChild.textContent = locks.every(Boolean) ? "Unlock a choice to reroll" : "Reroll unlocked choices";
        showState();
      });
      function showState() {
        lock.firstChild.textContent = keyHint("Alt+")+(i+1)+(locks[i] ? " Locked" : " Lock");
        lock.setAttribute("aria-pressed",locks[i]);
        lock.title = (locks[i] ? "Unlock " : "Lock ")+["person","place","problem"][i];
        lock.setAttribute("aria-label",lock.title+" · "+part);
      }
      showState();
    });
    const roll = control(actions,"0","Reroll unlocked choices",()=>{
      const empty = slots.filter((id,i)=>!locks[i] && !catalogue.available(id));
      if (empty.length && !round.replay) {
        round.replay = true;
        roll.lastChild.textContent = "Out of cards · replay and reroll";
        return;
      }
      if (locks.every(Boolean)) return;
      for (const id of empty) catalogue.restart(id);
      round.replay = false;
      const changed = [];
      slots.forEach((id,i)=>{
        if (locks[i]) return;
        const card = catalogue.take(id);
        if (!card) return;
        parts[i] = card.steps[0];
        changed.push(i);
      });
      round.context = round.plotCue = parts.join(" · ");
      draw(round);
      for (const i of changed) {
        gym.dataset.spin = i;
        gym.dispatchEvent(new Event("gym-spin"));
      }
    });
  }

  function draw(round) {
    clear();
    const {mode,index,answers} = round;
    if (mode < SUBTEXT || mode > EVOLUTION) return;
    current = round;
    gym.dataset.plot = "";
    const context = find("context");
    context.textContent = round.context;
    context.hidden = !round.context;
    const previous = find("previous-line");
    previous.hidden = !index || !answers[index-1].trim() || mode === TREE;
    if (!previous.hidden) {
      const speaker = mode === SUBTEXT ? round.prompts[index-1]+" · " : "";
      previous.textContent = speaker + answers[index-1];
    }
    if (mode === SUBTEXT) {
      input.placeholder = "Write their line";
      const route = control(actions,"w",round.workout ? "Leave workout" : "Add Borrowed Eyes and Five Sentences",()=>{
        round.workout = !round.workout;
        draw(round);
      });
      route.setAttribute("aria-pressed",round.workout);
    }
    if (mode === FIVE) {
      round.revealed = Math.max(index+1,round.revealed || 0);
      input.placeholder = "Write one sentence";
      for (const [i,star] of [...find("progress").children].entries()) star.disabled = i >= round.revealed;
    }
    if (round.workout) {
      find("mode").textContent = plotGames[mode-SUBTEXT]+" · "+(mode-SUBTEXT+1)+" of 3";
      if (index === answers.length-1 && mode !== FIVE) find("forward").textContent = plotGames[mode-SUBTEXT+1];
    } else if (mode === SUBTEXT && index === answers.length-1) find("forward").textContent = "Fly on";
    if (mode === WORLDS) showWheels(round);
    if (mode === BUTTERFLY) {
      control(actions,"0",round.target ? "Remove destination" : "Show destination",()=>{
        round.target = !round.target;
        butterfly(round);
        draw(round);
      });
    }
    if (round.node) {
      const {node} = round;
      context.dir = "auto";
      if (mode === EVOLUTION && !previous.hidden) context.hidden = true;
      const branch = control(actions,branchKey,node.children[index] ? "Open branch" : "Branch from this answer",()=>{
        if (!node.children[index] && !answers[index].trim()) {
          branch.lastChild.textContent = "Write an answer first";
          return;
        }
        fork(round);
        prompt();
      });
      if (node.parent) control(actions,"0","Back one level",()=>{
        openBranch(round,node.parent,node.slot);
        prompt();
      });
      find("mode").textContent = plotGames[mode-SUBTEXT]+" · Level "+(node.depth+1);
      for (const [i,star] of [...find("progress").children].entries()) {
        star.classList.toggle("g-branched",!!node.children[i]);
      }
    }
    syncVisual();
  }
  return {draw,clear};
}
