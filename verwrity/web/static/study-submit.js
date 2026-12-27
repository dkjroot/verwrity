import {ui,main,group,heading,btn,id,project,node,go,panel,closeSide,status} from "./study-ui.js";
import {data,changed,edit,details,flush} from "./study-data.js";
import {writingTools,resolve,citations,rendered,visit,essayHistory} from "./study-write.js";
import {parts,format,saveFile} from "./study-references.js";
import {askTutor,answerView} from "./study-tutor.js";

export function printOnly(content,css=""){
  const frame=node("iframe");
  frame.style.cssText="position:fixed;width:1px;height:1px;opacity:0;pointer-events:none";
  document.body.append(frame);
  const w=frame.contentWindow, doc=w.document;
  doc.head.append(node("style","@page {size:A4;margin:22mm; @bottom-center {content:counter(page)}} body{margin:0;font:12pt/1.55 Georgia,serif;overflow-wrap:anywhere} p{white-space:pre-wrap} h1,h2{break-after:avoid} "+css));
  doc.body.append(content.cloneNode(true));
  w.onafterprint=()=>setTimeout(()=>frame.remove(),200);
  Promise.all([...doc.images].map(img=>img.decode())).then(()=>w.print()).catch(()=>{frame.remove();status("Could not load a figure for printing.",true);});
}
const words=text=>text.trim().match(/\S+/g)?.length||0;
function audit(e,result,focus){
  const box=details("Citation checks");
  let issues=0;
  function issue(title,i){
    issues++;box.append(btn(title,()=>focus(i),"entry"));
  }
  const used=new Set();
  for(const match of citations(e.text)){
    for(const p of parts(match[1])){
      const {source,mark}=resolve(p.key);
      if(!source){issue("Broken link",match.index);continue;}
      used.add(source.id);
      if(!source.year||!source.author)issue("Check author and year · "+source.title,match.index);
      if(mark?.hash&&mark.hash!==source.hash)issue("Different edition",match.index);
      const quote=e.text.slice(0,match.index).match(/[“"]([^”"]+)[”"]\s*$/);
      if(quote){
        if(!(p.locator??mark?.locator))issue("Quotation without a locator",match.index);
        if(mark?.quote&&quote[1]!==mark.quote)issue("Wording differs from saved passage",match.index);
      }
    }
  }
  for(const m of e.text.matchAll(/[“"]([^”"\n]+)[”"]/g)){
    if(!/^\s*\[@/.test(e.text.slice(m.index+m[0].length)))issue("Check attribution · "+m[1].slice(0,45),m.index);
  }
  for(const c of Object.values(e.claims||{}))for(const k of c.keys||[]){
    const s=resolve(k).source;
    if(s&&!used.has(s.id))issue("Outline source unused · "+s.title,0);
  }
  if(e.version&&e.version!==result.version)issue("CSL package changed · check formatting",0);
  box.firstChild.textContent+=" · "+issues+" to review";
  return box;
}
function criteria(e,editor){
  const selection=e.text.slice(editor.selectionStart,editor.selectionEnd);
  const form=(c={id:id(),sample:selection})=>edit("Marking criterion",c,[
    ["title","Criterion"],["weight","Weight (%)","number"],["description","Descriptor","area"],
    ["sample","Selected draft passage","area"],["judgement","My judgement","area"]],()=>{
      const list=e.criteria||=[];if(!list.includes(c))list.push(c);
      criteria(e,editor);
    });
  const file=node("input");
  file.type="file";file.accept=".txt,.tsv";
  panel("Criteria",node("p",e.rubric||"Select draft text before adding a criterion to attach it."),
    btn("+ Criterion",()=>form()),details("Import text or TSV · title, weight, descriptor",file,btn("Review criteria",async()=>{
      const text=await file.files[0].text();
      const rows=text.split(/\r?\n/).filter(Boolean).map(line=>line.split("\t"));
      panel("Review criteria",node("p",text,"prose"),btn("Add criteria",()=>{
        (e.criteria||=[]).push(...rows.map(([title,weight,description])=>({id:id(),title,weight,description})));
        changed();criteria(e,editor);
      }));
    })),...(e.criteria||[]).map(c=>btn(c.title+" · "+(c.weight||"?")+"%"+(c.sample&&!e.text.includes(c.sample)?" · passage changed":""),()=>form(c),"entry")));
}
async function review(e,editor){
  const original=e.text, result=await format(e);
  if(!editor.isConnected||original!==e.text)return;
  const figures={};
  const clean=original.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(_,name,alias)=>alias||name).replace(/[\ufff9\ufffb]/g,"").split("\n").map((line,n)=>line.replace(/^!figure\[([\w-]+)\] /,(_,key)=>{
    const mark=resolve(key).mark;
    if(!mark?.parts.some(p=>p.region))throw Error("Check the figure reference on line "+(n+1));
    figures[n]=mark.id;
    return "";
  })).join("\n");
  function body(word=false){
    let index=0;
    return clean.replace(/\[@[\w-]+\]/g,()=>{
      const value=result.inline[index++];
      return word&&result.notes&&/^\[\d+\]$/.test(value)?"\ufff9"+value.slice(1,-1)+"\ufffb":value;
    });
  }
  const paper=node("div","","sheet");
  paper.append(node("h1",e.title));
  for(const [n,line] of body().split("\n").entries()){
    const paragraph=line.startsWith("## ")?node("h2",line.slice(3)):node("p",line);
    if(figures[n]){
      const image=node("img");
      image.src="/study/figure/"+figures[n]+"?project="+project;
      image.alt=line;
      image.style.cssText="display:block;max-width:100%;max-height:185mm";
      const fig=node("figure");
      fig.style.breakInside="avoid";
      fig.append(image,paragraph);paper.append(fig);
      await image.decode();
    }else paper.append(paragraph);
  }
  if(!editor.isConnected||original!==e.text)return;
  for(const [heading,lines] of [["Notes",result.footnotes.map((s,i)=>(i+1)+". "+s)],["References",result.bibliography]])
    if(lines.length)paper.append(node("h2",heading),...lines.map(s=>node("p",s)));
  const payload={figures,title:e.title,body:body(true),notes:result.footnotes,references:result.bibliography};
  const output=[e.title,body(),...result.footnotes.map((s,i)=>(i+1)+". "+s),...result.bibliography].join("\n\n");
  const plain=clean.replace(/\[@[\w-]+\]/g,"").replace(/^## /gm,"");
  const focus=start=>go("Write",e.id,{start});
  const host=node("div");
  const critique=async()=>{
    const reply=await askTutor("Review","Ask questions about this brief, criteria and draft. No grade. Quote the passage.",
      [e.question,e.rubric,...(e.criteria||[]).map(c=>c.title+" "+c.description),body()].join("\n"),host);
    if(reply){
      essayHistory(e).note("Tutor review received");
      host.replaceChildren(answerView(reply));
    }
  };
  const history=e.submissions||[];
  main.replaceChildren(heading("Review submission",btn("Return to draft",()=>focus(0))),
    node("p",words(plain)+" words including quotes · "+words(plain.replace(/[“"][^”"]+[”"]/g,""))+
      " excluding quotes · "+words(result.footnotes.join(" "))+" in notes. References excluded."),
    audit(e,result,focus),details("Before handing in",node("p","Check title, names, candidate number, permitted assistance, captions and page breaks. Use ## for headings. Print places notes at the end. Switch off browser headers and footers."),
      ...(ui.checklist?.()||[]),...(!ui.research?[btn("Ask for review questions",critique)]:[]),host),
    group(btn("Word document",async()=>{
      const response=await fetch("/study/submission",{method:"POST",headers:{"Content-Type":"application/json","X-Verwrity-Project-Id":project},body:JSON.stringify(payload)});
      if(!response.ok)throw Error("Could not write DOCX. Check the local installation.");
      saveFile("Submission.docx",await response.blob());
    },"primary"),btn("Print / PDF",()=>printOnly(paper)),btn("Text",()=>saveFile("Submission.txt",output)),
    btn("Bibliography",()=>saveFile("References.txt",result.bibliography.join("\n\n")))),
    details("Submitted copies",btn("Keep dated snapshot",async()=>{
      (e.submissions||=[]).push({time:new Date().toISOString(),text:original,output,style:result.style});
      changed();await flush();go("Write",e.id);
    }),...history.map(h=>details(h.time,node("p",h.output,"prose"),rendered(h.text,k=>visit(k,()=>focus(0)))))),
    paper);
}
writingTools.push((tools,e,editor)=>tools.append(btn("Review",()=>panel("Review",btn("Criteria",()=>criteria(e,editor)),
  btn("Check and export",()=>{closeSide();return review(e,editor);},"primary")))));
