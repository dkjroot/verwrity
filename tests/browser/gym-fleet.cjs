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
    await keys("Alt+t","1");
    for (let i=0;i<8;i++) {
      await write("fleet-private-"+i);
      await keys("Control+Enter","Alt+l");
      await get("reward").getByText("♥ Loved").waitFor();
    }
    await write("unfinished-private");
    await keys("ArrowLeft","Alt+z");
    assert.equal(await gym.getAttribute("data-overlay"),"galaxy");
    assert(!requests.some(r=>r.includes("/gym/loved")));
    const stats=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("verwrity.gym.sky.1")));
    await keys("ArrowLeft","ArrowDown","ArrowRight","ArrowDown","ArrowRight");
    assert.equal((await stats()).sky,6);
    assert.equal((await stats()).trail,1);
    await keys("ArrowDown","ArrowDown","ArrowRight","ArrowDown","ArrowRight","ArrowDown","ArrowLeft","ArrowDown","ArrowLeft");
    const data=await stats();
    assert.deepEqual([data.ship,data.paint,data.hat,data.pet],[1,1,4,4]);
    assert(!saves.some(item=>JSON.stringify(data).includes(item.id)));
    await keys("ArrowUp","ArrowUp","ArrowUp","ArrowUp","Enter");
    await get("heart-star").first().waitFor();
    assert.equal(await get("heart-star").count(),7);
    await keys("Enter");
    assert.equal(await get("reading").textContent(),saves[7].text);
    await keys("Enter","End","Enter");
    assert.equal(await get("reading").textContent(),saves[0].text);
    await keys("ArrowLeft","Enter");
    assert.equal(await get("reading").textContent(),saves[1].text);
    await keys("Escape");
    assert.equal(await input.inputValue(),"unfinished-private");
    assert.equal(await input.evaluate(n=>n.selectionStart),"unfinished-private".length-1);
    await keys("Alt+g");
    assert(!/fleet-private|unfinished-private/.test(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
    assert(!requests.some(s=>/fleet-private|unfinished-private/.test(s)));
    await page.setViewportSize({width:390,height:844});
    await visit();
    await keys("Alt+m","Alt+z");
    assert.equal(await gym.getAttribute("data-hat"),"4");
    await keys("Tab","Tab","Tab","Enter");
    await get("heart-star").first().waitFor();
    await keys("Enter");
    assert.equal(await get("reading").textContent(),saves[7].text);
    assert(await get("drawer").evaluate(n=>n.scrollWidth<=n.clientWidth));
    await keys("Escape","Alt+g");
    console.log("PASS: hangar, keyboard fittings, linked heart stars across pages, reload and narrow view");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
