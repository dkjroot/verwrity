import { shortcut, ariaKey, keyHint } from "./gym-keys.js";
import { catalogue } from "./gym-catalogue.js";
import "./gym-regions-cards.js";

export const regionGames = [
  "Word Association","Unusual Uses","The Bottomless Pit","One Word",
  "Forbidden Word","Diamond Mine","Shrinking Universe","Invention of Words",
  "Terrible Ideas","Ministry of Completely Unnecessary Things","Villainous Customer Services",
  "Obituaries for Inanimate Objects",
];
export const libraryGames = [
  "Missing Sense","Emotional Weather","The Last Train","Lost Transmission",
  "Unreliable Translator","Unsettling Discoveries","Never the Twain","Character Interview",
];
export const storyGames = ["The Impossible Object","Genre Collision","The Escalator","The Sentence Serpent"];
export const darkSideGames = ["The Redactor","Margin Notes","The Alibi","Empty Room"];
// Only counts and a course through the forks reach the 3D renderer.
export const regionVisuals = new WeakMap();

const forks = [
  ["A phone rings.","The lights go out."],
  ["A stranger offers a deal.","A friend lies."],
  ["A bell sounds underground.","Someone calls your name."],
  ["The exit is blocked.","The ground shakes."],
  ["A secret comes out.","A price doubles."],
  ["Help arrives too late.","A witness disappears."],
  ["Someone changes sides.","You get a second chance."],
  ["You break a promise.","You keep a secret."],
  ["You run out of time.","You take a risk."],
];

export function isRegion(mode) {
  return (mode >= 20 && mode <= 31) || (mode >= 36 && mode <= 47) || (mode >= 64 && mode <= 67);
}

const diamond = [1,2,3,4,4,3,2,1], budgets = [200,100,50,25,6];
export const regionDeck = mode=>"region"+mode;
export const restartRegion = mode=>catalogue.restart(regionDeck(mode));
const list = (text,count)=>Array(count).fill(text);
const wordLimit = count=>count+(count === 1 ? " word" : " words");

function uses(round) {
  round.context = round.tiny ? "You’re six inches tall." : "";
}

