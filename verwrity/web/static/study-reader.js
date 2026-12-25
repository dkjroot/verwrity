import { main, side, ui, leave, node, heading, group, btn, panel, status, go, project, id, field, choice, run, closeSide } from "./study-ui.js";
import { data, api, changed, byId } from "./study-data.js";
import { sourceMenu, searchLibrary } from "./study-library.js";

const purposes = ["★ Key point","✓ Supports","↯ Challenges","≡ Definition","? Unclear","“ ” Quotation"];
export const purposeNames=()=>data.settings.purposes||purposes;
export function purposeSettings(){
  const names=purposeNames().slice();
  panel("Highlight purposes",...names.map((name,i)=>field("Purpose "+(i+1),name,"text",v=>names[i]=v.trim()||purposes[i])),
    btn("Keep names",()=>{data.settings.purposes=names;changed();closeSide();}));
}
const pigments = ["#ffcf49","#34bb97","#ff716d","#6cabff","#c38bff","#ff9847"];
export const fragments = mark => mark.parts || [];
export const atPage = (item, part) => part.label || (item.file.toLowerCase().endsWith(".pdf") ? "PDF " : "Page ") + (part.page+1);
function position(el,[x,y,w,h]) {
  Object.assign(el.style,{left:x*100+"%",top:y*100+"%",width:w*100+"%",height:h*100+"%"});
}
function box(root,coords,color) {
  const el = node("i","","study-box");
  el.style.background = color;
  position(el,coords);
  root.append(el);
  return el;
}
function layer(root, page) {
  const img = node("img");
  img.alt = "Source page";
  img.draggable = false;
  img.src = "data:image/jpeg;base64," + page.image;
  root.append(img);
  root.style.aspectRatio = page.width + "/" + page.height;
  for (const [word,x,y,x2,y2] of page.words || []) {
    const w = node("span",word+" ");
    position(w,[x/page.width,y/page.height,(x2-x)/page.width,(y2-y)/page.height]);
    root.append(w);
  }
  const observer = new ResizeObserver(() => {
    const spans = [...root.querySelectorAll("span")];
    const scales = spans.map(s => [s.clientWidth/Math.max(1,s.scrollWidth),s.clientHeight/16]);
    spans.forEach((s,i) => {
      s.style.transform = "scale(" + scales[i].join(",") + ")";
    });
  });
  observer.observe(root);
  leave.add(() => observer.disconnect());
}

function capture(root,part) {
  const selection = getSelection();
  if (!selection.rangeCount || selection.isCollapsed || !root.contains(selection.anchorNode) ||
      !root.contains(selection.focusNode)) return null;
  const range = selection.getRangeAt(0);
  const prefix = document.createRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(range.startContainer,range.startOffset);
  const start = prefix.toString().length, text = range.toString();
  if (!text.trim()) return null;
  const r = root.getBoundingClientRect();
  const rects = [...range.getClientRects()].filter(b=>b.width && b.height)
    .map(b=>[(b.left-r.left)/r.width,(b.top-r.top)/r.height,b.width/r.width,b.height/r.height]);
  return {...part, start, text, rects, before: root.textContent.slice(Math.max(0,start-48),start),
    after:root.textContent.slice(start+text.length,start+text.length+48)};
}

function drawRegion(root, part, done) {
  root.classList.add("boxing");
  status("Drag a box around the passage or figure.");
  root.onpointerdown = e => {
    root.setPointerCapture(e.pointerId);
    const r=root.getBoundingClientRect();
    const point = ev => [Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(ev.clientY-r.top)/r.height))];
    const [x,y]=point(e);
    const shape=box(root,[x,y,0,0],pigments[0]);
    let coords;
    root.onpointermove=ev=>{
      const [a,b]=point(ev);
      coords=[Math.min(a,x),Math.min(b,y),Math.abs(a-x),Math.abs(b-y)];
      position(shape,coords);
    };
    root.onlostpointercapture=()=>{
      root.classList.remove("boxing");
      root.onpointerdown=root.onpointermove=root.onlostpointercapture=null;
      shape.remove();
      if (coords && coords[2] && coords[3]) done({...part,region:true,text:"",rects:[coords]});
    };
  };
}

