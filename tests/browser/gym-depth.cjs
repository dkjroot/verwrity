const {chromium}=require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");
const assert=require("node:assert/strict");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(8000);
    const errors=[], saves=[], requests=[];
    page.on("pageerror",e=>{ errors.push(e.message); console.error(e); });
    page.on("console",m=>{ if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    const gym=page.locator("#gym"), input=gym.locator("textarea");
    const get=key=>gym.locator("[data-"+key+"]:visible");
    const keys=async(...values)=>{ for (const k of values) await page.keyboard.press(sparkKey(k)); };
    const write=value=>page.keyboard.insertText(value);
    async function visit() {
      await page.goto(url);
      await page.waitForFunction(()=>window.verwrityEditor);
      await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
      await keys("Alt+g");
      await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    }
    page.on("request",r=>{
      if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
      else requests.push(r.url()+" "+r.postData());
    });
    await visit();
    const travel=async title=>{
      await keys("Alt+t");
      await page.keyboard.type(title);
      await keys("Enter");
      assert(await input.evaluate(n=>n===document.activeElement));
    };
    const love=async()=>{
      await keys("Alt+l");
      await get("reward").getByText("♥ Loved").waitFor();
    };
    await write("private-mood");
    await keys("Alt+q","Enter");
    const trio=[];
    for (let i=0;i<3;i++) {
      trio.push(Number(await gym.getAttribute("data-mode-id")));
      await keys("Control+Enter");
    }
    assert.deepEqual(trio.sort((a,b)=>a-b),[0,20,23]);
    assert(!trio.includes(Number(await gym.getAttribute("data-mode-id"))));
    await keys("Alt+h");
    assert((await get("panel").textContent()).includes("private-mood"));
    await keys("Escape");
    await travel("association");
    for (let n=0;n<6;n++) {
      await write("chain-"+n);
      await keys(n===5 ? "Alt+0" : "Enter");
    }
    assert.match(await get("context").textContent(),/→ chain-5$/);
    await write("one last scene");
    await keys("Enter");
    await love();
    assert(saves[0].text.endsWith("chain-5\n\none last scene"));
    await travel("pit");
    await keys("Alt+m");
    for (let n=0;n<20;n++) {
      await write("private-pit-"+n);
      await keys(n%10===9 ? "Alt+0" : "Enter");
    }
    await keys("Alt+ArrowUp");
    assert.equal(await input.inputValue(),"private-pit-19");
    await keys("Enter");
    assert.equal(await get("step").textContent(),"21 / 30");
    assert.equal(await get("progress").locator("button").count(),10);
    await write("deepest");
    await keys("Control+Enter");
    await love();
    for (let n=0;n<20;n++) assert(saves[1].text.includes("private-pit-"+n+"\n"));
    assert(saves[1].text.endsWith("deepest"));
    await travel("diamond");
    await write("private-gem");
    await keys("Alt+0");
    assert.match(await get("tally").textContent(),/1 \/ 4 words/);
    await keys("Alt+0","Alt+0");
    assert.equal(await input.inputValue(),"private-gem");
    assert.match(await get("tally").textContent(),/1 \/ 1 word/);
    await keys("Alt+m");
    const scenes=new Set();
    for(let i=0;i<5;i++) {
      await travel("step into");
      await write("private-frame");
      const frame=await gym.getAttribute("data-frame");
      assert(["island","whale","clock","conservatory","signal"].includes(frame));
      scenes.add(frame);
      assert((await get("context").textContent()).includes(frame));
      await page.waitForTimeout(260);
    }
    assert.equal(scenes.size,5);
    await keys("Control+Enter");
    await love();
    assert(saves[2].text.includes("private-frame"));
    assert(!saves[2].text.includes("private-gem"));
    await travel("hydra");
    assert.equal(await gym.getAttribute("data-mode-id"),"58");
    await keys("Alt+g");
    assert(!requests.some(s=>/private-(gem|frame|pit)/.test(s)));
    assert(!/private-(gem|frame|pit)/.test(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
    console.log("PASS: word association finale, three levels of the pit, diamond variants and five worlds in the frame");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
