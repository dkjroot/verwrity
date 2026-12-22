const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright'), assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined,headless:true});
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
  const press=k=>p.keyboard.press(k), keys=async(...ks)=>{for(const k of ks)await press(k)};
  const write=t=>p.keyboard.insertText(t);
  const gym=p.locator('#gym'),input=gym.locator('textarea'),get=k=>gym.locator('[data-'+k+']:visible');
  const requests=[], saved=[];
  let reloading=false;
  p.on("request",r=>{
    if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saved.push(r.postDataJSON());
    else {
      // The desk loads its local model list and sample image on page load.
      // Keep checking for leaked prose across the reload as well.
      if (reloading && r.method()==="GET" && ["/ai/models","/ai/models/ocr/sample.jpg"].includes(new URL(r.url()).pathname)) return;
      requests.push(r.url()+" "+r.postData());
    }
  });
  const editor=()=>p.evaluate(()=>[verwrityEditor.sceneId,verwrityEditor.getText(),verwrityEditor.getSelectedRange()]);
  const original=await editor();
  await press("Alt+g");
  await p.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");

  const stats=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("verwrity.gym.sky.1")));
  const mode=()=>gym.getAttribute("data-mode-id");
  const history=()=>get("panel").locator("details");
  const focus=async()=>assert(await input.evaluate(n=>n===document.activeElement));
  const ready=async()=>{await gym.waitFor({state:"hidden"});assert.deepEqual(await editor(),original);};
  await keys("Alt+t","1","Alt+f");
  assert.deepEqual((await stats()).favourites,[0]);
  await write("forgotten-moon");
  await press("Control+Enter");
  await write("orbit-one");
  await press("Control+Enter");
  assert.equal(await gym.getAttribute("data-stars"),"2");
  await write("current-star");
  await press("ArrowLeft");
  const pos=await input.evaluate(el=>[el.selectionStart,el.selectionEnd,el.value]);
  await keys("Alt+h","ArrowDown","ArrowDown","Enter","Alt+l");
  await get("panel").getByText("♥ Loved").waitFor();
  assert.equal(saved.length,1);
  assert(saved[0].text.includes("forgotten-moon"));
  assert(!saved[0].text.includes("orbit-one"));
  await keys("ArrowRight");
  await history().first().waitFor();
  assert.equal(await history().count(),1);
  await keys("ArrowLeft","Escape");
  await focus();
  assert.deepEqual(await input.evaluate(el=>[el.selectionStart,el.selectionEnd,el.value]),pos);
  await keys("Alt+t","Tab","Tab","Enter");
  assert.equal(await gym.getAttribute("data-overlay"),"galaxy");
  await keys("Enter","Tab","Enter","Tab","Enter");
  assert.equal((await stats()).sky,1);
  assert.equal((await stats()).trail,1);
  await keys("Escape","Alt+g");
  await ready();
  reloading=true;
  await p.reload();
  await p.waitForFunction(()=>window.verwrityEditor);
  await p.evaluate(()=>document.querySelector("#start-dialog")?.close());
  reloading=false;
  await keys("Alt+g","Alt+m","Alt+t","Tab","Tab","Enter");
  assert.equal(await gym.getAttribute("data-stars"),"2");
  assert.equal(await gym.getAttribute("data-sky"),"1");
  await get("panel").getByText(/★ Five Words/).press("Enter");
  assert.equal(await mode(),"0");
  await write("private-progress");
  await keys("Control+Enter","Alt+t","Tab","Tab","Enter");
  await get("panel").getByText("Reset galaxy",{exact:true}).press("Enter");
  await p.locator("[data-app-dialog-accept]").press("Enter");
  assert.equal(await gym.getAttribute("data-stars"),"0");
  assert.deepEqual((await stats()).favourites,[]);
  await keys("Escape","Alt+h");
  assert.equal(await history().count(),1);
  await press("ArrowRight");
  await history().first().waitFor();
  assert.equal(await history().count(),1);
  await keys("Escape","Alt+e","1");
  await focus();
  await write("crew-signal");
  await keys("Control+Enter","Alt+x");
  assert.match(await get("path").textContent(),/Engine room/);
  for(let i=0;i<5;i++) {await write("airlock-"+i);await press("Enter");}
  assert.match(await get("context").innerText(),/Mirror/);
  assert.match(await get("question").innerText(),/ship could have lost/);
  await press("Alt+l");
  await get("reward").getByText("♥ Loved").waitFor();
  assert.equal(saved[1].game,"The Wreck of the Persephone");
  assert(saved[1].text.includes("airlock-4")&&!saved[1].text.includes("crew-signal"));
  await press("Control+Enter");
  assert.equal(await mode(),"6");
  for(let i=0;i<6;i++) {await write("radio-"+i);await press("Enter");}
  await write("reveal");
  await press("Control+Enter");
  assert.equal(await mode(),"8");
  assert.match(await get("arcade-count").innerText(),/90s/);
  await write("escaped-ship");
  await press("Control+Enter");
  await ready();
  await keys("Alt+g","Alt+e","2");
  await press("Control+Enter");
  await press("Control+Enter");
  await write("last-act");
  await press("Alt+k");
  assert.match(await get("reading").textContent(),/last-act/);
  await press("Escape");
  await ready();
  await keys("Alt+g","Alt+e","5");
  assert.match(await get("time").textContent(),/30s/);
  await keys("Alt+g");
  await ready();
  await keys("Alt+g","Alt+e","Alt+u","5");
  assert.equal(await gym.locator("[data-time]").textContent(),"");
  await keys("Alt+g");
  await ready();
  // Every stage can be skipped and every intermediate stage can be left.
  for (const [i,n] of [6,3,6,3,5].entries()) {
    for (let stop=0;stop<=n;stop++) {
      await keys("Alt+g","Alt+e",String(i+1));
      for (let j=0;j<stop;j++) {
        await focus();
        await press("Control+Enter");
      }
      if (stop<n) await press("Alt+g");
      await ready();
    }
  }
  assert(!requests.some(s=>/airlock-|crew-signal|escaped-ship|private-progress|\/ai\//.test(s)));
  assert(!/private-progress|forgotten-moon|current-star|radio-|airlock-|escaped-ship|crew-signal/.test(
    await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
  console.log("PASS: discovery, history rescue, independent reset, favourites, expeditions, all skips and exits");
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
