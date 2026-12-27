// Offsets are UTF-16, like a textarea. Never split an emoji between two edits.
const boundary = (s, i) => i > 0 && /[\uDC00-\uDFFF]/.test(s[i]) && /[\uD800-\uDBFF]/.test(s[i-1]);

export function change(before, after, kind, caret) {
  let start = 0, a = before.length, b = after.length;
  // At repeated text, favour the actual insertion point when available.
  const limit = Math.min(a, b, caret ?? b);
  while (start < limit && before[start] === after[start]) start++;
  if (boundary(before,start) || boundary(after,start)) start--;
  while (a > start && b > start && before[a-1] === after[b-1]) { a--; b--; }
  if (boundary(before,a) || boundary(after,b)) { a++; b++; }
  return {kind, start, removed:before.slice(start,a), added:after.slice(start,b)};
}

function apply(text, event) {
  if ("base" in event) return event.base;
  if (!("start" in event)) return text;
  const {start, removed, added} = event;
  if (start > text.length || text.slice(start,start + removed.length) !== removed)
    throw new Error("The saved edits don't match the draft history.");
  return text.slice(0,start) + added + text.slice(start + removed.length);
}

// Heat counts recorded changes touching each non-wrapping line. Splits inherit
// their parent's history. A join keeps the higher count, not the sum.
function updateHeat(lines, event) {
  let i = 0, offset = event.start;
  while (offset > lines[i].length) offset -= lines[i++].length + 1;
  let end = i, last = offset + event.removed.length;
  while (last > lines[end].length) last -= lines[end++].length + 1;
  let heat = 0;
  for (let j=i; j<=end; j++) heat = Math.max(heat,lines[j].heat);
  const inserted = event.added.split("\n").map(s=>({length:s.length,heat:heat+1}));
  inserted[0].length += offset;
  inserted[inserted.length-1].length += lines[end].length-last;
  if (inserted.length===1 && end===i) { lines[i]=inserted[0]; return lines; }
  return lines.slice(0,i).concat(inserted,lines.slice(end+1));
}

function addEdit(sessions,event,reset=false) {
  if (reset || !sessions.length || event.time-sessions[sessions.length-1].end > 30*60*1000)
    sessions.push({start:event.time,edits:0,added:0,removed:0,pastes:0});
  const session=sessions[sessions.length-1];
  session.end=event.time;
  session.edits++;
  session.added+=Array.from(event.added).length;
  session.removed+=Array.from(event.removed).length;
  if (event.kind==="Paste") session.pastes++;
}

export function timeline(events) {
  const frames = new Map();
  let text = "", lines = [], edits = 0, pastes = 0, added = 0, removed = 0;
  let gaps = 0, reviews = 0, copies = 0, previous;
  const sessions = [];
  const interval = Math.max(100, Math.ceil(events.length / 80));
  events.forEach((event,i)=>{
    text = apply(text,event);
    if (i % interval === 0) frames.set(i,text);
    if ("base" in event) {
      if (i) gaps++;
      lines = text.split("\n").map(s=>({length:s.length,heat:0}));
      previous = null;
    } else if ("start" in event) {
      addEdit(sessions,event,previous==null);
      previous=event.time;
      lines = updateHeat(lines,event);
    } else if (event.kind==="Tutor review received") reviews++;
    else if (event.kind==="Copy") copies++;
  });
  function at(i) {
    const first = i - i % interval;
    let value = frames.get(first);
    for (let j=first+1; j<=i; j++) value=apply(value,events[j]);
    return value;
  }
  // Find the last stage containing a phrase, including wording since deleted.
  function find(phrase, before=events.length) {
    if (before<=0) return null;
    let value=at(before-1);
    for (let i=before-1; i>=0; i--) {
      const start=value.indexOf(phrase);
      if (start>=0) return {i,start};
      const e=events[i];
      if ("base" in e && i) value=at(i-1);
      else if ("start" in e)
        value=value.slice(0,e.start)+e.removed+value.slice(e.start+e.added.length);
    }
    return null;
  }
  // Map the selected interval back, stopping at any discontinuity. A broad
  // replacement can include unrelated text, so these are candidates to review.
  function earlier(start,end) {
    const results=[];
    for (let i=events.length-1; i>0; i--) {
      const e=events[i];
      if ("base" in e) break;
      if (!("start" in e) || e.start>=end) continue;
      const after=e.start+e.added.length, shift=e.removed.length-e.added.length;
      if (after<=start) {start+=shift;end+=shift;continue;}
      start=Math.min(start,e.start);
      end=Math.max(after,end)+shift;
      if (end<=start) break;
      results.push({i:i-1,start,end});
    }
    return results;
  }
  for (const session of sessions) {
    edits+=session.edits;
    added+=session.added;
    removed+=session.removed;
    pastes+=session.pastes;
  }
  return {at,find,earlier,text,heat:lines.map(l=>l.heat),events,sessions,
    totals:{edits,pastes,added,removed,gaps,reviews,copies,sessions:sessions.length}};
}

