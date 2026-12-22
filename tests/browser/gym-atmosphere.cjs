/* The four freewriting skies use existing editing, history and exit controls. */
const assert = require("node:assert/strict");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async()=>{
  const browser = await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL || undefined});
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
    const press = key=>page.keyboard.press(key);
    const write = text=>page.keyboard.insertText(text);
    const count = ()=>gym.locator("[data-atmosphere] span+span").innerText();
    async function deal(mode) {
      await press("Alt+t");
      for (let i=0;i<8;i++) await press("ArrowRight");
      await press(String(mode-31));
      assert.equal(await gym.getAttribute("data-mode-id"),String(mode));
      assert(await input.evaluate(el=>document.activeElement===el));
    }
    await press("Alt+g");
    await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    await deal(32);
    await page.keyboard.type("private-star");
    assert.notEqual(await count(),"×1");
    await press("Alt+h");
    const paused = await count();
    await page.waitForTimeout(400);
    assert.equal(await count(),paused);
    await press("Escape");
    await page.waitForFunction(value=>document.querySelector("[data-atmosphere] span+span").innerText!==value,paused);
    for (const mode of [33,34]) {
      await deal(mode);
      await write("private-star... Now?!");
      await press("Enter");
      await write("冬。");
      assert.equal(await count(),mode===33 ? "3 flowers · 2 trees" : "3 moons · 2 planets");
      await press("Backspace");
      assert.equal(await count(),mode===33 ? "2 flowers · 2 trees" : "2 moons · 2 planets");
      await page.waitForTimeout(160);
    }
    await deal(35);
    await write("private-star!");
    assert.equal(await count(),"1 launch");
    await press("Enter");
    await write("Yes, you.");
    assert.equal(await count(),"3 launches");
    await page.waitForTimeout(600);
    await press("Alt+m");
    await page.setViewportSize({width:390,height:800});
    await write(" Another?");
    assert.equal(await count(),"4 launches");
    assert.equal(await input.inputValue(),"private-star!\nYes, you. Another?");
    await press("Control+Enter");
    await press("Alt+r");
    assert((await gym.locator("[data-reading]").textContent()).includes("Yes, you. Another?"));
    await press("Escape");
    await press("Alt+g");
    assert(!requests.some(s=>s.includes("private-star")));
    assert(!await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes("private-star")));
    assert.deepEqual(errors,[]);
    console.log("Gym atmospheres passed · warp, growth, orbits, fireworks and privacy");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