async function ocr(img, coords, input) {
  const controller = new AbortController();
  const settings = await (await fetch("/ai/ocr")).json();
  if (settings.settings.ocr.remote || !settings.settings.ocr.readiness?.configured) {
    status("Choose a local OCR model in AI Models, or transcribe the selection yourself.",true);
    return;
  }
  await img.decode();
  const canvas = node("canvas");
  const [x,y,w,h] = coords;
  canvas.width = Math.ceil(w*img.naturalWidth);
  canvas.height = Math.ceil(h*img.naturalHeight);
  canvas.getContext("2d").drawImage(img,x*img.naturalWidth,y*img.naturalHeight,w*img.naturalWidth,h*img.naturalHeight,0,0,canvas.width,canvas.height);
  const cancel = btn("Stop OCR",()=>controller.abort());
  input.after(cancel);
  status("Reading the selected region locally…");
  leave.add(()=>controller.abort());
  const old = input.value;
  try {
    const response=await fetch("/ai/ocr/recognize",{method:"POST",signal:controller.signal,
      headers:{"Content-Type":"application/json"},body:JSON.stringify({project_id:project,page_id:id(),
        image:canvas.toDataURL("image/jpeg",.95).split(",")[1], configuration:settings.configurations.ocr})});
    const result=await response.json();
    if (!response.ok) throw new Error(result.error);
    if (input.isConnected && input.value===old) input.value=result.text;
    status("Compare the transcription with the original.");
  } finally { cancel.remove(); }
}