// Only trace wording we can place inside this passage. A replacement across
// either edge loses the correspondence, so start after that edit.
export function selectionTimeline(history,start,end) {
  const edits=[];
  let base=history.text.slice(start,end), time;
  for (let i=history.events.length-1;i>=0;i--) {
    const e=history.events[i];
    time=e.time;
    if ("base" in e) break;
    if (!("start" in e) || e.start>=end) continue;
    const after=e.start+e.added.length, shift=e.removed.length-e.added.length;
    if (after<=start) {start+=shift;end+=shift;continue;}
    if (e.removed && (e.start<start || after>end)) break;
    const offset=Math.max(0,e.start-start);
    const added=e.added.slice(Math.max(0,start-e.start),end-e.start);
    edits.push({start:offset,added,removed:e.removed,time,kind:e.kind});
    base=base.slice(0,offset)+e.removed+base.slice(offset+added.length);
    start=Math.min(start,e.start);
    end=start+base.length;
    if (!base) break;
  }
  return timeline([{kind:"Passage starting point",base,time},...edits.reverse()]);
}

export function projectTimeline({records,activity,enabled,token}) {
  const events=activity.map(e=>({...e,activity:true}));
  const docs=records.map(({alias,title,events:items,active,current})=>{
    const log=timeline(items);
    const doc={alias,title,log,active,matched:active && current===log.text};
    items.forEach((e,index)=>events.push({...e,doc,index}));
    return doc;
  });
  // Preserve each document's order even if the local clock moved backwards.
  const clocks=new Map();
  for (const e of events) {
    e.order=Math.max(e.time,clocks.get(e.doc)??0);
    clocks.set(e.doc,e.order);
  }
  events.sort((a,b)=>a.order-b.order);
  const at=i=>events[i].doc?.log.at(events[i].index)??"";
  function find(phrase,before=events.length) {
    const seen=new Set();
    let best=null;
    for (let i=before-1;i>=0;i--) {
      const {doc,index}=events[i];
      if (!doc || seen.has(doc)) continue;
      const match=doc.log.find(phrase,index+1);
      seen.add(doc);
      if (!match) continue;
      const pos=doc.positions[match.i];
      if (!best || pos>best.i) best={i:pos,start:match.start};
    }
    return best;
  }
  const sessions=[], counts=new Map();
  events.forEach((e,i)=>{
    if (e.activity) counts.set(e.kind,(counts.get(e.kind)||0)+1);
    else (e.doc.positions??=[]).push(i);
    if ("start" in e) addEdit(sessions,e);
  });
  const totals={sessions:sessions.length};
  for (const key of ["added","removed","pastes","copies","reviews","edits","gaps"])
    totals[key]=docs.reduce((n,d)=>n+d.log.totals[key],0);
  return {docs,events,activity,counts,token,enabled,at,find,totals,sessions};
}


const logs=new Map();
export async function projectRecording(project,enabled) {
  const save=enabled!==undefined;
  if (save && !await window.verwritySaveHistory())
    throw new Error("Save the pending writing history before changing project recording.");
  const response=await fetch("/writing-history/project",{
    method:save?"POST":"GET",cache:"no-store",
    headers:{"X-Verwrity-Project-Id":project,"Content-Type":"application/json"},
    body:save?JSON.stringify({enabled}):undefined
  });
  const result=await response.json().catch(()=>null);
  if (!response.ok || !result) throw new Error(result?.error||"Could not access project recording.");
  if (save) {
    const updated=await Promise.all([...logs.values()].map(log=>log.reload()));
    if (!updated.every(Boolean)) throw new Error("Setting saved. Check the history indicator and retry.");
  }
  return result.enabled;
}

