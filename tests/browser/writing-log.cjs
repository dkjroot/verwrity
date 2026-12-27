const assert=require("node:assert/strict");
const fs=require("node:fs");

(async()=>{
  const source=fs.readFileSync("verwrity/web/static/writing-log.js");
  const {change,timeline,selectionTimeline,projectTimeline}=await import("data:text/javascript;base64,"+source.toString("base64"));
  const log=[{base:"😀 Walkman!",time:0}];
  const edits=["😀 radio!","😀 radio! Later.","🎧 😀 radio! Later."];
  let before=log[0].base;
  for (const after of edits) {
    log.push({...change(before,after,"Edit"),time:log.length});
    before=after;
  }
  const history=timeline(log);
  assert.equal(history.text,edits[2]);
  assert.deepEqual(history.find("Walkman"),{i:0,start:3});
  assert.deepEqual(history.earlier(6,11),[{i:0,start:3,end:10}]);
  const selection=selectionTimeline(history,6,11);
  assert.equal(selection.at(0),"Walkman");
  assert.equal(selection.text,"radio");
  assert.equal(selection.totals.edits,1);
  const inside=selectionTimeline(history,7,10);
  assert.equal(inside.at(0),"adi");
  assert.equal(inside.totals.edits,0);
  const inserted=selectionTimeline(timeline([{base:""}, {time:5,start:0,removed:"",added:"A 🍎 B",kind:"Paste"}]),2,4);
  assert.equal(inserted.text,"🍎");
  assert.equal(inserted.totals.pastes,1);
  assert.equal(inserted.totals.added,1);
  assert.deepEqual(change("😀","😇","Edit"),{kind:"Edit",start:0,added:"😇",removed:"😀"});
  assert.equal(change("aaaa","aaaaa","Edit",2).start,2);
  assert.throws(()=>timeline([{base:"a"},{start:0,removed:"b",added:"x"}]),/don't match/);

  const split=change("one two","one\ntwo","Edit");
  const join=change("one\ntwo","one two","Edit");
  assert.deepEqual(timeline([{base:"one two"},split]).heat,[1,1]);
  assert.deepEqual(timeline([{base:"one two"},split,join]).heat,[2]);
  const trace=timeline([...log,{kind:"Recording paused"},{base:"Other",time:10},
    {...change("Other","Other\nnew","Paste"),time:11},
    {kind:"Tutor review received",time:12},{kind:"Copy",time:13},
    {...change("Other\nnew","Other\nnew!","Edit"),time:2000000}]);
  assert.deepEqual(trace.heat,[1,2]);
  assert.equal(trace.totals.gaps,1);
  assert.equal(trace.totals.sessions,3);
  assert.equal(trace.totals.pastes,1);
  assert.equal(trace.totals.reviews,1);
  assert.equal(trace.totals.copies,1);
  assert.deepEqual(trace.earlier(0,5),[]);
  assert.equal(trace.at(5),"Other");
  assert.equal(selectionTimeline(trace,0,5).at(0),"Other");
  const project=projectTimeline({records:[
    {alias:"Scene 1",events:log,active:true,current:history.text},
    {alias:"Scene 2",events:[],active:false},
    {alias:"Essay 1",events:[{base:"words",time:1},{...change("words","word","Edit"),time:2}],active:true,current:"different"}
  ],activity:[{kind:"Annotations saved",time:4}]});
  assert.deepEqual(project.docs.map(d=>d.matched),[true,false,false]);
  assert.equal(project.totals.sessions,1);
  assert.equal(project.totals.edits,4);
  assert.equal(project.counts.get("Annotations saved"),1);
  assert.equal(project.at(project.find("words").i),"words");
  assert.equal(project.at(project.find("Walkman").i),"😀 Walkman!");
  assert.equal(project.at(project.events.length-1),"");

  // Exercise mixed edits, including newlines, across reconstruction checkpoints.
  let seed=9;
  function pick(n){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed%n;}
  const states=[""], sequence=[{base:""}];
  for (let i=0;i<1500;i++) {
    const text=states[i], chars=Array.from(text);
    const at=pick(chars.length+1);
    chars.splice(at,pick(4),...Array.from(["","🍎","🙂","é","\n","abc","A\nB"][pick(7)]));
    const next=chars.join("");
    sequence.push({...change(text,next,"Edit"),time:i});
    states.push(next);
  }
  const result=timeline(sequence);
  for (const [i,text] of states.entries()) assert.equal(result.at(i),text);
  for (let i=1;i<states.length;i+=7) {
    const text=states[i];
    if (!text.length) continue;
    const start=Array.from(text).slice(0,pick(Array.from(text).length)).join("").length;
    assert.equal(selectionTimeline(timeline(sequence.slice(0,i+1)),start,text.length).text,text.slice(start));
  }
  assert.equal(result.heat.length,result.text.split("\n").length);
  console.log("PASS: Unicode, selection history, gaps, session totals, heatmap and 1,500 edit reconstructions.");
})().catch(e=>{console.error(e);process.exitCode=1;});
