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
  return mode >= 20 && mode <= 31 || mode >= 36 && mode <= 47;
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
  }
  return { mode, id:crypto.randomUUID(), prompts, context, seed, words, index:0,
    answers:prompts.map(()=>""), regionCue:[21,24,36,37].includes(mode) ? prompts[0] : mode===42 ? context : seed };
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
  if (mode===22) {
    // A writer may leave halfway through a new level. Preserve deliberate
    // gaps and line endings, without appending unused levels to the prose.
    const last=answers.findLastIndex(line=>line.trim());
    return prompts[0]+"\n\n"+answers.slice(0,last+1).join("\n");
  }
  if ([21,23,24,28].includes(mode)) return prefix+prompts[0]+"\n\n"+answers.join("\n");
  return prefix+prompts.map((label,i)=>label+"\n"+answers[i]).join("\n\n");
}

// These counters are local, ephemeral game rules. They don't grade an
// answer, veto a pass or affect whether the writer can keep the piece.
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

export function regionUI({gym,input,prompt}) {
  const get = key=>gym.querySelector("[data-"+key+"]");
  const status = document.createElement("span");
  status.dataset.tally = "";
  status.setAttribute("role","status");
  const action = document.createElement("button");
  action.type = "button";
  action.setAttribute("aria-keyshortcuts","Alt+0");
  const controls = document.createElement("div");
  controls.className = "g-region-controls";
  controls.append(status,action);
  gym.querySelector(".g-helm").after(controls);
  const bank = document.createElement("div");
  bank.className = "g-train-bank";
  get("question").after(bank);

  let current = null;
  function clear() {
    current = null;
    regionVisuals.delete(gym);
    bank.replaceChildren();
    status.textContent = action.textContent = "";
    action.hidden = true;
    action.onclick = null;
    delete gym.dataset.regionGame;
    delete gym.dataset.depth;
    delete gym.dataset.pattern;
    delete status.dataset.matches;
  }
  function update() {
    if (current && [24,25,26,38].includes(current.mode)) status.textContent = tally(current,input.value,status);
    if (current?.mode === 47) {
      const state = regionVisuals.get(gym);
      state.length = state.before+(input.value.match(/\S+/gu)?.length || 0);
    }
  }
  input.addEventListener("input",update);
  gym.addEventListener("keydown",event=>{
    if (!current || get("drawer").open || event.defaultPrevented || event.isComposing ||
        !event.altKey || event.metaKey || event.shiftKey || event.ctrlKey ||
        event.getModifierState("AltGraph")) return;
    const target = event.key === "0" && !action.hidden ? action :
      /^[1-9]$/.test(event.key) && bank.children[Number(event.key)-1];
    if (!target) return;
    event.preventDefault();
    if (!event.repeat) target.click();
  });
  // The optional final scene stays inside this round. Rebuild the word bank
  // from the stops on entry so edits and erasures always take effect.
  function train(round) {
    if (round.index === 8 && round.answers.length === 9) {
      action.hidden = false;
      action.textContent = "Alt+0 Use the words in a scene";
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
      words.slice(page*9,page*9+9).forEach((word,i)=>{
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-keyshortcuts","Alt+"+(i+1));
        button.textContent = "Alt+"+(i+1)+" "+word;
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
      });
      action.hidden = pages === 1;
      action.textContent = "Alt+0 More words · "+(page+1)+" / "+pages;
      action.onclick = ()=>{
        page = (page+1)%pages;
        show();
        input.focus({preventScroll:true});
      };
    }
    show();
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
        action.textContent="Alt+0 Connect the first and last word";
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
        action.textContent="Alt+0 Go ten deeper";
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
      action.textContent = "Alt+0 "+(mode === 21 ? round.tiny ? "Normal size" : "Shrink to six inches" :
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
          action.textContent = "Alt+0 Switch to “"+alternative+"”";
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
    if (index && mode !== 20 && !(mode === 38 && index === 9)) {
      // Keep invented names in view for the definition and obituary.
      const source = [27,31].includes(mode) ? answers[0] : answers[index-1];
      previous.textContent = (mode === 42 ? round.prompts[index-1]+" · " : "") + source;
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
      action.textContent="Alt+0 Try "+shapes[(which+1)%shapes.length][0];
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
  clear();
  return {draw,clear};
}
