import { button } from "./gym-history.js";

// A journey carries its route and printed cues only. Every stage gets a
// fresh ID, answers and heart. A previous stage may already be discarded.
const free=(question,seconds=0)=>({mode:2,question,seconds});
const list=(question,count=5,seconds=0)=>({mode:0,question,count,seconds});
const talk=(question,...pair)=>({mode:6,question,pair});
const chase=question=>({mode:8,question,seconds:90});
const journeys=[
  {
    name:"The Wreck of the Persephone",
    stages:[
      free("The crew’s final distress call. Write nine words."),
      list("Five things you notice at the airlock."),
      list("Three conflicting explanations for the empty ship.",3),
      talk("The survivor knows your name. Find out how.","Rescuer","Survivor"),
      free("Reveal what happened. Use the words compass, honey and thumb."),
      chase("The ship is breaking up. Write the escape."),
    ],
    fork:1,
    paths:[
      {name:"Bridge",relic:"Broken clock",effect:"No chase on the way out",quiet:true,
        question:"Three reasons the captain locked the crew outside."},
      {name:"Engine room",relic:"Mirror",effect:"Write from the ship’s point of view",
        question:"Three ways the ship could have lost its crew."},
    ],
  },
  {
    name:"The understudy",
    stages:[
      list("Five things missing from the dressing room."),
      talk("The leading actor has vanished. Decide who goes on.","Director","Understudy"),
      free("The curtain rises. Write the first thing the audience sees."),
    ],
    fork:0,
    paths:[
      {name:"In the wings",relic:"Fool’s crown",effect:"The audience thinks it’s a comedy"},
      {name:"Trapdoor",relic:"Black feather",effect:"Someone under the stage whispers the lines"},
    ],
  },
  {
    name:"The village fête",
    stages:[
      free("Describe a perfectly ordinary summer fête."),
      list("Five odd things for sale at the cake stall."),
      talk("Ask why the roads out of the village are closed.","Visitor","Stallholder"),
      list("Three reasons everyone wants you to win the raffle.",3),
      free("Your number is called. Describe the prize."),
      chase("Write the last mile to the parish boundary."),
    ],
    fork:2,
    paths:[
      {name:"Church tower",relic:"Broken clock",effect:"No chase on the way out",quiet:true},
      {name:"Beer tent",relic:"Time machine",effect:"It’s the same fête thirty years earlier"},
    ],
  },
  {
    name:"The wedding guest",
    stages:[
      free("An uninvited guest stands up to make a toast. Write the opening line."),
      talk("Neither speaker wants the other guests to hear this conversation.","Guest","Best friend"),
      free("The photographer takes one last picture. What does it prove?"),
    ],
    fork:0,
    paths:[
      {name:"Top table",relic:"Mirror",effect:"Take the uninvited guest’s side"},
      {name:"Dance floor",relic:"Black feather",effect:"One guest is supposed to be dead"},
    ],
  },
  {
    name:"Six-minute warm-up",
    stages:[
      list("Five words to describe a handful of snow.",5,30),
      free("Start with ‘thaw’. Write the first word that comes to mind, then the next.",60),
      list("Five ridiculous excuses for being late to a duel.",5,60),
      free("Connect a hat, a spoon and a broken compass in one scene.",90),
      {mode:9,question:"Write whatever comes next.",seconds:120},
    ],
  },
];

export function stageOf(id,index,path=0,untimed=false) {
  const trip=journeys[id];
  const stage=trip.stages[index];
  if (!stage) return null;
  const {mode,pair,count,seconds}=stage;
  const chosen=trip.paths?.[path];
  const carry=chosen && index>trip.fork;
  const change=carry && index===trip.fork+1;
  const question=change && chosen.question || stage.question;
  const context=[carry && chosen.relic+" · "+chosen.effect, pair && question].filter(Boolean).join(" — ");
  const prompts=pair ? Array.from({length:6},(_,i)=>pair[i%2]) : [question];
  const last=index===trip.stages.length-1;
  return {mode,prompts,context,id:crypto.randomUUID(),index:0,answers:Array(count || prompts.length).fill(""),
    untimed:untimed || !!(carry && chosen.quiet),duration:seconds,journey:{
      name:trip.name,id,index,path,untimed,last,total:trip.stages.length,
      choices:index===trip.fork ? trip.paths : null,
    }};
}

export function nextStage({journey:j}) {
  return stageOf(j.id,j.index+1,j.path,j.untimed);
}

export function expeditionText(round) {
  const {journey:j,answers,prompts,context}=round;
  if (!j || !answers.some(text=>text.trim())) return "";
  return [j.name+" · "+(j.index+1)+" / "+j.total,context,
    round.mode===6 ? prompts.map((speaker,i)=>speaker+": "+answers[i]).join("\n") :
      prompts[0]+"\n\n"+answers.join("\n")].filter(Boolean).join("\n\n");
}

export function expeditions(gym, start, popup, dismiss, sound) {
  const get = key=>gym.querySelector("[data-"+key+"]");
  const panel=get("panel"), input=gym.querySelector("textarea");
  const action=button(gym.querySelector(".g-helm"),"",()=>{});
  action.dataset.path="";
  action.hidden=true;
  action.setAttribute("aria-keyshortcuts","Alt+x");
  get("expeditions").onclick=()=>{
    popup("Expeditions","expeditions");
    let untimed=false;
    const routes=document.createElement("div");
    panel.append(routes);
    const options=journeys.map((trip,i)=>{
      const launch=button(routes,(i+1)+" · "+trip.name,()=>{
        dismiss();
        const next=stageOf(i,0,0,untimed);
        start(next.mode,false,next);
      });
      launch.setAttribute("aria-keyshortcuts",i+1);
      const length=document.createElement("small");
      length.textContent=trip.stages.length+" stages";
      launch.append(length);
      return launch;
    });
    const pace=button(routes,"Alt+U · Timers on",()=>{
      untimed=!untimed;
      pace.textContent=untimed ? "Alt+U · Untimed" : "Alt+U · Timers on";
      pace.setAttribute("aria-pressed",untimed);
    });
    const help=document.createElement("p");
    help.textContent="Ctrl+Enter moves on. Alt+T leaves the expedition. The last stop takes you back to your novel.";
    routes.append(help);
    routes.addEventListener("keydown",e=>{
      if (e.isComposing || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target=e.altKey ? e.key.toLowerCase()==="u" && pace : options[Number(e.key)-1];
      if (!target) return;
      e.preventDefault();
      if (!e.repeat) target.click();
    });
    options[0].focus();
  };
  function draw(round) {
    const j=round.journey;
    action.hidden=!j?.choices;
    if (!j) return;
    get("mode").textContent=j.name+" · "+(j.index+1)+" of "+j.total;
    get("forward").textContent=j.last ? "Back to novel" : "Next stage";
    if (!j.choices) return;
    function label() {
      const current=j.choices[j.path];
      action.textContent="Alt+X Change route · "+current.name+" · "+current.relic+" · "+current.effect;
      action.title=current.effect;
    }
    action.onclick=()=>{
      j.path=1-j.path;
      sound.play(j.path);
      label();
      input.focus({preventScroll:true});
    };
    label();
  }
  return {draw,clear(){action.onclick=null; action.hidden=true;}};
}
