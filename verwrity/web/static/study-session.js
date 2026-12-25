import {main,ui,desk,btn,group,node,field,choice,id,heading,panel,go,leave,closeSide,jumps,status} from "./study-ui.js";
import {data,changed,byId,details,edit} from "./study-data.js";
import {options,todayTools,todayRows,assessments} from "./study-course.js";
import {revisionTools,dueCards} from "./study-recall.js";
import {workload} from "./study-calendar.js";
import {talk} from "./study-practice.js";
import {searchEvidence,reference,label,visit} from "./study-write.js";

const types=["Time allocation","Argument","Terminology","Units","Referencing","Other"];
const modes=["Deep study","Light review","Exam practice","Five minutes","Audio only","Last minute","Just one thing"];
function form(f={id:id()}){
  edit("Feedback",f,[["title","Short description"],["assessment","Assessment",options(data.tasks)],["lecturer","Lecturer"],
    ["quote","Exact feedback","area"],["passage","Passage discussed","area"],["category","Pattern",types],
    ["interpretation","My interpretation","area"],["action","What to check next time","area"]],()=>{
    if(!data.feedback.includes(f))data.feedback.push(f);
    feedback();
  });
}
function feedback(){
  const counts=new Map();
  for(const f of data.feedback)counts.set(f.category||"Other",(counts.get(f.category||"Other")||0)+1);
  const refs=[];
  for(const a of data.sittings.filter(a=>a.finished)){
    for(const [key,note] of Object.entries(a.notes||{})){
      if(!note.error)continue;
      refs.push(btn(note.error,()=>form({id:id(),origin:a.id,title:note.error,passage:byId(a.paper.questions,key)?.title,
        interpretation:note.error,action:note.correction}),"entry"));
    }
  }
  for(const a of data.attempts.filter(a=>a.kind==="Teach-back"||a.correction)){
    refs.push(btn(a.title+" · "+a.time.slice(0,10),()=>form({id:id(),origin:a.id,title:a.title,passage:a.response,interpretation:a.correction}),"entry"));
  }
  for(const t of data.tasks.filter(t=>t.feedback))refs.push(btn(t.title,()=>form({id:id(),assessment:t.id,title:t.title,quote:t.feedback}),"entry"));
  panel("Feedback",btn("+ Feedback",()=>form()),node("p",[...counts].map(([k,v])=>k+" · "+v).join(" / ")),
    details("From practice and assessments",...refs),
    ...data.feedback.map(f=>details(f.title,node("blockquote",f.quote||""),node("p",f.interpretation||""),node("p",f.action||""),
      group(btn("Edit",()=>form(f)),btn("Link improvement",()=>searchEvidence("Evidence of progress",m=>{f.proof=reference(m);changed();feedback();}))),
      ...(f.proof?[btn(label(f.proof),()=>visit(f.proof),"link")]:[]))));
}
ui.checklist=()=>data.feedback.filter(f=>f.action).map(f=>node("p","□ "+f.action));
function activities(voice){
  const due=dueCards()[0],work=workload().filter(r=>!r.done&&!r.t.done).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const gap=data.outcomes.find(o=>!o.links?.length);
  const deadline=assessments().filter(t=>t.due&&!t.done).sort((a,b)=>a.due.localeCompare(b.due))[0];
  return {
    recall:["Recall yesterday","Try first without notes.",()=>go("Revise",()=>main.append(heading("Recall yesterday"),field("What comes to mind?","","area",v=>{
      const session=active();if(session){session.recall=v;changed();}
    })))],
    cards:due?["Recall · "+due.title,"Due for review.",()=>go("Revise",due.id)]:["Choose an idea","No cards due. Find a reading to practise.",()=>go("Read")],
    teach:[voice?"Teach it back":"Explain in writing","Check the reasoning in your own words.",()=>go("Revise",()=>talk())],
    break:["Take a break","Look away from the screen.",()=>go("Revise",()=>main.append(heading("Time away from the screen")))],
    exam:["Try an exam question","Practise an answer against the clock.",()=>{go("Revise");[...main.querySelectorAll("button")].find(b=>b.textContent==="Exams")?.click();}],
    gaps:gap?["Find material · "+gap.title,"This outcome has no links.",()=>go("Today",gap.module)]:["Record a gap","Turn a mistake into a reminder.",feedback],
    work:work?[work.title,"First open task · "+work.t.title,()=>window.verwrityBoards.open(work.t.plan,"now")]:
      deadline?[deadline.title,"Next deadline · "+deadline.due.replace("T"," "),()=>go("Today",deadline.module)]:
      ["Choose a reading","Start with one passage.",()=>go("Read")]
  };
}
function plan(mode,time,voice){
  const layouts={
    "Deep study":[["recall",5],["cards",10],["teach",10],["break",5],["exam",10],["gaps",5]],
    "Light review":[["cards",5],["gaps",5]],"Exam practice":[["exam",20],["gaps",5]],
    "Five minutes":[[dueCards().length?"cards":"work",5]],"Audio only":[["teach",10]],
    "Last minute":[["cards",5],["exam",10],["gaps",5]],"Just one thing":[[dueCards().length?"cards":"work",5]]
  };
  const steps=[];
  for(const [key,n] of layouts[mode]){
    if(time<=0)break;
    steps.push({key,minutes:Math.min(n,time)});time-=n;
  }
  return {id:id(),title:mode,voice,steps,index:0};
}
function active(){return data.sessions.find(s=>s.start&&!s.stop);}
const bar=node("div","","study-row");
desk.querySelector("footer").append(bar);
let timer;
function show(){
  clearInterval(timer);
  const s=active();
  bar.replaceChildren();
  if(!s||ui.locked)return;
  const step=s.steps[s.index];
  const [title,why,action]=activities(s.voice)[step.key];
  function finish(reason){
    if(ui.locked)return;
    step.result=reason;
    if(reason==="Stopped"||++s.index>=s.steps.length)s.stop=Date.now();
    else s.since=Date.now();
    changed();show();
    if(s.stop)status(reason==="Stopped"?"Session stopped.":"Session complete.");
  }
  const clock=node("span");
  function tick(){
    if(!desk.open||ui.locked){clearInterval(timer);bar.replaceChildren();return;}
    const left=Math.ceil((s.since+step.minutes*60000-Date.now())/1000);
    clock.textContent=left>0?left+" s":"Time to move on";
  }
  bar.append(clock,btn(title,action),btn("Done",()=>finish("Done")),btn("Options",()=>panel("Session",node("p",why),
    btn("Skip",()=>{closeSide();finish("Skipped");}),btn("Shorten",()=>{step.minutes=Math.max(1,step.minutes-1);changed();closeSide();show();}),
    btn("Swap",()=>{step.key=step.key==="work"?"cards":"work";changed();closeSide();show();}),
    btn("Stop session",()=>{closeSide();finish("Stopped");}))));
  timer=setInterval(tick,1000);tick();
}
function configure(single=false){
  if(active())return show();
  let mode=single?"Just one thing":"Deep study",voice=false;
  const minutes=field("Time including setup",single?5:45,"number");
  function preview(){
    const session=plan(mode,Math.floor(Number(minutes.lastChild.value)),voice);
    if(!session.steps.length)throw Error("Choose at least one minute.");
    const choices=activities(voice);
    panel(mode,...session.steps.map(s=>node("p",s.minutes+" min · "+choices[s.key][0]+" — "+choices[s.key][1])),
      node("small","Setup counts towards the first activity. Speech is optional."),
      btn("Start session",()=>{
        session.start=session.since=Date.now();data.sessions.push(session);changed();closeSide();show();
      },"primary"));
  }
  if(single)return preview();
  const activity=choice("Activity",modes,mode,v=>{mode=v;if(v==="Audio only")voice=true;});
  panel("Plan a session",minutes,activity,
    choice("Energy",["Normal","Tired"],"Normal",v=>{if(v==="Tired"){mode="Light review";activity.lastChild.value=mode;minutes.lastChild.value=10;}}),
    choice("Voice",["Written","Offer local speech"],"Written",v=>voice=v!=="Written"),btn("Preview session",preview),
    details("History",...data.sessions.slice().reverse().map(s=>node("p",s.title+" · "+s.steps.map(t=>t.result||"—").join(", ")))));
}
todayTools.push(()=>btn("Just one thing",()=>configure(true),"primary"),()=>btn("Plan a session",()=>configure()),()=>btn("Feedback",feedback));
todayRows.push(show);
revisionTools.push(()=>btn("Session",()=>configure()));
ui.session=show;
jumps.push(()=>[["Feedback",feedback],["Plan a session",()=>configure()]]);
