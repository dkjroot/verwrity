import {main,ui,id,btn,node,heading,group,jumps,panel,field,choice,closeSide,go} from "./study-ui.js";
import {data,changed,byId,edit,details,drop} from "./study-data.js";
import {day,offset,dueDate} from "./study-dates.js";
import {visit,label,reference,searchEvidence} from "./study-write.js";
import {askTutor,answerView} from "./study-tutor.js";
import {todayRows,moduleNow,memberships} from "./study-course.js";

export const revisionTools=[];
const types=["Short answer","Cloze","Definition","Comparison","Example","Attribution","Sequence","Diagram labels","Relationship"];
export const state=c=>dueDate(c,data.attempts);
export const dueCards=()=>data.cards.filter(c=>!c.suspended&&!c.pending&&state(c).due<=day()&&
  (!moduleNow()||!memberships(c).length||memberships(c).some(o=>o.module===moduleNow().id))).sort((a,b)=>state(a).due.localeCompare(state(b).due));
export function cardForm(c={}){
  const original=c.answer,question=c.title;
  const fresh=!data.cards.includes(c);
  const draft={type:types[0],...c};
  edit(c.pending?"Review tutor suggestion":"Recall card",draft,[["title","Question"],["type","Question type",types],["answer","Answer","area"],
    ["rubric","Check for","area"],["horizon","Exam date","date"]],()=>{
    Object.assign(c,draft);
    if(fresh){c.id=id();data.cards.push(c);}
    if(fresh||c.answer!==original||c.title!==question)c.version=(c.version||0)+1;
    c.pending=false;
    go("Revise");
  },[node("small",c.key?label(c.key):"Add supporting evidence from the card list.")]);
}
ui.makeCard=m=>cardForm({key:reference(m),title:m.question||"",answer:m.quote||m.transcription});
function suggest(m){
  const material=m.quote||m.transcription||m.notes;
  const out=node("div");
  panel("Suggest a question",node("blockquote",material),btn("Suggest",async()=>{
    const r=await askTutor("Recall question","Give a single question in check and the answer in answer.",material,out);
    if(r)out.replaceChildren(answerView(r),btn("Send to review inbox",()=>{
      data.cards.push({id:id(),title:r.check||"Review this suggestion",answer:r.answer,key:reference(m),model:r.model,pending:true,version:1});
      changed();go("Revise");
    }));
  }),out);
}
function maps(){
  const list=node("div");
  for(const map of window.verwrityBoards.list()){
    const items=map.items.filter(i=>i.position);
    if(!items.length)continue;
    const status=key=>{
      const cards=data.cards.filter(c=>c.concept===key&&!c.pending);
      return cards.length?cards.map(c=>state(c).state).join(" · "):"Untested";
    };
    const title=k=>byId(items,k)?.title;
    list.append(details(map.title,btn("Show recall on map",()=>{
      window.verwrityRecallOverlay=status;
      window.verwrityBoards.open(map.id,"map",()=>delete window.verwrityRecallOverlay);
    }),...items.map(i=>btn(i.title+" · "+status(i.id),()=>cardForm({title:"Explain "+i.title,concept:i.id}),"entry")),
    ...map.links.map(l=>btn(title(l.source)+" → "+title(l.target),()=>cardForm({type:"Relationship",concept:l.source,
      title:"How does "+title(l.source)+" relate to "+title(l.target)+"?",answer:l.label}),"entry"))));
  }
  panel("Map practice",list.childElementCount?list:node("p","Add a concept in Planning first."));
}
function practice(c){
  let confidence="";
  const response=field("Your answer","","area");
  const choose=choice("Confidence",[["","Choose before reveal"],"Low","Medium","High"],"",v=>confidence=v);
  main.append(heading(c.type||"Recall"),node("p",c.title,"prose"),response,choose,btn("Reveal answer",()=>{
    if(!confidence)throw Error("Choose your confidence first.");
    const text=response.lastChild.value;
    main.replaceChildren(heading(c.title),node("small","Your answer · "+confidence+" confidence"),node("p",text||"No response","prose"),
      node("small","Reference answer"+(c.model?" · suggested by "+c.model:"")),node("p",c.answer,"prose"),node("p",c.rubric||""));
    const rate=rating=>{
      const attempt={id:id(),card:c.id,version:c.version,scheduler:1,date:day(),time:new Date().toISOString(),
        response:text,expected:c.answer,question:c.title,rating,confidence};
      data.attempts.push(attempt);delete c.postpone;changed();go("Revise",null,attempt.id);
    };
    main.append(group(...["Missed","Partial","Recalled"].map((s,i)=>btn(s,()=>rate(i)))));
    if(c.key)main.append(btn(label(c.key),()=>visit(c.key,()=>go("Revise")),"link"));
  },"primary"));
  response.lastChild.focus();
}
function record(c){
  const s=state(c);
  const history=data.attempts.filter(a=>a.card===c.id);
  return details(c.title+" · "+(c.suspended?"Suspended":s.state)+" · "+s.due,
    node("p",s.why),group(btn("Practise",()=>go("Revise",c.id)),btn("Edit card",()=>cardForm(c)),
      btn("Evidence",()=>searchEvidence("Support answer",m=>{c.key=reference(m);changed();go("Revise");})),
      btn("Tomorrow",()=>{c.postpone=offset(day(),1);changed();go("Revise");}),
      btn(c.suspended?"Resume":"Suspend",()=>{c.suspended=!c.suspended;changed();go("Revise");})),
    ...(c.key?[btn(label(c.key),()=>visit(c.key,()=>go("Revise")),"link")]:[]),
    ...history.reverse().map(a=>details(a.date+" · "+a.confidence+" confidence · "+["Missed","Partial","Recalled"][a.rating]+
      (a.version!==c.version?" · Old version":"")+(a.undone?" · Undone":""),node("p",a.response),node("p",a.expected),
      btn("Undo rating",()=>{a.undone=true;changed();go("Revise");}))));
}
export function revise(key,undo){
  if(typeof key==="function")return key();
  const c=byId(data.cards,key);
  if(c)return practice(c);
  const due=dueCards(),pending=data.cards.filter(c=>c.pending);
  main.append(heading("Revise",btn("+ Card",()=>cardForm())),
    group(...(due.length?[btn("Review due · "+due.length,()=>go("Revise",due[0].id),"primary")]:[node("p","Nothing due today.")]),
      ...revisionTools.map(fn=>fn())));
  if(undo){
    const a=byId(data.attempts,undo),s=state(byId(data.cards,a.card));
    main.append(group(node("p",s.state+" · "+s.due+" · "+s.why),btn("Undo rating",()=>{a.undone=true;changed();go("Revise");})));
  }
  main.append(details("Recall tools",group(btn("From a map",maps),btn("From evidence",()=>searchEvidence("Choose evidence",ui.makeCard)),
    btn("Suggest a card",()=>searchEvidence("Choose evidence",suggest)))),
    details("Review inbox · "+pending.length,...pending.map(c=>group(btn(c.title,()=>cardForm(c)),btn("Discard",()=>{drop(data.cards,c);go("Revise");})))),
    ...data.cards.filter(c=>!c.pending).map(record));
}
todayRows.push(host=>{const n=dueCards().length;if(n)host.append(btn(n+" due for review",()=>go("Revise"),"entry"));});
jumps.push(()=>data.cards.filter(c=>!c.pending).map(c=>["Recall · "+c.title,()=>go("Revise",c.id)]));
