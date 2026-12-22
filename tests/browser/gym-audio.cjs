// Render into memory. No output device, microphone or user archive.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const p=await browser.newPage();
    const url=process.env.VERWRITY_TEST_URL || "http://127.0.0.1:8765";
    const response=await p.goto(url+"/__browser_test__");
    assert((await response.json()).isolated);
    const mixes=await p.evaluate(async()=>{
      const {chimes,scores}=await import("/static/gym-audio.js");
      const results=[];
      for (let i=0;i<=scores.length;i++) {
        const offline=new OfflineAudioContext(2,48000*6,48000);
        window.AudioContext=function(){ return offline; };
        const sound=chimes();
        sound.toggle(true);
        sound.active(i!==scores.length);
        sound.music(i%scores.length);
        sound.fly();
        sound.play(0,true);
        const buffer=await offline.startRendering();
        sound.active(false);
        let peak=0,bed=0;
        for (let channel=0;channel<2;channel++) {
          const samples=buffer.getChannelData(channel);
          for (let j=0;j<samples.length;j++) {
            peak=Math.max(peak,Math.abs(samples[j]));
            if (j>2*48000) bed+=samples[j]*samples[j];
          }
        }
        results.push({name:scores[i] || "Paused",peak,bed});
      }
      return results;
    });
    assert.equal(mixes[0].bed,0);
    assert.equal(mixes.at(-1).peak,0);
    for (const mix of mixes.slice(0,-1)) assert(mix.peak>0 && mix.peak<.5,mix.name);
    for (const mix of mixes.slice(1,-1)) assert(mix.bed>0,mix.name);
    assert.equal(new Set(mixes.slice(0,-1).map(mix=>mix.bed)).size,mixes.length-1);
    console.log("PASS: stereo flight cue, three distinct synth scores, silence on pause, peak "+Math.max(...mixes.map(m=>m.peak)).toFixed(3));
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
