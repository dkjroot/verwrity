import { shortcut, plainKey, ariaKey, keyHint } from "./gym-keys.js";
import { button } from "./gym-history.js";
import { catalogue } from "./gym-catalogue.js";
import { branchingJourneys } from "./gym-expeditions-routes.js";

// A journey carries its route and printed cues only. Every stage gets a
// fresh ID, answers and heart. A previous stage may already be discarded.
const free=(question,seconds=0)=>({mode:2,question,seconds});
const list=(question,count=5,seconds=0)=>({mode:0,question,count,seconds});
const talk=(question,...pair)=>({mode:6,question,pair});
const chase=question=>({mode:8,question,seconds:90});

// Warm-up flights draw unseen prompts from the live catalogue on every visit,
// falling back cleanly to the starter cue only if a pack is exhausted.
function freshWarmupQuestion(kind,fallback) {
  if (kind==="five") return catalogue.take("five")?.steps[0] || fallback;
  if (kind==="assoc") {
    const seed=catalogue.take("region20")?.steps[0];
    return seed ? "Start with ‘"+seed+"’. Write the first word that comes to mind, then keep going." : fallback;
  }
  if (kind==="uses") {
    const item=catalogue.take("region21")?.steps[0];
    return item ? "Five unusual uses for "+item+"." : fallback;
  }
  if (kind==="bad") {
    const bad=catalogue.take("region28")?.steps[0];
    return bad ? "Five deliberately terrible ideas · "+bad+"." : fallback;
  }
  if (kind==="collide") {
    const trio=["plot14.person","plot14.place","plot14.problem"].map(d=>catalogue.take(d)?.steps[0]);
    return trio.every(Boolean) ? "Bring these together in one scene · "+trio.join(" · ") : fallback;
  }
  if (kind==="drift") return catalogue.take("drift")?.steps[0] || fallback;
  return fallback;
}

const journeys=[
  {
    name:"The Wreck of the Persephone",
    teaser:"A distress call brings you to a ship with no crew.",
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
    teaser:"The star has vanished. The audience is already seated.",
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
    teaser:"The raffle is about to start. All roads out of town are closed.",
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
    teaser:"Someone left off the guest list wants to make a toast.",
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
    teaser:"Five fresh catalogue exercises, from a thirty-second list to lift-off.",
    stages:[
      {...list("Five words to describe a handful of snow.",5,30),fresh:"five"},
      {...free("Start with ‘thaw’. Write the first word that comes to mind, then the next.",60),fresh:"assoc"},
      {...list("Five ridiculous excuses for being late to a duel.",5,60),fresh:"bad"},
      {...free("Connect a hat, a spoon and a broken compass in one scene.",90),fresh:"collide"},
      {mode:9,question:"Write whatever comes next.",seconds:120,fresh:"drift"},
    ],
  },
  ...branchingJourneys({free,list,talk,chase}),
];

const quickWarmupTrip={
  name:"Three-minute warm-up",
  teaser:"Three fresh exercises to loosen your shoulders and return to your novel.",
  stages:[
    {...list("Five things left on a kitchen table.",5,30),fresh:"five"},
    {...list("Five unusual uses for a brass key.",5,60),fresh:"uses"},
    {...free("Start halfway through a conversation.",90),fresh:"drift"},
  ],
};

