const {chromium}=require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");
const assert=require("node:assert/strict");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on("pageerror",e=>{ errors.push(e.message); console.error(e); });
    page.on("console",m=>{ if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    const gym=page.locator("#gym"), input=gym.locator("textarea");

    const keys=async(...values)=>{ for (const k of values) await page.keyboard.press(sparkKey(k)); };
    const write=value=>page.keyboard.insertText(value);
    async function visit() {
      await page.goto(url);
      await page.waitForFunction(()=>window.verwrityEditor);
      await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
      await keys("Alt+g");
      await page.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    }
    // Test-only view into the actual transforms. No timings, prose or
    // debug switches are needed in the shipping renderer.
    await page.route("**/static/gym-universe.js*",async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace("renderer.render(scene,camera);",`
        renderer.render(scene,camera);
        window.view=()=>{
          const planet=worlds.get(mode)?.group;
          let lights;
          stage.traverseVisible(mesh=>{
            if (mesh.material?.uniforms?.lights) lights=Array.from(mesh.material.uniforms.lights.value);
          });
          return {mode,stageMode,lights,zoom:stage.scale.x,visible:stage.visible,
            planet:!!planet?.visible,z:planet?.position.z,size:planet?.scale.x};
        };
      `);
      await route.fulfill({response,body});
    });
    await page.route("**/static/gym.js*",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+"\nwindow.routeFlight=()=>{ nextGame=()=>round?.mode===38 ? 47 : 1; };"});
    });
    await visit();
    const now=Date.now();
    await page.clock.install({time:new Date(now)});
    await page.clock.pauseAt(new Date(now+1000));
    const frame=async ms=>{
      await page.clock.runFor(ms);
      return page.evaluate(()=>window.view());
    };
    await keys("Alt+t");
    await page.keyboard.type("last train");
    await keys("Enter");
    const first=await frame(690), later=await frame(270), settled=await frame(490);
    assert.equal(first.mode,38);
    assert(first.planet && first.visible && first.zoom>0);
    assert(later.planet && later.visible && later.zoom>first.zoom && later.zoom<1);
    assert(later.z<first.z && later.size<first.size);
    assert(!settled.planet && settled.zoom===1);
    assert.deepEqual(settled.lights,Array(9).fill(0));
    await write("Lanterns");
    await keys("Enter","Enter");
    await write("Harbour");
    await page.evaluate(()=>window.routeFlight());
    assert.deepEqual((await frame(450)).lights,[1,0,1,0,0,0,0,0,0]);
    await keys("Control+Enter");
    const outbound=await frame(160);
    assert.equal(outbound.mode,47);
    assert.equal(outbound.stageMode,38);
    assert(outbound.zoom>0 && outbound.zoom<1);
    const inbound=await frame(1580);
    assert.equal(inbound.stageMode,47);
    assert(inbound.planet && inbound.zoom>0 && inbound.zoom<1);
    await write("Ash");
    assert(!(await frame(950)).planet);
    assert.equal(await input.inputValue(),"Ash");
    await keys("Control+Enter");
    const normal=await frame(2600);
    assert.equal(normal.mode,1);
    assert(normal.planet && normal.size>0);
    await keys("Alt+m","Alt+t");
    await page.keyboard.type("last train");
    await keys("Enter");
    const still=await frame(90);
    assert(still.visible && !still.planet && still.zoom===1);
    assert.deepEqual(still.lights,Array(9).fill(0));
    console.log("PASS: receding map and flight planets, train lights, departure, typing, normal worlds and motion off");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
