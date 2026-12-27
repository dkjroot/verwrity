import {reportFrame} from "./writing-report.js";
import {projectRecording, projectTimeline, selectionTimeline} from "./writing-log.js";

function node(tag,text="",cls="") {
  const element=document.createElement(tag);
  element.textContent=text;
  element.className=cls;
  return element;
}
function row(...items) {
  const group=node("div","","wh-row");
  group.append(...items);
  return group;
}
function button(label,action,cls="") {
  const b=node("button",label,cls);
  b.type="button";
  b.onclick=action;
  return b;
}
function check(label,action) {
  const wrapper=node("label"), input=node("input");
  input.type="checkbox";
  input.onchange=()=>action(input.checked);
  wrapper.append(input,label);
  return wrapper;
}

const projectButton=document.querySelector("[data-project-recording]");
const projectName=()=>document.querySelector(".project-name").textContent.trim();
if (projectButton) projectButton.onclick=()=>{
  projectButton.closest("details").open=false;
  projectOptions();
};

async function projectOptions(afterSave) {
  const project=projectButton.dataset.projectRecording;
  const dialog=node("dialog","","writing-history");
  dialog.setAttribute("aria-label","Project recording");
  const close=button("Close",()=>dialog.close());
  const body=node("div","","wh-body");
  const notice=node("p","Loading recording settings…","wh-notice");
  notice.setAttribute("role","status");
  dialog.append(row(node("h2","Project recording"),close),body,notice);
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  try {
    const enabled=await projectRecording(project);
    if (!dialog.open) return;
    notice.textContent="";
    const option=check("Record writing history across this project",()=>{save.disabled=option.firstChild.checked===enabled;});
    option.firstChild.checked=enabled;
    const save=button("Save setting",async()=>{
      option.firstChild.disabled=close.disabled=save.disabled=true;
      dialog.oncancel=e=>e.preventDefault();
      try {
        await projectRecording(project,option.firstChild.checked);
        dialog.close();
        afterSave?.();
      } catch (e) {
        notice.textContent=e.message;
        option.firstChild.disabled=close.disabled=save.disabled=false;
        dialog.oncancel=null;
      }
    },"wh-main");
    save.disabled=true;
    body.append(node("h3",document.querySelector(".project-name").textContent),option,
      node("p","Record the current draft and start automatically as you open or create scenes and essays. This keeps the words you delete, edit times and detected clipboard actions. Saves to the source library, annotations, arguments and planning boards record a time and category only."),
      node("p","If you pause a recording or delete its history, that document stays excluded. Switching this off pauses automatic recordings and leaves individually started recordings alone."),
      node("p","History stays in your local project library. Anyone with access to it can read earlier drafts. Only a private backup includes the recording.","wh-muted"),row(save));
    if (!afterSave) body.append(button("View project history",()=>{dialog.close();openHistory({});}));
  } catch (e) {notice.textContent=e.message;}
}

export function historyButton(options) {
  const {log,indicator}=options;
  const b=button("Writing history",()=>openHistory(options));
  const detach=log.listen(()=>{
    const suffix=log.error?"Save error":log.active?"Recording":log.exists?"Paused":"";
    b.textContent=indicator||!suffix?"Writing history":"Writing history · "+suffix;
    b.classList.toggle("wh-on",log.active);
    if (indicator) {
      indicator.hidden=!suffix;
      indicator.textContent="History · "+suffix;
      indicator.onclick=b.onclick;
    }
  });
  options.leave?.add(detach);
  return b;
}

