import {main,ui,id,btn,node,heading,group,jumps,panel,field,choice,closeSide,go,leave,run,status} from "./study-ui.js";
import {data,changed,byId,details} from "./study-data.js";
import {revisionTools,cardForm} from "./study-recall.js";
import {askTutor,answerView} from "./study-tutor.js";
import {searchEvidence,reference,visit} from "./study-write.js";

const open=fn=>go("Revise",fn);
function setup(){
  const minutes=field("Minutes · zero for untimed","0","number");
  const start=source=>open(()=>attempt(source,Math.max(0,Number(minutes.lastChild.value))));
  const maps=window.verwrityBoards.list().filter(p=>p.items.some(c=>c.position));
  const topic=field("Topic"),notes=field("Reference notes","","area");
  panel("Blank sheet",minutes,topic,notes,btn("Start from memory",()=>start({title:topic.lastChild.value||"Recall",text:notes.lastChild.value})),
    btn("Use a passage",()=>searchEvidence("Reference",m=>start({title:"Recall the passage",key:reference(m),text:m.quote||m.transcription||m.notes}))),
    ...maps.map(map=>details(map.title,btn("Blank map",()=>start({map})),btn("Fill gaps",()=>start({map,gaps:true})))));
}
function lines(map){
  const title=id=>byId(map.items,id).title;
  const used=new Set(map.links.flatMap(l=>[l.source,l.target]));
  return [...map.links.map(l=>[title(l.source),l.label,title(l.target)].join(" → ")),
    ...map.items.filter(i=>i.position&&!used.has(i.id)).map(i=>i.title)];
}
function diagram(text){
  const box=node("div");
  for(const line of text.split("\n")){
    const row=group();
    for(const part of line.split(/→|->/)){
      if(row.childElementCount)row.append(" → ");
      row.append(node("span",part.trim(),"study-concept"));
    }
    box.append(row);
  }
  return box;
}
function attempt(source,minutes){
  const start=Date.now(), end=start+minutes*60000;
  const clock=node("span");
  const prompt=source.map?"Rebuild the map":"Write what you remember";
  const text=source.map?lines(source.map).join("\n"):source.text||"";
  const view=node("div");
  const input=field(prompt,source.gaps?text.split("\n").map(l=>l.split(" → ").map((v,i)=>i===0?"…":v).join(" → ")).join("\n"):"","area",show);
  function show(){if(source.map)view.replaceChildren(diagram(input.lastChild.value));}
  show();
  let timer,done=false;
  function freeze(){
    if(done)return;
    done=true;clearInterval(timer);
    const a={id:id(),title:source.title||source.map.title,kind:source.map?"Map":"Blank sheet",key:source.key,
      reference:text,response:input.lastChild.value,time:new Date(start).toISOString(),seconds:Math.floor((Date.now()-start)/1000)};
    data.attempts.push(a);changed();compare(a);
  }
  function tick(){
    const left=Math.ceil((end-Date.now())/1000);
    if(left<=0)freeze();else clock.textContent=left+" s";
  }
  main.append(heading(source.title||source.map.title,clock),node("p",source.map?"One connection per line · idea → relationship → idea. You can use ->.":""),input,view,btn("Freeze and compare",freeze,"primary"));
  if(minutes){timer=setInterval(tick,300);leave.add(()=>clearInterval(timer));tick();}
}
function compare(a){
  const map=a.kind==="Map";
  const result=node("div");
  function diff(){
    const canonical=s=>s.toLowerCase().replace(/->/g,"→").trim().replace(/\s*→\s*/g,"→");
    const names=new Map((a.aliases||"").split("\n").map(l=>l.split("=").map(canonical)));
    const parse=s=>s.split("\n").map(l=>canonical(l).split("→").map(p=>names.get(p)||p).join("→"));
    const expected=parse(a.reference),actual=parse(a.response);
    result.replaceChildren(node("small","Suggestions to review · different structures can be valid."));
    for(const l of expected)if(!actual.includes(l))result.append(node("p",(actual.includes(l.split("→").reverse().join("→"))?"Reversed · ":"Missing · ")+l));
    for(const l of actual)if(l&&!expected.includes(l))result.append(node("p","Extra · "+l));
  }
  main.replaceChildren(heading("Compare · "+a.title),node("h3","Your attempt"),map?diagram(a.response):node("p",a.response,"prose"),
    node("h3","Reference"),map?diagram(a.reference):node("p",a.reference,"prose"));
  if(map){diff();main.append(field("Equivalent names · alias = original",a.aliases,"area",v=>{a.aliases=v;changed();diff();}),result);}
  if(a.key)main.append(btn("Check original",()=>visit(a.key,()=>open(()=>compare(a)))));
  main.append(field("My corrections or disagreements",a.correction,"area",v=>{a.correction=v;changed();}),
    group(btn("Make a card",()=>cardForm({key:a.key,title:a.title,answer:a.correction||a.reference})),btn("Done",()=>go("Revise"))));
}
export function talk(prefill=""){
  let role="Patient guide",frequency="On request",turn=0;
  const text=field("My explanation",prefill,"area"),source=field("Source or notes","","area"),out=node("div");
  const transcript=text.lastChild;
  const voices=["Patient guide","Socratic","Sceptic","Curious beginner","Examiner","Viva"];
  let controller, recorder, stream, audio, url, holding=false, reply;
  function release(){
    holding=false;
    if(recorder?.state==="recording")recorder.stop();
    stream?.getTracks().forEach(t=>t.stop());
    speak.textContent="Hold to talk";
  }
  function stop(){
    controller?.abort();release();
    audio?.pause();
    if(url)URL.revokeObjectURL(url);
    url=null;
  }
  function job(){
    stop();
    controller=new AbortController();
    return controller.signal;
  }
  async function voice(endpoint,body,type,signal){
    const response=await fetch("/ai/"+endpoint,{method:"POST",body,signal,headers:{"X-Verwrity-Local-Only":"1","Content-Type":type}});
    if(!response.ok)throw Error((await response.json()).error);
    return response;
  }
  async function listen(){
    const signal=job();
    const response=await voice("read-answer",JSON.stringify({text:reply?.answer||transcript.value}),"application/json",signal);
    const blob=await response.blob();
    if(signal.aborted)return;
    url=URL.createObjectURL(blob);
    audio=new Audio(url);await audio.play();
  }
  async function record(){
    const signal=job();
    holding=true;
    const mic=await navigator.mediaDevices.getUserMedia({audio:true});
    if(signal.aborted||!holding){mic.getTracks().forEach(t=>t.stop());return;}
    stream=mic;
    try{
      recorder=new MediaRecorder(stream);
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.onstop=()=>run(async()=>{
        if(signal.aborted||!chunks.length)return;
        const blob=new Blob(chunks,{type:chunks[0].type});
        const response=await voice("transcribe",blob,blob.type,signal);
        const value=(await response.json()).text;
        if(signal.aborted)return;
        transcript.value+=(transcript.value?"\n":"")+value;
        transcript.focus();
        status("Check the transcript before asking.");
      });
      recorder.start();speak.textContent="Recording · release to stop";
    }catch(e){release();throw e;}
  }
  const speak=btn("Hold to talk",()=>{});
  speak.onpointerdown=e=>{speak.setPointerCapture(e.pointerId);run(record);};
  speak.onlostpointercapture=release;
  speak.onkeydown=e=>{if(e.key===" "&&!e.repeat){e.preventDefault();run(record);}};
  speak.onkeyup=release;speak.onblur=release;
  leave.add(stop);
  window.addEventListener("blur",stop);
  leave.add(()=>window.removeEventListener("blur",stop));
  async function ask(hint){
    const signal=job();
    const material=source.lastChild.value||"No supporting passage supplied. Ask for evidence.";
    const question=transcript.value;
    const r=await askTutor("Teach-back · "+role+" · "+frequency,(hint?"Offer one hint. ":"Ask one question. ")+question,material,out,signal);
    if(!r||signal.aborted)return;
    reply=r;out.replaceChildren(answerView(r));
  }
  function turnEnd(){
    turn++;
    if(frequency==="Each turn"||frequency==="Every third turn"&&turn%3===0)return ask(false);
    status("Continue when ready.");
  }
  main.append(heading("Talk it through",btn("Hold on · stop",()=>{stop();out.textContent="Paused";})),
    group(choice("Tutor role",voices,role,v=>role=v),choice("Questions",["On request","Each turn","Every third turn"],frequency,v=>frequency=v)),
    source,text,group(speak,btn("Listen / replay",listen),btn("End turn",turnEnd),btn("Question",()=>ask(false)),btn("Hint",()=>ask(true))),
    node("small","Local speech only. Edit the transcript before sending. You can type the whole exercise."),out,
    btn("Keep practice",()=>{
      data.attempts.push({id:id(),kind:"Teach-back",title:role,response:transcript.value,reference:source.lastChild.value,reply,time:new Date().toISOString()});
      changed();go("Revise");
    }));
}
revisionTools.push(()=>btn("Blank sheet",setup),()=>btn("Talk it through",()=>open(()=>talk())),()=>btn("Past practice",()=>{
  panel("Past practice",...data.attempts.filter(a=>a.kind).reverse().map(a=>btn(a.time.slice(0,10)+" · "+a.title,()=>open(()=>compare(a)),"entry")));
}));
