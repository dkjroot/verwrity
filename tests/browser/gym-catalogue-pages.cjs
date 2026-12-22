/* Same browser profile, two open tabs, a reload and an explicit replay. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    const context = await browser.newContext();
    const marker = await context.request.get(url+"/__browser_test__");
    assert(marker.ok() && (await marker.json()).isolated,"Requires isolated test server");
    const errors = [];
    const open = async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(7000);
      page.on("pageerror",error=>errors.push(error.message));
      await page.goto(url);
      return page;
    };
    const openings=[];
    async function gym(page) {
      await page.bringToFront();
      await page.waitForFunction(()=>window.verwrityEditor);
      await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
      await page.keyboard.press(sparkKey("Alt+g"));
      await page.locator("#gym textarea").waitFor();
      openings.push(await page.locator("#gym").getAttribute("data-mode-id"));
      await page.keyboard.press(sparkKey("Alt+m"));
      await page.keyboard.press(sparkKey("Alt+t"));
      await page.keyboard.press("1");
      await page.locator('#gym[data-mode-id="0"]').waitFor();
      return page.locator("#gym [data-question]").innerText();
    }
    const first = await open(), second = await open();
    const questions = [await gym(first),await gym(second)];
    await first.reload();
    questions.push(await gym(first));
    assert.equal(new Set(questions).size,3);
    assert.equal(new Set(openings).size,3,"Random starts share one shuffle through reloads");
    const drawAll = page=>page.evaluate(async()=>{
      const {catalogue} = await import("/static/gym-catalogue.js");
      const drawn = [];
      while (catalogue.available("five")) drawn.push(catalogue.take("five").steps[0]);
      return [drawn,catalogue.inventory().filter(card=>card.deck==="five").length];
    });
    const [rest,size] = await drawAll(first);
    assert(rest.length > size-10 && rest.length <= size-3);
    assert(!rest.some(prompt=>questions.includes(prompt)));
    assert.equal(new Set(rest).size,rest.length);
    await second.bringToFront();
    const press = key=>second.keyboard.press(sparkKey(key));
    await press("Alt+t");
    await press("1");
    const replay = second.getByRole("button",{name:"Replay this pack"});
    await replay.waitFor();
    await press("Tab");
    assert(await replay.evaluate(el=>document.activeElement===el));
    await press("Enter");
    await second.locator('#gym[data-mode-id="0"]').waitFor();
    assert(await second.locator("#gym textarea").evaluate(el=>document.activeElement===el));
    assert.equal(await first.evaluate(async()=>
      (await import("/static/gym-catalogue.js")).catalogue.available("five")),size-1);

    // Simulate a browser that refuses the catalogue's storage access. Keep
    // the editor's own unrelated preferences untouched.
    await first.addInitScript(()=>{
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function(key) {
        if (String(key).startsWith("verwrity.gym.cards.")) throw new DOMException("Blocked","SecurityError");
        return get.call(this,key);
      };
    });
    await first.reload();
    const question = await gym(first);
    await first.locator("#gym [data-temporary]").waitFor();
    const [unseen] = await drawAll(first);
    assert(!unseen.includes(question));
    assert(unseen.length >= size-2);
    assert.deepEqual(errors,[]);
    console.log("PASS: shared prompt history, reload, keyboard replay and blocked storage");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error); process.exitCode=1;});
