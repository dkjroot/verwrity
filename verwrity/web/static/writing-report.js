// Only the printable projection enters the frame. No scripts, hidden versions,
// undo text, raw events, clipboard contents or links back into the project.
const printCSS = `
@page {size:A4; margin:20mm; @bottom-center {content:counter(page)}}
body {margin:0; font:11pt/1.5 system-ui,sans-serif; color:#172f32; overflow-wrap:anywhere}
h1,h2 {font:normal 26pt Georgia,serif; margin:8pt 0; break-after:avoid}
h2 {font-size:18pt; margin-top:18pt}
header {font-weight:bold; color:#16685f; letter-spacing:.12em; text-transform:uppercase; font-size:9pt}
dl {display:grid; grid-template-columns:1fr 1fr; margin:16pt 0}
dt,dd {margin:0; padding:5pt 0; border-top:1px solid #cedad8}
dd {text-align:right; font-variant-numeric:tabular-nums; font-weight:600}
p {margin:7pt 0}
small {display:block; font-size:9.5pt; color:#425a60; margin-top:8pt}
section {break-before:page}
article {border-left:6pt solid; margin:8pt 0; padding:4pt 9pt; break-inside:avoid; print-color-adjust:exact}
article div {white-space:pre-wrap; font:12pt/1.55 Georgia,serif}
strong {font-size:9pt; letter-spacing:.02em}
table {width:100%; border-collapse:collapse; font-size:10pt; text-align:right; font-variant-numeric:tabular-nums}
th,td {padding:5pt 2pt; border-bottom:1px solid #cedad8; text-align:inherit}
tr>*:first-child {text-align:left}
tr {break-inside:avoid}
@media screen {body {max-width:170mm; margin:auto; padding:5%}}
`;

export function reportFrame({totals,events,heat,text,sessions,docs,counts,activity}, {level,mode,showText,essay,active,title}) {
  const frame=document.createElement("iframe");
  frame.title=level===1?"Writing process certificate":"Final edit report";
  function populate() {
    const doc=frame.contentDocument;
    const add=(parent,tag,value)=>{
      const el=doc.createElement(tag);
      el.textContent=value;
      parent.append(el);
      return el;
    };
    const body=doc.body;
    add(doc.head,"style",printCSS);
    doc.title=frame.title;
    add(body,"header","Verwrity  /  Level "+level+"  /  "+(mode==="Document"?(essay?"Essay":"Scene"):mode));
    add(body,"h1",frame.title);
    add(body,"p",title);
    const date=e=>new Date(e.time).toLocaleString();
    const last=events[events.length-1];
    add(body,"small","First and last recorded events · "+date(events[0])+" – "+date(last));
    const stats=add(body,"dl","");
    const row=(label,value)=>{
      add(stats,"dt",label);
      add(stats,"dd",value.toLocaleString());
    };
    const recorded=docs?.filter(d=>d.log.events.length);
    if (docs) {
      row("Documents with history",recorded.length+" of "+docs.length);
      row("Documents matching active recordings",docs.filter(d=>d.matched).length);
      row("Research and planning saves by category",activity.length);
    }
    const logs=recorded?.map(d=>d.log)??[{events,text}];
    row("Characters at first recorded stages",logs.reduce((n,h)=>n+Array.from(h.events[0].base).length,0));
    row("Characters at last recorded stages",logs.reduce((n,h)=>n+Array.from(h.text).length,0));
    row("Editing sessions",totals.sessions);
    row("Text changes",totals.edits);
    row("Characters added / removed",totals.added.toLocaleString()+" / "+totals.removed.toLocaleString());
    if (mode==="Selection") row("Changes from detected pastes",totals.pastes);
    else row("Copy events / detected pastes",totals.copies+" / "+totals.pastes);
    row("Breaks followed by a new starting draft",totals.gaps);
    if (mode!=="Selection" && (essay||docs)) row("Verwrity Tutor draft reviews received",totals.reviews);
    add(body,"h2","Recording coverage");
    if (docs) {
      add(body,"p","Covers current scenes and essays, including "+recorded.filter(d=>!d.active).length+" paused and "+recorded.filter(d=>d.active&&!d.matched).length+" out-of-date recordings. Each document contributes up to its last recorded stage.");
    } else {
      add(body,"p",active?"Recording was on at report time.":"Recording was paused. Later work is outside this report.");
      if (mode==="Selection") add(body,"p","Only changes traceable to the selected passage are counted. The trace stops at a gap or ambiguous replacement. Document-wide actions are excluded.");
    }
    add(body,"p",(docs?"Sessions combine document edits up to 30 minutes apart.":"Sessions break after a recording gap or more than 30 minutes between edits.")+" Counts include spaces, formatting marks and repeated edits. One change may cover several passages.");
    add(body,"small","The editor observes changes during recording. Existing and pasted text have an unknown prior history. Some inputs may be indistinguishable. Missing activity does not establish that other tools were unused.");
    add(body,"small","This local record uses the device clock. It cannot independently verify authorship, the integrity of the history or whether AI contributed to the work.");
    if (level===2) {
      const section=add(body,"section","");
      add(section,"header","Verwrity  /  Level 2");
      if (docs) {
        add(section,"h2","Document coverage");
        for (const d of docs) {
          const state=!d.log.events.length?"Unrecorded":!d.active?"Paused":d.matched?"Current":"Draft differs";
          add(section,"p",d.alias+" · "+state+" · "+d.log.totals.edits+" text changes");
        }
        if (counts.size) {
          add(section,"h2","Research and planning");
          add(section,"p","Each category counts saves while project recording was on. One save can affect several categories or include multiple changes.");
          for (const [kind,n] of counts) add(section,"p",kind+" · "+n);
        }
      }
      if (sessions.length) {
        add(section,"h2","Editing sessions");
        add(section,"p","Each row covers the first to last change in a session, including any pauses. Added and removed counts are in characters.");
        const table=add(section,"table","");
        const header=add(add(table,"thead",""),"tr","");
        for (const label of ["First change","Last change","Edits","Added","Removed","Pastes"]) add(header,"th",label);
        const rows=add(table,"tbody","");
        for (const s of sessions) {
          const line=add(rows,"tr","");
          for (const n of [new Date(s.start),new Date(s.end),s.edits,s.added,s.removed,s.pastes])
            add(line,"td",n.toLocaleString());
        }
      }
      add(section,"h2","Final edit heatmap");
      add(section,"p","Each bar represents a non-empty line of the current draft. Darker bars show more recorded changes since the most recent starting draft. Splits inherit earlier counts and joins keep the higher count.");
      add(section,"small","Grey · 0    /    Light · 1–9    /    Medium · 10–49    /    Dark · 50 or more. These figures include initial composition.");
      if (docs) add(section,"p","Only current drafts matching active recordings are shown.");
      for (const d of docs??[{matched:true,log:{text,heat}}]) {
        if (!d.matched) continue;
        if (docs) add(section,"h3",d.alias);
        const {text:wording,heat:changes}=d.log;
        let n=0;
        wording.split("\n").forEach((line,i)=>{
          if (!line.trim()) return;
          const count=changes[i];
          const block=add(section,"article","");
          block.style.borderColor=count>=50?"#11534d":count>=10?"#389587":count?"#92cbc0":"#cdd1d2";
          add(block,"strong","Paragraph "+(++n)+"  ·  "+count.toLocaleString()+" changes  ·  "+Array.from(line).length+" characters");
          if (showText) add(block,"div",line);
        });
        if (!n) add(section,"p","There are no paragraphs in this draft.");
      }
    }
  }
  frame.onload=populate;
  return frame;
}
