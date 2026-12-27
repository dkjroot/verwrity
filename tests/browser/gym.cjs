/* Exercise the real local archive and simulate a missing acknowledgement. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async () => {
  // Pure shuffle and rotation checks live in gym-catalogue.cjs.
  const browser = await chromium.launch({headless:true});
  try {
    const page = await browser.newPage({ viewport:{width:1440,height:900} });
    page.setDefaultTimeout(6000);
    const errors = [], requests = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", m => { if (/THREE.*Shader Error/.test(m.text())) errors.push(m.text()); });
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    const marker = await page.request.get(url + "/__browser_test__");
    assert(marker.ok() && (await marker.json()).isolated, "Requires isolated test server");
    await page.request.post(url + "/__browser_test__/reset");
    await page.addInitScript(() => {
      window.gymNotes = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        window.gymNotes++;
        return start.apply(this,args);
      };
    });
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
    const mode = () => gym.getAttribute("data-mode-id");
    const game = async id => {
      await click("games");
      await gym.locator('[data-game="'+id+'"]').click();
    };
    const option = async name => { await click("settings"); await click(name); };
    const open = () => page.locator("[data-gym-open]").click();
    const press = key => page.keyboard.press(sparkKey(key));
    async function activate(control) {
      for (let i=0;i<18;i++) {
        if (await control.evaluate(el => document.activeElement === el)) return press("Enter");
        await press("Tab");
      }
      assert.fail("Unreachable by Tab: " + control);
    }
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
    await press("Alt+g");
    await page.waitForFunction(() => document.querySelector("#gym textarea") === document.activeElement);
    console.log("Cold start to focused input " + (Date.now()-started) + " ms");
    assert.equal(await get("sound").getAttribute("aria-pressed"),"true");
    assert.equal(await get("motion").getAttribute("aria-pressed"),"true");
    // A chime consists of a fundamental and a soft overtone.
    const openingNotes=await page.evaluate(() => window.gymNotes);
    assert.equal(openingNotes,2);
    await press("Alt+s");
    assert.equal(await get("sound").getAttribute("aria-pressed"),"false");
    await page.waitForFunction(() => document.querySelector("[data-save-status]").dataset.state === "saved");
    assert.equal(await get("map").count(),0);
    await page.waitForFunction(() => document.querySelector("#gym").dataset.renderer === "three");
    assert.equal(await writing.evaluate(el => getComputedStyle(el).borderTopWidth),"0px");
    const trip = [await mode()];
    for (let i=0;i<2;i++) {
      await writing.press("Control+Enter");
      assert(await gym.getAttribute("data-flying"));
      trip.push(await mode());
    }
    assert.equal(new Set(trip).size,3);
    assert.equal(await page.evaluate(() => window.gymNotes),openingNotes);
    await press("Alt+m");
    assert.equal(await get("motion").getAttribute("aria-pressed"),"false");
    await press("Alt+g");
    assert.deepEqual(await desk(),before);
    await press("Alt+g");
    assert.equal(await get("sound").getAttribute("aria-pressed"),"false");
    assert.equal(await get("motion").getAttribute("aria-pressed"),"false");
    await press("Alt+m");
    await press("Alt+s");
    assert.equal(await page.evaluate(() => window.gymNotes),openingNotes+2);
    await press("Escape");
    // A held Escape should leave options open, never close the Gym
    // underneath them after a rapid exit/re-entry.
    const heldEscape = () => page.evaluate(() => !document.activeElement.dispatchEvent(
      new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true,repeat:true})
    ));
    assert(await heldEscape());
    assert(await gym.evaluate(el => el.open && el.querySelector("[data-drawer]").open));
    await press("Escape");
    assert(await writing.evaluate(el => document.activeElement===el));
    assert(await heldEscape());
    assert(await gym.evaluate(el => el.open && !el.querySelector("[data-drawer]").open));
    await press("Escape");
    await activate(get("panel").getByText("Star map",{exact:true}));
    await activate(get("mood"));
    await activate(get("panel").locator("button").nth(0));
    await game(1);
    assert.equal(await get("question").innerText(),"Character name");
    await press("Escape");
    await activate(get("classic"));
    const answers = ["Nell 🔭", "Welsh", "Fair", "Her dad went to prison."];
    for (const value of answers) {
      assert.equal(await get("question").innerText(),["Character name","Nationality","Personality trait","Turning point in their life"][answers.indexOf(value)]);
      await page.keyboard.insertText(value);
      if (value === answers[3]) break;
      await writing.press("Enter");
    }
    await writing.dispatchEvent("keydown",{key:"+",isComposing:true});
    await writing.dispatchEvent("keydown",{key:"+",ctrlKey:true});
    assert.equal(await get("bonus").count(),1);
    await page.keyboard.down("Shift");
    await page.keyboard.down("Equal");
    await page.keyboard.down("Equal");
    await page.keyboard.up("Equal");
    await page.keyboard.up("Shift");
    assert.equal(await get("step").innerText(),"5 / 5");
    assert.equal(await writing.inputValue(),"");
    await press("Alt+ArrowUp");
    assert.equal(await writing.inputValue(),answers[3]);
    await press("Enter");
    await page.keyboard.insertText("The eighth key");
    await press("Enter");
    const second = await mode();
    assert.notEqual(second,"1");
    await press("Escape");
    await get("keys").waitFor();
    await press("Alt+r");
    assert((await get("reading").innerText()).includes(answers[3]));
    await press("Escape");
    assert(await writing.evaluate(el => el === document.activeElement));
    await writing.press("Control+Enter");
    assert.equal(new Set(["1",second,await mode()]).size,3);
    assert(await gym.getAttribute("data-flying"));
    await game(0);
    await writing.press("x");
    assert.equal(await writing.inputValue(),"x");
    assert.equal(await gym.getAttribute("data-flying"),null);
    for (const value of ["private-amber","", "blue", "blue", "<script>"]) {
      await writing.fill(value);
      await writing.press("Enter");
    }
    assert.notEqual(await mode(),"0");
    assert.equal(await get("bonus").count(),0);
    await writing.dispatchEvent("keydown",{key:"Enter",repeat:true});
    await writing.dispatchEvent("keydown",{key:"Enter",isComposing:true});
    assert.equal(await get("prev").count(),0);
    await game(2);
    assert.equal(await mode(),"2");
    await page.waitForFunction(() => !document.querySelector("#gym").hasAttribute("data-flying"));
    assert(await writing.evaluate(el => el === document.activeElement));
    await option("blank");
    await option("fade");
    await option("sprint");
    await press("NumpadAdd");
    assert.equal(await writing.inputValue(),"+");
    await writing.fill("private-copper");
    await writing.press("Enter");
    await writing.press("Enter");
    await page.keyboard.insertText("A last line.");
    await writing.press("ControlOrMeta+s");
    assert.equal(await writing.inputValue(),"private-copper\n\nA last line.");
    await writing.press(sparkKey("Alt+h"));
    const frozen = await get("time").textContent();
    await page.waitForTimeout(1150);
    assert.equal(await get("time").textContent(),frozen);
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
    await first.getByText("♡ Retry").waitFor();
    assert(await first.locator("summary").evaluate(el=>el===document.activeElement));
    await activate(first.getByText("♡ Retry"));
    await first.getByText("♥ Loved",{exact:true}).waitFor();
    assert(await first.locator("summary").evaluate(el=>el===document.activeElement));
    await page.keyboard.press("Escape");
    await writing.waitFor();
    assert(await writing.evaluate(el => el === document.activeElement));
    assert.equal(await writing.inputValue(),"private-copper\n\nA last line.");
    await click("finish");
    assert.notEqual(await mode(),"2");
    await click("reread");
    assert.equal(await get("reading").textContent(),"private-copper\n\nA last line.");
    await click("dismiss");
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
    await game(0);
    await writing.fill("Unfinished");
    await click("exit");
    await page.reload();
    await ready();
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:"reduce"});
    await open();
    assert.equal(await get("motion").getAttribute("aria-pressed"),"true");
    await press("Alt+m");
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
    await game(0);
    await writing.fill("discard this now");
    await click("clear-exit");
    await page.locator("[data-app-dialog-accept]").click();
    await open();
    await click("history");
    assert.equal(await details.count(),0);
    await click("dismiss");
    await game(0);
    await writing.fill("second saved piece");
    await click("finish");
    assert.equal(await gym.getAttribute("data-flying"),null);
    assert.notEqual(await mode(),"0");
    await writing.fill("not part of the saved piece");
    await press("Alt+l");
    await get("reward").getByText("♥ Loved").waitFor();
    assert.equal(await writing.inputValue(),"not part of the saved piece");
    await click("history");
    await get("panel").getByText("Loved",{exact:true}).click();
    await details.first().waitFor();
    assert.equal(await details.count(),2);
    assert((await details.first().locator("pre").textContent()).includes("second saved piece"));
    await click("dismiss");
    await click("exit");
    // A machine with WebGL disabled must still get an immediate writing
    // surface and a working shuffle, with no invisible flight blocking it.
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        if (type === "webgl2" && this.closest("#gym")) return null;
        return original.call(this,type,...args);
      };
    });
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.reload();
    await ready();
    await open();
    await page.waitForFunction(() => document.querySelector("#gym").dataset.renderer === "unavailable");
    const initial = await mode();
    await writing.fill("No graphics");
    await writing.press("Control+Enter");
    assert.notEqual(await mode(),initial);
    assert.equal(await gym.getAttribute("data-flying"),null);
    assert(await writing.evaluate(el => el === document.activeElement));
    await game(1);
    for (let i=0;i<3;i++) await press("Enter");
    await press("NumpadAdd");
    assert.equal(await get("step").innerText(),"5 / 5");
    assert.equal(await writing.inputValue(),"");
    assert.deepEqual(errors,[]);
    console.log("PASS: keyboard play, sound and motion, Three.js flights, Recent, retry, Loved, privacy, editor selection, narrow layout and WebGL fallback");
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