export function regionDeal(mode) {
  if (!isRegion(mode)) return null;
  const card = catalogue.take(regionDeck(mode));
  if (!card) return null;
  const [seed,...words] = card.steps;
  let context = "", prompts;
  switch (mode) {
    case 20:
      context = seed;
      prompts = list("First word that comes to mind",6);
      break;
    case 21:
      prompts = list("An unusual use for "+seed,5);
      break;
    case 22:
      context = "Think of ten";
      prompts = list(seed,10);
      break;
    case 23:
      prompts = [seed];
      break;
    case 24:
      context = "Avoid these words · "+words.join(", ");
      prompts = ["Describe "+seed];
      break;
    case 25:
      context = seed;
      prompts = diamond.map(n=>"Write "+wordLimit(n));
      break;
    case 26:
      context = seed;
      prompts = budgets.map((n,i)=>(i ? "Retell it in " : "Tell the story in ")+wordLimit(n));
      break;
    case 27:
      context = "A new word for "+seed;
      prompts = ["Invent the word","How do you pronounce it?","Where did it come from?","Use it in a sentence."];
      break;
    case 28:
      context = "Three deliberately bad ideas";
      prompts = list(seed,3);
      break;
    case 29:
      context = "New policy · "+seed;
      prompts = ["Write the official announcement.","What’s the penalty?","Who’s exempt?","Invent a loophole."];
      break;
    case 30:
      context = "Customer complaint · “"+seed+"”";
      prompts = ["Apologise on behalf of the villain.","Blame the customer politely.","Offer a dreadful replacement."];
      break;
    case 31:
      context = "An obituary for "+seed;
      prompts = ["Give it a name.","What was its finest hour?","How did it die?","Write the epitaph."];
      break;
    case 36:
      prompts = ["Describe "+seed+" using only "+words[0]+"."];
      break;
    case 37:
      prompts = ["Express "+seed+" as "+words[0]+"."];
      break;
    case 38:
      context = seed;
      prompts = Array.from({length:9},(_,i)=>"Stop "+(i+1)+" · Describe it in nine words");
      break;
    case 39:
      prompts = [seed];
      break;
    case 40:
      context = "“"+seed+"”";
      prompts = ["Rewrite it as "+words[0]+"."];
      break;
    case 41:
      context = seed;
      prompts = ["Give a reassuring explanation.","What proves it wrong?","Who knew all along?"];
      break;
    case 42:
      context = seed+" and "+words[0]+" "+words[1]+". They never meet.";
      prompts = Array.from({length:6},(_,i)=>i%2 ? words[0] : seed);
      break;
    case 43:
      context = "Answer as a character of your choice.";
      prompts = card.steps;
      break;
    case 44:
      context = seed;
      prompts = ["Who owns it?","What do they fear?","Who wants it?","When was it last used?","What happened next?"];
      break;
    case 45:
      context = seed;
      prompts = ["Write the opening paragraph as "+words[0]+"."];
      break;
    case 46:
      context = seed;
      prompts = [
        "Who notices first?","Make it worse.","Who gets blamed?","Make their response backfire.",
        "Involve the neighbours.","Cause a public outcry.","Bring the town to a halt.","Spread it nationwide.",
        "Drag another country into it.","Start a global crisis.","Ruin the last rescue plan.","Put civilisation in danger.",
      ];
      break;
    case 47: {
      context = seed;
      const n = Number(card.id.split("-")[1])-1;
      const options = [forks[n%3],forks[3+Math.floor(n/3)%3],forks[6+Math.floor(n/9)%3]];
      words.push(...options);
      prompts = ["What do you do?",options[0][0],"What happens next?",options[1][0],
        "How do you react?",options[2][0],"Write the last sentence."];
      break;
    }
    case 64:
      context = seed;
      prompts = ["Write a quick paragraph — don’t hold back","Strike out words to uncover a hidden message"];
      break;
    case 65:
      context = seed+" · Margin notes by "+words[0];
      prompts = [
        "Printed page · Opening clause","Margin note · "+words[0],
        "Printed page · Strict rule","Margin note · "+words[0],
        "Printed page · Final warning","Margin note · "+words[0],
      ];
      break;
    case 66:
      context = seed;
      prompts = [
        words[0]+"’s statement",
        words[1]+"’s statement · Agree on all but one physical detail",
        "The exhibit · One object proving both are covering for someone else",
      ];
      break;
    case 67:
      context = seed+" · Tell the story with no people in frame.";
      prompts = ["Before anyone arrives","Five seconds after it happens","Twenty years later"];
      break;
  }
  return { mode, id:crypto.randomUUID(), prompts, context, seed, words, index:0,
    answers:prompts.map(()=>""),
    regionCue:[21,24,36,37].includes(mode) ? prompts[0] : [42,65].includes(mode) ? context : seed };
}

export function regionText(round) {
  const {mode,prompts,context,answers} = round;
  if (!isRegion(mode) || !answers.some(s=>s.trim())) return "";
  const prefix = context ? context+"\n\n" : "";
  if (mode === 20) {
    const chain=[round.seed,...answers.slice(0,6)].filter(Boolean).join(" → ");
    return chain+(answers[6]?.trim() ? "\n\n"+answers[6] : "");
  }
  if (mode === 25) return prefix+answers.join("\n");
  if (mode === 42) return prefix+prompts.map((name,i)=>name+": "+answers[i]).join("\n");
  if (mode === 46 || mode === 47) {
    const cues = prompts.filter((_,i)=>answers[i].trim());
    return prefix+answers.filter(Boolean).join(" ")+"\n\n"+cues.join("\n");
  }
  if (mode === 64) {
    const raw = answers[0]?.trim(), hidden = answers[1]?.trim();
    if (raw && hidden) return prefix+"Hidden message\n"+hidden+"\n\nOriginal paragraph\n"+raw;
    return prefix+(hidden || raw);
  }
  if (mode === 65) {
    const pairs = [];
    for (let i=0;i<prompts.length;i+=2) {
      const printed = answers[i]?.trim(), scribble = answers[i+1]?.trim();
      if (!printed && !scribble) continue;
      const lines = [];
      if (printed) lines.push(printed);
      if (scribble) lines.push("  ↳ ["+round.words[0]+"]: "+scribble);
      pairs.push(lines.join("\n"));
    }
    return prefix+pairs.join("\n\n");
  }
  if (mode===22) {
    const last=answers.findLastIndex(line=>line.trim());
    return prompts[0]+"\n\n"+answers.slice(0,last+1).join("\n");
  }
  if ([21,23,24,28].includes(mode)) return prefix+prompts[0]+"\n\n"+answers.join("\n");
  return prefix+prompts.map((label,i)=>label+"\n"+answers[i]).join("\n\n");
}

