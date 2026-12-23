/* Use the real offline spelling endpoint and the manuscript context menu. */
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1180, height: 720 } });
    page.setDefaultTimeout(8000);
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert.equal((await (await page.request.get(url + "/__browser_test__")).json()).isolated, true);
    await page.request.post(url + "/__browser_test__/reset");
    const errors = [];
    let lookups = 0;
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      if (request.url().endsWith("/spell-check") && !request.postData().includes('name="live"')) lookups++;
    });
    await page.goto(url);
    await page.evaluate(() => document.querySelector("#start-dialog")?.close());
    const text = "😀 Recieve a letter.\n\nRecieve another. TEH end.\n\nDnipro, performatively, bloviating.";
    const read = () => page.evaluate(() => window.verwrityEditor.getText());
    const marks = page.locator(".verwrity-spelling-error");
    const menu = page.locator("[data-wiki-selection-menu]");
    const spelling = menu.locator("[data-spelling-menu]");
    const choices = spelling.locator("[data-spelling-choices]");
    const rightClick = locator => locator.click({ button: "right" });
    await page.evaluate(async text => {
      window.verwrityEditor.setText(text);
      await window.verwritySetAnnotationPreference("spelling", { enabled: true });
    }, text);
    await marks.nth(2).waitFor();
    assert.deepEqual(await marks.allTextContents(), ["Recieve", "Recieve", "TEH"]);
    await rightClick(marks.nth(1));
    const receive = choices.getByRole("button", { name: "Receive", exact: true });
    await receive.waitFor();
    assert.equal(await read(), text);
    assert(await menu.locator("[data-word-dictionary]").isVisible());
    assert(await menu.locator("[data-thesaurus]").isVisible());
    if (process.env.SPELLING_SCREENSHOT) {
      await page.waitForTimeout(300);
      await menu.screenshot({ path: process.env.SPELLING_SCREENSHOT });
    }
    await receive.click();
    await menu.waitFor({ state: "hidden" });
    const corrected = text.replace("Recieve another", "Receive another");
    assert.equal(await read(), corrected, "only the exact occurrence changes, preserving initial capitals");
    await page.keyboard.press("ControlOrMeta+z");
    assert.equal(await read(), text, "one Undo restores the misspelling");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    assert.equal(await read(), corrected);
    await marks.filter({ hasText: "Recieve" }).waitFor();
    await rightClick(marks.filter({ hasText: "Recieve" }));
    await receive.waitFor();
    assert.equal(lookups, 1, "cached correction is reused after undo and redo");
    await page.keyboard.press("Escape");
    const upper = marks.filter({ hasText: "TEH" });
    await upper.hover();
    await page.waitForFunction(() => document.querySelector('[data-verwrity-spelling-word="TEH"]').title.includes("the"));
    await rightClick(upper);
    await choices.getByRole("button", { name: "THE", exact: true }).click();
    assert.equal(await read(), corrected.replace("TEH", "THE"));
    assert.equal(lookups, 2, "menu reuses the hover lookup");
    assert(await page.evaluate(() => window.verwritySaveActiveScene()));
    await page.reload();
    await page.evaluate(() => document.querySelector("#start-dialog")?.close());
    await marks.first().waitFor();
    assert.equal(await read(), corrected.replace("TEH", "THE"), "corrections survive reload");

    // A late lookup cannot repopulate another menu or replace a newer draft.
    let release;
    const held = new Promise(resolve => { release = resolve; });
    await page.route("**/scene/*/spell-check", async route => {
      await held;
      await route.fulfill({ json: { annotations: [{ word: "Recieve", suggestions: ["receive"] }] } });
    }, { times: 1 });
    const pending = page.waitForRequest("**/scene/*/spell-check");
    await marks.first().hover();
    await pending;
    const inFlight = lookups;
    await rightClick(marks.first());
    await choices.getByText("Checking suggestions…").waitFor();
    assert.equal(lookups, inFlight, "right-click shares the pending hover request");
    await page.evaluate(() => window.verwrityEditor.setText("The new draft."));
    release();
    await menu.waitFor({ state: "hidden" });
    await page.waitForTimeout(350);
    assert.equal(await read(), "The new draft.");
    assert.equal(await choices.locator("button").count(), 0);
    await page.evaluate(() => window.verwrityEditor.setText("Recieve again."));
    await marks.first().waitFor();
    await page.evaluate(() => window.verwrityEditor.setTypewriterMode(true));
    await rightClick(marks.first());
    await menu.waitFor();
    assert.equal(await spelling.isVisible(), false, "locked text has no replacement action");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.verwrityEditor.setTypewriterMode(false));
    await rightClick(marks.first());
    await receive.waitFor();
    await page.evaluate(() => window.verwritySetAnnotationPreference("spelling", { enabled: false }));
    await menu.waitFor({ state: "hidden" });
    assert.equal(await read(), "Recieve again.");
    assert.deepEqual(errors, []);
    console.log("PASS: spelling menu, repeated words, case, undo/redo, save, hover cache, stale and locked targets.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
