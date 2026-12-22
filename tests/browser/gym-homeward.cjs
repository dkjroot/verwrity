// The optional routes rotate by opaque card IDs. Real names belong to the
// live round and its own snapshot only. Run on the isolated local desk.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const p=await browser.newPage();
    p.setDefaultTimeout(7000);
    const errors=[], requests=[], saves=[];
    p.on("pageerror",error=>errors.push(error.message));
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await p.request.get(url+"/__browser_test__")).json()).isolated);
    await p.request.post(url+"/__browser_test__/reset");
    await p.goto(url);
    await p.waitForFunction(()=>window.verwrityEditor);
    await p.evaluate(()=>document.querySelector("#start-dialog")?.close());
    p.on("request",r=>{
      if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
      else requests.push(r.url()+" "+r.postData());
    });
    const gym=p.locator("#gym"), input=gym.locator("textarea");
    const get=k=>gym.locator("[data-"+k+"]:visible");
    const press=async(...keys)=>{ for (const key of keys) await p.keyboard.press(sparkKey(key)); };
    const write=text=>p.keyboard.insertText(text);
    const context=()=>get("context").textContent();
    const question=()=>get("question").textContent();
    const next="Control+Enter", enter="Enter";
    const names=["private-Zo <b> @second $&","private-Rui @first $'"];
    const bridge=async()=>{
      await press("Control+b","Alt+n");
      await write(names[0]);
      await press(enter);
      await write(names[1]);
      await press(enter,"3");
    };
    const encounter=async()=>{
      await press("Alt+t","2");
      await write(names[0]);
      await press(enter,enter,enter,"Alt+c");
      await write(names[1]);
      await press(enter,enter,enter);
      await write("private-turning-point");
      await press(enter);
    };
    const drain=deck=>p.evaluate(async key=>{
      const { catalogue }=await import("/static/gym-catalogue.js");
      const left=catalogue.available(key);
      for (let i=0;i<left;i++) catalogue.take(key);
      return catalogue.available(key);
    },deck);
    const replay=get("panel").getByRole("button",{name:"Replay this pack"});
    const focused=locator=>locator.evaluate(el=>el===document.activeElement);
    const checkNames=async()=>{
      const text=await context();
      for (const name of names) assert(text.includes(name));
      assert.equal(await get("context").locator("b").count(),0);
      assert.equal(await question(),names[0]);
      assert(await focused(input));
    };

    await press("Alt+g","Alt+m");
    for (const [key,classic] of [["1","What did they promise never to do?"],
      ["2","What do they want in this scene?"],["4","First physical action in the next scene"]]) {
      await press("Alt+b",key);
      assert.equal(await question(),classic);
      await press(next,"Alt+b",key);
      assert.notEqual(await question(),classic);
      await press(next);
    }

    await bridge();
    await checkNames();
    const favour=await context();
    assert.equal(favour,names[0]+" needs a favour. "+names[1]+" will refuse. Neither can name the favour.");
    await write("just-this-line");
    await press(enter);
    assert.equal(await question(),names[1]);
    await press(next,"Alt+l");
    await get("reward").getByText("♥ Loved").waitFor();
    assert(saves[0].text.includes(favour) && saves[0].text.includes("just-this-line"));
    await bridge();
    await checkNames();
    assert.notEqual(await context(),favour);
    await press(next);
    assert.equal(await drain("home6"),0);
    await bridge();
    assert(await focused(replay));
    await press(enter);
    await checkNames();

    await encounter();
    await checkNames();
    const apology=await context();
    assert.equal(apology,names[0]+" came to apologise. "+names[1]+" has no idea why.");
    await encounter();
    await checkNames();
    assert.notEqual(await context(),apology);
    assert.equal(await drain("meet6"),0);
    await encounter();
    await replay.waitFor();
    await press("Escape");
    assert.equal(await input.inputValue(),"private-turning-point");
    await press(enter,"Tab");
    assert(await focused(replay));
    await press(enter);
    await checkNames();
    await press("Alt+g");
    assert.equal(saves.length,1);
    assert(!requests.some(text=>text.includes("private-") || text.includes("/gym/cast")));
    assert(!(await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).includes("private-"));
    assert.deepEqual(errors,[]);
    console.log("PASS: five rotating packs, literal names, first deals, replay after depletion and name privacy");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
