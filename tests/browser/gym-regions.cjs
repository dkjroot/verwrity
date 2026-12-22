// Keyboard-only travel through the three quick-fire regions.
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

    await press("Alt+m");
    const steps=[6,5,10,1,1,8,5,4,3,4,3,4];
    for (let id=20;id<=31;id++) {
      if (id===28) await p.setViewportSize({width:390,height:844});
      const i=id-20;
      await travel(6+Math.floor(i/4),1+(i%4),id);
      assert(await gym.evaluate(el=>el.querySelector(".g-stage").scrollWidth<=innerWidth));
      if (id===21) {
        await press("Alt+0");
        assert.match(await get("context").innerText(),/six inches/);
      }
      if (id===24) {
        const avoid=(await get("context").innerText()).split(" · ")[1].split(", ")[0];
        await write("x"+avoid);
        assert.equal(await get("tally").count(),0);
        await write(" "+avoid.toUpperCase()+"!");
        assert((await get("tally").innerText()).includes(avoid));
        await press("Alt+0");
        assert.equal(await get("tally").count(),0);
        await press("Alt+0");
        assert((await get("tally").innerText()).includes(avoid));
      }
      for (let turn=0;turn<steps[i];turn++) {
        await checkFocus();
        if (id===20 && turn) assert.equal(await get("context").innerText(),"private-20-"+(turn-1));
        await write("private-"+id+"-"+turn);
        if (id===25 || id===26) {
          const target=(id===25 ? [1,2,3,4,4,3,2,1] : [200,100,50,25,6])[turn];
          assert((await get("tally").innerText()).startsWith("1 / "+target+" word"));
        }
        await press("Enter");
      }
      if ([20,25,31].includes(id)) {
        await love();
        assert(saves.at(-1).text.includes("private-"+id+"-"+(steps[i]-1)));
        assert(!saves.at(-1).text.includes("private-"+(id-1)+"-"));
      }
    }
    assert.deepEqual(saves.map(entry=>entry.game),["Word Association","Diamond Mine","Obituaries for Inanimate Objects"]);
    assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes("private-"));
    await press("Alt+g");
    await gym.waitFor({state:"hidden"});
    assert.equal(await p.evaluate(()=>verwrityEditor.getText()),original);
    assert.deepEqual(errors,[]);
    console.log("PASS: all 12 regional games, keyboard, counters, exact matches, quiet mode, independent hearts and return");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
