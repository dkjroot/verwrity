/* Optional bosses. Type, skip, shatter, strike, read back and leave by keyboard. */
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
    const boss = gym.locator("[data-boss]");
    const press = key=>page.keyboard.press(key);
    const write = text=>page.keyboard.insertText(text);
    const mode = ()=>gym.getAttribute("data-mode-id");
    const focus = async()=>assert(await input.evaluate(el=>document.activeElement===el));
    async function deal(id) {
      await press("Alt+t");
      for (let i=0;i<4;i++) await press("ArrowRight");
      await press(id===18 ? "1" : "2");
      assert.equal(await mode(),id+"");
      await focus();
      assert.equal(await boss.getAttribute("data-victory"),null);
    }
    await press("Alt+g");
    await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    await deal(18);
    await write("unfinished");
    await press("Control+Enter");
    assert(!["18","19"].includes(await mode()));
    await deal(18);
    const line = "A private page in orbit. ";
    await write(line.repeat(9));
    assert.match(await boss.innerText(),/45 \/ 50/);
    await press("Alt+h");
    await press("Escape");
    await focus();
    await write(line);
    assert.match(await boss.innerText(),/Paper crown/);
    assert.equal(await input.inputValue(),line.repeat(10));
    await page.waitForTimeout(1100);
    await press("Control+Enter");
    await press("Alt+r");
    assert((await gym.locator("[data-reading]").textContent()).includes(line.trim()));
    await press("Escape");

    await deal(19);
    const phrases = gym.locator("[data-question] em");
    assert.equal(await phrases.count(),3);
    const original = await phrases.first().textContent();
    await press("Alt+j");
    assert.match(await boss.innerText(),/first/);
    await write(original.toUpperCase()+"!");
    await press("Alt+j");
    assert.match(await boss.innerText(),/1 left/);
    assert.equal(await gym.locator("em.g-cut").count(),2);
    await page.setViewportSize({width:390,height:800});
    await press("Control+a");
    await write("Nobody else brought a spoon.");
    await press("Alt+j");
    assert.match(await boss.innerText(),/Coral crown/);
    await focus();
    await press("Alt+m");
    await deal(19);
    assert.notEqual(await phrases.first().textContent(),original);
    await write("The waiter only counts the forks.");
    await press("Alt+j");
    assert.match(await boss.innerText(),/Coral crown/);
    await press("Alt+g");
    const crowns = await page.evaluate(()=>JSON.parse(localStorage.getItem("verwrity.gym.sky.1")).crowns);
    assert.deepEqual(crowns.sort(),[18,19]);
    assert(!requests.some(s=>/private page|brought a spoon|counts the forks/.test(s)));
    assert(!await page.evaluate(()=>/private page|brought a spoon|counts the forks/.test(JSON.stringify([localStorage,sessionStorage]))));
    assert.deepEqual(errors,[]);
    console.log("Gym bosses passed · skipping, shatter, recovery, strikes, reduced motion, privacy");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
