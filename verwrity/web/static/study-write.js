import { main, ui, jumps, node, btn, group, heading, field, id, go, panel, closeSide, status, leave, choice, project } from "./study-ui.js";
import { recording } from "./writing-log.js";
import { historyButton } from "./writing-history.js";
import { data, edit, changed, byId, details } from "./study-data.js";
import { purposeNames, purposeSettings } from "./study-reader.js";
import { answerView } from "./study-tutor.js";

export function reference(record) {
  return record.ref || record.id;
}
export function token(record) {
  return "[@" + reference(record) + "]";
}
export function resolve(key) {
  const mark = data.marks.find(m => reference(m) === key);
  const source = mark ? byId(data.sources,mark.source) : data.sources.find(s=>reference(s)===key);
  return {mark, source};
}
export function label(key) {
  const c=ui.cluster?.(key);
  if(c)return c.parts.map(p=>resolve(p.key).source?.title||"Missing").join(" · ");
  const {mark,source} = resolve(key);
  if (!source) return "Missing reference · " + key;
  return [source.author || source.title, source.year || "n.d.", mark?.locator].filter(Boolean).join(", ");
}
export const citations = text => [...text.matchAll(/\[@([\w-]+)\]/g)];
export function visit(key, back) {
  const c=ui.cluster?.(key);
  if(c)return panel("Cited works",...c.parts.map(p=>btn(label(p.key),()=>visit(p.key,back),"entry")));
  const {source,mark} = resolve(key);
  if (!source) return status("The reference is missing.",true);
  ui.back = back;
  return go("Read",source.id,mark?.id);
}
export function evidence(item,mark) {
  const used = data.essays.filter(essay => citations(essay.text).some(m=>m[1]===reference(mark)||ui.cluster?.(m[1])?.parts.some(p=>p.key===reference(mark))));
  const buttons = group(btn("Use in essay",()=>chooseEssay(mark),"primary"),btn("Copy link",async()=>{
    await navigator.clipboard.writeText(token(mark));
    status("Paste this reference into Planning, Wiki or an essay.");
  }));
  if (ui.explain && !data.settings.noAI) buttons.append(btn("Explain",()=>ui.explain(item,mark.parts[0],"",mark)));
  if (ui.scene) buttons.append(btn("Cite in scene",()=>ui.cite(mark)));
  if (!ui.research && ui.makeCard) buttons.append(btn("Make card",()=>ui.makeCard(mark)));
  const value = (key,label,type="area")=>field(label,mark[key],type,v=>{mark[key]=v;changed();});
  panel(mark.locator || item.title, node("small",item.title+" · "+(mark.quote?"Selected words":"Region or bookmark")),
    node("blockquote",mark.quote||mark.transcription||"Bookmark"),buttons,
    ...(mark.parts.some(p=>p.region)?[value("transcription","My transcription")]:[]),
    value("note","My interpretation"),value("relevance","Why it matters"),value("question","My question"),
    ...(mark.tutor||[]).map(reply=>details("Tutor · "+reply.mode,answerView(reply),node("p",reply.steps.join(" → ")),
      node("small","Material used"),node("blockquote",reply.material))),
    details("Location and links", choice("Purpose",purposeNames().map((t,i)=>[i,t]),mark.purpose||0,v=>{mark.purpose=+v;changed();go("Read",item.id,mark.id);}),
      btn("Rename purposes",purposeSettings),value("locator","Printed locator","text"),value("tags","Topics","text"),
      node("small",token(mark)),...mark.parts.map(p=>btn("Page "+(p.page+1),()=>go("Read",item.id,mark.id,p.page)))),
    ...used.map(e=>btn("Used in "+e.title,()=>go("Write",e.id),"entry")));
}

