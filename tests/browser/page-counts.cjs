// Compare the optimised counters to a slow word-by-word layout measurement.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function counts(page) {
  await page.waitForTimeout(350);
  const result = await page.evaluate(() => {
    const stage = document.querySelector(".editor-stage");
    const spread = stage.dataset.layout === "spread";
    const origin = stage.getBoundingClientRect();
    const size = key => parseFloat(stage.style.getPropertyValue("--paper-" + key));
    const tops = [...stage.querySelectorAll(".rm-page-break .rm-page-footer")].map(e=>e.getBoundingClientRect().top);
    const shown = spread
      ? [...stage.querySelectorAll(".spread-page-numbers span")].map(e=>Number(e.textContent.split("/")[1]))
      : [...stage.querySelectorAll(".rm-page-footer .verwrity-page-word-count")].map(e=>Number(e.textContent));
    const slow = shown.map(()=>0);
    for (const p of stage.querySelectorAll(".ProseMirror p")) {
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        for(const m of node.data.matchAll(/\S+/gu)){
          const r=document.createRange();
          r.setStart(node,m.index);
          r.setEnd(node,m.index+m[0].length);
          const rect=r.getClientRects()[0];
          if(!rect?.height) continue;
          const idx=spread
            ? 2*Math.floor((rect.top-origin.top)/(size("height")+size("gap"))) +
              Math.floor((rect.left-origin.left)/(size("width")+size("gap")))
            : tops.filter(top=>top<rect.top).length;
          slow[idx]++;
        }
      }
    }
    return {shown,slow};
  });
  assert(result.shown.length>2);
  assert.deepEqual(result.shown,result.slow);
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const p=await browser.newPage({viewport:{width:1440,height:950}});
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    assert.equal((await (await p.request.get(url+"/__browser_test__")).json()).isolated,true);
    await p.request.post(url+"/__browser_test__/reset");
    await p.goto(url);
    await p.waitForFunction(()=>window.verwrityEditor);
    await p.evaluate(()=>document.querySelector("#start-dialog")?.close());
    await p.locator(".ProseMirror p").first().click({position:{x:14,y:10}});
    await p.evaluate(()=>window.oldBar=document.querySelector('[data-paragraph-index="2"]'));
    await p.keyboard.type("Another line ");
    await p.waitForTimeout(200);
    assert(await p.evaluate(()=>window.oldBar.isConnected),"Unchanged paragraphs keep their bars");
    for(const layout of ["single","spread"]){
      await p.evaluate(layout=>{
        for(const [key,value] of [["view-mode","pages"],["page-layout",layout]]){
          const el=document.querySelector("[data-"+key+"]");
          el.value=value;el.dispatchEvent(new Event("change"));
        }
      },layout);
      if(layout==="spread" && await p.locator('[data-page-layout] option[value=spread]').isDisabled()) continue;
      await counts(p);
      await p.keyboard.type("A quick edit.");
      await p.keyboard.press("Enter");
      await p.keyboard.insertText("A second line.");
      await counts(p);
    }
    console.log("Page totals agree with full measurements before and after editing.");
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
