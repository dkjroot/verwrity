import { ui, side, leave, panel, group, field, btn, node, status, choice, id, run } from "./study-ui.js";
import { api, data, changed, details, byId, flush } from "./study-data.js";

export async function askTutor(mode, question, material, host, signal) {
  if (data.settings.noAI) throw new Error("Tutor switched off in Today.");
  if (!await flush()) return;
  const model = await api("/tutor");
  if (!model.model) throw new Error("Choose a language model in Settings → AI Models.");
  if (!host.isConnected) return;
  if (model.remote) {
    const consent=await window.verwrityDialog.confirm(
      "Send this material and your question to "+model.endpoint+" using "+model.model+"? This may cost credit.\n\n"+mode+"\n"+question+"\n\n"+material,
      {title:"Send outside this computer?", acceptLabel:"Send this once"});
    if(!consent || !host.isConnected)return;
  }
  const controller=new AbortController();
  if(signal?.aborted)return;
  signal?.addEventListener("abort",()=>controller.abort(),{once:true});
  leave.add(()=>controller.abort());
  const stop=btn("Stop waiting",()=>controller.abort());
  host.replaceChildren(node("p","Thinking · "+model.model),stop);
  try {
    const response = await api("/tutor",{...model,consent:model.remote,mode,question,material},controller.signal);
    if(!host.isConnected || controller.signal.aborted)return;
    return {...response,model:model.model,mode};
  } catch(e) {
    host.textContent=controller.signal.aborted?"Stopped waiting.":e.message;
  }
}

export function answerView(result) {
  const view=node("div");
  view.append(node("small","Tutor · "+result.model),node("p",result.answer,"prose"));
  if(result.quote)view.append(node("small","Words matched in supplied material"),node("blockquote",result.quote));
  else view.append(node("small","No matching quotation. Check this explanation yourself."));
  if(result.example)view.append(node("h3","Illustration"),node("p",result.example));
  if(result.check)view.append(node("h3","Try this"),node("p",result.check));
  return view;
}

function diagram(steps,title,update) {
  const wrap=node("div"), chart=node("ol","","study-steps");
  chart.setAttribute("aria-label","Steps in order");
  const input=field("One step per line",steps.join("\n"),"area",draw);
  const values=()=>input.lastChild.value.split("\n").map(t=>t.trim()).filter(Boolean);
  const create=btn("Make editable mind map",()=>window.verwrityPlanFromSteps(title,values()));
  function draw() {
    chart.replaceChildren(...values().map(t=>node("li",t)));
    create.disabled=values().length<2;
    update?.(values());
  }
  draw();
  wrap.append(chart,details("Edit diagram",input),create);
  return wrap;
}

export function explain(item,part,pageText,existing) {
  let mark=existing;
  const quote = mark?.quote || part.text.trim() || mark?.transcription;
  const question=field("My question",mark?.question||"","area");
  const modes=["Plain language","Assumed knowledge","Worked example","Analogy and its limits","Draw the steps","Source only","Check my understanding"];
  let mode=modes[0],context=quote||"",previous="";
  const result=node("div");
  const scope=node("small","Selected passage only");
  const contextBox=field("Material to share",context,"area",v=>{context=v;});
  const addContext=details("Choose context",contextBox);
  if(pageText)addContext.append(btn("Include this page",()=>{
    context=contextBox.lastChild.value=pageText;
    scope.textContent="Current page";
  }));
  for(const m of data.marks.filter(m=>m.quote&&m!==existing)) {
    addContext.append(btn("Add · "+byId(data.sources,m.source).title+" · "+m.locator,()=>{
      context+="\n\n"+m.quote;
      contextBox.lastChild.value=context;
      scope.textContent="Selected extracts";
    },"entry"));
  }
  function save(reply) {
    if(!mark) {
      mark={id:id(),source:item.id,hash:item.hash,parts:[part],purpose:4,locator:part.label||"Page "+(part.page+1),quote};
      data.marks.push(mark);
    }
    (mark.tutor ||= []).push(reply);
    changed();
    ui.evidence(item,mark);
  }
  let busy=false;
  async function ask() {
    if(busy)return;
    busy=true;
    try {
      const q=question.lastChild.value;
      const request=q+(previous?"\nEarlier explanation (unverified)\n"+previous.slice(0,2500):"");
      const sent={mode,context};
      const reply=await askTutor(sent.mode,request,sent.context,result);
      if(!reply)return;
      previous=reply.answer;
      const keep={...reply,question:q,material:sent.context};
      result.replaceChildren(answerView(reply));
      if(reply.steps.length)result.append(diagram(reply.steps,"Tutor · "+item.title,steps=>keep.steps=steps));
      result.append(group(btn("Keep with notes",()=>save(keep)),btn("Another way",()=>{
        mode=modes[(modes.indexOf(mode)+1)%modes.length];
        style.lastChild.value=mode;
        return ask();
      })));
      result.scrollIntoView({block:"nearest"});
    } finally {busy=false;}
  }
  const style=choice("Explain with",modes,mode,v=>{mode=v;});
  panel("Tutor",node("blockquote",quote||"Add a transcription first."),scope,addContext,style,question,
    group(btn("Ask tutor",ask,"primary"),btn("Draw my own",()=>result.replaceChildren(diagram([],item.title)))),result);
  run(async()=>{
    const setting=await api("/tutor");
    if(scope.isConnected)scope.before(node("small",setting.model?(setting.remote?"Remote · ":"Local · ")+setting.model:"No model selected"));
  });
}