export async function reader(item, markId, requested, carry=[]) {
  const saved = byId(data.marks, markId);
  const key = "study-page:"+project+":"+item.id;
  let last=0;
  try {last=Number(sessionStorage.getItem(key)||0);} catch {}
  const index = requested ?? saved?.parts[0].page ?? last;
  const epoch = ui.epoch;
  const controller = new AbortController();
  leave.add(()=>controller.abort());
  const head=heading(item.title,btn("‹ Sources",()=>go("Read")),btn("Details",()=>sourceMenu(item)));
  if(ui.back) head.prepend(btn("← Back",()=>{const back=ui.back; ui.back=null; return back();}));
  main.append(head);
  const loading=node("p","Opening page…");
  main.append(loading);
  let page;
  try { page=await api("/page/"+item.id+"/"+index,undefined,controller.signal); }
  catch(e) {
    if (epoch===ui.epoch) loading.textContent=e.message+" Open Details to download the original.";
    return;
  }
  if (epoch!==ui.epoch) return;
  loading.remove();
  ui.resume("Read",item.id);
  try {sessionStorage.setItem(key,index);} catch {}
  const part={page:index,label:page.label||"",crop:page.crop||null,rotation:page.rotation||0,rects:[],text:""};
  const root=node("div","",page.image?"study-image":"study-text prose");
  const area=node("div","","study-scroll");
  area.append(root);
  let selection, zoom=100;
  const nav = n => go("Read",item.id,null,n,carry);
  const turn=e=>{
    if(!side.hidden||!main.closest("dialog")?.open||e.target.closest("input,textarea,select")||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==="ArrowLeft"&&index>0){e.preventDefault();nav(index-1);}
    if(e.key==="ArrowRight"&&index+1<page.count){e.preventDefault();nav(index+1);}
  };
  const desk=main.closest("dialog");
  desk.addEventListener("keydown",turn);
  leave.add(()=>desk.removeEventListener("keydown",turn));
  const scrollKey=key+":"+index;
  area.onscroll=()=>{try{sessionStorage.setItem(scrollKey,area.scrollTop);}catch{}};
  const jump=field("Page",index+1,"number");
  jump.lastChild.min=1;
  jump.lastChild.max=page.count;
  jump.lastChild.onchange=e=>{if(e.target.checkValidity())nav(+e.target.value-1);};
  const previous=btn("‹",()=>nav(index-1)),next=btn("›",()=>nav(index+1));
  previous.disabled=!index;
  next.disabled=index+1>=page.count;
  const changeZoom = step => {
    zoom=Math.min(350,Math.max(60,zoom+step));
    if(page.image) root.style.width=zoom+"%";
    else root.style.fontSize=zoom/100*1.15+"rem";
  };
  const marks=data.marks.filter(m=>m.source===item.id);
  const bar=group(previous,jump,node("span","of "+page.count),next,btn("−",()=>changeZoom(-20)),btn("+",()=>changeZoom(20)),
    btn("Find",()=>find()),btn("Marks · "+marks.length,()=>panel("Saved passages",
      ...marks.flatMap(m=>m.parts.map(p=>btn(purposeNames()[m.purpose||0]+" · "+atPage(item,p)+" · "+(m.quote||m.locator),()=>go("Read",item.id,m.id,p.page),"entry"))))));
  jump.className="study-page-number";
  if (page.outline?.length) bar.append(btn("Contents",()=>panel("Contents",
    ...page.outline.map(([name,n])=>btn(name,()=>nav(n),"entry")))));
  const actions=group();
  main.append(bar,node("small",[page.label,carry.length?"Continuing selection":"Select words or keep a bookmark"].filter(Boolean).join(" · ")), actions, area);
  if(page.image) layer(root,page);
  else {
    root.textContent=page.text;
    area.before(node("small","Extracted text · check figures, layout and pagination in the original."));
  }

  function find() {
    const q=field("Words on this page","","search");
    const result=node("p");
    panel("Find",q,result,btn("Search whole document",()=>searchLibrary([item],q.lastChild.value)));
    q.lastChild.oninput=()=>{
      const text=q.lastChild.value.toLowerCase();
      const elements=page.image?[...root.querySelectorAll("span")]:[root];
      const matches=elements.filter(el=>text && el.textContent.toLowerCase().includes(text));
      elements.forEach(el=>el.classList.toggle("match",matches.includes(el)));
      result.textContent=matches.length?"Match on this page":"No matches on this page";
      matches[0]?.scrollIntoView({block:"center"});
    };
    q.lastChild.focus();
  }
  function showActions() {
    actions.replaceChildren(btn(selection?"Keep passage":"Bookmark",()=>keep(selection||part),"primary"));
    if (page.image) actions.append(btn("Mark region",()=>drawRegion(root,part,p=>keep(p))));
    if (selection && !next.disabled) actions.append(btn("Continue on next page",()=>go("Read",item.id,null,index+1,[...carry,selection])));
    if (selection && ui.explain && !data.settings.noAI) actions.append(btn("Explain",()=>ui.explain(item,selection,page.text)));
    if (ui.moreReading) ui.moreReading(actions,item,selection);
  }
  function select() {
    const picked=capture(root,part);
    if (picked) {selection=picked;showActions();}
  }
  root.onpointerup=()=>setTimeout(select);
  root.onkeyup=select;
  showActions();
  function keep(p) {
    const parts=[...carry,p];
    const locator=field("Printed page, section or figure",parts.map(f=>atPage(item,f)).join(" – "));
    const transcribe=field("Transcription · check against the image","","area");
    let purpose=0;
    const purposeField=choice("Purpose",purposeNames().map((t,i)=>[i,t]),0,v=>{purpose=+v;});
    const quote=parts.map(f=>f.text.trim()).join(" ").trim();
    const note=field("My interpretation","","area");
    const save=btn("Save passage",()=>{
      const mark={id:id(),source:item.id,hash:item.hash,parts,quote,
        locator:locator.lastChild.value,purpose,transcription:transcribe.lastChild.value,note:note.lastChild.value};
      data.marks.push(mark);
      mark.ref="passage-"+mark.id.slice(0,12);
      changed();
      go("Read",item.id,mark.id);
    },"primary");
    panel("Keep evidence",node("blockquote",quote||"Page or region"),locator,purposeField,
      ...(p.region?[transcribe,btn("Read with local OCR",()=>ocr(root.querySelector("img"),p.rects[0],transcribe.lastChild))]:[]),note,save);
  }
  let first;
  for(const mark of marks) {
    for(const piece of mark.parts.filter(p=>p.page===index)) {
      if(mark.hash!==item.hash)continue;
      if(page.image) {
        for (const rect of piece.rects) {
          const highlight=box(root,rect,pigments[mark.purpose]);
          if(mark===saved)first ||= highlight;
        }
      } else if (mark===saved && piece.text) {
        const start=piece.start;
        if(page.text.slice(start,start+piece.text.length)===piece.text){
          first=node("mark",piece.text);
          root.replaceChildren(page.text.slice(0,start),first,page.text.slice(start+piece.text.length));
        } else status("The extracted text changed. Check the original location.",true);
      }
    }
  }
  if(!saved)requestAnimationFrame(()=>{
    try{area.scrollTop=Number(sessionStorage.getItem(scrollKey)||0);}catch{}
  });
  if(saved) {
    if (ui.evidence) ui.evidence(item,saved);
    else panel(saved.locator,node("blockquote",saved.quote||saved.transcription),node("p",saved.note));
    requestAnimationFrame(()=>first?.scrollIntoView({block:"center",inline:"center"}));
  }
}
