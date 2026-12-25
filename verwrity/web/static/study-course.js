import {main,ui,heading,group,node,id,btn,choice,panel,field,go,planning,jumps,closeSide} from "./study-ui.js";
import {data,edit,byId,details,changed} from "./study-data.js";
import {visit,reference,label,searchEvidence} from "./study-write.js";
import {askTutor,answerView} from "./study-tutor.js";

export const options=items=>items.map(r=>[r.id,r.title]);
export const todayTools=[],todayRows=[];
export const moduleNow=()=>byId(data.modules,data.settings.module);
export const assessments=()=>data.tasks.filter(t=>!moduleNow()||t.module===moduleNow().id);
export function memberships(obj){
  return data.outcomes.filter(o=>o.links?.includes(obj.id));
}
function coverage(o){
  const links=o.links||[];
  const attempts=data.attempts.filter(a=>links.includes(a.card)&&!a.undone&&byId(data.cards,a.card)?.version===a.version);
  if(attempts.length)return attempts.some(a=>a.rating>=2)?"Recall recorded":"Practised · review";
  if(o.first)return "First pass";
  return [...data.sources,...data.marks].some(x=>links.includes(x.id))?"Has material":"Needs material";
}
export function attach(o){
  const search=field("Find material","","search",render);
  const box=node("div");
  function render(q=""){
    box.replaceChildren();
    for(const [name,items] of [["Reading",data.sources],["Passage",data.marks],["Assignment",data.essays],
      ["Assessment",data.tasks],["Practice",data.cards],["Paper",data.exams]]){
      for(const item of items){
        const title=item.title||item.quote||item.locator;
        if(!title?.toLowerCase().includes(q.toLowerCase()))continue;
        const active=o.links?.includes(item.id);
        box.append(btn((active?"✓ ":"")+name+" · "+title,()=>{
          const links=o.links||=[];
          if(active)links.splice(links.indexOf(item.id),1);else links.push(item.id);
          changed();render(q);
        },"entry"));
      }
    }
  }
  panel("Link to "+o.title,search,box,btn("Done",()=>course(byId(data.modules,o.module))));
  render();
}
function outcome(m,o={id:id(),module:m.id},source){
  function form(proposal,original){
    const copy={...o};
    if(proposal)copy.title=proposal;
    if(source){
      copy.original=original;
      copy.links=[...new Set([...(o.links||[]),source.id])];
    }
    const extras=[];
    if(o.title)extras.push(node("small","Previous wording"),node("p",o.title));
    if(o.original)extras.push(node("blockquote",o.original));
    if(original)extras.push(node("small","New wording in source"),node("blockquote",original));
    const parents=data.outcomes.filter(p=>p.module===m.id&&p!==o);
    edit("Learning outcome",copy,[["title","Outcome"],["parent","Parent topic",options(parents)],["wiki","Wiki concepts · [[Title]]"],
      ["first","First pass","date"]],()=>{
      Object.assign(o,copy);
      if(!data.outcomes.includes(o))data.outcomes.push(o);
      course(m);
    },extras);
  }
  if(!source)return form();
  const text=source.quote||source.transcription||source.notes;
  if(!text)throw Error("Save a passage or add reading notes first.");
  const host=node("div");
  panel("Propose an outcome",node("blockquote",text),btn("Use original wording",()=>form(text,text)),
    btn("Suggest one outcome",async()=>{
      const reply=await askTutor("Extract one learning outcome","Use the handbook's wording. Give only one outcome.",text,host);
      if(reply)host.replaceChildren(answerView(reply),btn("Review wording",()=>form(reply.answer,text)));
    }),host);
}
export function assessment(m,t={id:id(),module:m.id,zone:Intl.DateTimeFormat().resolvedOptions().timeZone}){
  const old=t.due;
  edit("Assessment",t,[["title","Assessment title"],["essay","Assignment",options(data.essays)],
    ["due","Due","datetime-local"],["zone","Time zone (IANA)"],["weight","Weight (%)","number"],["mark","Mark received (%)","number"],
    ["target","Target (%)","number"],["feedback","Feedback","area"],["done","Submitted","date"]],()=>{
    if(!data.tasks.includes(t))data.tasks.push(t);
    course(m);
    if(t.schedule&&old!==t.due)ui.schedule?.(t);
  });
}
export function grades(tasks){
  let earned=0,marked=0,assigned=0;
  for(const t of tasks){
    assigned+=Number(t.weight||0);
    if(t.mark==null||t.mark==="")continue;
    marked+=Number(t.weight||0);
    earned+=Number(t.weight||0)*Number(t.mark)/100;
  }
  return earned.toFixed(2)+" points earned · "+marked+"% marked · "+Math.max(0,100-marked)+"% unmarked"+
    (assigned!==100?" · listed weights "+assigned+"%":"");
}
function moduleForm(m={id:id()}){
  edit("Module",m,[["title","Module name"],["code","Code"],["target","Target (%)","number"]],()=>{
    if(!data.modules.includes(m))data.modules.push(m);
    course(m);
  });
}
export function course(m=moduleNow()){
  closeSide();
  if(!m)return moduleForm();
  if(data.settings.module!==m.id){data.settings.module=m.id;changed();}
  const tasks=assessments();
  main.replaceChildren(heading(m.title,btn("Edit module",()=>moduleForm(m)),btn("‹ Today",()=>go("Today"))),
    heading("Assessments",btn("+ Assessment",()=>assessment(m))),node("p",grades(tasks)));
  for(const t of tasks){
    const row=group(btn(t.title,()=>assessment(m,t)),node("span",[t.due?.replace("T"," "),t.zone,t.weight&&t.weight+"% weight",
      t.mark!==""&&t.mark!=null?t.mark+"% score":"Unmarked"].filter(Boolean).join(" · ")));
    if(t.essay)row.append(btn("Draft",()=>go("Write",t.essay)));
    if(ui.schedule)row.append(btn("Plan backwards",()=>ui.schedule(t)));
    main.append(row);
  }
  const topics=data.outcomes.filter(o=>o.module===m.id);
  const from=o=>searchEvidence("Select brief",r=>outcome(m,o,r));
  main.append(heading("Coverage",btn("+ Outcome",()=>outcome(m)),btn("From brief",()=>from())));
  for(const o of topics){
    const parent=byId(topics,o.parent);
    main.append(details((parent?parent.title+" / ":"")+o.title+" · "+coverage(o),
      group(btn("Edit outcome",()=>outcome(m,o)),btn("Compare with brief",()=>from(o)),btn("Link material",()=>attach(o))),
      node("p",o.wiki||""),...[...data.sources,...data.marks].filter(r=>o.links?.includes(r.id)).map(r=>
        btn(label(reference(r)),()=>visit(reference(r),()=>go("Today",m.id)),"entry"))));
  }
}
export function today(moduleId){
  if(moduleId)return course(byId(data.modules,moduleId));
  const m=moduleNow();
  const on=choice("Study tutor",["Available on request","Off"],data.settings.noAI?"Off":"Available on request",v=>{
    data.settings.noAI=v==="Off";changed();
  });
  main.append(heading("Today",btn("Planning",planning)),
    group(choice("Module",[["","All modules"],...options(data.modules)],m?.id||"",v=>{data.settings.module=v;changed();go("Today");}),
      ...(m?[btn("Coverage and marks",()=>course(m))]:[]),btn("+ Module",()=>moduleForm())));
  todayRows.forEach(fn=>fn(main));
  main.append(group(...todayTools.map(fn=>fn())),details("Study settings",on));
}
jumps.push(()=>[...data.modules.map(m=>["Module · "+m.title,()=>go("Today",m.id)]),
  ...data.outcomes.map(o=>["Outcome · "+o.title,()=>go("Today",o.module)]),
  ...data.tasks.map(t=>["Assessment · "+t.title,()=>go("Today",t.module)])]);
