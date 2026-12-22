/* Keyboard-only G2 journey on the isolated local desk. */
const assert = require("node:assert/strict");
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || "playwright");

(async () => {
  const browser = await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL || undefined});
  try {
    const p = await browser.newPage({viewport:{width:1280,height:800}, reducedMotion:"reduce"});
    p.setDefaultTimeout(7000);
    const errors=[], requests=[], saves=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",m=>{ if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text()); });
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert((await (await p.request.get(url+"/__browser_test__")).json()).isolated);
    await p.request.post(url+"/__browser_test__/reset");
    await p.goto(url);
    await p.waitForFunction(()=>window.verwrityEditor);
    await p.evaluate(()=>{
      document.querySelector("#start-dialog")?.close();
      verwrityEditor.selectSourceRange(12,22);
    });
    const desk=()=>p.evaluate(()=>[verwrityEditor.sceneId,verwrityEditor.getText(),
      verwrityEditor.getSelectedRange(),verwrityEditor.getCaretOffset()]);
    const original=await desk();
    const gym=p.locator("#gym"), input=gym.locator("textarea");
    const get=k=>gym.locator("[data-"+k+"]:visible");
    const press=k=>p.keyboard.press(k);
    const write=value=>p.keyboard.insertText(value);
    const checkFocus=async()=>assert(await input.evaluate(el=>el===document.activeElement));
    const answer=async value=>{ await checkFocus(); await write(value); await press("Enter"); };
    const toCharacter=async()=>{
      for (let i=0;i<5 && await gym.getAttribute("data-mode-id")!=="1";i++) await press("Control+Enter");
      assert.equal(await gym.getAttribute("data-mode-id"),"1");
    };
    const returned=async()=>{
      await gym.waitFor({state:"hidden"});
      assert.deepEqual(await desk(),original);
      assert(await p.evaluate(()=>document.activeElement.isContentEditable));
    };
    const love=async()=>{
      await press("Alt+l");
      await get("reward").getByText("♥ Loved").waitFor();
      await checkFocus();
    };
    p.on("request",r=>{
      requests.push(r.url());
      if (r.method()==="POST" && r.url().endsWith("/gym/loved")) saves.push(r.postDataJSON());
    });
    await press("Alt+g");
    await p.waitForFunction(()=>document.querySelector("#gym").dataset.renderer==="three");
    await toCharacter();
    await answer("Jo");
    await answer("private-place");
    await answer("private-trait");
    await write("private-secret");
    await press("Alt+c");
    assert.equal(await gym.getAttribute("data-flying"),"Second character");
    await write("Jo");
    assert.equal(await input.inputValue(),"Jo");
    await love();
    await press("Enter");
    await answer("");
    await answer("quiet");
    await answer("private-second");
    assert.equal(await gym.getAttribute("data-flying"),"Six lines");
    await love();
    for (let i=0;i<6;i++) {
      assert.equal(await get("context").innerText(),"Jo (visitor) came to apologise. Jo (host) has no idea why.");
      assert.equal(await get("question").innerText(),i%2 ? "Jo (host)" : "Jo (visitor)");
      await answer("Line "+i);
    }
    await love();
    assert.deepEqual(saves.map(x=>x.game),["Character in a Flash","Character in a Flash","Six lines"]);
    assert.equal(new Set(saves.map(x=>x.id)).size,3);
    assert(!saves[1].text.includes("private-secret"));
    assert(!saves[2].text.includes("private-"));
    assert(saves[2].text.includes("Jo (host): Line 5"));
    await press("Control+b");
    await press("1");
    assert.equal(await get("context").innerText(),"Viewpoint character");
    await answer("A promise");
    await answer("");
    await write("A reason");
    await p.keyboard.down("Enter");
    await p.keyboard.down("Enter");
    await p.keyboard.up("Enter");
    await returned();
    await press("Alt+g");
    assert.equal(await p.locator("canvas.g-landing").count(),0);
    await press("Alt+b");
    await press("Alt+n");
    await write("Mina");
    await press("Enter");
    await write("unused");
    await press("Enter");
    await press("2");
    assert.equal(await get("context").innerText(),"Mina");
    await answer("Find the key");
    await answer("The lock changed");
    await write("The door opens");
    await press("Alt+k");
    assert((await get("reading").innerText()).includes("The door opens"));
    await press("Enter");
    await get("panel").getByText("♥ Loved").waitFor();
    assert(!saves[3].text.includes("unused"));
    await press("Escape");
    await returned();
    assert(!requests.some(u=>u.endsWith("/gym/cast")));

    await p.setViewportSize({width:390,height:844});
    await press("Alt+g");
    await press("Alt+m");
    await press("Alt+b");
    await press("Alt+i");
    await get("panel").getByText(/No names found/).waitFor();
    await press("Escape");
    await checkFocus();
    await p.route("**/project/gym/cast",r=>r.fulfill({json:{
      pages:[{id:"a",title:"Nell"},{id:"b",title:"Nell"}],viewpoint:"Nell",narrator:"Finn",
    }}));
    await press("Alt+b");
    await press("Alt+i");
    await gym.locator(".g-cast-row").nth(2).waitFor();
    assert.equal(await gym.locator(".g-cast-row").count(),3);
    await press("Enter");
    assert.equal(await get("panel").locator("input").first().inputValue(),"Nell");
    await press("Alt+i");
    for (let i=0;i<5;i++) await press("Tab");
    await press("Enter");
    await press("Enter");
    await press("3");
    assert.equal(await gym.getAttribute("data-flying"),null);
    assert.equal(await get("context").innerText(),"Nell needs a favour. Finn will refuse. Neither can name the favour.");
    assert.equal(await get("question").innerText(),"Nell");
    await answer("Go on");
    assert.equal(await get("question").innerText(),"Finn");
    for (let i=1;i<6;i++) await answer("Test "+i);
    await returned();
    await press("Alt+g");
    await press("Alt+b");
    await press("4");
    assert.equal(await get("step").innerText(),"1 / 1");
    assert(await gym.evaluate(el=>el.querySelector(".g-stage").scrollWidth<=innerWidth));
    await answer("She stands up");
    await returned();
    assert.equal(saves.length,4);
    await press("Alt+g");
    await press("Alt+h");
    assert.equal(await get("panel").locator("details").count(),7);
    await press("Escape");
    await toCharacter();
    await answer("Discard me");
    for (let i=0;i<2;i++) await press("Enter");
    await press("Alt+c");
    await press("Alt+h");
    const first=get("panel").locator("details").first();
    await first.locator("summary").press("Enter");
    await first.getByRole("button",{name:"Discard",exact:true}).press("Enter");
    await press("Escape");
    for (let i=0;i<4;i++) await press("Enter");
    assert.equal(await get("question").innerText(),"The visitor");
    await press("Alt+g");
    await returned();
    assert(!requests.some(u=>!u.startsWith(url) || /\/ai\/|library-save|\/wiki\//.test(u)));
    assert.deepEqual(errors,[]);
    console.log("PASS: G2 keyboard encounter, separate hearts, four bridges, opt-in cast, roles, duplicate names, discard and return");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
