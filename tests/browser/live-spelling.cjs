/* Real keyboard input and the local checker, with a deliberately slow response. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert.equal((await (await page.request.get(url + "/__browser_test__")).json()).isolated, true);
    await page.request.post(url + "/__browser_test__/reset");
    const errors = [];
    let checks = 0, lookups = 0, models = 0;
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      if (request.url().includes("/text-analysis/")) models++;
      if (!request.url().endsWith("/spell-check")) return;
      if (request.postData().includes('name="live"')) checks++;
      else lookups++;
    });
    await page.goto(url);
    await page.evaluate(() => document.querySelector("#start-dialog")?.close());
    const editor = page.locator(".ProseMirror");
    const marks = page.locator(".verwrity-spelling-error");
    const words = () => marks.allTextContents();
    const set = text => page.evaluate(text => window.verwrityEditor.setText(text), text);
    const enable = value => page.evaluate(enabled => window.verwritySetAnnotationPreference("spelling", { enabled }), value);
    const settled = () => page.waitForFunction(() => !window.verwrityEditor.spelling.busy);
    const checked = () => page.waitForResponse(response => response.url().endsWith("/spell-check"));
    await set("😀 The ");
    const initial = checked();
    await enable(true);
    await initial;
    await settled();
    await editor.focus();
    await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
    const pause = checked();
    await page.keyboard.type("quik");
    await pause;
    await settled();
    assert.equal(checks, 2, "one check after the burst of typing");
    assert.deepEqual(await words(), [], "don't underline the word being typed");
    await page.keyboard.press("ArrowLeft");
    await marks.first().waitFor();
    assert.deepEqual(await words(), ["quik"], "cursor movement releases the deferred word");
    await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
    await page.keyboard.type(" fox. Another quik ");
    await marks.nth(1).waitFor();
    assert.equal(lookups, 0, "typing never generates suggestions");
    await marks.first().hover();
    await page.waitForFunction(() => [...document.querySelectorAll(".verwrity-spelling-error")]
      .every(mark => mark.title.includes("quick")));
    await marks.last().hover();
    await page.waitForTimeout(300);
    assert.equal(lookups, 1, "a repeated spelling shares its suggestions");
    await page.mouse.move(0, 0);
    await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const corrected = checked();
    await page.keyboard.type("c");
    await corrected;
    await settled();
    assert.deepEqual(await words(), ["quik"]);
    assert.equal(await page.evaluate(() => window.verwrityEditor.getText()), "😀 The quik fox. Another quick ");

    // Let the first result complete after a second edit, with the next check already due.
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route("**/scene/*/spell-check", async route => {
      await held;
      await route.fulfill({ json: { annotations: [{ word: "The", start: 0, end: 3 }] } });
    }, { times: 1 });
    const started = page.waitForRequest("**/scene/*/spell-check");
    await set("The quik fox.");
    await started;
    const count = checks;
    await editor.focus();
    await page.keyboard.press(process.platform === "darwin" ? "Meta+ArrowDown" : "Control+End");
    await page.keyboard.type(" Recieve.");
    await page.waitForTimeout(450);
    assert.equal(checks, count, "only one check in flight");
    await page.evaluate(() => {
      window.painted = [];
      const publish = () => window.painted.push(...[...document.querySelectorAll(".verwrity-spelling-error")].map(mark => mark.textContent));
      new MutationObserver(publish).observe(document.querySelector(".ProseMirror"), { subtree: true, childList: true });
    });
    release();
    await marks.nth(1).waitFor();
    assert.deepEqual(await words(), ["quik", "Recieve"]);
    assert.equal(await page.evaluate(() => window.painted.includes("The")), false, "obsolete result was never drawn");
    assert.equal(checks, count + 1, "only the latest edit is rechecked");
    await editor.focus();
    await editor.dispatchEvent("compositionstart");
    await page.keyboard.type(" Zorvanna.");
    await page.waitForTimeout(450);
    assert.equal(checks, count + 1, "wait for composition to finish");
    let releaseLast;
    const finalResponse = new Promise(resolve => { releaseLast = resolve; });
    await page.route("**/scene/*/spell-check", async route => {
      await finalResponse;
      await route.fulfill({ json: { annotations: [{ word: "The", start: 0, end: 3 }] } });
    }, { times: 1 });
    const pending = page.waitForRequest("**/scene/*/spell-check");
    await editor.dispatchEvent("compositionend");
    await pending;
    await enable(false);
    releaseLast();
    await editor.focus();
    await page.keyboard.type(" Another typo.");
    await page.waitForTimeout(500);
    assert.equal(checks, count + 2, "disabled spelling stays idle");
    assert.deepEqual(await words(), []);
    assert.equal(models, 0);
    assert.deepEqual(errors, []);
    console.log("PASS: live spelling, deferred word, hover cache, rapid edits, late responses, disable and no AI calls.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
