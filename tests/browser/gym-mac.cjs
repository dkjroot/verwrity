// Exercise the Mac layout in bundled Chromium, including on non-Mac hosts.
const assert = require("node:assert/strict");
const {chromium} = require("playwright");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.addInitScript(()=>Object.defineProperty(navigator,"platform",{value:"MacIntel"}));
    await page.goto(url);
    await page.waitForFunction(()=>window.verwrityEditor);
    const original=await page.evaluate(()=>{
      document.querySelector("#start-dialog")?.close();
      verwrityEditor.selectSourceRange(10,20);
      return verwrityEditor.getText();
    });
    const gym=page.locator("#gym"), input=gym.locator("textarea");
    const get=k=>gym.locator("[data-"+k+"]");
    const press=k=>page.keyboard.press(k);
    const ctrl=k=>press("Control+"+k);
    async function visit(name) {
      await ctrl("t");
      await get("map").waitFor();
      await page.keyboard.type(name);
      await press("Enter");
      await input.waitFor();
    }
    assert.match(await page.locator("[data-gym-open]").getAttribute("title"),/Ctrl\+G/);
    await ctrl("g");
    await input.waitFor();
    assert.equal(await gym.locator('[aria-keyshortcuts*="Alt+"],[title*="Alt+"]').count(),0);
    assert.match(await get("keys").textContent(),/Ctrl\+T/);
    assert.equal(await get("bridge").getAttribute("aria-keyshortcuts"),"Control+b");
    await ctrl("m");
    await ctrl("s");
    assert.equal(await get("motion").getAttribute("aria-pressed"),"false");
    assert.equal(await get("sound").getAttribute("aria-pressed"),"false");
    await ctrl("Shift+f");
    assert.equal(await get("rate").getAttribute("aria-pressed"),"true");
    await visit("five words");
    await ctrl("f");
    assert.equal(await get("favourite").getAttribute("aria-pressed"),"true");
    assert.equal(await page.locator("[data-find-bar]").isVisible(),false);
    await page.keyboard.insertText("Alt+T café");
    await press("Enter");
    await ctrl("u");
    assert.equal(await input.inputValue(),"Alt+T café");
    // Option, Command, AltGraph-like chords, IME and OS arrows must pass through.
    for (const init of [{altKey:true},{metaKey:true},{ctrlKey:true,altKey:true},
        {ctrlKey:true,isComposing:true},{ctrlKey:true,key:"ArrowUp"}]) {
      assert(await input.evaluate((el,init)=>el.dispatchEvent(new KeyboardEvent("keydown",
        {bubbles:true,cancelable:true,key:"t",...init})),init));
    }
    await visit("fractal tree");
    await page.keyboard.insertText("Ash");
    await ctrl("d");
    assert.equal(await get("context").innerText(),"Ash");
    await ctrl("0");
    assert.equal(await input.inputValue(),"Ash");
    await visit("chain");
    await page.keyboard.insertText("The river stole the last lantern");
    await ctrl("j");
    assert.match(await get("chain-hint").textContent(),/Ctrl\+Y.*The river stole/);
    await ctrl("y");
    assert.equal(await get("context").textContent(),"The river stole");
    await ctrl("h");
    await get("drawer").waitFor();
    await press("Escape");
    await ctrl("e");
    await ctrl("u");
    assert.match(await get("trip-pace").textContent(),/Ctrl\+U.*Untimed/);
    await press("Escape");
    await ctrl("b");
    await ctrl("n");
    assert.equal(await page.evaluate(()=>document.activeElement.getAttribute("aria-label")),"Main character");
    await press("Escape");
    await page.keyboard.insertText("Next stop");
    await press("Meta+Enter");
    assert.equal(await input.inputValue(),"");
    await ctrl("g");
    await gym.waitFor({state:"hidden"});
    assert.equal(await page.evaluate(()=>verwrityEditor.getText()),original);
    assert.deepEqual(errors,[]);
    console.log("PASS: Mac Spark shortcuts, hints, option typing, menus, game actions and return to manuscript");
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
