import {main,id,node,group,heading,btn,choice,field,go,panel,closeSide,status} from "./study-ui.js";
import {data,byId,changed,edit,details,drop} from "./study-data.js";
import {revisionTools} from "./study-recall.js";
import {reference,label,resolve,visit,searchEvidence} from "./study-write.js";
import {printOnly} from "./study-submit.js";
import {askTutor,answerView} from "./study-tutor.js";
import {saveFile} from "./study-references.js";

const levels=["Full","Revision","Condensed","Two sides","One side","Prompts only"];
const open=s=>go("Revise",()=>sheet(s));
const material=m=>[m.quote||m.transcription,m.note||m.notes].filter(Boolean).join("\n");
function contents(b,level){
  if(b.locked)return b.text;
  if(level==="Prompts only")return "";
  for(let i=levels.indexOf(level);i>0;i--)if(b.versions?.[levels[i]]!=null)return b.versions[levels[i]];
  return b.text;
}
function block(s,old={id:id()}){
  const b=structuredClone(old);
  const level=b.locked?"Full":s.level;
  const previous=levels[Math.max(0,levels.indexOf(level)-1)];
  const content=field("Content · "+level,contents(b,level),"area");
  const host=node("div");
  const title=field("Heading or prompt",b.title);
  const compare=()=>{host.textContent="Previous · "+previous+"\n"+(contents(b,previous)||"")+"\n\nCurrent\n"+content.lastChild.value;};
  host.className="prose";
  const lock=choice("Keep intact",["Editable","Locked"],b.locked?"Locked":"Editable",v=>b.locked=v==="Locked");
  const ask=btn("Suggest a shorter version",async()=>{
    const reply=await askTutor("Revision notes","Condense for "+level+". Preserve qualifications. Identify added examples.",content.lastChild.value,host);
    if(reply)host.replaceChildren(answerView(reply),btn("Use suggestion",()=>{
      content.lastChild.value=reply.answer;
      (b.generated||={})[level]=reply.model;compare();
    }));
  });
  panel("Revision block",title,content,lock,group(btn("Compare",compare),...(old.locked?[]:[ask])),host,
    btn("Keep block",()=>{
      b.title=title.lastChild.value.trim();
      if(!b.title)throw Error("Add a prompt first.");
      if(b.locked)b.excluded=false;
      if(level==="Full"||b.locked||!s.blocks.includes(old))b.text=content.lastChild.value;
      if(level!=="Full"&&!b.locked)(b.versions||={})[level]=content.lastChild.value;
      if(s.blocks.includes(old))Object.assign(old,b);else s.blocks.push(b);
      changed();open(s);
    },"primary"));
}
function preview(s,test=false){
  closeSide();
  const margin=Math.min(35,Math.max(8,+s.margin||14)), font=Math.min(24,Math.max(10,+s.font||11));
  const columns=Number(s.columns)||2;
  const size=s.size==="Letter"?[216,279]:[210,297];
  const layout=".study-paper{box-sizing:border-box;display:grid;grid-template-columns:repeat("+columns+",minmax(0,1fr));gap:7mm;width:"+size[0]+"mm;height:"+size[1]+"mm;padding:"+margin+"mm;background:white;color:black;font:"+font+"pt/1.25 Georgia,serif;break-after:page;overflow-wrap:anywhere}"+
    ".study-paper:last-child{break-after:auto}.study-col{min-height:0}.study-col article{white-space:pre-wrap;padding:0 0 3mm}.study-col strong{display:block}.study-paper:first-child .study-col:first-child article:first-child{font-size:1.35em;border-bottom:1pt solid;margin-bottom:3mm}";
  const style=node("style",layout);
  const pages=node("div"), scroll=node("div","","study-pages"), count=node("p");
  scroll.append(pages);
  main.replaceChildren(heading(test?"Test copy":"Print preview",btn("Edit sheet",()=>open(s))),count,style,scroll);
  let paper,col,index=0;
  const overflow=[];
  function page(){
    paper=node("section","","study-paper");
    pages.append(paper);
    col=node("div","","study-col");paper.append(col);
  }
  function add(title,text){
    const element=node("article");
    element.append(node("strong",title),text);
    col.append(element);
    if(col.scrollHeight>col.clientHeight+1&&col.childElementCount>1){
      if(paper.childElementCount===columns)page();
      else {col=node("div","","study-col");paper.append(col);}
      col.append(element);
    }
    if(col.scrollHeight>col.clientHeight+1)overflow.push(title);
    const limit={"One side":1,"Two sides":2}[s.level];
    if(limit&&pages.childElementCount>limit)overflow.push(title);
  }
  page();
  add(s.title,"");
  const refs=[],phone=[s.title];
  for(const b of s.blocks.filter(b=>!b.excluded)){
    const ref=b.key?" ["+refs.push(label(b.key))+"]":"";
    const text=test?"":contents(b,s.level)||"";
    add(b.title+ref,text);
    phone.push(b.title+ref,text);
  }
  const n=pages.childElementCount;
  if(refs.length&&s.refs==="Include"&&!test){
    page();refs.forEach((r,i)=>add("["+(i+1)+"]",r));
  }
  // Move whole blocks only and preserve reading order on partially filled pages.
  const height=c=>[...c.children].reduce((n,b)=>n+b.getBoundingClientRect().height+parseFloat(getComputedStyle(b).marginBottom),0);
  for(const page of pages.children){
    const [left,right]=page.children;
    if(!right)continue;
    while(left.childElementCount>1){
      const before=height(left), block=left.lastElementChild;
      right.prepend(block);
      if(height(right)>=before||right.scrollHeight>right.clientHeight+1){
        left.append(block);
        break;
      }
    }
  }
  const bodyOverflow=overflow.filter(t=>!t.startsWith("["));
  count.textContent=n+" content page(s) · "+(pages.childElementCount-n)+" extra reference page(s) outside the target · "+font+" pt · "+margin+" mm"+
    (bodyOverflow.length?" · Check fit or split blocks: "+bodyOverflow.join(", "):"");
  const print=btn("Print / PDF",()=>printOnly(pages,"@page {size:"+size[0]+"mm "+size[1]+"mm;margin:0; @bottom-center {content:none}}"+layout));
  if([...pages.querySelectorAll(".study-col")].some(c=>c.scrollHeight>c.clientHeight+1)){
    print.disabled=true;count.textContent+=" · Split oversized blocks before printing.";
  }
  count.after(group(print,btn("Phone text",()=>saveFile("Revision.txt",phone.join("\n\n"))),btn(test?"Show answers":"Hide answers",()=>preview(s,!test))));
}
function sheet(s){
  const update=()=>{changed();open(s);};
  function move(i,n){s.blocks.splice(n,0,...s.blocks.splice(i,1));update();}
  const setting=(k,title,values,fallback)=>choice(title,values,s[k]||fallback,v=>{s[k]=v;update();});
  main.append(heading(s.title,btn("Preview sheet",()=>preview(s),"primary")),
    group(setting("level","Version",levels,"Full"),btn("+ Block",()=>block(s)),btn("From passage",()=>searchEvidence("Add material",m=>
      block(s,{id:id(),title:m.question||m.title||m.locator,text:material(m),original:material(m),key:reference(m)}))),
    btn("From mistakes",()=>panel("Mistakes",...data.attempts.filter(a=>!a.undone&&(a.rating<2||a.correction)).map(a=>
      btn(a.title||a.question,()=>block(s,{id:id(),title:a.title||a.question,text:a.correction||a.expected,key:a.key||byId(data.cards,a.card)?.key}),"entry"))))),
    details("Page settings",group(setting("size","Paper",["A4","Letter"],"A4"),setting("columns","Columns",["1","2"],"2"),
      setting("refs","References",["Include","Omit"],"Omit")),field("Margins in mm",s.margin||14,"number",v=>{s.margin=v;changed();}),
      field("Type size · minimum 10 pt",s.font||11,"number",v=>{s.font=v;changed();})),
    node("small","Shorter versions inherit the previous text until edited. Locked blocks use the full text. Hide answers for a separate test copy."));
  s.blocks.forEach((b,i)=>{
    const controls=group(btn("Edit",()=>block(s,b)));
    if(i)controls.append(btn("Earlier",()=>move(i,i-1)));
    if(i+1<s.blocks.length)controls.append(btn("Later",()=>move(i,i+1)));
    if(!b.locked)controls.append(btn(b.excluded?"Include":"Exclude",()=>{b.excluded=!b.excluded;update();}));
    const m=b.key&&resolve(b.key);
    if(m)controls.append(btn("Original",()=>visit(b.key,()=>open(s))));
    const stale=b.original!=null&&material(m?.mark||m?.source||{})!==b.original;
    const old=contents(b,levels[Math.max(0,levels.indexOf(s.level)-1)]);
    const text=contents(b,s.level);
    main.append(details(b.title+(b.locked?" · Locked":"")+(stale?" · Source changed":"")+(b.excluded?" · Omitted":"")+
      (b.generated?.[s.level]?" · Tutor suggestion":"")+(text!==old?" · Changed":""),
      controls,node("p",text,"prose"),details("Previous text",node("p",old,"prose"))));
  });
}
revisionTools.push(()=>btn("Revision sheets",()=>{
  const s={id:id(),level:"Full",blocks:[]};
  panel("Revision sheets",btn("+ Sheet",()=>edit("Revision sheet",s,[["title","Sheet title"]],()=>{data.sheets.push(s);open(s);})),
    ...data.sheets.map(r=>btn(r.title,()=>open(r),"entry")));
}));
