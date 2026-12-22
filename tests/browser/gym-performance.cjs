/* Optional local profiling pass. Use the isolated test desk only.
   npm run profile:gym [-- 47 50]  ·  GYM_GPU=1 opts into hardware rendering.
   The diagnostic hooks below are injected into this test page only. */
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {sparkKey}=require("./gym-keyboard.cjs");

(async()=>{
  const hardware=process.env.GYM_GPU==="1";
  const ids=process.argv.slice(2).map(Number);
  const browser=await chromium.launch({headless:true,args:hardware ?
    ["--enable-gpu",...(process.platform==="win32"?["--use-angle=d3d11"]:[])] : ["--use-angle=swiftshader"]});
  try {
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const session=await browser.newBrowserCDPSession();
    // Sum CPU seconds consumed by the dedicated Chromium processes only,
    // including its GPU process (which runs SwiftShader in the CPU pass).
    async function usage() {
      const {processInfo}=await session.send("SystemInfo.getProcessInfo");
      return new Map(processInfo.map(p=>[p.id,p.cpuTime]));
    }
    let previous,at;
    await page.exposeFunction("sampleCPU",async()=>{
      const current=await usage(), now=performance.now();
      let cpu=0;
      if (previous) {
        for (const [id,seconds] of current) if(previous.has(id)) cpu+=Math.max(0,seconds-previous.get(id));
      }
      const cores=cpu*1000/(now-at);
      previous=current; at=now;
      return +cores.toFixed(2);
    });
    const url=process.env.VERWRITY_TEST_URL||"http://127.0.0.1:8765";
    const errors=[];
    page.on("pageerror",e=>{errors.push(e.message); console.error(e);});
    page.on("requestfailed",r=>console.error(new URL(r.url()).pathname,r.failure()));
    page.on("console",m=>{if(/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());});
    assert((await (await page.request.get(url+"/__browser_test__")).json()).isolated);
    await page.request.post(url+"/__browser_test__/reset");
    await page.route("**/static/gym.js*",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:await response.text()+`
        // Start from the same world each time. A random opening at 54
        // would consume one of the three Frame models before sampling.
        nextGame=()=>0;
        window.profileGym={games, start(id,sky) {
          gym.dataset.sky=String(sky);
          start(id,false,id>=4 && id<=7 ? storyRound(id,[]) : null);
          if (Number(gym.dataset.modeId)!==id || drawer.open) throw Error("Could not start "+id);
          input.value="The tide went out and left a little boat on the sand. ".repeat(12);
          input.dispatchEvent(new Event("input",{bubbles:true}));
        }};
      `});
    });
    await page.route("**/static/gym-universe.js*",async route=>{
      const response=await route.fetch();
      const source=await response.text();
      const body=source.replace("const overlay = root.dataset.overlay;",
        "const drawStart=performance.now(); renderer.info.autoReset=false; renderer.info.reset(); const overlay = root.dataset.overlay;")
        .replace("renderer.render(scene,camera);",`
        renderer.render(scene,camera);
        window.gymFrame={...renderer.info.render,width:canvas.width,height:canvas.height,draw:performance.now()-drawStart};
      `);
      assert.notEqual(body,source);
      await route.fulfill({response,body});
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.profileGym && window.verwrityEditor);
    await page.evaluate(()=>document.querySelector("#start-dialog")?.close());
    await page.keyboard.press(sparkKey("Alt+g"));
    await page.waitForFunction(()=>window.gymFrame);
    const info=await page.evaluate(()=>{
      const gl=document.querySelector("#gym canvas").getContext("webgl2");
      const ext=gl.getExtension("WEBGL_debug_renderer_info");
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unknown",games:profileGym.games.length};
    });
    console.log(JSON.stringify(info));
    // Stabilise the renderer after first launch before comparing scenes.
    await page.evaluate(()=>profileGym.start(0,0));
    await page.waitForTimeout(3000);
    const deck=ids.length?ids.map(id=>[id,0]):[
      ...Array.from({length:info.games},(_,i)=>[i,0]),
      ...[1,2,3,4,5,6].map(sky=>[0,sky]),[54,0],[54,0],[54,0],[54,0]];
    const results=[];
    for (const [id,sky] of deck) {
      const row=await page.evaluate(async({id,sky})=>{
        const name=profileGym.games[id];
        const gl=document.querySelector("#gym canvas").getContext("webgl2");
        if (!name) throw Error("Unknown game "+id);
        const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        profileGym.start(id,sky);
        // Let transient bursts clear, and compile any new shaders first.
        const start=performance.now();
        for(let warm=0;warm<6 || performance.now()-start<900;warm++) await tick();
        const frames=[], drawTimes=[];
        let calls=0, triangles=0;
        let seen=gymFrame.frame;
        async function nextPaint() {
          for(let i=0;i<30;i++){
            const stamp=await tick();
            if(gymFrame.frame!==seen) { seen=gymFrame.frame; return stamp; }
          }
          throw Error("No live frames for "+name);
        }
        await window.sampleCPU();
        let previous=await nextPaint();
        const first=previous;
        const initial=gymFrame.frame;
        while (frames.length<16 || previous-first<1400) {
          const now=await nextPaint();
          if(now>previous) { frames.push(now-previous); drawTimes.push(gymFrame.draw); }
          calls=Math.max(calls,gymFrame.calls);
          triangles=Math.max(triangles,gymFrame.triangles);
          previous=now;
        }
        const {width,height,frame}=gymFrame;
        const cores=await window.sampleCPU();
        if (frame===initial || gl.isContextLost()) throw Error("No live frames for "+name);
        // A separate synchronous readback gives an indication of pressure
        // when the display refresh cap masks differences. Includes readback,
        // browser overhead and work queued by the driver, not pure GPU time.
        const latency=[], pixel=new Uint8Array(4);
        for(let i=0;i<9;i++){
          await nextPaint();
          const t=performance.now();
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          latency.push(performance.now()-t);
        }
        const percentile=(samples,f)=>+samples.sort((a,b)=>a-b)[Math.ceil(samples.length*f)-1].toFixed(2);
        const model=document.querySelector("#gym").dataset.frame;
        return {id,name,sky,model,width,height,cores,frames:frames.length,fps:+(frames.length*1000/(previous-first)).toFixed(1),
          p95:percentile(frames,.95),max:percentile(frames,1),draw:percentile(drawTimes,.5),
          draw95:percentile(drawTimes,.95),readback:percentile(latency,.5),calls,triangles};
      },{id,sky});
      results.push(row);
      console.log(JSON.stringify(row));
      assert.deepEqual(errors,[]);
    }
    if (!ids.length) assert.deepEqual(results.filter(x=>x.id===54).map(x=>x.model).sort(),["clock","conservatory","island","signal","whale"]);
    const slow=results.sort((a,b)=>a.fps-b.fps || b.p95-a.p95).slice(0,5);
    console.log("PASS: "+results.length+" scenes. Lowest FPS: "+slow.map(x=>x.name+" (sky "+x.sky+") "+x.fps).join(", "));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
