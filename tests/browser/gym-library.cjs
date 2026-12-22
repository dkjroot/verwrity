// Observatory and Infinite Library. Synthetic answers stay local apart
// from explicit hearts, including the optional Last Train word bank.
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

    const steps=[1,1,9,1,1,3,6,5];
    for (let id=36;id<=43;id++) {
      const i=id-36;
      await travel(10+Math.floor(i/4),1+(i%4),id);
      if (id===38) {
        for (let stop=0;stop<8;stop++) await answer("train"+stop+" station");
        await write("terminus");
        assert.equal(await get("tally").innerText(),"1 / 9 words");
        await press("Alt+0");
        await checkFocus();
        assert.equal(await get("step").innerText(),"10 / 10");
        await press("Alt+2");
        await press("Alt+1");
        await press("Alt+0");
        await press("Alt+8");
        assert.equal(await input.inputValue(),"station train0 terminus");
        await press("Alt+h");
        await press("Escape");
        assert.equal(await input.inputValue(),"station train0 terminus");
        await press("Enter");
        await love();
        assert(saves[0].text.includes("station train0 terminus"));
        assert.equal(await gym.locator(".g-train-bank button").count(),0);
        continue;
      }
      if (id===42) {
        const first=await get("question").innerText();
        assert((await get("context").innerText()).includes(first));
        await answer("hidden-letter");
        const second=await get("question").innerText();
        assert.notEqual(first,second);
        assert((await get("context").innerText()).includes(second));
        assert.equal(await get("previous-line").innerText(),first+" · hidden-letter");
        for (let j=1;j<6;j++) await answer("letter "+j);
        await love();
        assert(!saves.at(-1).text.includes("train0"));
        continue;
      }
      if (id===43) {
        await answer("private-interview");
        await press("Control+Enter");
        await love();
        assert(saves.at(-1).text.includes("private-interview"));
        assert(!saves.at(-1).text.includes("hidden-letter"));
        continue;
      }
      for (let j=0;j<steps[i];j++) await answer("story "+j);
    }
    assert.deepEqual(saves.map(entry=>entry.game),["The Last Train","Never the Twain","Character Interview"]);
    assert(!/private-interview|hidden-letter|train0/.test(await p.evaluate(()=>JSON.stringify(localStorage))));
    await press("Alt+g");
    await gym.waitFor({state:"hidden"});
    assert.equal(await p.evaluate(()=>verwrityEditor.getText()),original);
    assert.deepEqual(errors,[]);
    console.log("PASS: Observatory and Library, optional word bank, named correspondence and early interview exit");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
