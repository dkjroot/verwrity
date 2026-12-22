/* Exercise the real local archive and simulate a missing acknowledgement. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async () => {
  const deckSource = fs.readFileSync("verwrity/web/static/gym-decks.js");
  const { shuffleBag } = await import("data:text/javascript;base64," + deckSource.toString("base64"));
  const draw = shuffleBag([0,1,2]);
  let last;
  for (let i = 0; i < 50; i++) {
    const turns = [draw(),draw(),draw()];
    assert.notEqual(turns[0],last);
    last = turns[2];
    assert.deepEqual(turns.sort(),[0,1,2]);
  }
  const browser = await chromium.launch({ headless:true, channel:process.env.BROWSER_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport:{width:1440,height:900} });
    page.setDefaultTimeout(6000);
    const errors = [], requests = [];
    page.on("pageerror", error => errors.push(error.message));
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    const marker = await page.request.get(url + "/__browser_test__");
    assert(marker.ok() && (await marker.json()).isolated, "Requires isolated test server");
    await page.request.post(url + "/__browser_test__/reset");
    await page.goto(url);
    async function ready() {
      await page.waitForFunction(() => window.verwrityEditor);
      await page.evaluate(() => document.querySelector("#start-dialog")?.close());
    }
    await ready();
    const gym = page.locator("#gym");
    const get = key => gym.locator("[data-" + key + "]:visible");
    const click = key => get(key).click();
    const writing = gym.locator("textarea");
    const open = () => page.locator("[data-gym-open]").click();
    const desk = () => page.evaluate(() => [verwrityEditor.sceneId,verwrityEditor.getText(),
      verwrityEditor.getSelectedRange(),verwrityEditor.getCaretOffset()]);
    await page.evaluate(() => {
      verwrityEditor.setText("The last tide in the harbour.", [], true);
      window.dispatchEvent(new CustomEvent("verwrity-editor-change"));
      verwrityEditor.selectSourceRange(8,17);
    });
    const before = await desk();
    page.on("request", req => requests.push([req.url(),req.postData() || ""]));
    const started = Date.now();
    await open();
    await click("random");
    assert(await writing.evaluate(el => el === document.activeElement));
    console.log("Cold start to focused input " + (Date.now()-started) + " ms");
    await page.waitForFunction(() => document.querySelector("[data-save-status]").dataset.state === "saved");
    await click("motion");
    await click("motion");
    await click("sound");
    await click("sound");
    await click("games");
    await click("mood");
    await get("panel").locator("button").nth(1).click();
    await click("classic");
    const answers = ["Nell 🔭", "Welsh", "Fair", "Her dad went to prison."];
    for (const value of answers) {
      await writing.fill(value);
      await writing.press("Enter");
    }
    assert((await get("reading").innerText()).includes(answers[3]));
    await click("bonus");
    await writing.fill("The eighth key");
    await writing.press("Enter");
    await click("games");
    await gym.locator('[data-game="0"]').click();
    for (const value of ["private-amber","", "blue", "blue", "<script>"]) {
      await writing.fill(value);
      await writing.press("Enter");
    }
    assert.equal(await get("bonus").count(),0);
    await click("continue");
    await click("prev");
    assert.equal(await writing.inputValue(),"blue");
    await click("games");
    await gym.locator('[data-game="2"]').click();
    await click("blank");
    await click("fade");
    await click("sprint");
    await writing.fill("private-copper\n\nA last line.");
    await writing.press("Control+s");
    assert.equal(await writing.inputValue(),"private-copper\n\nA last line.");
    await writing.press("Alt+h");
    const frozen = await get("sprint").textContent();
    await page.waitForTimeout(1150);
    assert.equal(await get("sprint").textContent(),frozen);
    const details = get("panel").locator("details");
    assert.equal(await details.count(),2);
    assert(!requests.some(([,body]) => /Nell|private-amber|private-copper/.test(body)));
    const first = details.last();
    await first.locator("summary").click();
    assert((await first.locator("pre").textContent()).includes("The eighth key"));
    let lost = false;
    await page.route("**/project/gym/loved", async route => {
      if (!lost && route.request().method() === "POST") {
        const response = await route.fetch();
        assert(response.ok(),await response.text());
        lost = true;
        return route.fulfill({status:503,json:{error:"Lost response"}});
      }
      await route.continue();
    });
    await first.locator(".g-heart").click();
    await first.getByText("♡ Retry").click();
    await first.getByText("♥ Loved",{exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await writing.waitFor();
    assert(await writing.evaluate(el => el === document.activeElement));
    assert.equal(await writing.inputValue(),"private-copper\n\nA last line.");
    await click("finish");
    assert.equal(await get("reading").textContent(),"private-copper\n\nA last line.");
    await click("exit");
    assert.deepEqual(await desk(),before);
    assert(await page.evaluate(() => document.activeElement.isContentEditable));
    await open();
    await click("history");
    assert.equal(await details.count(),3);
    await details.first().locator("summary").click();
    await details.first().getByText("Discard").click();
    assert.equal(await details.count(),2);
    await get("panel").getByText("Clear recent",{exact:true}).click();
    await page.locator("[data-app-dialog-accept]").click();
    await get("panel").getByText(/Your finished/).waitFor();
    assert.equal(await details.count(),0);
    assert(!requests.some(([,body]) => /private-amber|private-copper/.test(body)));
    assert(!requests.some(([address]) => !address.startsWith(url) || /\/ai\/|\/project\/library-save/.test(address)));
    assert(!await page.evaluate(() => /private-amber|private-copper|Nell/.test(JSON.stringify([localStorage,sessionStorage]))));
    await click("dismiss");
    await gym.locator('[data-game="0"]').click();
    await writing.fill("Unfinished");
    await click("exit");
    await page.reload();
    await ready();
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:"reduce"});
    await open();
    assert(await gym.evaluate(el => el.hasAttribute("data-still") && el.querySelector(".g-stage").scrollWidth <= innerWidth));
    await click("history");
    assert.equal(await details.count(),0);
    await get("panel").getByText("Loved",{exact:true}).click();
    await details.first().waitFor();
    assert.equal(await details.count(),1);
    const saved = await details.first().locator("pre").textContent();
    for (const value of answers) assert(saved.includes(value));
    assert(!saved.includes("private-"));
    await click("dismiss");
    await gym.locator('[data-game="0"]').click();
    await writing.fill("discard this now");
    await click("clear-exit");
    await page.locator("[data-app-dialog-accept]").click();
    await open();
    await click("history");
    assert.equal(await details.count(),0);
    await click("dismiss");
    await gym.locator('[data-game="0"]').click();
    await writing.fill("second saved piece");
    await click("finish");
    await get("reward").locator(".g-heart").click();
    await get("reward").getByText("♥ Loved").waitFor();
    await click("again");
    await writing.fill("not part of the saved piece");
    await click("history");
    await get("panel").getByText("Loved",{exact:true}).click();
    await details.first().waitFor();
    assert.equal(await details.count(),2);
    assert((await details.first().locator("pre").textContent()).includes("second saved piece"));
    assert.deepEqual(errors,[]);
    console.log("PASS: G1 games, Recent, retry, Loved, privacy, editor selection and narrow layout");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
