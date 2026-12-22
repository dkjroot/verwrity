// G5 flow on the isolated local desk.
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async () => {
  const browser = await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL || undefined});
  try {
    const p = await browser.newPage({viewport:{width:1280,height:800}});
    p.setDefaultTimeout(7000);
    const errors=[], saves=[];
    p.on("pageerror",e=>errors.push(e.message));
    const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await p.request.get(url+"/__browser_test__")).json()).isolated);
    await p.request.post(url+"/__browser_test__/reset");
    await p.goto(url);
    await p.waitForFunction(()=>window.verwrityEditor);
    await p.evaluate(()=>document.querySelector("#start-dialog")?.close());
    const original = await p.evaluate(()=>verwrityEditor.getText());
    const gym=p.locator("#gym"), input=gym.locator("textarea");
    const get=k=>gym.locator("[data-"+k+"]:visible");
    const press=k=>p.keyboard.press(k);
    const write=value=>p.keyboard.insertText(value);
    const checkFocus=async()=>assert(await input.evaluate(el=>el===document.activeElement));
    const answer=async value=>{ await checkFocus(); await write(value); await press("Enter"); };
    const mode=async id=>assert.equal(await gym.getAttribute("data-mode-id"),String(id));
    const travel=async (page,slot,id)=>{
      await press("Alt+t");
      for (let i=1;i<page;i++) await press("ArrowRight");
      await press(String(slot));
      await mode(id);
      await checkFocus();
    };
    const love=async()=>{
      await press("Alt+l");
      await get("reward").getByText("♥ Loved").waitFor();
      await checkFocus();
    };
    p.on("request",r=>{
      if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
    });
    await press("Alt+g");

    await travel(3,1,11);
    const name=await get("question").innerText();
    await press("Alt+w");
    for (let i=0;i<6;i++) await answer("secret-line-"+i);
    await mode(12);
    assert((await get("question").innerText()).includes(name));
    await love();
    for (let i=0;i<3;i++) await answer("secret-view-"+i);
    await mode(13);
    await love();
    assert(await get("progress").locator("button").nth(4).isDisabled());
    for (let i=0;i<5;i++) await answer("Story "+i+".");
    await love();
    assert.deepEqual(saves.map(v=>v.game),["Subtext","Borrowed Eyes","Five Sentences"]);
    assert(!saves[1].text.includes("secret-line-"));
    assert(!saves[2].text.includes("secret-"));
    assert(saves[2].text.includes("Story 0. Story 1. Story 2. Story 3. Story 4."));

    await travel(3,4,14);
    const parts=()=>gym.locator(".g-plot-wheels button").evaluateAll(buttons=>buttons.map(b=>b.lastChild.textContent));
    const [person,place,problem]=await parts();
    await write("Keep the first words");
    await press("Alt+1");
    await press("Alt+0");
    const reroll=await parts();
    assert.equal(reroll[0],person);
    assert.notEqual(reroll[1],place);
    assert.notEqual(reroll[2],problem);
    assert.equal(await input.inputValue(),"Keep the first words");
    await press("Enter");
    await love();
    assert(saves.at(-1).text.includes(reroll.join(" · ")));

    await travel(4,1,15);
    await press("Alt+m");
    const full=await get("context").innerText();
    await press("Alt+0");
    assert(full.startsWith(await get("context").innerText()));
    assert.notEqual(full,await get("context").innerText());
    for (let i=0;i<10;i++) await answer("Cause "+i);

    await p.setViewportSize({width:390,height:844});
    for (const id of [16,17]) {
      await travel(4,id-14,id);
      await write("private-root-"+id);
      await press("Alt+ArrowDown");
      assert.equal(await get("context").innerText(),"private-root-"+id);
      await write("first fork");
      await press("Alt+h");
      await press("Escape");
      assert.equal(await input.inputValue(),"first fork");
      await press("Alt+0");
      assert.equal(await input.inputValue(),"private-root-"+id);
      await press("Enter");
      await write("sibling");
      await press("Alt+ArrowDown");
      assert.equal(await input.inputValue(),"");
      assert(await gym.evaluate(el=>el.querySelector(".g-stage").scrollWidth<=innerWidth));
      await press("Control+Enter");
      await love();
      const text=saves.at(-1).text;
      assert(text.includes("private-root-"+id) && text.includes("first fork") && text.includes("sibling"));
    }
    assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes("private-root-"));
    await press("Alt+g");
    await gym.waitFor({state:"hidden"});
    assert.equal(await p.evaluate(()=>verwrityEditor.getText()),original);
    assert.deepEqual(errors,[]);
    console.log("PASS: G5 workout, separate hearts, locked worlds, causality, two branching games, keyboard and narrow UI");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
