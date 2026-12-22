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
    // Advance the sprint's elapsed time without expiring the desk's
    // unrelated connection watchdog while a health request is in flight.
    await page.addInitScript(()=>{
      const now=performance.now.bind(performance);
      let offset=0;
      performance.now=()=>now()+offset;
      window.advanceSprint=()=>{ offset+=95000; };
    });
    const advance=async()=>{
      await page.evaluate(()=>window.advanceSprint());
      await page.waitForTimeout(240);
    };
    await visit();
    await keys("Alt+t");
    await page.keyboard.type("chain");
    await keys("Enter","Alt+m");
    assert.equal(await gym.getAttribute("data-mode-id"),"55");
    const hint=()=>get("chain-hint").textContent();
    await advance();
    assert.match(await get("time").textContent(),/first word/);
    const draft="The river stole the last private-lantern";
    await write(draft);
    assert.match(await hint(),/the last private-lantern/);
    await keys("Alt+j");
    assert.match(await hint(),/The river stole/);
    await keys("Alt+h");
    await advance();
    await keys("Escape");
    assert.equal(await gym.getAttribute("data-chain-full"),null);
    await advance();
    assert.match(await hint(),/Time’s up.*(?:Alt|Ctrl)\+Y.*The river stole/);
    assert.equal(await input.inputValue(),draft);
    assert.equal(saves.length,0);
    await keys("Alt+y");
    assert.equal(await get("context").textContent(),"The river stole");
    assert.equal(await input.inputValue(),"");
    assert.equal(await gym.getAttribute("data-chain"),"2");
    await write("A private-swan appeared.");
    await keys("ControlOrMeta+a","ArrowLeft","Shift+ArrowRight","Alt+y");
    assert.equal(await get("context").textContent(),"A");
    await keys("Alt+l");
    await get("reward").getByText("♥ Loved").waitFor();
    assert.equal(saves[0].text,"A private-swan appeared.");
    await keys("Escape");
    await get("sprint").press("Enter");
    await write("still untimed");
    await advance();
    assert.equal(await get("time").textContent(),"Untimed");
    await keys("Alt+y");
    assert.equal(await get("time").textContent(),"Untimed");
    await write("The ice began to sing in my father’s voice. I knew the words.");
    assert((await hint()).endsWith("“I knew the words.”"));
    await keys("Alt+y");
    assert.equal(await get("context").textContent(),"I knew the words.");
    await write("She whispered, “I have a secret.” Then silence.");
    await keys("Alt+y");
    assert.equal(await get("context").textContent(),"Then silence.");
    await keys("Control+Enter");
    assert.equal(await gym.getAttribute("data-chain"),null);
    assert.equal(await gym.locator("[data-chain-hint]").textContent(),"");
    await keys("Alt+h");
    assert((await get("panel").textContent()).includes(draft));
    await keys("Escape","Alt+g");
    assert(!requests.some(s=>/private-lantern|private-swan/.test(s)));
    assert(!/private-lantern|private-swan/.test(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
    console.log("PASS: Chain Reaction starts on typing, pauses, ends visibly, carries chosen phrases and keeps separate hearts");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