function tally(round, value, status) {
  if (round.mode === 24) {
    status.dataset.matches="0";
    if (round.quiet) return "";
    const tokens = new Set(value.toLowerCase().match(/[\p{L}\p{M}\p{N}_]+/gu));
    const used = round.words.filter(word=>tokens.has(word));
    status.dataset.matches=used.length;
    return used.length ? "Used · "+used.join(", ") : "";
  }
  if (round.mode === 38 && round.index === 9) return "";
  const target = round.mode === 38 ? 9 : round.mode===25 ? round.shape[round.index] : budgets[round.index];
  const count = value.match(/\S+/gu)?.length || 0;
  return count+" / "+wordLimit(target);
}

export function regionUI({gym,input,prompt,space,sound}) {
  const get = key=>gym.querySelector("[data-"+key+"]");
  const status = document.createElement("span");
  status.dataset.tally = "";
  status.setAttribute("role","status");
  const action = document.createElement("button");
  action.type = "button";
  action.setAttribute("aria-keyshortcuts",ariaKey("0"));
  const controls = document.createElement("div");
  controls.className = "g-region-controls";
  controls.append(status,action);
  gym.querySelector(".g-helm").after(controls);
  const bank = document.createElement("div");
  bank.className = "g-train-bank";
  get("question").after(bank);

  let current = null, shortcutTargets = [];
  function clear() {
    current = null;
    shortcutTargets = [];
    regionVisuals.delete(gym);
    bank.replaceChildren();
    delete bank.dataset.redactBank;
    status.textContent = action.textContent = "";
    action.hidden = true;
    action.onclick = null;
    delete gym.dataset.regionGame;
    delete gym.dataset.depth;
    delete gym.dataset.pattern;
    delete gym.dataset.redacted;
    delete gym.dataset.redactTotal;
    delete gym.dataset.marginSide;
    delete status.dataset.matches;
  }
  function update() {
    if (current && [24,25,26,38].includes(current.mode)) status.textContent = tally(current,input.value,status);
    if (current?.mode === 47) {
      const state = regionVisuals.get(gym);
      state.length = state.before+(input.value.match(/\S+/gu)?.length || 0);
    }
    if (current?.mode === 64 && current.index === 0) {
      const n = input.value.match(/\S+/gu)?.length || 0;
      status.textContent = n ? n+(n===1 ? " word ready to redact" : " words ready to redact") : "";
    }
  }
  input.addEventListener("input",update);
  gym.addEventListener("keydown",event=>{
    if (!current || get("drawer").open || !shortcut(event)) return;
    const list = shortcutTargets.length ? shortcutTargets : bank.children;
    const target = event.key === "0" && !action.hidden ? action :
      /^[1-9]$/.test(event.key) && list[Number(event.key)-1];
    if (!target) return;
    event.preventDefault();
    if (!event.repeat) target.click();
  });

  function train(round) {
    if (round.index === 8 && round.answers.length === 9) {
      action.hidden = false;
      action.textContent = keyHint("Alt+0 Use the words in a scene");
      action.onclick = ()=>{
        round.prompts.push("Write a scene with your words");
        round.answers.push("");
        round.index++;
        prompt();
      };
    }
    if (round.index !== 9) return;
    const words = round.answers.slice(0,9).join(" ").match(/\S+/gu) || [];
    if (!words.length) return;
    const pages = Math.ceil(words.length/9);
    let page = 0;
    function show() {
      bank.replaceChildren();
      shortcutTargets = [];
      words.slice(page*9,page*9+9).forEach((word,i)=>{
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-keyshortcuts",ariaKey(i+1));
        button.textContent = keyHint("Alt+")+(i+1)+" "+word;
        button.dir = "auto";
        button.onclick = ()=>{
          input.focus({preventScroll:true});
          const before = input.value.slice(0,input.selectionStart);
          const after = input.value.slice(input.selectionEnd);
          const text = (/\S$/.test(before) ? " " : "")+word+(/^\S/.test(after) ? " " : "");
          input.setRangeText(text,input.selectionStart,input.selectionEnd,"end");
          input.dispatchEvent(new Event("input",{bubbles:true}));
        };
        bank.append(button);
        shortcutTargets.push(button);
      });
      action.hidden = pages === 1;
      action.textContent = keyHint("Alt+0 More words · ")+(page+1)+" / "+pages;
      action.onclick = ()=>{
        page = (page+1)%pages;
        show();
        input.focus({preventScroll:true});
      };
    }
    show();
  }

  // Step 2 of The Redactor turns Step 1's words into blackout chips.
  function redactor(round) {
    const words = round.answers[0].match(/\S+/gu) || [];
    gym.dataset.redactTotal = words.length;
    if (round.index === 0) {
      gym.dataset.redacted = 0;
      return;
    }
    if (!words.length) {
      status.textContent = "Step 1 was blank — write your hidden message straight here.";
      return;
    }
    if (round.sourceDraft !== round.answers[0] || !round.struck) {
      round.sourceDraft = round.answers[0];
      round.struck = new Set();
      if (!round.answers[1].trim()) {
        round.answers[1] = words.join(" ");
        input.value = round.answers[1];
      }
    }
    bank.dataset.redactBank = "";
    const pages = Math.ceil(words.length/9);
    let page = round.redactPage || 0;
    if (page >= pages) page = 0;

    function sync(chipNode) {
      const kept = words.filter((_,idx)=>!round.struck.has(idx));
      round.answers[1] = kept.join(" ");
      input.value = round.answers[1];
      gym.dataset.redacted = round.struck.size;
      status.textContent = kept.length+" / "+words.length+" words surviving";
      input.dispatchEvent(new Event("input",{bubbles:true}));
      if (chipNode) {
        const rect = chipNode.getBoundingClientRect();
        space?.burst(rect.x+rect.width/2,rect.y+rect.height/2,18);
      }
      sound?.tap(3);
      space?.updateStill();
    }

    function renderChips() {
      bank.replaceChildren();
      shortcutTargets = [];
      const startIdx = page*9;
      words.forEach((word,idx)=>{
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "g-redact-chip";
        chip.dir = "auto";
        const isStruck = round.struck.has(idx);
        chip.setAttribute("aria-pressed",isStruck);
        const slot = idx - startIdx;
        const keyed = slot >= 0 && slot < 9;
        if (keyed) {
          chip.setAttribute("aria-keyshortcuts",ariaKey(slot+1));
          const badge = document.createElement("small");
          badge.textContent = slot+1;
          chip.append(badge," ");
          shortcutTargets.push(chip);
        }
        const label = document.createElement("span");
        label.textContent = word;
        chip.append(label);
        chip.setAttribute("aria-label",(isStruck ? "Restore " : "Strike ")+word);
        chip.onclick = ()=>{
          if (round.struck.has(idx)) round.struck.delete(idx);
          else round.struck.add(idx);
          renderChips();
          sync(bank.children[idx]);
          input.focus({preventScroll:true});
        };
        bank.append(chip);
      });
      action.hidden = false;
      if (pages > 1) {
        action.textContent = keyHint("Alt+0 Next nine words · ")+(page+1)+" / "+pages;
        action.onclick = ()=>{
          page = round.redactPage = (page+1)%pages;
          renderChips();
          input.focus({preventScroll:true});
        };
      } else {
        const labelText = round.struck.size === 0 ? "Strike all words" :
          round.struck.size === words.length ? "Restore all words" : "Flip redacted words";
        action.textContent = keyHint("Alt+0 ") + labelText;
        action.onclick = ()=>{
          words.forEach((_,idx)=>{
            if (round.struck.has(idx)) round.struck.delete(idx);
            else round.struck.add(idx);
          });
          renderChips();
          sync();
          input.focus({preventScroll:true});
        };
      }
      gym.dataset.redacted = round.struck.size;
      const keptCount = words.length - round.struck.size;
      status.textContent = keptCount+" / "+words.length+" words surviving";
    }
    renderChips();
  }

  function draw(round) {
    clear();
    const {mode,answers,index} = round;
    if (!isRegion(mode)) return;
    current = round;
    gym.dataset.regionGame = "";
    const context = get("context"), previous = get("previous-line");
    if (mode === 20) {
      const seed = answers.slice(0,index).reverse().find(answer=>answer.trim()) || round.seed;
      context.dir = "auto";
      context.textContent = index===6 ? round.seed+" → "+seed : seed;
      if (index===5 && answers.length===6) {
        action.hidden=false;
        action.textContent=keyHint("Alt+0 Connect the first and last word");
        action.onclick=()=>{
          round.prompts.push("Write a scene using both words.");
          answers.push("");
          round.index++;
          prompt();
        };
      }
    }
    if (mode===22) {
      gym.dataset.depth=index;
      if (index===answers.length-1) {
        action.hidden=false;
        action.textContent=keyHint("Alt+0 Go ten deeper");
        action.onclick=()=>{
          answers.push(...list("",10));
          round.prompts.push(...list(round.seed,10));
          round.index++;
          round.context="Another ten";
          prompt();
        };
      }
      context.textContent=index<10 ? "Think of ten" : "Another ten · Level "+(Math.floor(index/10)+1);
    }
    if (mode === 21 || mode === 24) {
      action.hidden = false;
      action.textContent = keyHint("Alt+0 ")+(mode === 21 ? round.tiny ? "Normal size" : "Shrink to six inches" :
        round.quiet ? "Show matches" : "Hide matches");
      action.onclick = ()=>{
        if (mode === 21) {
          round.tiny = !round.tiny;
          uses(round);
          context.textContent = round.context;
          context.hidden = !round.context;
        } else round.quiet = !round.quiet;
        draw(round);
        input.focus({preventScroll:true});
      };
    }
    if (mode === 38) train(round);
    if (mode === 42) input.placeholder = "Write their note";
    if (mode === 64) redactor(round);
    if (mode === 65) {
      gym.dataset.marginSide = String(index % 2);
      input.placeholder = index%2 ? "Scribble in the margin…" : "Write the printed wording…";
    }
    if (mode === 46 || mode === 47) {
      input.placeholder = "Write one sentence";
      const state = {mode,stage:index};
      regionVisuals.set(gym,state);
      if (mode === 47) {
        state.before = answers.reduce((n,line,i)=>n+(i===index ? 0 : line.match(/\S+/gu)?.length || 0),0);
        state.turn = round.words.reduce((n,pair,i)=>n+(index>i*2 && round.prompts[2*i+1]===pair[1] ? 1<<i : 0),0);
        if (index%2) {
          const pair = round.words[(index-1)/2];
          const alternative = pair.find(option=>option!==round.prompts[index]);
          action.hidden = false;
          action.textContent = keyHint("Alt+0 Switch to “")+alternative+"”";
          action.onclick = ()=>{
            round.prompts[index] = alternative;
            get("question").textContent = alternative;
            input.setAttribute("aria-label",alternative);
            draw(round);
            input.focus({preventScroll:true});
          };
        }
      }
    }
    if (index && mode !== 20 && mode !== 64 && !(mode === 38 && index === 9)) {
      const source = [27,31].includes(mode) ? answers[0] : answers[index-1];
      previous.textContent = ([42,65].includes(mode) ? round.prompts[index-1]+" · " : "") + source;
      previous.hidden = !source.trim();
    }
    if (mode === 25) {
      const shapes=[
        ["Diamond",diamond,[0,-20,-38,-20,0,20,38,20],[-48,-24,0,24,48,24,0,-24]],
        ["Hourglass",[4,3,2,1,1,2,3,4],[-36,0,36,12,-12,-36,0,36],[-46,-46,-46,-12,12,46,46,46]],
        ["Wave",[1,2,3,2,1,2,3,2],[-44,-32,-20,-8,6,18,30,42],[28,-8,-36,-8,28,-8,-36,-8]],
      ];
      const which=round.pattern || 0;
      gym.dataset.pattern=which;
      const [,counts,x,y]=shapes[which];
      round.shape=counts;
      action.hidden=false;
      action.textContent=keyHint("Alt+0 Try ")+shapes[(which+1)%shapes.length][0];
      action.onclick=()=>{
        round.pattern=(which+1)%shapes.length;
        round.prompts=shapes[round.pattern][1].map(n=>"Write "+wordLimit(n));
        prompt();
      };
      for (const [i,star] of [...get("progress").children].entries()) {
        star.style.left = (50+x[i])+"%";
        star.style.top = (50+y[i])+"%";
      }
    }
    update();
  }

  function restore(round, shelf) {
    if (!round?.interviewFrom || shelf.has(round.interviewFrom)) return;
    delete round.interviewFrom;
    round.context = "Answer as a character of your choice.";
    round.regionCue = round.seed;
    const cue = get("context");
    cue.textContent = round.context;
    cue.hidden = false;
  }

  clear();
  return {draw,clear,restore};
}
