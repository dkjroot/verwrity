const assert=require("node:assert/strict");
const {chromium}=require("playwright");

(async()=>{
  const browser=await chromium.launch({headless:true});
  const url=process.env.VERWRITY_TEST_URL||"http://127.0.0.1:8765";
  const page=await browser.newPage({viewport:{width:1280,height:760}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const desk=page.locator("#study");
  const click=name=>desk.getByRole("button",{name,exact:true}).click();
  const shot=name=>page.screenshot({path:".test-runtime/study-"+name+".png"});
  const open=async()=>{
    await page.goto(url);
    await page.waitForFunction(()=>window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
  };
  try{
    assert.equal((await (await page.request.get(url+"/__browser_test__")).json()).isolated,true);
    await page.request.post(url+"/__browser_test__/reset");
    await page.route("**/*",r=>{
      if(!r.request().url().startsWith(url)||r.request().url().includes("/study/tutor")){
        errors.push("Unexpected network request");return r.abort();
      }
      return r.continue();
    });
    await open();
    const project=await desk.getAttribute("data-project");
    const headers={"X-Verwrity-Project-Id":project};
    const expected=(await (await page.request.get(url+"/project/features")).json()).features;
    const enable=await page.request.post(url+"/project/features",{headers,data:{features:{...expected,study_mode:true},expected_features:expected}});
    assert.equal(enable.status(),200);
    await open();
    await page.click("[data-study-open]");
    await desk.getByText("Study settings",{exact:true}).click();
    await desk.getByLabel("Study tutor").selectOption("Off");
    await click("Read");
    await click("+ Add sources");
    const files=[{name:"Seminar.html",mimeType:"text/html",buffer:Buffer.from("<h1>Trial design</h1><script>alert(1)</script><img src='https://example.invalid/t'><p>Control group</p>")}];
    await desk.locator("input[type=file]").setInputFiles(files);
    await click("Keep a copy");
    await desk.locator("main .entry").filter({hasText:"Seminar"}).waitFor();
    await desk.getByText("Filter and search inside sources",{exact:true}).click();
    await click("Search full text");
    await desk.getByLabel("Words in these sources").fill("control");
    await click("Scan offline");
    await desk.locator("aside .entry").filter({hasText:"Control group"}).click();
    const root=desk.locator(".study-text");
    await root.waitFor();
    assert.doesNotMatch(await root.innerText(),/alert/);
    await root.evaluate(el=>{
      const range=document.createRange();
      range.selectNodeContents(el);getSelection().removeAllRanges();getSelection().addRange(range);
      el.dispatchEvent(new PointerEvent("pointerup"));
    });
    await click("Keep passage");await click("Save passage");
    assert.equal(await desk.getByRole("button",{name:"Explain"}).count(),0);
    await desk.locator("mark").waitFor();
    await click("+");await click("+");
    assert.match(await desk.locator("mark").innerText(),/Control group/);
    await page.setViewportSize({width:390,height:844});
    await shot("mobile");
    assert.equal(await desk.locator("main").isVisible(),false);
    await click("Close ×");
    assert.equal(await desk.locator("main").isVisible(),true);
    await shot("mobile-read");
    for(const name of ["Today","Read","Write","Revise"]){
      await click(name);
      assert(await desk.evaluate(el=>el.scrollWidth<=el.clientWidth));
      assert(await desk.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth));
      if(name==="Today"){
        const field=await desk.getByLabel("Module",{exact:true}).boundingBox();
        const button=await desk.getByRole("button",{name:"+ Module",exact:true}).boundingBox();
        assert(Math.abs(field.x-button.x)<1 && button.y>=field.y+field.height,"Stack module actions below the field on narrow screens");
      }
    }
    await page.setViewportSize({width:1280,height:760});
    await click("Today");
    await click("+ Module");
    await desk.getByLabel("Module name").fill("Research design");
    await click("Apply");
    await click("‹ Today");
    await shot("today");
    assert(await page.evaluate(()=>window.verwritySaveStudy()));
    const state=await (await page.request.get(url+"/study",{headers})).json();
    assert.equal(state.data.settings.noAI,true);
    state.data.modules[0].title="Other tab";
    assert.equal((await page.request.post(url+"/study/save",{headers,data:state})).status(),200);
    await click("+ Module");
    await desk.getByLabel("Module name").fill("Do not lose");
    await click("Apply");
    assert.equal(await page.evaluate(()=>window.verwritySaveStudy()),false);
    await desk.getByText(/another tab/).waitFor();
    assert.equal((await (await page.request.get(url+"/study",{headers})).json()).data.modules[0].title,"Other tab");
    assert.deepEqual(errors,[]);
    console.log("PASS: offline source search, no tutor, reflow, narrow layouts and stale study tab.");
  }catch(e){await shot("offline-failed");throw e;}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
