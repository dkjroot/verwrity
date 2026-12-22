const {chromium}=require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");
const assert=require("node:assert/strict");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(8000);
    const errors=[], saves=[], requests=[];
    page.on("pageerror",e=>{ errors.push(e.message); console.error(e); });
    page.on("console",m=>{ if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    const gym=page.locator("#gym"), input=gym.locator("textarea");
    const get=key=>gym.locator("[data-"+key+"]:visible");
    const keys=async(...values)=>{ for (const k of values) await page.keyboard.press(sparkKey(k)); };
    const write=value=>page.keyboard.insertText(value);
    async function visit() {
      await page.goto(url);
      await page.waitForFunction(()=>window.verwrityEditor);
      await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
      await keys("Control+Shift+Space");
      await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    }
    page.on("request",r=>{
      if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
      else requests.push(r.url()+" "+r.postData());
    });
    const spark="Control+Shift+Space", rate="Alt+Shift+f";
    await visit();
    const toolbar=page.locator("[data-gym-open]");
    assert.equal((await toolbar.textContent()).trim(),"Spark");
    assert.match(await toolbar.getAttribute("title"),/Ctrl\+Shift\+Space/);
    assert(await input.evaluate(n=>n===document.activeElement));
    const draft=()=>page.evaluate(()=>[verwrityEditor.sceneId,verwrityEditor.getText()]);
    const original=await draft();
    assert.equal(await get("fps").count(),0);
    await keys("Alt+t","2",rate);
    await page.waitForFunction(()=>document.querySelector("#gym [data-fps]").textContent.includes(" fps"));
    assert.match(await get("fps").textContent(),/slowest frame \d+ ms/);
    await keys("Alt+m");
    assert.equal(await get("fps").textContent(),"Motion off");
    await keys("Escape");
    await get("rate").press("Enter");
    assert.equal(await get("fps").count(),0);
    assert(await input.evaluate(n=>n===document.activeElement));
    // Existing stars count, even for a companion chosen today. A skipped
    // blank game earns nothing. A heart is never needed for growth.
    const seed=async (stars,pet)=>page.evaluate(({stars,pet})=>{
      localStorage.setItem("verwrity.gym.sky.1",JSON.stringify({counts:{1:stars},pet}));
    },{stars,pet});
    const fitting=get("panel").locator('[data-fitting="pet"]');
    await seed(4,1);
    await keys("Alt+z");
    assert.match(await fitting.innerText(),/Baby space whale.*5 stars/);
    await keys("Escape","Control+Enter");
    assert.equal(await gym.getAttribute("data-stars"),"4");
    for (const [i,threshold] of [5,20,60].entries()) {
      await seed(threshold-1,1);
      await keys("Alt+t","1");
      await write("private-orbit");
      await keys("Control+Enter","Alt+z");
      assert.equal(await gym.getAttribute("data-pet-stage"),String(i+1));
      assert((await fitting.innerText()).includes(["Reef whale","Star whale","Aurora whale"][i]));
      await keys("Escape");
    }
    await keys("Alt+z");
    await fitting.focus();
    for (const name of ["Lunar guardian","Star cruiser","Nebula squid","None","Aurora whale"]) {
      await keys("ArrowRight");
      assert((await fitting.innerText()).includes(name));
    }
    await keys(spark);
    assert(!await gym.evaluate(n=>n.open));
    assert.deepEqual(await draft(),original);
    assert.equal(saves.length,0);
    assert(!requests.some(x=>x.includes("private-orbit")));
    assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes("private-orbit")));
    await page.reload();
    await page.waitForFunction(()=>window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
    await keys(spark,"Alt+z");
    assert.match(await fitting.innerText(),/Aurora whale.*Fully grown/);
    await get("panel").getByText("Reset galaxy",{exact:true}).press("Enter");
    await page.locator("[data-app-dialog-accept]").press("Enter");
    await page.waitForFunction(()=>document.querySelector("#gym").dataset.petStage==="0");
    assert.match(await fitting.innerText(),/None/);
    await keys("Escape","Alt+h",spark);
    assert(!await gym.evaluate(n=>n.open));

    // Exercise real Three.js transforms without relying on pixel colours.
    const poses=await page.evaluate(async()=>{
      const [{hangar},T]=await Promise.all([import("/static/gym-fleet.js"),import("/static/three.bundle.js")]);
      const scene=new T.Scene(), root=document.createElement("div");
      Object.assign(root.dataset,{ship:"1",paint:"2",hat:"2",pet:"1",petStage:"0"});
      const fly=hangar(root,scene);
      function pose(time,still,port) {
        fly(time,null,null,false,0,0,still,port);
        scene.updateMatrixWorld();
        const result=[];
        scene.traverseVisible(node=>{
          if (node.isMesh) result.push(node.matrixWorld.toArray());
        });
        return result;
      }
      const planet={radius:1,aspect:1.6};
      const baby=pose(1,false,planet);
      root.dataset.petStage="3";
      return [baby,pose(1,false,planet),pose(4,false,planet),pose(1,true,planet),
        pose(4,true,planet),pose(1,false,{...planet,solo:true}),pose(4,false,null)];
    });
    assert(poses[0].length>0 && poses[1].length>poses[0].length);
    assert.notDeepEqual(poses[1],poses[2]);
    assert.deepEqual(poses[3],poses[4]);
    assert(poses[5].length && !poses[6].length);
    // Use a virtual clock to exercise the real scheduler, without making
    // the regression suite wait for a minute between keystrokes.
    const now=Date.now();
    await page.clock.install({time:new Date(now)});
    await page.clock.pauseAt(new Date(now+1000));
    await keys(spark,"Alt+t","2",rate);
    const readRate=async()=>Number.parseInt(await get("fps").textContent(),10);
    await page.clock.fastForward(13000);
    await page.clock.runFor(2300);
    assert.equal(await readRate(),12);
    await page.clock.fastForward(35000);
    await page.clock.runFor(2300);
    assert.equal(await readRate(),6);
    await write("A");
    await page.clock.runFor(2300);
    const awake=await readRate();
    assert(awake>=19 && awake<=31,"Writing frame rate "+awake);
    assert.equal(await input.inputValue(),"A");
    console.log("PASS: Spark shortcut, live frame rate, idle pacing, orbit, still mode, four companion stages, persistence, reset and privacy");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
