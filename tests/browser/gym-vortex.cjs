/* Four freewriting games using only the keyboard on an isolated local desk. */
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async()=>{
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(8000);
    const errors=[], requests=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{ if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.goto(url);
    await page.waitForFunction(()=>window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
    page.on("request",r=>requests.push(r.url()+" "+(r.postData() || "")));
    const gym = page.locator("#gym"), input = gym.locator("textarea");
    const press = key=>page.keyboard.press(sparkKey(key));
    const write = text=>page.keyboard.insertText(text);
    const gauge = gym.locator("[data-atmosphere] span+span");
    async function deal(mode) {
      await press("Alt+t");
      for (let i=0;i<12;i++) await press("ArrowRight");
      await press(String(mode-47));
      assert.equal(await gym.getAttribute("data-mode-id"),String(mode));
      assert(await input.evaluate(el=>document.activeElement===el));
    }
    await press("Alt+g");
    await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    await deal(48);
    await write("Dr.");
    assert.match(await gauge.innerText(),/Ribbon complete/);
    await write(" Mira, (who knew) — ");
    assert.equal(await gauge.innerText(),"4 words");
    await write("left.");
    assert.equal(await gauge.innerText(),"5 words · Ribbon complete");
    assert.equal(await input.inputValue(),"Dr. Mira, (who knew) — left.");

    await deal(49);
    await write("private-vortex");
    await page.waitForFunction(()=>!document.querySelector("[data-atmosphere] span+span").innerText.includes(" 0%"));
    await press("Alt+h");
    const paused = await gauge.innerText();
    await page.waitForTimeout(410);
    assert.equal(await gauge.innerText(),paused);
    await press("Escape");
    await write(" relief follows");
    assert.match(await gauge.innerText(),/Pressure [0-3]%/);
    // Exercise the eruption boundary without making every test wait 18 seconds.
    await page.evaluate(async()=>{
      const {atmosphereVisuals} = await import("/static/gym-atmosphere.js");
      atmosphereVisuals.get(document.querySelector("#gym")).pressure=.999;
    });
    await gauge.filter({hasText:"Eruption!"}).waitFor();
    await write(" nevertheless");
    assert.equal(await input.inputValue(),"private-vortex relief follows nevertheless");

    await deal(50);
    await write("stone arch ".repeat(24));
    assert.equal(await gauge.innerText(),"48 bricks");
    await press("ControlOrMeta+a");
    await write("brick");
    assert.equal(await gauge.innerText(),"1 brick");
    await page.waitForTimeout(160);
    await deal(51);
    await write("One... Two?! Three.");
    assert.equal(await gauge.innerText(),"3 bubbles · 12 m up");
    await press("Alt+m");
    await page.setViewportSize({width:390,height:800});
    await press("Enter");
    await write("四。");
    assert.equal(await gauge.innerText(),"4 bubbles · 16 m up");
    await press("Control+Enter");
    await press("Alt+r");
    assert((await gym.locator("[data-reading]").textContent()).includes("One... Two?! Three.\n四。"));
    await press("Escape");
    await press("Alt+g");
    assert(!requests.some(s=>s.includes("private-vortex")));
    assert(!await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes("private-vortex")));
    assert.deepEqual(errors,[]);
    console.log("Gym Vortex passed · ribbon, pressure, eruption, skyline, tide and privacy");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
