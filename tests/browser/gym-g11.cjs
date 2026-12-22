/* G11 Spark suite: punctuation chords, Dark Side games, 3D biomes & Plot models,
   Character Interview jump, 5th Homeward Bridge, Alt+C copy-return, fresh warm-ups. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { sparkKey } = require("./gym-keyboard.cjs");

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(8000);
    const errors = [], saves = [], requests = [];
    page.on("pageerror", e => { errors.push(e.message); console.error(e); });
    page.on("console", m => { if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });

    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url + "/__browser_test__")).json()).isolated);
    await page.request.post(url + "/__browser_test__/reset");

    await page.addInitScript(() => {
      window.gymOscCount = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.gymOscCount++;
        return start.apply(this, args);
      };
      window.copiedClipboard = null;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: async text => { window.copiedClipboard = text; } },
      });
    });

    await page.goto(url);
    await page.waitForFunction(() => window.verwrityEditor);
    await page.evaluate(() => {
      document.querySelector("#start-dialog")?.close();
      verwrityEditor.selectSourceRange(4, 12);
    });
    page.on("request", r => {
      if (r.method() === "POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
      else requests.push(r.url() + " " + (r.postData() || ""));
    });

    const desk = () => page.evaluate(() => [
      verwrityEditor.sceneId, verwrityEditor.getText(), verwrityEditor.getSelectedRange(),
    ]);
    const original = await desk();
    const gym = page.locator("#gym"), input = gym.locator("textarea");
    const get = k => gym.locator("[data-" + k + "]:visible");
    const press = k => page.keyboard.press(sparkKey(k));
    const keys = async (...ks) => { for (const k of ks) await press(k); };
    const write = text => page.keyboard.insertText(text);
    const notes = () => page.evaluate(() => window.gymOscCount);
    const love = async () => {
      await press("Alt+l");
      await get("reward").getByText("♥ Loved").waitFor();
    };

    // 1. Open Spark and verify live musical key-taps & punctuation chords in freewrite mode (2).
    await press("Alt+g");
    await page.waitForFunction(() => document.querySelector("#gym").dataset.renderer === "three");
    await keys("Alt+t", "3");
    assert.equal(await gym.getAttribute("data-mode-id"), "2");

    let count = await notes();
    await page.keyboard.type("a");
    const afterLetter = await notes();
    assert(afterLetter > count, "Letter should trigger soft melodic tap");

    const spaceVoices = [];
    for (let w = 1; w <= 4; w++) {
      const beforeSpace = await notes();
      await page.keyboard.type(" ");
      spaceVoices.push((await notes()) - beforeSpace);
      await page.waitForTimeout(95);
    }
    assert.deepEqual(spaceVoices, [1, 2, 3, 4], "Each space should add another voice to the chord");

    for (const mark of [",", "-", "\"", "?", "!", "."]) {
      const beforeMark = await notes();
      await page.keyboard.type(mark);
      const afterMark = await notes();
      assert(afterMark >= beforeMark + 2, "Punctuation " + mark + " should play chord");
    }
    // Full stop advanced the local chord progression, so the next space starts from 1 note again.
    await page.waitForTimeout(95);
    const beforeResetSpace = await notes();
    await page.keyboard.type(" ");
    assert.equal((await notes()) - beforeResetSpace, 1, "Space after chord change should start from 1 note again");
    const beforePara = await notes();
    await press("Enter");
    const afterPara = await notes();
    assert(afterPara >= beforePara + 3, "Paragraph break in freewriting should swell bass chord");

    const beforeBackspace = await notes();
    await press("Backspace");
    assert.equal(await notes(), beforeBackspace, "Backspace must stay silent");

    await press("Alt+s");
    const mutedCount = await notes();
    await page.keyboard.type("Silent!");
    assert.equal(await notes(), mutedCount, "Muted sound must emit zero oscillators");
    await press("Alt+s");

    // 2. Star Map 17-star compass strip + Infinite Library sky & Library hearth score + 3D dome.
    await press("Alt+t");
    const sectorDots = gym.locator("[data-sector-strip] button");
    assert.equal(await sectorDots.count(), 17);
    await sectorDots.nth(13).click();
    assert.equal(await gym.locator("[data-region]").textContent(), "The Dark Side");

    // Open My galaxy (Alt+Z), select Infinite Library sky (6) and Library hearth score (4).
    await press("Alt+z");
    assert.equal(await gym.getAttribute("data-overlay"), "galaxy");
    await press("ArrowLeft"); // wraps sky 0 -> 6 (Infinite Library)
    assert.equal(await gym.getAttribute("data-sky"), "6");
    const musicBtn = get("panel").getByRole("button", { name: /^Music · / });
    await musicBtn.focus();
    await press("ArrowLeft"); // wraps music 0 -> 4 (Library hearth)
    assert.match(await musicBtn.innerText(), /Library hearth/);
    await page.waitForTimeout(180);
    await press("Escape");

    // 3. Play all four Dark Side games (64..67) and verify 3D models & snapshots.
    await keys("Alt+t");
    await gym.locator("[data-sector-strip] button").nth(13).click();
    await press("1");
    assert.equal(await gym.getAttribute("data-mode-id"), "64");
    await write("private-redact hidden lantern glows softly tonight");
    assert.match(await get("tally").textContent(), /6 words ready to redact/);
    await press("Enter");
    assert.equal(await get("step").textContent(), "2 / 2");
    const chips = gym.locator(".g-train-bank[data-redact-bank] .g-redact-chip");
    assert.equal(await chips.count(), 6);
    await keys("Alt+2", "Alt+4", "Alt+6");
    assert.equal(await input.inputValue(), "private-redact lantern softly");
    await press("Alt+0"); // invert selection
    assert.equal(await input.inputValue(), "hidden glows tonight");
    await chips.nth(0).click(); // unredact first word too
    assert.equal(await input.inputValue(), "private-redact hidden glows tonight");
    await press("Enter");
    await love();
    assert.equal(saves[0].game, "The Redactor");
    assert(saves[0].text.includes("Hidden message\nprivate-redact hidden glows tonight"));
    assert(saves[0].text.includes("Original paragraph\nprivate-redact hidden lantern glows softly tonight"));

    // 65 · Margin Notes
    await keys("Alt+t");
    await gym.locator("[data-sector-strip] button").nth(13).click();
    await press("2");
    assert.equal(await gym.getAttribute("data-mode-id"), "65");
    assert.equal(await gym.getAttribute("data-margin-side"), "0");
    await write("Clause one: keep off the grass.");
    await press("Enter");
    assert.equal(await gym.getAttribute("data-margin-side"), "1");
    await write("private-margin except after midnight");
    for (let turn = 2; turn < 6; turn++) {
      await press("Enter");
      await write("Note " + turn);
    }
    await press("Enter");
    await love();
    assert.equal(saves[1].game, "Margin Notes");
    assert(saves[1].text.includes("↳ ["));
    assert(saves[1].text.includes("private-margin except after midnight"));

    // 66 · The Alibi & 67 · Empty Room
    for (const [slot, id, title] of [["3", "66", "The Alibi"], ["4", "67", "Empty Room"]]) {
      await keys("Alt+t");
      await gym.locator("[data-sector-strip] button").nth(13).click();
      await press(slot);
      assert.equal(await gym.getAttribute("data-mode-id"), id);
      await page.waitForTimeout(140);
      for (let step = 0; step < 3; step++) {
        await write("private-dark-" + id + "-" + step);
        await press("Enter");
      }
      await love();
      assert.equal(saves.at(-1).game, title);
    }

    // 4. Visit standalone Plot 3D worlds (12, 13, 15, 16, 17) under Aurora (1) and Rain on glass (4) biomes.
    await keys("Alt+z", "ArrowRight", "ArrowRight", "Escape"); // sky 6 -> 0 -> 1 (Aurora)
    for (const query of ["borrowed eyes", "five sentences", "butterfly"]) {
      await press("Alt+t");
      await page.keyboard.type(query);
      await press("Enter");
      await page.waitForTimeout(120);
    }
    await keys("Alt+z", "ArrowRight", "ArrowRight", "ArrowRight", "Escape"); // sky 1 -> 4 (Rain on glass)
    for (const query of ["fractal tree", "evolution"]) {
      await press("Alt+t");
      await page.keyboard.type(query);
      await press("Enter");
      await write("Root branch");
      await press("Alt+ArrowDown");
      await page.waitForTimeout(120);
    }

    // 5. Character in a Flash -> Alt+I Interview them -> discard name from Recent clears context.
    await keys("Alt+m", "Alt+t", "2");
    assert.equal(await gym.getAttribute("data-mode-id"), "1");
    await write("private-Corin");
    await press("Enter");
    await write("Scottish");
    await press("Enter");
    await write("Observant");
    await press("Enter");
    await write("Found the key");
    assert(await get("interview").isVisible());
    await press("Alt+i");
    assert.equal(await gym.getAttribute("data-mode-id"), "43");
    assert.equal(await get("context").textContent(), "private-Corin · Answer in their voice.");
    // Discard private-Corin from Recent and verify active interview drops the discarded name.
    await keys("Alt+h", "ArrowDown", "Enter");
    await get("panel").locator("details").first().getByRole("button", { name: "Discard", exact: true }).press("Enter");
    await press("Escape");
    assert.equal(await get("context").textContent(), "Answer as a character of your choice.");

    // 6. 5th Homeward Bridge (Alt+B, 5 · The Object Between Them) + Alt+C Copy & return to novel.
    await keys("Alt+b", "Alt+n");
    await write("Maren");
    await press("Enter");
    await write("Ivo");
    await press("Enter");
    await press("5");
    assert.equal(await gym.getAttribute("data-mode-id"), "63");
    assert.equal(await get("context").textContent(), "Maren · Ivo");
    await write("A cracked brass compass");
    await press("Enter");
    await write("Maren nudges it first");
    await press("Enter");
    await write("Ivo pockets it at the door");
    await press("Alt+k");
    assert((await get("reading").textContent()).includes("Ivo pockets it at the door"));
    await press("Alt+c");
    await gym.waitFor({ state: "hidden" });
    assert.deepEqual(await desk(), original);
    const copied = await page.evaluate(() => window.copiedClipboard);
    assert(copied.includes("Maren · Ivo") && copied.includes("Ivo pockets it at the door"));

    // 7. Three-minute warm-up (Alt+E, Alt+D) draws fresh catalogue prompts on consecutive runs.
    await keys("Alt+g", "Alt+e", "Alt+u", "Alt+d");
    assert.match(await get("mode").textContent(), /Three-minute warm-up · 1 of 3/);
    const firstWarmupCue = await get("question").textContent();
    await keys("Control+Enter", "Control+Enter", "Control+Enter");
    await gym.waitFor({ state: "hidden" });

    await keys("Alt+g", "Alt+e", "Alt+u", "Alt+d");
    const secondWarmupCue = await get("question").textContent();
    assert.notEqual(secondWarmupCue, firstWarmupCue, "Warm-up should draw unseen catalogue prompts");
    await press("Alt+g");
    await gym.waitFor({ state: "hidden" });
    assert.deepEqual(await desk(), original);

    // 8. Strict privacy assertions.
    assert(!requests.some(s => /private-(redact|margin|dark|Corin)/.test(s)));
    assert(!/private-(redact|margin|dark|Corin)/.test(
      await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    ));
    assert.deepEqual(errors, []);
    console.log("PASS: G11 punctuation chords, Dark Side games, 3D biomes & Plot models, Character Interview jump, 5th Bridge, Alt+C copy-return and fresh warm-ups");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
