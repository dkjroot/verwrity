// Start tests/browser/serve.py with VERWRITY_LARGE_FIXTURE=1 for a 200-scene novel.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";

(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage();
    assert.equal((await (await page.request.get(url+"/__browser_test__")).json()).isolated,true);
    await page.request.post(url+"/__browser_test__/reset");
    await page.addInitScript(()=>{
      addEventListener("click",e=>{
        if(e.target.closest(".scene-row .scene")) sessionStorage.switchStart = Date.now();
      }, true);
      addEventListener("verwrity-editor-ready",()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
        window.switchTime = Date.now()-Number(sessionStorage.switchStart || Date.now());
      })));
    });
    await page.goto(url);
    await page.keyboard.press("Escape");
    const scenes = page.locator(".scene-row .scene");
    const count = await scenes.count();
    const timings = [];
    for(let i=1; i<=12; i++) {
      if (await page.locator("#start-dialog[open]").count()) await page.keyboard.press("Escape");
      page.setDefaultTimeout(5000);
      const next = scenes.nth(i%2);
      const id = await next.locator("xpath=ancestor::*[@data-scene-id][1]").getAttribute("data-scene-id");
      await Promise.all([page.waitForNavigation(), next.click()]);
      await page.waitForFunction(id=>window.verwrityEditor?.sceneId===id && window.switchTime>0,id);
      timings.push(await page.evaluate(()=>window.switchTime));
    }
    timings.sort((a,b)=>a-b);
    console.log({scenes:count,clickToEditorFrameMs:timings});
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