export function stageOf(id,index,path=0,untimed=false) {
  const trip=id===10 ? quickWarmupTrip : journeys[id];
  const stop=trip?.stages[index];
  if (!stop) return null;
  const variant=Array.isArray(stop) ? stop[path] : null;
  const stage=variant ? variant.stage : stop;
  const {mode,pair,count,seconds,fresh}=stage;
  const chosen=trip.paths?.[path];
  const carry=chosen && index>trip.fork;
  const change=carry && index===trip.fork+1;
  const authored=change && chosen.question || stage.question;
  const question=fresh ? freshWarmupQuestion(fresh,authored) : authored;
  const relic=variant || (carry && chosen);
  const base=[relic && relic.relic+" · "+relic.effect, pair && question].filter(Boolean).join(" — ");
  const context=stage.twists ? base+" · "+stage.twists[0] : base;
  const prompts=pair ? Array.from({length:6},(_,i)=>pair[i%2]) : [question];
  const last=index===trip.stages.length-1;
  const following=trip.stages[index+1];
  const choices=Array.isArray(following) ? following : index===trip.fork ? trip.paths : null;
  return {mode,prompts,context,id:crypto.randomUUID(),index:0,answers:Array(count || prompts.length).fill(""),
    untimed:untimed || !!stage.quiet || !!(carry && chosen.quiet),duration:seconds,journey:{
      name:trip.name,id,index,untimed,last,total:trip.stages.length,
      choices,path:Array.isArray(following) ? 0 : path,
      budget:stage.budget,twists:stage.twists,base,twist:0,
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

function chart(path,trip) {
  path.replaceChildren();
  const symbols={0:[0,20,25],2:[2,34,32,35],6:[6,11],8:[8],9:[9]};
  const labels={0:"List",2:"Freewrite",6:"Dialogue",8:"Escape",9:"Sprint"};
  for (const [i,stage] of trip.stages.entries()) {
    const fork=Array.isArray(stage);
    const stop=document.createElement("span");
    const planet=document.createElement("i");
    const index=fork ? 14+i : symbols[stage.mode].shift();
    planet.dataset.planet=index;
    const choice=i===trip.fork ? trip.paths : trip.stages[i+1];
    const text=fork ? "Your route" : stage.budget ? stage.budget+" words" : labels[stage.mode];
    stop.append(planet,text);
    if (Array.isArray(choice)) {
      const branches=document.createElement("small");
      branches.textContent=choice.length+" routes";
      stop.append(branches);
    }
    path.append(stop);
  }
}

export function expeditions(gym, start, popup, dismiss, sound, space) {
  const get = key=>gym.querySelector("[data-"+key+"]");
  const panel=get("panel"), input=gym.querySelector("textarea");
  const meter=document.createElement("span");
  meter.dataset.tripMeter="";
  gym.querySelector(".g-rule").append(meter);
  let budget;
  function updateMeter() {
    if (budget) meter.textContent=(input.value.match(/\S+/gu)?.length || 0)+" / "+budget+" words";
  }
  input.addEventListener("input",updateMeter);
  const action=button(gym.querySelector(".g-helm"),"",()=>{});
  action.dataset.path="";
  action.hidden=true;
  action.setAttribute("aria-keyshortcuts",ariaKey("x"));
  get("expeditions").onclick=()=>{
    popup("Expeditions","expeditions");
    let untimed=false;
    const routes=document.createElement("div");
    const hint=document.createElement("p");
    hint.dataset.tripHint="";
    const grid=document.createElement("div");
    grid.dataset.tripList="";
    const path=document.createElement("div");
    path.className="g-trip-chart";
    routes.append(hint,grid);
    panel.append(routes);
    const options=journeys.map((trip,i)=>{
      const key=String((i+1)%10);
      const launch=button(grid,key+" · "+trip.name,()=>{
        dismiss();
        if (get("drawer").open) return;
        const next=stageOf(i,0,0,untimed);
        start(next.mode,false,next);
      });
      const preview=()=>{
        hint.textContent=trip.teaser;
        chart(path,trip);
        space.updateStill();
      };
      launch.addEventListener("focus",preview);
      launch.addEventListener("pointerenter",preview);
      launch.setAttribute("aria-keyshortcuts",key);
      launch.setAttribute("aria-description",trip.teaser);
      const length=document.createElement("small");
      length.textContent=trip.stages.length+" stages";
      launch.append(length);
      return launch;
    });
    const quick=button(routes,keyHint("Alt+D · Three-minute warm-up"),()=>{
      dismiss();
      if (get("drawer").open) return;
      const next=stageOf(10,0,0,untimed);
      start(next.mode,false,next);
    });
    quick.dataset.tripQuick="";
    quick.setAttribute("aria-keyshortcuts",ariaKey("d"));
    quick.addEventListener("focus",()=>{
      hint.textContent=quickWarmupTrip.teaser;
      chart(path,quickWarmupTrip);
      space.updateStill();
    });
    quick.addEventListener("pointerenter",()=>{
      hint.textContent=quickWarmupTrip.teaser;
      chart(path,quickWarmupTrip);
      space.updateStill();
    });
    const pace=button(routes,keyHint("Alt+U · Timers on"),()=>{
      untimed=!untimed;
      pace.textContent=untimed ? keyHint("Alt+U · Untimed") : keyHint("Alt+U · Timers on");
      pace.setAttribute("aria-pressed",untimed);
    });
    pace.dataset.tripPace="";
    pace.setAttribute("aria-keyshortcuts",ariaKey("u"));
    pace.setAttribute("aria-pressed","false");
    const help=document.createElement("p");
    help.textContent=keyHint("Alt+X changes route at a fork. Ctrl+Enter moves on. Alt+T opens the map. The last stop takes you back to your novel.");
    routes.append(help,path);
    routes.addEventListener("keydown",e=>{
      const modified=shortcut(e);
      if (!modified && !plainKey(e)) return;
      if (!modified && ["ArrowLeft","ArrowRight"].includes(e.key) && grid.contains(e.target) &&
          options[0].offsetLeft!==options[5].offsetLeft) {
        e.preventDefault();
        const i=options.indexOf(document.activeElement);
        if (i>=0 && !e.repeat) options[(i+5)%options.length].focus();
        return;
      }
      const lower=e.key.toLowerCase();
      const target=modified ? (lower==="u" ? pace : lower==="d" ? quick : null) :
        /^[0-9]$/.test(e.key) && options[e.key==="0" ? 9 : Number(e.key)-1];
      if (!target) return;
      e.preventDefault();
      if (!e.repeat) target.click();
    });
    options[0].focus();
  };
  function draw(round) {
    const j=round.journey;
    action.hidden=!j?.choices && !j?.twists;
    meter.hidden=!j?.budget;
    if (!j) return;
    budget=j.budget;
    updateMeter();
    get("mode").textContent=j.name+" · "+(j.index+1)+" of "+j.total;
    get("forward").textContent=j.last ? "Back to novel" : "Next stage";
    if (j.twists) {
      function roll() {
        action.textContent=keyHint("Alt+X Change complication · ")+(j.twist+1)+" / "+j.twists.length;
        action.title=j.twists[j.twist];
        round.context=j.base+" · "+j.twists[j.twist];
        get("context").textContent=round.context;
      }
      action.onclick=()=>{
        j.twist=(j.twist+1)%j.twists.length;
        sound.play(j.twist);
        roll();
        input.focus({preventScroll:true});
      };
      roll();
      return;
    }
    if (!j.choices) return;
    function label() {
      const current=j.choices[j.path];
      action.textContent=keyHint("Alt+X Change route ")+(j.path+1)+"/"+j.choices.length+" · "+current.name+" · "+current.relic+" · "+current.effect;
      action.title=current.effect;
    }
    action.onclick=()=>{
      j.path=(j.path+1)%j.choices.length;
      sound.play(j.path);
      label();
      input.focus({preventScroll:true});
    };
    label();
  }
  function clear() {
    action.onclick=null;
    action.hidden=true;
    budget=null;
    meter.hidden=true;
    meter.textContent="";
  }
  clear();
  return {draw,clear};
}