export const briefFields = [["title","Assignment"],["question","Question or brief","area"],["target","Word target","number"]];
export function essayDetails(essay={id:id(),text:""}, after) {
  edit("Assignment",essay,briefFields,()=>{
    if (!data.essays.includes(essay)) data.essays.push(essay);
    if (after) after(essay);
    else go("Write",essay.id);
  });
}
function chooseEssay(mark) {
  const insert = e => go("Write",e.id,{insert:mark});
  panel("Use in essay",btn("+ New assignment",()=>essayDetails(undefined,insert)),
    ...data.essays.map(e=>btn(e.title,()=>insert(e),"entry")));
}
export function searchEvidence(title,onSelect) {
  const list=node("div");
  const search=field("Find evidence","","search",render);
  function render(query="") {
    const hits=[...data.marks,...data.sources].filter(m=>
      [label(reference(m)),m.title,m.quote,m.transcription,m.note,m.tags,m.relevance,m.question].join(" ").toLowerCase().includes(query.toLowerCase()));
    list.replaceChildren(...hits.map(m=>btn(label(reference(m))+"\n"+(m.quote||m.transcription||m.note||"Whole work"),
      ()=>onSelect(m),"entry")));
    if(!hits.length) list.append("Add a source or save a passage in Read.");
  }
  panel(title,search,list);
  render();
  search.lastChild.focus();
}
export function rendered(text, open, formatted=[]) {
  const paper=node("div","","sheet prose");
  let start=0;
  citations(text).forEach((match,i)=>{
    const key=match[1];
    paper.append(text.slice(start,match.index),btn(formatted[i]||"("+label(key)+")",()=>open(key,match.index),"link"));
    start=match.index+match[0].length;
  });
  paper.append(text.slice(start));
  return paper;
}
export const writingTools = [];
export const essayHistory = essay => recording(project+"/essay/"+essay.id,essay.text);
export function write(key,position={}) {
  const essay=byId(data.essays,key);
  if (!essay) {
    main.append(heading("Assignments",btn("+ New assignment",()=>essayDetails(),"primary")),
      ...data.essays.map(e=>btn(e.title+"\n"+(e.question||""),()=>go("Write",e.id),"entry")));
    return;
  }
  ui.resume("Write",essay.id);
  if(position.outline)return ui.outline(essay);
  const editor=node("textarea");
  const history=essayHistory(essay);
  let origin;
  editor.value=essay.text;
  editor.className="study-draft";
  editor.setAttribute("aria-label","Essay draft");
  const count=node("small"), links=node("div");
  const returnHere = () => {
    const place={start:editor.selectionStart,end:editor.selectionEnd,scroll:editor.scrollTop};
    return () => go("Write",essay.id,place);
  };
  const open=key=>visit(key,returnHere());
  function sync() {
    const n=editor.value.replace(/\[@[\w-]+\]/g,"").match(/\S+/g)?.length||0;
    count.textContent = n + (essay.target ? " / " + essay.target : "") + " words excluding references";
    links.replaceChildren(...[...new Set(citations(editor.value).map(m=>m[1]))].map(key=>btn(label(key),()=>open(key),"link")));
  }
  function replace({start,end},text,kind="Passage recovered") {
    editor.focus();
    editor.setSelectionRange(start,end);
    // The native edit transaction preserves browser undo in the plain-text draft.
    origin=kind;
    try {
      if (!document.execCommand("insertText",false,text)) {
        editor.setRangeText(text,start,end,"end");
        editor.dispatchEvent(new Event("input"));
      }
      return true;
    } finally { origin=null; }
  }
  function insert(text) {
    closeSide();
    let start=editor.selectionStart;
    if (editor.value.slice(start-2,start)==="[@") start-=2;
    replace({start,end:editor.selectionEnd},text,"Citation or source");
  }
  function confirm(record) {
    const buttons=group(btn("Insert reference",()=>insert(token(record)),"primary"));
    if(record.quote) buttons.append(btn("Quote and cite",()=>insert("“"+record.quote+"” "+token(record))));
    if(record.parts?.some(p=>p.region))buttons.append(btn("Include figure",()=>{
      const caption=field("Caption","Figure · ");
      panel("Include the marked region",node("small","Check permission and the crop in Check and export."),caption,
        btn("Insert figure",()=>insert("\n!figure["+reference(record)+"] "+caption.lastChild.value+" "+token(record)+"\n")));
    }));
    buttons.append(btn("Group or change locator",()=>ui.compose(essay,record,insert)));
    panel("Cite this source",node("p",label(reference(record))),
      node("blockquote",record.quote||record.transcription||"Whole work"),buttons);
  }
  const pick=()=>searchEvidence("Insert citation",confirm);
  editor.oncopy=()=>history.note("Copy");
  editor.oninput=event=>{
    const action={insertFromPaste:"Paste",deleteByCut:"Cut",insertFromDrop:"Drop",
      historyUndo:"Undo",historyRedo:"Redo",insertReplacementText:"Replacement"};
    history.edit(editor.value,origin||action[event.inputType]||"Edit",editor.selectionStart);
    essay.text=editor.value;
    changed();
    sync();
    if(editor.value.slice(editor.selectionStart-2,editor.selectionStart)==="[@")pick();
  };
  const tools=group(btn("Insert citation",pick,"primary"),btn("Preview",async()=>{
    const saved=essay.text, result=await ui.format(essay);
    if(!editor.isConnected||saved!==essay.text||editor.hidden)return;
    if(!essay.version){Object.assign(essay,{style:result.style,locale:result.locale,version:result.version});changed();}
    const preview=rendered(saved,open,result.inline);
    if(result.notes)preview.append(node("h3","Notes"),...result.footnotes.map((n,i)=>node("p",(i+1)+". "+n)));
    if(result.bibliography.length)preview.append(node("h3","References"),...result.bibliography.map(n=>node("p",n)));
    editor.hidden=true;
    links.hidden=true;
    const back=btn("Return to draft",()=>{
      editor.hidden=false;
      links.hidden=false;
      preview.remove();
      back.remove();
      editor.focus();
    });
    editor.after(back,preview);
    tools.hidden=true;
    back.addEventListener("click",()=>{tools.hidden=false;});
  }));
  for(const build of writingTools) build(tools,essay,editor,insert,open);
  tools.append(historyButton({log:history,essay:true,leave,title:()=>essay.title,read:()=>editor.value,
    selection:()=>({start:editor.selectionStart,end:editor.selectionEnd,quote:editor.value.slice(editor.selectionStart,editor.selectionEnd)}),
    replace
  }));
  main.append(heading(essay.title,btn("Brief",()=>essayDetails(essay)),btn("‹ Assignments",()=>go("Write"))),
    node("p",essay.question||""),tools,editor,count,links);
  links.className="study-row";
  sync();
  editor.focus();
  editor.setSelectionRange(position.start??editor.value.length,position.end??editor.value.length);
  editor.scrollTop=position.scroll||0;
  if(position.insert)confirm(position.insert);
}
jumps.push(()=>[...data.essays.map(e=>["Essay · "+e.title,()=>go("Write",e.id)]),
  ...data.marks.map(m=>["Evidence · "+[label(reference(m)),m.quote,m.note,m.tags,m.question,m.relevance].filter(Boolean).join(" · "),()=>visit(reference(m))])]);
