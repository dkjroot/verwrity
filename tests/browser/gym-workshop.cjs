const {chromium}=require('playwright'), assert=require('node:assert/strict');
const {sparkKey}=require("./gym-keyboard.cjs");
(async()=>{
const browser=await chromium.launch({headless:true});
try{
  const p=await browser.newPage({viewport:{width:1280,height:800}});
  p.setDefaultTimeout(6500);
  const errors=[];
  p.on("pageerror",e=>{console.error(e);errors.push(e.message)});
  p.on('console',m=>{if(/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text())});
  const url=process.env.VERWRITY_TEST_URL||'http://127.0.0.1:8765';
  assert((await (await p.request.get(url+'/__browser_test__')).json()).isolated);
  await p.request.post(url+'/__browser_test__/reset');
  await p.goto(url);
  await p.waitForFunction(()=>window.verwrityEditor);
  await p.evaluate(()=>document.querySelector("#start-dialog")?.close());
  const press=k=>p.keyboard.press(sparkKey(k)), keys=async(...ks)=>{for(const k of ks)await press(k)};
  const write=t=>p.keyboard.insertText(t);
  const gym=p.locator('#gym'),input=gym.locator('textarea'),get=k=>gym.locator('[data-'+k+']:visible');
  const requests=[], saved=[];
  p.on("request",r=>{
    if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saved.push(r.postDataJSON());
    else requests.push(r.url()+" "+r.postData());
  });
  const editor=()=>p.evaluate(()=>[verwrityEditor.sceneId,verwrityEditor.getText(),verwrityEditor.getSelectedRange()]);
  const original=await editor();
  await press("Alt+g");
  await p.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");


  const start=async i=>{
    await keys("Alt+t","ArrowLeft","ArrowLeft","ArrowLeft",String(i));
    assert.equal(await gym.getAttribute("data-mode-id"),String(51+i));
    assert(await input.evaluate(n=>n===document.activeElement));
  };
  const answer=async t=>{await write(t);await press("Enter");};
  const love=async()=>{await press("Alt+l");await get("reward").getByText("♥ Loved").waitFor();};
  await start(1);
  await answer("Someone at the door");
  await answer("A visitor");
  await answer("Come in");
  await love();
  await start(2);
  assert.match(await get("time").textContent(),/^\d+s$/);
  await press("Escape");
  await get("sprint").press("Enter");
  assert.equal(await gym.locator("[data-time]").textContent(),"");
  await write("private-first-draft");
  await press("Enter");
  assert.equal(await input.inputValue(),"private-first-draft\n");
  await press("Alt+t");
  await p.keyboard.type("step into");
  await press("Enter");
  assert.equal(await gym.getAttribute("data-mode-id"),"54");
  await p.waitForTimeout(950);
  assert.match(await get("context").textContent(),/island|whale|clock|conservatory|signal/);
  await answer("Rough stone");
  await answer("A whisper");
  await answer("A pulse");
  await love();
  assert(saved[1].text.includes("A whisper"));
  await start(4);
  await press("Alt+y");
  assert.match(await get("link-phrase").innerText(),/Select a phrase/);
  await write("private-phrase");
  await keys("ControlOrMeta+a","Alt+y");
  assert.equal(await get("context").innerText(),"private-phrase");
  assert.equal(await input.inputValue(),"");
  await write("my-next-link");
  await keys("Alt+h","ArrowDown","Enter");
  await get("panel").locator("details").first().getByRole("button",{name:"Discard",exact:true}).press("Enter");
  await press("Escape");
  assert.equal(await gym.locator("[data-context]").textContent(),"");
  assert.equal(await get("question").textContent(),"Write whatever comes to mind.");
  assert.equal(await input.inputValue(),"my-next-link");
  await press("Control+Enter");
  await love();
  assert.equal(saved[2].text,"my-next-link");
  assert.deepEqual(saved.map(x=>x.game),["Break Something","Step into the Frame","Chain Reaction"]);
  await press("Alt+g");
  assert.deepEqual(await editor(),original);
  // One whole random tour. No manual setup, repeated games or boss battles.
  await keys("Alt+g","Alt+m","Alt+t","1");
  const tour=await p.evaluate(async()=>{
    const {modes}=await import("/static/gym-galaxy.js");
    return modes;
  });
  const visited=[];
  for (const id of tour) {
    visited.push(Number(await gym.getAttribute("data-mode-id")));
    assert(await input.evaluate(n=>n===document.activeElement));
    await press("Control+Enter");
  }
  assert.deepEqual(visited.sort((a,b)=>a-b),tour);
  assert.equal(tour.length,53);
  await press("Alt+g");
  assert(!requests.some(s=>s.includes("private-")));
  assert(!/private-phrase|private-first-draft/.test(await p.evaluate(()=>JSON.stringify(localStorage))));
  console.log("PASS: Emergency Workshop, interactive doorway, chain selection, discarded cues, separate hearts and 53-game random tour");
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
