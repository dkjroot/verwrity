// Compare cold and warm starts in one browser context.
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage();
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.addInitScript(()=>addEventListener("verwrity-editor-ready",()=>window.readyAt=performance.now()));
    for(let trial=0;trial<3;trial++) {
      await page.goto(url);
      await page.waitForFunction(()=>window.readyAt);
      await page.keyboard.press("Escape");
      const data=await page.evaluate(()=>{
        const files=performance.getEntriesByType("resource").filter(r=>r.name.includes("/static/gym"));
        return {editable:Math.round(window.readyAt),gymFiles:files.length,
          gymBytes:files.reduce((n,f)=>n+f.decodedBodySize,0),
          catalogue:files.some(f=>f.name.includes("gym-catalogue"))};
      });
      await page.locator("[data-gym-open]").evaluate(el=>{
        el.addEventListener("click",()=>window.clicked=performance.now(),{once:true});
      });
      await page.locator("[data-gym-open]").click();
      await page.locator("#gym[open]").waitFor();
      data.firstGym=await page.evaluate(()=>Math.round(performance.now()-window.clicked));
      console.log(data);
      assert.equal(data.catalogue,false);
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
