/* Keyboard play, real-time chase, Unicode, interrupted typing and privacy. */
const assert = require("node:assert/strict");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async()=>{
  const browser = await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(8000);
    const errors=[], requests=[], saves=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{ if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.goto(url);
    await page.waitForFunction(()=>window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
    page.on("request",r=>{
      requests.push(r.url()+" "+(r.postData() || ""));
      if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
    });
    const gym = page.locator("#gym"), input = gym.locator("textarea");
    const get = key=>gym.locator("[data-"+key+"]:visible");
    const press = key=>page.keyboard.press(key);
    const write = text=>page.keyboard.insertText(text);
    const count = ()=>get("arcade-count").textContent();
    async function deal(mode) {
      await press("Alt+t");
      if (mode !== 2) await press("ArrowRight");
      await press(mode === 2 ? "3" : String(mode-7));
      assert.equal(await gym.getAttribute("data-mode-id"),mode+"");
      assert(await input.evaluate(el=>document.activeElement===el));
    }
    await press("Alt+g");
    await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    await deal(2);
    await press("Alt+v");
    await write("private-blind");
    await press("Enter");
    await write("private-next");
    assert.equal(await input.inputValue(),"private-blind\nprivate-next");
    assert(await input.evaluate(el=>getComputedStyle(el).color==="rgba(0, 0, 0, 0)"));
    await press("Alt+v");
    assert(!await gym.evaluate(el=>el.hasAttribute("data-blind-writing")));
    await press("Alt+v");

    await deal(8);
    assert(!await gym.evaluate(el=>el.hasAttribute("data-blind-writing")));
    assert.match(await count(),/^10 /);
    for (const pace of ["Adaptive","Accelerating","Frantic"]) {
      await press("Alt+p");
      assert((await get("pace").textContent()).endsWith(pace));
    }
    const long = "private-wrapped 日本語 café 🛸 ".repeat(8);
    await write(long);
    await page.waitForFunction(()=>document.querySelector("#gym textarea").style.maskImage.includes("gradient"));
    await press("Alt+h");
    const paused = await count();
    await page.setViewportSize({width:440,height:780});
    await page.evaluate(()=>document.documentElement.style.fontSize="130%");
    await page.waitForTimeout(440);
    assert.equal(await count(),paused);
    await press("Escape");
    assert.equal(await input.inputValue(),long);
    await page.waitForFunction(before=>document.querySelector("[data-arcade-count]").textContent!==before,paused);
    await press("Alt+m");
    assert.equal(await input.evaluate(el=>el.style.maskImage),"");
    await press("Alt+p");
    assert.match(await get("pace").innerText(),/Untimed/);
    await page.evaluate(()=>document.documentElement.style.fontSize="");
    await page.setViewportSize({width:1280,height:800});

    await deal(8);
    await press("Alt+m");
    for (let i=0;i<4;i++) await press("Alt+p");
    assert.match(await get("pace").textContent(),/Frantic/);
    await write("Go🛰️");
    await input.dispatchEvent("compositionstart");
    const composing = await count();
    await page.waitForTimeout(400);
    assert.equal(await count(),composing);
    await input.dispatchEvent("compositionend");
    await gym.locator('[data-result="caught"]').waitFor();
    assert.equal(await input.evaluate(el=>el.style.maskImage),"");
    assert.equal(await input.inputValue(),"Go🛰️");
    await press("Alt+j");
    assert.equal(await input.inputValue(),"");
    assert.equal(await gym.getAttribute("data-mode-id"),"8");
    await press("Alt+l");
    await get("reward").getByText("♥ Loved").waitFor();
    assert.equal(saves.length,1);
    assert.equal(saves[0].game,"The Pursuit");
    assert(saves[0].text.includes("Go🛰️"));

    await deal(9);
    await write("a ".repeat(32));
    assert.match(await get("arcade").innerText(),/Past the moon/);
    const travelled = await count();
    await press("Control+a");
    await write("private-orbit");
    assert.equal(await count(),travelled);
    await write(" today".repeat(64));
    assert.match(await get("arcade").innerText(),/Deep space/);

    await deal(10);
    const current = ()=>get("question").textContent();
    const first = await current();
    const word = first.match(/“(.+)”/)[1];
    await write("é"+word+" "+word+"s ");
    assert.equal(await current(),first);
    await write(word.toUpperCase()+"!");
    assert.notEqual(await current(),first);
    for (const pace of ["15s","8s","Untimed"]) {
      await press("Alt+p");
      assert((await get("pace").textContent()).endsWith(pace));
    }
    const seen = new Set([first]);
    for (let i=1;i<8;i++) { seen.add(await current()); await press("Alt+j"); }
    assert.equal(seen.size,8);
    assert.match(await current(),/Eight meteors/);
    await press("Alt+j");
    assert(!seen.has(await current()));
    await press("Control+Enter");
    await press("Alt+g");
    assert(!requests.some(s=>/private-(blind|wrapped|orbit)/.test(s)));
    assert(!await page.evaluate(()=>/private-(blind|wrapped|orbit)/.test(JSON.stringify([localStorage,sessionStorage]))));
    assert.deepEqual(errors,[]);
    console.log("Gym arcade passed · blind writing, chase, capture, rescue, launch, meteor words");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
