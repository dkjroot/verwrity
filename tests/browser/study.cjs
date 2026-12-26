const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const offline=process.argv.includes("--without-ai");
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
  async function checkColumn(view) {
    const boxes = await desk.locator("main > :visible").evaluateAll(items => items.map(el => {
      const {left,right} = el.getBoundingClientRect();
      return {name:el.className || el.tagName, left, right, compact:el.matches("button:not(.entry)")};
    }));
    assert(boxes.length > 1, view + " needs content below the heading");
    for (const box of boxes.slice(1)) {
      assert(Math.abs(box.left - boxes[0].left) < 1, view + " left edge: " + box.name);
      if (!box.compact) assert(Math.abs(box.right - boxes[0].right) < 1, view + " right edge: " + box.name);
    }
  }
  async function checkControls(label) {
    const controls = await desk.getByLabel(label,{exact:true}).evaluate(field => {
      const row = field.closest(".study-row");
      return [field,...row.querySelectorAll("button")].map(el => {
        const {top,bottom} = el.getBoundingClientRect();
        return {top,bottom};
      });
    });
    assert(controls.length > 1);
    for (const button of controls.slice(1)) {
      assert(Math.abs(button.top - controls[0].top) < 1 && Math.abs(button.bottom - controls[0].bottom) < 1,
        label + " and adjacent actions should line up");
    }
  }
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
    if(offline){
      await desk.getByText("Study settings",{exact:true}).click();
      await desk.getByLabel("Study tutor").selectOption("Off");
      await page.route("**/study/tutor",r=>{errors.push("Tutor contacted");return r.abort();});
    }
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
    await checkColumn("Sources");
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
    await checkControls("Page");
    if(!offline){
      await page.route("**/study/tutor",route=>route.fulfill({json:route.request().method()==="GET"?
        {model:"demo",remote:false,endpoint:"http://localhost"}:
        {answer:"Compare both groups",quote:"Same words",steps:["Before","After"],check:"What changed?"}}));
      await click("Explain");
      await click("Ask tutor");
      await desk.getByText("Compare both groups").waitFor();
      await click("Make editable mind map");
      await page.locator("#planning .plan-concept").first().waitFor();
      await click("Close planning",page.locator("#planning"));
      await click("Keep with notes");
      await page.unroute("**/study/tutor");
    }
    const pin = desk.locator(".study-box").first();
    const y = await pin.evaluate(n=>n.style.top);
    await click("+");
    assert.equal(await pin.evaluate(n=>n.style.top),y);
    await click("Close ×");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(()=>document.querySelector("#study .study-page-number input")?.value==="2");
    await desk.locator(".study-image span").first().waitFor();
    assert.match(await desk.locator(".study-image").innerText(),/Final/);
    await click("Marks · 1");
    await desk.locator("aside .entry").first().click();
    await pin.waitFor();
    assert.equal(await pin.evaluate(n=>n.style.top),y);
    const fill = (name,value) => desk.getByLabel(name,{exact:true}).fill(value);
    await fill("My interpretation","Start with baseline differences.");
    await click("Use in essay");
    await click("+ New assignment");
    await fill("Assignment","Impact of the programme");
    await fill("Question or brief","Which differences matter?");
    await click("Apply");
    await click("Quote and cite");
    const draft = desk.getByLabel("Essay draft");
    await checkColumn("Draft");
    assert.match(await draft.inputValue(),/“Same words” \[@passage-/);
    await click("Preview");
    await desk.locator(".sheet").waitFor();
    await checkColumn("Preview");
    await desk.locator(".sheet .link").first().click();
    await pin.waitFor();
    assert.equal(await pin.evaluate(n=>n.style.top),y);
    await click("← Back");
    assert.match(await draft.inputValue(),/Same words/);
    await click("Citations");
    await desk.getByLabel("Style",{exact:true}).selectOption("chicago-fullnote-bibliography");
    await click("Use style");
    await click("Preview");
    await desk.getByText("Notes",{exact:true}).waitFor();
    await click("Return to draft");
    await click("Outline");
    await click("+ Claim");
    await fill("Claim","Test the baseline");
    await fill("Word budget","300");
    await click("Apply");
    await desk.locator("summary").filter({hasText:"Test the baseline"}).click();
    await click("Evidence");
    await desk.locator("aside .entry").first().click();
    await click("Argument map");
    await page.locator("#planning .plan-concept").getByText("Test the baseline").waitFor();
    await click("Close planning",page.locator("#planning"));
    await click("Preview sections");
    assert.match(await desk.getByLabel("Sections to append").inputValue(),/\[@passage/);
    await click("Close ×");
    await click("Return to draft");
    assert.doesNotMatch(await draft.inputValue(),/Test the baseline/);
    await click("Review");
    await click("Check and export");
    const fileReady=page.waitForEvent("download");
    await click("Word document");
    assert.equal((await fileReady).suggestedFilename(),"Submission.docx");
    await desk.getByText("Submitted copies",{exact:true}).click();
    await click("Keep dated snapshot");
    await draft.waitFor();
    await click("Today");
    await checkControls("Module");
    await click("+ Module");
    await fill("Module name","Research methods");
    await click("Apply");
    await click("+ Outcome");
    await fill("Outcome","Identify confounding");
    await click("Apply");
    await desk.locator("summary").filter({hasText:"Identify confounding"}).click();
    await click("Link material");
    await desk.locator("aside .entry").first().click();
    await click("Done");
    await desk.getByText(/Has material/).waitFor();
    await click("+ Assessment");
    await fill("Assessment title","Methods paper");
    await fill("Due","2030-05-10T15:00");
    await fill("Weight (%)","40");
    await click("Apply");
    await desk.getByText(/100% unmarked/).waitFor();
    await checkColumn("Assessments");
    await click("Plan backwards");
    await fill("Daily minutes","30");
    await click("Preview dates");
    await desk.getByText(/270 min will not fit/).waitFor();
    await fill("Daily minutes","120");
    await click("Preview dates");
    await desk.getByText("Fits available time.").waitFor();
    await click("Apply plan");
    await desk.getByText("Next task").waitFor();
    await desk.locator("main .entry").filter({hasText:"Research ·"}).first().click();
    await page.locator("#planning").getByText("Contingency",{exact:true}).first().waitFor();
    await click("Close planning",page.locator("#planning"));
    await click("Revise");
    await click("+ Card");
    await fill("Question","What is a confounder?");
    await fill("Answer","A common cause.");
    await click("Apply");
    await click("Review due · 1");
    assert.equal(await desk.getByText("A common cause.").count(),0);
    await fill("Your answer","An effect.");
    await desk.getByLabel("Confidence",{exact:true}).selectOption("High");
    await click("Reveal answer");
    await click("Missed");
    await desk.getByText(/Confidently wrong/).first().waitFor();
    await click("Undo rating");
    await desk.locator("summary").filter({hasText:"Untested"}).first().waitFor();
    await click("Blank sheet");
    await fill("Topic","Causal inference");
    await fill("Reference notes","Compare baseline risks.");
    await click("Start from memory");
    assert.equal(await desk.getByText("Compare baseline risks.").count(),0);
    await fill("Write what you remember","Compare risks.");
    await click("Freeze and compare");
    await desk.getByText("Compare baseline risks.").waitFor();
    await click("Done");
    await click("Talk it through");
    await fill("My explanation","I should check both groups.");
    await click("Hold on · stop");
    await click("Keep practice");
    await click("Revision sheets");
    await click("+ Sheet");
    await fill("Sheet title","Essentials");
    await click("Apply");
    await checkControls("Version");
    await click("+ Block");
    await fill("Heading or prompt","Relative risk");
    await fill("Content · Full","RR = A / B unless B = 0");
    await desk.getByLabel("Keep intact").selectOption("Locked");
    await click("Keep block");
    const blocks=[
      ["Random allocation","Allocate participants to groups by chance. This balances measured and unmeasured differences on average. A small sample can still have a large imbalance."],
      ["Allocation concealment","Can the recruiter predict which group a participant will enter? A concealed sequence protects the decision to enrol."],
      ["Blinding","Who knew the allocation after enrolment? Participants, assessors and analysts can each be blinded separately."],
      ["Comparison group","Write down what happened to the comparison group. Usual care, a placebo and no intervention answer different questions."],
      ["Baseline risk","Compare both groups before the programme. Check whether participants had different starting points or opportunities to improve."],
      ["Confounding","Sketch a common cause of both exposure and outcome. Ask whether the suggested adjustment controls that path."],
      ["Measurement","Define the outcome, the time point and the instrument. Check whether both groups were measured the same way."],
      ["Attrition","How many people left each group and why? Consider whether the unobserved outcomes might differ from the recorded outcomes."],
      ["Absolute difference","Subtract the comparison risk from the intervention risk. Give the units and follow-up period. A change from 10% to 8% is two percentage points."],
      ["Uncertainty","Which effects are compatible with the interval? Distinguish an imprecise estimate from evidence of a negligible effect."],
      ["Generalisability","Compare the study population with the people the conclusion concerns. Check setting, eligibility and follow-up."],
      ["Exam check","Answer the question, name the design, explain the mechanism and give one limitation that could change the interpretation."]
    ];
    for(const [title,value] of blocks){
      await click("+ Block");
      await fill("Heading or prompt",title);
      await fill("Content · Full",value);
      await click("Keep block");
    }
    await desk.getByLabel("Version",{exact:true}).selectOption("One side");
    await click("Preview sheet");
    await desk.getByText(/1 content page/).waitFor();
    assert.equal(await desk.locator(".study-col").count(),2);
    assert.match(await desk.locator(".study-paper").innerText(),/unless B = 0/);
    // Capture just the print document and use Chromium's print engine.
    await page.evaluate(()=>{
      const create=document.createElement.bind(document);
      document.createElement=(tag,...args)=>{
        const el=create(tag,...args);
        if(tag==="iframe")new MutationObserver((_,observer)=>{
          if(el.isConnected){
            observer.disconnect();
            el.contentWindow.print=()=>{window.printSheet=el.contentDocument.documentElement.outerHTML;};
          }
        }).observe(document.body,{childList:true});
        return el;
      };
    });
    await click("Print / PDF");
    await page.waitForFunction(()=>window.printSheet);
    const print=await browser.newPage();
    await print.setContent(await page.evaluate(()=>window.printSheet));
    const renderedPdf=await print.pdf({preferCSSPageSize:true,path:".test-runtime/study-sheet.pdf"});
    assert.equal(renderedPdf.toString("latin1").match(/\/Type\s*\/Page\b/g).length,1);
    await print.close();
    await click("Hide answers");
    assert.doesNotMatch(await desk.locator(".study-paper").innerText(),/unless B = 0/);
    await click("Revise");
    await click("Exams");
    await click("+ Mock exam");
    await fill("Paper title","Methods mock");
    await fill("Writing minutes","5");
    await click("Apply");
    await click("+ Question");
    await fill("Question text","Explain the bias.");
    await fill("Marking criteria","Secret scheme");
    await click("Apply");
    await click("Start mock");
    await fill("Exam answer","My answer survived.");
    await page.keyboard.press("Control+k");
    assert.equal(await desk.locator("aside").isVisible(),false);
    assert.equal(await desk.getByText("Secret scheme").count(),0);
    await page.evaluate(()=>window.verwritySaveStudy());
    await page.reload();
    await open();
    await page.click("[data-study-open]");
    await desk.getByLabel("Exam answer").waitFor();
    assert.equal(await desk.getByLabel("Exam answer").inputValue(),"My answer survived.");
    assert.equal(await desk.locator("header").isVisible(),false);
    await shot("study-exam");
    await click("Finish exam");
    await page.getByRole("button",{name:"Finish now"}).click();
    await desk.getByText(/0 unanswered marks/).waitFor();
    await desk.locator("summary").filter({hasText:"Explain the bias"}).click();
    await desk.getByText("Secret scheme").waitFor();
    await click("Revise");
    await click("Exams");
    await click("Methods mock");
    await click("Start mock");
    await desk.getByLabel("Exam answer").waitFor();
    await page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+310000;});
    await desk.getByText(/Time up · 10 unanswered marks/).waitFor();
    await page.reload();
    await open();
    await page.click("[data-study-open]");
    await click("Revise");
    await click("Today");
    await click("Feedback");
    await click("+ Feedback");
    await fill("Short description","Define terms");
    await fill("Exact feedback","Give the definition at first use.");
    await fill("What to check next time","Check first use");
    await click("Apply");
    await click("Close ×");
    await click("Just one thing");
    await desk.getByText(/5 min ·/).first().waitFor();
    await click("Start session");
    await click("Options");
    await click("Skip");
    await desk.getByText("Session complete.").waitFor();
    await click("Write");
    await desk.locator("main .entry").first().click();
    await draft.fill("Test [[Project notes|Wiki link]]");
    await desk.locator(".study-wiki button").first().click();
    await desk.waitFor({state:"hidden"});
    assert.match(await page.locator("[data-wiki-current-page]").innerText(),/Project notes/);
    // Journey
    assert.deepEqual(errors,[]);
    console.log("PASS: Study workspace, navigation and project recovery · "+(offline?"tutor off":"simulated tutor"));
  } catch(error) {
    await shot("study-failed");
    throw error;
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