export function recording(key, initial) {
  if (logs.has(key)) return logs.get(key);
  const [project,kind,id]=key.split("/");
  const listeners=new Set();
  const notify=()=>listeners.forEach(fn=>fn());
  let text=initial, events=[], head=null, active=false, failure="", automatic=false;
  let startingText=initial, startedAt=Date.now(), waiting=[];
  let timer, sending, batch, loading, loaded=false, deleting=false, gap=false;

  async function request(payload,headOnly=false) {
    const body=payload && JSON.stringify(payload);
    const response=await fetch("/writing-history/"+kind+"/"+id+(headOnly?"?head=1":""),{
      method:payload?"POST":"GET", cache:"no-store", credentials:"same-origin",
      headers:{"X-Verwrity-Project-Id":project,"Content-Type":"application/json"},
      keepalive:!!body && body.length<15000,body
    });
    const result=await response.json().catch(()=>null);
    if (!response.ok || !result) throw new Error(result?.error||"Could not access writing history on disk.");
    return result;
  }

  async function load() {
    const saved=await request();
    head=saved.head;
    events=saved.events;
    if ((head?.count||0)!==events.length) throw new Error("Incomplete history.");
    // A stale tab or preview alone must never alter the last saved stage.
    gap=!!head?.active && events.reduce(apply,"")!==startingText;
    active=!!head?.active;
    automatic=!!head?.automatic;
    if (saved.project && (!head || (automatic && !active))) {
      active=automatic=true;
      append({kind:events.length?"Recording resumed":"Recording started",base:startingText,time:startedAt});
    }
    // Preserve edits made while checking the setting, including the first
    // words typed in a new scene. Discard them if recording is off.
    if (active) {
      if (gap && waiting.length) {
        gap=false;
        append({kind:"Changed outside recording",base:startingText,time:startedAt});
      }
      for (const entry of waiting) append(entry);
    }
    waiting=[];
    startingText=null;
    loaded=true;
    failure="";
    notify();
  }

  function failed(error) {
    if (!loaded) {
      waiting=[];
      startingText=null;
    }
    failure=error.message||"Could not save writing history.";
    notify();
    return false;
  }

  function append(entry) {
    if (gap) {
      events.push({kind:"Changed outside recording",base:text,time:Date.now()});
      gap=false;
    }
    events.push({time:Date.now(),...entry});
    // Batch disk syncs without losing the individual edit timestamps.
    timer??=setTimeout(()=>{timer=null;void flush();},300);
  }

  async function send() {
    while (deleting || events.length>(head?.count||0) || batch) {
      const count=head?.count||0;
      if (!head && kind==="essay" && await window.verwritySaveStudy?.()===false)
        throw new Error("Save the assignment before recording its history.");
      batch??={expected:head?.token??null,token:crypto.randomUUID(),automatic,
        events:deleting?null:events.slice(count,count+500)};
      const result=await request(batch);
      head=result.head;
      automatic=head.automatic;
      if (deleting) {
        events=[];
        deleting=false;
      }
      batch=null;
      failure="";
      notify();
    }
    return !failure;
  }

  function ensureLoaded() {
    if (startingText===null) {
      startingText=text;
      startedAt=Date.now();
    }
    return loading??=load().catch(failed).finally(()=>{loading=null;});
  }
  void ensureLoaded();
  async function flush() {
    if (!loaded) {
      await ensureLoaded();
      if (!loaded) return false;
    }
    clearTimeout(timer);
    timer=null;
    if (!sending) sending=send().catch(failed).finally(()=>{sending=null;});
    return sending;
  }

  const log={
    get active(){return active;},
    get exists(){return events.length>0;},
    get error(){return failure;},
    get automatic(){return automatic;},
    get pending(){return !!(batch||deleting||events.length>(head?.count||0));},
    listen(fn){listeners.add(fn);fn();return ()=>listeners.delete(fn);},
    flush,
    async reload(){
      loaded=false;
      active=false;
      return flush();
    },
    async read(){
      if (!await flush()) throw new Error(failure);
      const stored=await request(null,true);
      if (stored.head?.token!==head?.token)
        throw new Error("History changed in another tab. Save your draft and reload before continuing.");
      if (gap) {
        gap=false;
        append({kind:"Changed outside recording",base:text});
        if (!await flush()) throw new Error(failure);
      }
      return timeline(events.slice());
    },
    edit(next,kind="Edit",caret){
      if (next===text) return;
      if (loading) waiting.push({time:Date.now(),...change(text,next,kind,caret)});
      else if (active) append(change(text,next,kind,caret));
      text=next;
    },
    note(kind){
      if (loading) waiting.push({kind,time:Date.now()});
      else if (active) append({kind});
    },
    async toggle(){
      if (!await flush()) return;
      if (active) append({kind:"Recording paused"});
      else append({kind:events.length?"Recording resumed":"Recording started",base:text});
      active=!active;
      automatic=false;
      await flush();
    },
    async erase(){
      if (!await flush()) return;
      active=false;
      automatic=false;
      deleting=true;
      await flush();
    },
  };
  logs.set(key,log);
  return log;
}

if (typeof window!=="undefined") {
  window.verwritySaveHistory=async()=>{
    const results=await Promise.all([...logs.values()].map(log=>log.flush()));
    return results.every(Boolean);
  };
  window.addEventListener("verwrity-server-restored",window.verwritySaveHistory);
  window.addEventListener("pagehide",window.verwritySaveHistory);
  window.addEventListener("beforeunload",event=>{
    if ([...logs.values()].some(log=>log.pending)) {
      void window.verwritySaveHistory();
      event.preventDefault();
      event.returnValue="";
    }
  });
}
