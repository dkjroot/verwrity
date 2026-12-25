import {main,desk,ui,btn,group,node,field,choice,id,heading,panel,go,leave,closeSide,status} from "./study-ui.js";
import {data,changed,flush,byId,details,edit} from "./study-data.js";
import {revisionTools,cardForm} from "./study-recall.js";
import {options} from "./study-course.js";
import {searchEvidence,reference,label,visit} from "./study-write.js";

const open=action=>go("Revise",action);
export const ongoing=()=>data.sittings.find(a=>!a.finished);
function sourceAction(e,k,title){
  return btn(title+(e[k]?" · "+label(e[k]):""),()=>searchEvidence(title,m=>{e[k]=reference(m);changed();open(()=>setup(e));}));
}
function settings(e={id:id(),minutes:60,reading:0,extra:0,pause:0,questions:[],mode:"Closed book"}){
  edit("Mock exam",e,[["title","Paper title"],["date","Exam date","date"],["minutes","Writing minutes","number"],
    ["reading","Reading minutes","number"],["extra","Extra minutes","number"],["pause","Break allowance (minutes)","number"],
    ["mode","Practice mode",["Closed book","Open book"]]],()=>{
    if(!data.exams.includes(e))data.exams.push(e);
    open(()=>setup(e));
  });
}
function question(e,q={id:id(),marks:10}){
  edit("Question",q,[["title","Question text","area"],["marks","Marks","number"],["group","Choice group · answer one per named group"],
    ["minutes","Suggested minutes","number"],["outcome","Learning outcome",options(data.outcomes)],
    ["answer","Marking criteria","area"]],()=>{
    if(!e.questions.includes(q))e.questions.push(q);
    open(()=>setup(e));
  });
}
function setup(e){
  const groupNames=new Set(e.questions.map(q=>q.group).filter(Boolean));
  main.append(heading(e.title,btn("Paper settings",()=>settings(e))),node("p",e.mode+" · "+e.minutes+" min + "+e.extra+" extra · "+e.reading+" reading · "+e.pause+" break"),
    details("Source links",group(sourceAction(e,"paper","Past paper"),sourceAction(e,"scheme","Mark scheme"),sourceAction(e,"example","Specimen answer"))),
    group(btn("+ Question",()=>question(e)),btn("Start mock",async()=>{
      if(ongoing())return resume();
      if(!e.questions.length||!Number(e.minutes))throw Error("Add a question and a positive writing time.");
      const now=Date.now();
      const a={id:id(),exam:e.id,paper:structuredClone(e),start:now,last:now,elapsed:0,
        answers:{},spent:{},selected:{},index:0,breaks:0};
      data.sittings.push(a);
      changed();
      if(await flush())resume();
    },"primary")),node("small","Practice only. Time continues during reload and sleep. Complete all ungrouped questions and choose one in each group. "+[...groupNames].join(", ")),
    ...e.questions.map(q=>btn((q.group?q.group+" · ":"")+q.title+" · "+q.marks+" marks",()=>question(e,q),"entry")));
}
function lock(active){
  ui.locked=active;
  ui.session?.();
  desk.querySelector("header").hidden=active;
  desk.classList.toggle("exam-active",active);
}
function resume(){
  const a=ongoing();
  if(a)open(()=>sit(a));
}
ui.resumeExam=()=>{if(ongoing()){resume();return true;}return false;};
function sit(a){
  const e=a.paper,reading=Number(e.reading)*60000,total=reading+(Number(e.minutes)+Number(e.extra))*60000;
  const allowance=Number(e.pause)*60000;
  const clock=node("strong"),notice=node("small"),list=group(),area=node("div");
  const pause=btn("Take break",()=>{tick();a.paused=!a.paused;changed();tick();});
  const closed=e.mode==="Closed book";
  lock(closed);
  let lastTick=performance.now(),lastSaved=a.elapsed,timer;
  const answer=field("Exam answer","","area",text=>{a.answers[e.questions[a.index].id]=text;changed();});
  answer.lastChild.className="study-draft";
  function select(i){
    const q=e.questions[i];a.index=i;
    answer.lastChild.value=a.answers[q.id]||"";
    area.replaceChildren(node("h3",q.title),node("small",q.marks+" marks · "+(q.minutes||"No")+" suggested minutes"+
      (q.group?" · choose one in "+q.group:"")));
    if(q.group)area.append(btn(a.selected[q.group]===q.id?"Selected":"Choose this question",()=>{
      if(a.elapsed<reading||a.paused)return;
      a.selected[q.group]=q.id;changed();select(i);tick();
    }));
    area.append(answer);
    [...list.children].forEach((b,j)=>b.setAttribute("aria-pressed",i===j));
  }
  function finish(reason){
    if(a.finished)return;
    clearInterval(timer);
    a.finished=new Date().toISOString();a.reason=reason;
    lock(false);changed();flush();open(()=>review(a));
  }
  function tick(){
    if(a.finished)return;
    const now=Date.now(),mono=performance.now();
    if(now<a.last-1000)a.clockWarning=true;
    let delta=Math.max(0,now-a.last,Math.floor(mono-lastTick));
    lastTick=mono;a.last=now;
    if(a.paused){
      const spent=Math.min(allowance-a.breaks,delta);a.breaks+=spent;delta-=spent;
      if(a.breaks>=allowance)a.paused=false;
    }
    const q=e.questions[a.index];
    a.spent[q.id]=(a.spent[q.id]||0)+Math.max(0,Math.min(total,a.elapsed+delta)-Math.max(a.elapsed,reading));
    a.elapsed+=delta;
    if(a.elapsed>=total)return finish("Time up");
    const read=a.elapsed<reading;
    clock.textContent=(a.paused?"On break":read?"Reading":"Writing")+" · "+Math.ceil((read?reading-a.elapsed:total-a.elapsed)/1000)+" s left";
    pause.disabled=a.breaks>=allowance;
    pause.textContent=a.paused?"Resume exam":"Take break";
    area.hidden=list.hidden=!!a.paused;
    answer.lastChild.disabled=read||a.paused||!!q.group&&a.selected[q.group]!==q.id;
    notice.textContent=(a.clockWarning?"Clock moved backwards. Check the recorded time. ":"")+
      "Question "+(a.index+1)+" · "+Math.floor(a.spent[q.id]/1000)+" s";
    if(a.elapsed-lastSaved>=15000){changed();lastSaved=a.elapsed;}
  }
  e.questions.forEach((q,i)=>list.append(btn(String(i+1),()=>{tick();if(!a.finished){select(i);tick();changed();}})));
  main.append(heading(e.title,clock,pause,btn("Finish exam",async()=>{
    const yes=await window.verwrityDialog.confirm("Finish early and reveal the marking material?",{title:"Finish mock?",acceptLabel:"Finish now"});
    if(yes)finish("Finished early");
  })),notice,list,area);
  select(a.index);
  timer=setInterval(tick,500);leave.add(()=>clearInterval(timer));tick();
}
export function review(a){
  const e=a.paper;
  const back=()=>open(()=>review(a));
  const groups=new Set();
  let missed=0;
  const sections=[];
  for(const q of e.questions){
    if(q.group){
      if(a.selected[q.group]&&a.selected[q.group]!==q.id||groups.has(q.group))continue;
      groups.add(q.group);
    }
    const response=a.answers[q.id];
    if(!response?.trim())missed+=Number(q.marks);
    const notes=(a.notes||={})[q.id]||={};
    const input=(key,label,type="area")=>field(label,notes[key],type,v=>{notes[key]=v;changed();});
    sections.push(details(q.title+" · "+q.marks+" marks · "+Math.round((a.spent[q.id]||0)/1000)+" s",
      node("p",response||"Unanswered","prose"),node("blockquote",q.answer||"Check the mark scheme."),
      input("score","My mark","number"),input("error","Reasoning error","text"),input("correction","Correction"),
      btn("Make follow-up card",()=>cardForm({title:q.title,answer:notes.correction||q.answer,key:e.scheme}))));
  }
  main.append(heading("Review · "+e.title),node("p",a.reason+" · "+missed+" unanswered marks"+(a.clockWarning?" · Clock changed":"")),
    ...[e.paper,e.scheme,e.example].filter(Boolean).map(k=>btn(label(k),()=>visit(k,back),"entry")),...sections);
}
function exams(){
  const active=ongoing();
  const history=data.sittings.filter(a=>a.finished);
  const counts=new Map();
  for(const e of data.exams)for(const q of e.questions)if(q.outcome)counts.set(q.outcome,(counts.get(q.outcome)||0)+1);
  panel("Exams",...(active?[btn("Resume mock",resume,"primary")]:[btn("+ Mock exam",()=>settings())]),
    ...data.exams.map(e=>btn(e.title,()=>open(()=>setup(e)),"entry")),
    details("Past coverage · question counts, not predictions",...[...counts].map(([key,n])=>node("p",byId(data.outcomes,key)?.title+" · "+n))),
    ...history.reverse().map(a=>btn(a.finished.slice(0,10)+" · "+a.paper.title,()=>open(()=>review(a)),"entry")));
}
revisionTools.push(()=>btn("Exams",exams));
