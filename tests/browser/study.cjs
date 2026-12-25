const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({headless:true});
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
  const errors = [];
  page.on("pageerror", e => {errors.push(e.message); console.error(e.message);});
  page.setDefaultTimeout(5000);
  const desk = page.locator("#study");
  const click = (name, host=desk) => host.getByRole("button",{name,exact:true}).click();
  const open = async () => {
    await page.waitForFunction(() => window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
  };
  const shot = name => page.screenshot({path:".test-runtime/"+name+".png",animations:"disabled"});
  try {
    assert.equal((await (await page.request.get(url+"/__browser_test__")).json()).isolated,true);
    await page.request.post(url+"/__browser_test__/reset");
    await page.goto(url);
    await open();
    const before = await page.evaluate(()=>window.verwrityEditor.getText());
    assert(await page.locator("[data-study-open]").isHidden());
    await page.locator("summary").filter({hasText:/^Settings$/}).click();
    await page.click("[data-open-project-features]");
    await page.check("[name=study_mode]:enabled");
    await page.click("[data-save-project-features]");
    await page.getByText(/Features saved/).waitFor();
    await click("Close",page.locator("#project-features-dialog"));
    await page.click("[data-study-open]");
    await click("Planning");
    await click("Close planning",page.locator("#planning"));
    await page.keyboard.press("Control+k");
    await desk.getByRole("searchbox").fill("Today");
    await page.keyboard.press("Enter");
    await click("← Writer’s desk");
    assert.equal(await page.evaluate(()=>window.verwrityEditor.getText()),before);
    await page.reload();
    await open();
    await page.click("[data-study-open]");
    await click("Read");
    const paper = await browser.newPage();
    await paper.setContent("<h1>Comparing groups</h1><p>Same words here.</p><p>Same words here.</p><p style='break-before:page'>Final results.</p>");
    const pdf = await paper.pdf();
    await paper.close();
    await click("+ Add sources");
    await desk.locator("input[type=file]").setInputFiles({name:"Methods.pdf",mimeType:"application/pdf",buffer:pdf});
    await click("Keep a copy");
    await desk.locator(".entry").filter({hasText:"Methods"}).first().click();
    const words = desk.locator(".study-image span");
    await words.first().waitFor();
    await desk.locator(".study-image").evaluate(root=>{
      const starts=[...root.querySelectorAll("span")].filter(s=>s.textContent.trim()==="Same");
      const range=document.createRange();
      range.setStart(starts[1].firstChild,0);
      range.setEndAfter(starts[1].nextElementSibling);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      root.dispatchEvent(new PointerEvent("pointerup"));
    });
    await click("Keep passage");
    await desk.getByLabel("Printed page, section or figure").fill("p. 47");
    await click("Save passage");
    await desk.locator(".study-box").first().waitFor();
    assert.match(await desk.locator("aside").innerText(),/Same words/);
    await shot("study-read");
    const pin = desk.locator(".study-box").first();
    const y = await pin.evaluate(n=>n.style.top);
    await click("+");
    assert.equal(await pin.evaluate(n=>n.style.top),y);
    await click("Close ×");
    await click("›");
    await desk.locator(".study-image span").first().waitFor();
    await click("Marks · 1");
    await desk.locator("aside .entry").first().click();
    await pin.waitFor();
    assert.equal(await pin.evaluate(n=>n.style.top),y);
    // Journey
    assert.deepEqual(errors,[]);
    console.log("PASS: Study workspace, navigation and project recovery.");
  } catch(error) {
    await shot("study-failed");
    throw error;
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