async function openHistory(options) {
  const {log,read,title,essay,selection,replace}=options;
  if (options.blocked?.()) return window.verwrityDialog.alert("Return to the current editable draft first.");
  const dialog=node("dialog","","writing-history");
  dialog.setAttribute("aria-label","Writing history");
  const close=button("Close",()=>dialog.close());
  const header=row(node("h2","Writing history"),close);
  const body=node("div","","wh-body");
  const notice=node("p","","wh-notice");
  notice.setAttribute("role","status");
  dialog.append(header,notice,body);
  document.body.append(dialog);
  dialog.showModal();
  let timer, history, stage, snapshot, whole, passage, mode;
  const approved=new Map();
  const target=selection?.();
  function stop(){clearInterval(timer);timer=null;}
  dialog.onclose=()=>{stop();dialog.remove();};
  function reset(){
    stop();
    body.replaceChildren();
    notice.textContent="";
  }
  function showError(e){
    notice.textContent=e.message || "History is unavailable. You can still save the draft.";
  }
  async function refresh(action) {
    reset();
    try {
      if (action) await action();
      whole=await log.read();
      if (!dialog.open) return;
      snapshot=read();
      passage=null;
      if (target?.quote && whole.text===snapshot && log.exists) {
        const start=essay?target.start:Array.from(snapshot).slice(0,target.start).join("").length;
        if (snapshot.slice(start,start+target.quote.length)===target.quote)
          passage=selectionTimeline(whole,start,start+target.quote.length);
      }
      choose("Document",whole);
    } catch(e){
      showError(e);
      body.append(button("Retry",()=>refresh()));
    }
  }
  function choose(view,data) {
    mode=view;
    history=data;
    approved.clear();
    stage=history.events.length-1;
    home();
  }
  async function overview(eraseActivity) {
    reset();
    notice.textContent="Loading project history…";
    try {
      for (const save of [window.verwritySaveActiveScene,window.verwritySaveStudy,
                          window.verwritySavePlans,window.verwritySaveHistory]) {
        if (await save?.()===false) throw Error("Save pending changes before viewing project history.");
      }
      const res=await fetch("/writing-history/overview",{
        method:eraseActivity?"POST":"GET",cache:"no-store",
        headers:{"X-Verwrity-Project-Id":projectButton.dataset.projectRecording,"Content-Type":"application/json"},
        body:eraseActivity?JSON.stringify({eraseActivity}):undefined
      });
      const data=await res.json();
      if (!res.ok) throw Error(data.error||"Could not read project history.");
      if (dialog.open) choose("Project",projectTimeline(data));
    } catch(e) {
      showError(e);
      body.append(button("Retry",()=>overview()));
      if (log) body.append(button("Document",()=>refresh()));
    }
  }
  function home(){
    reset();
    const scope=essay?"essay":"scene";
    const tabs=row();
    for (const [name,action] of [
      ["Selection",()=>choose("Selection",passage)],
      ["Document",()=>choose("Document",whole)],
      ["Project",()=>overview()]
    ]) {
      if ((name==="Selection"&&!passage)||(name==="Document"&&!whole)) continue;
      const tab=button(name,action,mode===name?"wh-main":"");
      tab.setAttribute("aria-pressed",String(mode===name));
      tabs.append(tab);
    }
    body.append(tabs);
    if (mode==="Project") {
      const {docs,activity,enabled,token}=history;
      body.append(node("h3",projectName()),
        node("p","This includes current scenes and essays. Project recording is "+(enabled?"on":"off")+". Individual recordings can run independently."),
        button("Project recording",()=>projectOptions(()=>log?refresh():overview())));
      const list=node("details");
      const recorded=docs.filter(d=>d.log.events.length);
      list.append(node("summary",recorded.length+" of "+docs.length+" documents recorded · View coverage"));
      for (const d of docs) {
        const state=!d.log.events.length?"No recording":!d.active?"Paused":d.matched?"Current":"Draft differs";
        const label=d.alias+" · "+d.title+" · "+state;
        if (d.log.events.length) list.append(button(label,()=>{stage=d.positions.at(-1);replay(true);},"wh-entry"));
        else list.append(node("p",label,"wh-muted"));
      }
      body.append(list,node("p","Reports and presentations use document numbers. Only recordings matching an active, saved draft can contribute final wording or heatmaps.","wh-muted"));
      if (activity.length) {
        body.append(node("p",[...history.counts].map(([kind,n])=>kind+" × "+n).join(" · ")),
          button("Delete research and planning activity",()=>{
            reset();
            body.append(node("p","Delete all saved research and planning times? Your documents, their recordings, sources, boards and previous backups will stay as they are."),
              row(button("Cancel",home),button("Delete permanently",()=>overview(token))));
          }));
      }
      if (!history.events.length) {
        body.append(node("p","No activity has been recorded yet. Turn on project recording or record an individual document to begin."));
        return;
      }
    } else if (mode==="Selection") {
      body.append(node("h3",title()+" · Selected passage"),
        node("p","Only changes traceable to this selection are included. The trace stops at a recording gap or a replacement that crosses its edges. Use Document to see earlier drafts and surrounding text."));
    } else {

      body.append(node("h3",title()),node("p","Recording saves the wording of this "+scope+", including text you later delete. It also records edit times and detected clipboard actions."+(essay?" It counts Tutor reviews of your draft.":"")));
      body.append(node("p","History is saved on disk alongside your project. Anyone with access to this library can read it. Use File → Private backup to include it in a ZIP. Ordinary exports leave it out.","wh-muted"));
      if (log.automatic) body.append(node("p",log.active?"Recording automatically for this project.":"Automatic recording is off for this project.","wh-muted"));
      const controls=row(button(!log.exists?"Start recording":log.active?"Pause recording":"Resume recording",
        ()=>refresh(async()=>{
          if (essay && !log.active && !await window.verwritySaveStudy())
            throw new Error("Save the assignment before recording its history.");
          await log.toggle();
        }),"wh-main"));
      controls.append(button("Project recording",()=>projectOptions(()=>refresh())));
      body.append(controls);
      if (!log.exists) return;
      const remove=button("Delete history",()=>{
        reset();
        body.append(node("p","Delete this "+scope+"’s writing history from disk? Your current draft, saved versions and earlier backup files will stay as they are."),
          row(button("Cancel",home),button("Delete permanently",()=>refresh(()=>log.erase()))));
      });
      controls.append(remove);
      if (target?.quote && !passage) body.append(node("p","The selection doesn't match the last recorded draft.","wh-muted"));
    }
    const {events,totals}=history;
    body.append(node("p",totals.edits.toLocaleString()+" text changes · "+totals.sessions+" sessions · "+totals.gaps+" gaps · "+(mode==="Project"?"Project":log.active?"Recording":"Paused"),"wh-muted"));
    const current=mode==="Project" || (log.active && snapshot===whole.text);
    if (mode!=="Project" && !log.active) body.append(node("p","The certificate stops at the last recorded stage. Resume recording to include the current draft as a new starting point and enable the heatmap."));
    body.append(row(button("Explore private history",()=>replay(true),"wh-main")),
      node("h3","Show your work"),
      button("1 · Writing process certificate",()=>report(1),"wh-entry"),
      node("p","Print the title, dates, activity totals and recording coverage. No passage text is included.","wh-muted"));
    const heat=button("2 · Final edit report",()=>report(2),"wh-entry");
    heat.disabled=!current;
    body.append(heat,node("p","Print session details and a paragraph heatmap with the certificate. Including the current wording is optional.","wh-muted"),
      button("3 · Present on this laptop",()=>{stage=0;replay(false);},"wh-entry"),
      node("p","Only stages you approve in private history show wording. All other stages are masked. Closing this window clears your approvals.","wh-muted"));
    if (mode!=="Project" && events.length===1) body.append(node("p","You have a starting draft. As you write, your edits will appear here."));
  }
  function report(level) {
    reset();
    let frame;
    function preview(showText=false) {
      const next=reportFrame(history,{level,showText,essay,mode,active:log?.active,title:mode==="Project"?projectName():title()});
      if (frame) frame.replaceWith(next);
      else body.append(next);
      frame=next;
    }
    const actions=row(button("Back",home),button("Print / Save PDF",()=>frame.contentWindow.print(),"wh-main"));
    if (level===2 && (!history.docs || history.docs.some(d=>d.matched))) actions.append(check("Include current draft wording",preview));
    body.append(actions,node("p","Check the title and preview before sharing. Switch off browser headers and footers when printing.","wh-muted"));
    preview();
  }
  function replay(privateView) {
    reset();
    const {events,at}=history, last=events.length-1;
    const heading=node("h3",privateView?"Private history":"Writing process replay");
    const exit=button(privateView?"Back":"End presentation",privateView?home:()=>dialog.close());
    body.append(row(heading,exit));
    const stamp=node("p"), slider=node("input"), description=node("p","","wh-muted");
    slider.type="range";slider.min=0;slider.max=last;slider.step=1;
    slider.setAttribute("aria-label","Recorded stage");
    const draft=node("textarea");
    draft.readOnly=true;
    draft.spellcheck=false;
    draft.setAttribute("aria-label","Recorded wording");
    const mask=node("div","","wh-mask");
    const pause=()=>{stop();play.textContent="Play";};
    const prev=button("Previous",()=>seek(stage-1));
    const next=button("Next",()=>seek(stage+1));
    const speed=node("select");
    speed.setAttribute("aria-label","Playback speed");
    for (const n of [1,5,25,100]) speed.add(new Option(n+" edits/s",n));
    speed.value="5";
    const play=button("Play",()=>{
      if (timer) return pause();
      if (stage===last) seek(0);
      play.textContent="Pause";
      const rate=Number(speed.value);
      timer=setInterval(()=>{
        stage=Math.min(last,stage+Math.max(1,rate/25));
        draw();
        if (stage===last) pause();
      },1000/Math.min(25,rate));
    },"wh-main");
    speed.onchange=pause;
    slider.oninput=()=>seek(Number(slider.value));
    const approval=check("Show this entire stage during presentation",on=>{
      pause();
      if (on) approved.set(stage,[]); else approved.delete(stage);
      draw();
    });
    const redact=button("Show stage with selection hidden",()=>{
      pause();
      const {selectionStart:start,selectionEnd:end}=draft;
      if (start===end) {
        notice.textContent="Select the words to hide in this stage first.";
        return;
      }
      notice.textContent="";
      const ranges=approved.get(stage)||[];
      ranges.push({start,end});
      approved.set(stage,ranges.sort((a,b)=>a.start-b.start));
      draw();
    });
    const withhold=button("Withhold this stage",()=>{pause();approved.delete(stage);draw();});
    const projection=node("p","","wh-projection");
    function maskedText(text,ranges) {
      let result="",offset=0;
      for (const {start,end} of ranges) {
        if (end<=offset) continue;
        result+=text.slice(offset,Math.max(offset,start))+"[redacted]";
        offset=end;
      }
      return result+text.slice(offset);
    }
    const present=button("Present",()=>{stage=0;replay(false);});
    function seek(i){pause();stage=i;draw();}
    function draw(){
      const e=events[stage],text=at(stage);
      slider.value=stage;
      prev.disabled=stage===0;
      next.disabled=stage===last;
      play.disabled=last===0;
      stamp.textContent="Stage "+(stage+1)+" of "+events.length+" · "+new Date(e.time).toLocaleString();
      if (e.doc) stamp.textContent+=" · "+e.doc.alias+(privateView?" · "+e.doc.title:"");
      const visible=privateView||approved.has(stage);
      description.textContent=e.kind+("start" in e&&visible?" · "+Array.from(e.added).length+" added · "+Array.from(e.removed).length+" removed":"");
      draft.hidden=!visible||!!e.activity;
      mask.hidden=visible||!!e.activity;
      const ranges=approved.get(stage);
      const shared=ranges?maskedText(text,ranges):"";
      draft.value=privateView?text:shared;
      mask.replaceChildren();
      if (!visible) {
        mask.append(node("p","Wording withheld · approximate length"));
        for (const line of text.split("\n")) {
          const bar=node("div");
          bar.style.width=Math.min(100,Math.ceil(Array.from(line).length/10)*10)+"%";
          mask.append(bar);
        }
      } else {
        const pos=e.start??0;
        draft.setSelectionRange(pos,pos+(e.added?.length||0));
        scrollToOffset(pos);
      }
      projection.hidden=!ranges?.length;
      projection.textContent=ranges?.length?"Presentation preview · "+shared:"";
      redact.hidden=!!e.activity;
      approval.hidden=!!ranges?.length||!!e.activity;
      approval.firstChild.checked=ranges?.length===0;
      withhold.hidden=!ranges?.length;
      present.textContent="Present · "+approved.size+" readable stages";
    }
    function scrollToOffset(pos){
      // Approximate location for wrapped text without disturbing keyboard focus.
      draft.scrollTop=Math.max(0,draft.scrollHeight*pos/Math.max(1,draft.value.length)-draft.clientHeight/2);
    }
    body.append(stamp,slider,row(prev,play,next,speed),description,draft,mask);
    if (privateView) {
      const query=node("input");
      query.type="search";
      query.placeholder="Find earlier wording";
      query.setAttribute("aria-label",query.placeholder);
      const find=button("Find earlier",()=>{
        pause();
        if (!query.value) return query.focus();
        const match=history.find(query.value,stage);
        if (!match) {notice.textContent="No earlier match. Search is case-sensitive.";return;}
        notice.textContent="";
        seek(match.i);
        draft.focus();
        draft.setSelectionRange(match.start,match.start+query.value.length);
        scrollToOffset(match.start);
      });
      query.onkeydown=e=>{if(e.key==="Enter")find.click();};
      body.append(row(query,find));
      if (mode!=="Project" && target?.quote) {
        if (mode==="Document" && history.text===snapshot) {
          // The manuscript API counts code points, the log counts UTF-16 units.
          const start=essay?target.start:Array.from(snapshot).slice(0,target.start).join("").length;
          const matches=history.earlier(start,start+target.quote.length);
          if (matches.length) {
            const earlier=button("Earlier change to selection",()=>{
              const match=matches.find(m=>m.i<stage);
              if (!match) {notice.textContent="No earlier changes found for this selection.";return;}
              notice.textContent="Check the highlighted wording. A single edit may have changed more than one passage.";
              seek(match.i);
              draft.focus();
              draft.setSelectionRange(match.start,match.end);
              scrollToOffset(match.start);
            });
            body.append(earlier);
          }
        }
        body.append(node("p","Select earlier wording above to replace “"+target.quote.slice(0,80)+(target.quote.length>80?"…":"")+"” in the current draft."),
          button("Replace selected passage",async()=>{
            pause();
            const value=draft.value.slice(draft.selectionStart,draft.selectionEnd);
            if (!value || (!essay && value.includes("\n"))) {
              notice.textContent="Select some earlier wording first. For a multi-line scene passage, copy and paste it manually.";
              return;
            }
            if (!await window.verwrityDialog.confirm("Replace the selected passage in the current draft with this wording?\n\n"+value,{acceptLabel:"Replace passage"})) return;
            if (read()!==snapshot || options.blocked?.()) {notice.textContent="The draft changed. Close history and select the passage again.";return;}
            dialog.close();
            if (!replace(target,value)) window.verwrityDialog.alert("Could not replace the selection. Copy the wording from private history instead.");
          }));
      } else body.append(node("p","Copy any earlier wording here, or select text in your current draft before opening history to replace just that passage.","wh-muted"));
      body.append(node("h3","Presentation settings"),row(approval,withhold,redact),projection,
        node("p","Each approval applies to this stage only. Check the whole stage, including any copies of the same wording. All other stages stay masked unless you approve them separately.","wh-muted"),present);
    }
    draw();
  }
  if (log) await refresh(); else await overview();
}
