// G7 story games and fork selection on the isolated desktop.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async () => {
  const browser = await chromium.launch({headless:true});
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
    const press=k=>p.keyboard.press(sparkKey(k));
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

    p.on("console",message=>{
      if (/Shader Error|GL_INVALID/.test(message.text())) errors.push(message.text());
    });
    await p.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    await travel(12,1,44);
    for (let i=0;i<5;i++) await answer("Object "+i);
    await travel(12,2,45);
    await answer("A new opening.");
    await travel(12,3,46);
    for (let i=0;i<12;i++) {
      assert.equal(await get("step").innerText(),(i+1)+" / 12");
      await answer("Disaster "+i+".");
    }
    await love();
    assert(saves[0].text.includes("Disaster 11."));
    await travel(12,4,47);
    await answer("A train whistle.");
    const rejected=await get("question").innerText();
    await write("A private-secret.");
    await press("Alt+0");
    const chosen=await get("question").innerText();
    assert.notEqual(rejected,chosen);
    assert.equal(await input.inputValue(),"A private-secret.");
    await press("Enter");
    await press("Alt+ArrowUp");
    assert.equal(await get("question").innerText(),chosen);
    await press("Alt+h");
    await press("Escape");
    await press("Enter");
    await press("Alt+m");
    for (let i=2;i<7;i++) {
      if (i%2) await press("Alt+0");
      await answer("A new sentence "+i+".");
    }
    await love();
    assert.deepEqual(saves.map(entry=>entry.game),["The Escalator","The Sentence Serpent"]);
    assert(saves[1].text.includes(chosen));
    assert(!saves[1].text.includes(rejected));
    assert(!saves[1].text.includes("Disaster 11."));
    assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes("private-secret"));
    await press("Alt+g");
    await gym.waitFor({state:"hidden"});
    assert.equal(await p.evaluate(()=>verwrityEditor.getText()),original);
    assert.deepEqual(errors,[]);
    console.log("PASS: four story games, twelve stages, editable forks, still mode and isolated hearts");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
