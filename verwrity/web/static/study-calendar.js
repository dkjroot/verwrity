import {ui,main,btn,node,go,group,heading,panel,field,choice,id,closeSide,leave,jumps} from "./study-ui.js";
import {data,changed,byId,details} from "./study-data.js";
import {todayRows,todayTools,assessments,course} from "./study-course.js";
import {allocate,day,offset} from "./study-dates.js";
import {newItem,trackItem} from "./plan-controls.js";

const boards=()=>window.verwrityBoards;
const dateOrder=(a,b)=>a.date.localeCompare(b.date);
export function workload(tasks=assessments()){
  const plans=boards().list();
  return tasks.flatMap(t=>(t.schedule||[]).map(row=>{
    const item=byId(byId(plans,t.plan)?.items||[],row.id);
    return {...row,title:item?.title||row.title,done:item?.track?.done||false,t};
  }));
}
function schedule(t){
  if(!t.due)return panel("Choose a due date first");
  const rows=t.schedule?workload([t]).map(({t,...r})=>r):["Research","Plan","Draft","Edit","Proofread","Contingency"].map(title=>({id:id(),title,minutes:45}));
  const config=data.settings.availability||{};
  const time=field("Daily minutes",config.time??120,"number"), pause=field("Break minutes per day",config.pause??15,"number");
  const days=field("Days available · Monday 1 to Sunday 0",config.days??"12345");
  const blocked=field("Days off · YYYY-MM-DD",config.blocked||"","area");
  const result=node("div");
  const inputs=rows.map(r=>details(r.title+(r.done?" · Completed":""),
    field("Minutes",r.minutes,"number",v=>r.minutes=Number(v)),
    field("Fixed date",r.fixed?r.date:"","date",v=>{r.date=v;r.fixed=!!v;})));
  inputs.forEach((d,i)=>{if(rows[i].done)d.querySelectorAll("input").forEach(n=>n.disabled=true);});
  function propose(){
    if(rows.some(r=>r.minutes<=0))throw Error("Use a positive duration for each task.");
    const setup={time:Number(time.lastChild.value),pause:Number(pause.lastChild.value),days:days.lastChild.value,blocked:blocked.lastChild.value};
    const busy={};
    for(const row of workload(data.tasks.filter(x=>x!==t)))if(!row.done&&row.date)busy[row.date]=(busy[row.date]||0)+row.minutes;
    const proposal=allocate({...setup,start:day(new Date(),t.zone),due:t.due.slice(0,10),minutes:Math.max(0,setup.time-setup.pause),rows,busy});
    result.replaceChildren(node("p",proposal.shortfall?proposal.shortfall+" min will not fit. Change dates, availability or estimates.":"Fits available time."),
      ...proposal.rows.map(r=>node("p",r.title+" · "+(t.schedule?.find(o=>o.id===r.id)?.date||"—")+" → "+(r.date||"Unscheduled")+
        (r.done?" · Done":r.fixed?" · Fixed":"")+(r.date>=t.due.slice(0,10)?" · Check deadline":""))),
      btn("Apply plan",()=>{
        t.plan||=id();
        boards().edit(t.plan,t.title,p=>{
          for(const r of proposal.rows)if(!byId(p.items,r.id)){
            const item=newItem(p,r.title);item.id=r.id;trackItem(p,item);p.items.push(item);
          }
        });
        data.settings.availability=setup;t.schedule=proposal.rows;
        changed();go("Today");
      },"primary"));
    result.scrollIntoView();
  }
  panel("Plan backwards",node("p",t.title+" · "+t.due.replace("T"," ")+" "+t.zone),time,pause,days,blocked,...inputs,btn("Preview dates",propose),result);
  for(const input of [time,pause,days,blocked,...inputs])input.addEventListener("input",()=>result.replaceChildren());
}
ui.schedule=schedule;
function task(row){
  return btn((row.date||"Unscheduled")+" · "+row.title+" · "+row.minutes+" min · "+row.t.title,
    ()=>boards().open(row.t.plan,"now",()=>go("Today")),"entry");
}
function calendar(start=day()){
  const rows=workload().filter(r=>!r.done);
  main.replaceChildren(heading("Seven days",btn("Earlier",()=>calendar(offset(start,-7))),btn("Later",()=>calendar(offset(start,7))),btn("‹ Today",()=>go("Today"))));
  for(let i=0;i<7;i++){
    const date=offset(start,i);
    const work=rows.filter(r=>r.date===date);
    main.append(node("h3",date+" · "+work.reduce((s,r)=>s+r.minutes,0)+" min"),
      ...assessments().filter(t=>t.due?.startsWith(date)).map(t=>btn(t.title+" · "+t.due.slice(11)+" "+t.zone,()=>schedule(t))),
      ...data.exams.filter(e=>e.date===date).map(e=>btn(e.title,()=>go("Revise"))),...work.map(task));
  }
  main.append(details("Overdue and unscheduled",...rows.filter(r=>!r.date||r.date<day()).map(task)),
    details("Outstanding reading",...data.sources.filter(s=>!s.detached&&!/^(read|done)$/i.test(s.reading)).map(s=>btn(s.title,()=>go("Read",s.id),"entry"))));
}
todayRows.push(host=>{
  const last=data.settings.resume;
  const record=last&&byId(last.page==="Read"?data.sources:data.essays,last.id);
  if(record)host.append(btn("Continue · "+record.title,()=>go(last.page,last.id),"entry"));
  const upcoming=assessments().filter(t=>t.due&&!t.done).sort((a,b)=>a.due.localeCompare(b.due));
  if(upcoming.length)host.append(node("h3","Deadlines"),...upcoming.slice(0,3).map(t=>btn(t.title+" · "+t.due.replace("T"," ")+" "+t.zone,()=>schedule(t),"entry")));
  const next=workload().filter(r=>!r.done&&!r.t.done).sort(dateOrder)[0];
  if(next)host.append(node("h3","Next task"),task(next));
  if(!record&&!upcoming.length)host.append(node("p","Start with a paper in Read, an assignment in Write or a module here."));
});
todayTools.push(()=>btn("Calendar",()=>calendar()));
jumps.push(()=>[["Calendar",()=>{go("Today");calendar();}]]);
ui.resume=(page,id)=>{
  if(data.settings.resume?.id!==id){data.settings.resume={page,id};changed();}
};
