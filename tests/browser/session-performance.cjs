// Run with VERWRITY_LARGE_FIXTURE=1 on the isolated browser server.
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
(async()=>{
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror",e=>errors.push(e.message));
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.goto(url);
    assert.equal(await page.locator(".scene-row").count(),200);
    const headers={"X-Verwrity-Project-Id":await page.locator("#study").getAttribute("data-project")};
    assert((await page.request.post(url+"/writing-history/project",{headers,data:{enabled:true}})).ok());
    await page.reload();
    await page.keyboard.press("Escape");
    await page.locator("[data-history-indicator]").filter({hasText:"Recording"}).waitFor();
    await page.evaluate(async()=>{
      for(const feature of ["spelling","dialogue","wiki_links"]) {
        await window.verwritySetAnnotationPreference(feature,{enabled:true});
      }
      const metrics=window.metrics={frame:[],input:[],toPaint:[]};
      let last=performance.now();
      requestAnimationFrame(function tick(t){
        metrics.frame.push(t-last);last=t;requestAnimationFrame(tick);
      });
      new PerformanceObserver(list=>{
        for(const e of list.getEntries()) if(e.name==="keydown") metrics.toPaint.push(e.duration);
      }).observe({type:"event",durationThreshold:16});
      addEventListener("keydown",()=>{
        const start=performance.now();
        requestAnimationFrame(()=>requestAnimationFrame(()=>metrics.input.push(performance.now()-start)));
      },true);
    });
    const session=await page.context().newCDPSession(page);
    const heap=[];
    const editor=page.locator(".ProseMirror");
    for(let batch=0;batch<Number(process.env.BATCHES || 30);batch++){
      if(batch%5===0){
        await session.send("HeapProfiler.collectGarbage");
        heap.push(Math.round((await session.send("Runtime.getHeapUsage")).usedSize/1e6));
        await editor.focus();
        await page.keyboard.press("Control+f");
        await page.locator("[data-find-query]").fill("valley");
        await page.keyboard.press("Escape");
      }
      await editor.focus();
      await page.keyboard.press(process.platform==="darwin"?"Meta+ArrowDown":"Control+End");
      await page.keyboard.type(" The light over the river was fading.",{delay:12});
      await page.keyboard.press("ControlOrMeta+z");
      await page.keyboard.type(" The evening light.",{delay:12});
      await page.mouse.wheel(0,batch%2?-500:500);
      await page.waitForTimeout(650);
    }
    assert(await page.evaluate(()=>window.verwritySaveActiveScene()));
    const result=await page.evaluate(()=>{
      const api=window.verwrityEditor;
      return {notes:api.getComments().length,dialogue:api.getDialogue().length,
        ...Object.fromEntries(Object.entries(window.metrics).map(([name,values])=>{
          values.sort((a,b)=>a-b);
          return [name,[values.length,...[.5,.95,1].map(q=>Math.round(values[Math.ceil(values.length*q)-1]))]];
        }))};
    });
    console.log("MB after GC, then count / p50 / p95 / max ms. Event Timing excludes <16ms.",heap,result);
    assert.equal(result.notes,1);
    assert.equal(result.dialogue,1);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
