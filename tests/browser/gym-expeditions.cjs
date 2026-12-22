// Run only on the isolated synthetic desk with Playwright's bundled Chromium.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(7000);
    const errors=[], saves=[], otherRequests=[];
    page.on("pageerror",error=>errors.push(error.message));
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.goto(url);
    await page.waitForFunction(()=>window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
    page.on("request",request=>{
      if (request.method()==="POST" && request.url().endsWith("/gym/loved")) saves.push(request.postDataJSON());
      else otherRequests.push(request.url()+" "+request.postData());
    });
    const gym=page.locator("#gym"), input=gym.locator("textarea");
    const get=key=>gym.locator("[data-"+key+"]:visible");
    const keys=async(...values)=>{ for (const k of values) await page.keyboard.press(sparkKey(k)); };
    const write=async value=>{
      assert(await input.evaluate(el=>el===document.activeElement));
      await page.keyboard.insertText(value);
    };
    const desk=()=>page.evaluate(()=>[verwrityEditor.sceneId,verwrityEditor.getText(),verwrityEditor.getSelectedRange()]);
    const before=await desk();
    const back=async()=>{
      await gym.waitFor({state:"hidden"});
      assert.deepEqual(await desk(),before);
    };
    const next="Control+Enter", fork="Alt+x";
    const launch=async (...values)=>keys("Alt+g","Alt+e",...values);

    await launch();
    assert.equal(await get("trip-list").locator("button").count(),10);
    const planets=gym.locator(".g-trip-chart [data-planet]");
    for (let row=0;row<10;row++) {
      const ids=await planets.evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.planet)));
      assert(ids.every(Number.isInteger));
      assert.equal(ids.length,new Set(ids).size);
      assert(ids.length>=3 && ids.length<=6);
      if (row<9) await keys("ArrowDown");
    }
    for (let row=0;row<9;row++) await keys("ArrowUp");
    await keys("ArrowRight","Enter");
    assert.match(await get("mode").textContent(),/The last lighthouse/);
    await write("private-beacon");
    await keys(fork);
    assert.match(await get("path").innerText(),/Tidal cave/);
    await keys(fork);
    assert.match(await get("path").innerText(),/Offshore/);
    assert.equal(await input.inputValue(),"private-beacon");
    await keys(next);
    assert.match(await get("context").innerText(),/Mirror/);
    await keys(next,next);
    assert.match(await get("context").innerText(),/Broken clock/);
    assert.equal(await get("arcade-count").count() ? await get("arcade-count").innerText() : "","");
    await keys(next);
    await back();

    // Pick a different stage, then change the die without touching the draft.
    await launch("7",next,fork,next);
    assert.match(await get("context").innerText(),/paint is still wet/);
    await write("private-portrait");
    await keys("ArrowLeft",fork,"Alt+h","Escape");
    assert.equal(await input.inputValue(),"private-portrait");
    assert.equal(await input.evaluate(el=>el.selectionStart),"private-portrait".length-1);
    assert.match(await get("context").innerText(),/sitter starts shouting/);
    await keys(next,"Alt+l");
    await get("reward").getByText("♥ Loved").waitFor();
    assert.equal(saves[0].game,"The art of the theft");
    assert(saves[0].text.includes("private-portrait"));
    assert(saves[0].text.includes("sitter starts shouting"));
    assert(!saves[0].text.includes("paint is still wet"));
    await keys(fork,next);
    assert.match(await get("context").innerText(),/Shrinking ray/);
    await write("private-headline one two three four five six");
    assert.equal(await get("trip-meter").textContent(),"7 / 6 words");
    await keys("Alt+k");
    assert((await get("reading").innerText()).includes("five six"));
    assert(!(await get("reading").innerText()).includes("private-portrait"));
    await keys("Escape");
    await back();

    await page.setViewportSize({width:390,height:844});
    await launch("8",next);
    assert.equal(await get("trip-meter").textContent(),"0 / 10 words");
    await keys(next,next,next,fork,fork);
    assert.match(await get("context").innerText(),/own voice takes over/);
    await keys(next,next);
    await back();

    await launch("9",fork,fork,next);
    assert.match(await get("question").innerText(),/resignation letter/);
    await keys(next,fork,next);
    assert.match(await get("question").innerText(),/breakfast/);
    assert(await gym.evaluate(el=>el.querySelector(".g-stage").scrollWidth<=innerWidth));
    await keys(next);
    await back();

    // Zero is a real shortcut. Untimed must apply even to a timed ending.
    await launch("Alt+u","0",next,next,next,fork,fork,next);
    assert.match(await get("mode").textContent(),/The overnight bus/);
    assert.equal(await gym.getAttribute("data-mode-id"),"8");
    assert.equal(await get("arcade-count").count() ? await get("arcade-count").innerText() : "","");
    await write("private-bus");
    await keys("Alt+t");
    await get("map").waitFor();
    await keys("Alt+h");
    assert((await get("panel").textContent()).includes("private-bus"));
    await keys("Escape","Alt+g");
    await back();
    assert.equal(saves.length,1);
    assert(!otherRequests.some(text=>/private-(beacon|portrait|headline|bus)/.test(text)));
    assert(!/private-(beacon|portrait|headline|bus)/.test(
      await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
    assert.deepEqual(errors,[]);
    console.log("PASS: five new expeditions, route changes, editable twists, word targets, untimed ending, history and return");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
