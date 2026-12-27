// Run against tests/browser/serve.py. No bundle edits or developer hooks required.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const url = process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
const cases = [[2000,0,0],[10000,200,0],[10000,0,30],[10000,200,30],[10000,200,30,"pages"]];
const stats = values => {
  const sorted = values.slice().sort((a,b)=>a-b);
  return [.5,.95,1].map(q=>Number(sorted[Math.ceil(sorted.length*q)-1].toFixed(1)));
};

(async () => {
  const browser = await chromium.launch({headless:true});
  try {
    console.log(browser.version(),process.platform,process.arch,"median / p95 / worst (ms)");
    for(const [words,links,comments,mode="continuous"] of cases) {
      const page = await browser.newPage({viewport:{width:1440,height:900}});
      const errors = [];
      page.on("pageerror",e=>errors.push(e.message));
      assert.equal((await (await page.request.get(url+"/__browser_test__")).json()).isolated,true);
      await page.request.post(url+"/__browser_test__/reset");
      await page.addInitScript(mode=>{
        localStorage.setItem("verwrity-writing-view",JSON.stringify({mode,layout:"single"}));
        addEventListener("verwrity-editor-ready",()=>window.readyTime=performance.now());
      },mode);
      await page.goto(url);
      await page.waitForFunction(()=>window.readyTime);
      await page.evaluate(({words,links,comments})=>{
        document.querySelector("#start-dialog")?.close();
        const api=window.verwrityEditor;
        const lines=Array.from({length:words/50},(_,i)=>
          (i<links?"Alice":"She")+" walked "+"down to the sea and up the hill ".repeat(6).trim());
        const text=lines.join("\n\n");
        const notes=[...text.matchAll(/walked/g)].slice(1,comments+1).map(m=>({
          id:crypto.randomUUID(),start:m.index,end:m.index+6,quote:m[0],body:"Test note"}));
        api.setText(text,notes);
        api.setWikiPages([{id:crypto.randomUUID(),title:"Alice"}]);
        window.original=text;
      },{words,links,comments});
      await page.waitForTimeout(500);
      await page.locator(".ProseMirror p").first().click({position:{x:65,y:10}});
      await page.evaluate(()=>{
        let key,last;
        const sample=window.sample={edit:[],frames:[],nextFrame:[],wordRects:0};
        addEventListener("keydown",()=>{key=performance.now()},true);
        addEventListener("verwrity-editor-change",()=>{
          const start=key;
          sample.edit.push(performance.now()-start);
          requestAnimationFrame(()=>sample.nextFrame.push(performance.now()-start));
        });
        const measure=Range.prototype.getBoundingClientRect;
        Range.prototype.getBoundingClientRect=function(){
          if(!this.collapsed) sample.wordRects++;
          return measure.call(this);
        };
        function frame(t){if(last)sample.frames.push(t-last);last=t;requestAnimationFrame(frame)}
        requestAnimationFrame(frame);
      });
      const typed="the sun was rising again";
      await page.keyboard.type(typed,{delay:75});
      await page.waitForTimeout(450);
      const result=await page.evaluate(()=>({
        ...window.sample,ready:Math.round(window.readyTime),
        chars:verwrityEditor.getText().length-window.original.length,
        links:document.querySelectorAll(".verwrity-wiki-link").length,
        notes:verwrityEditor.getComments().filter(n=>!n.detached && n.quote==="walked").length,
      }));
      assert.deepEqual(errors,[]);
      assert.equal(result.chars,typed.length);
      assert.equal(result.notes,comments);
      assert.equal(result.links,links);
      if(mode==="continuous") assert(result.wordRects<typed.length*10,"Continuous typing measured words for pagination");
      for(const key of ["edit","frames","nextFrame"]) result[key]=stats(result[key]);
      console.log({words,mode,...result});
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
