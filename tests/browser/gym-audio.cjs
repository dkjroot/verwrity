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
    const taps=await p.evaluate(async()=>{
      const {chimes}=await import("/static/gym-audio.js");
      const results=[];
      for (let kind=0;kind<=9;kind++) {
        const offline=new OfflineAudioContext(2,48000*2,48000);
        window.AudioContext=function(){ return offline; };
        const sound=chimes();
        sound.toggle(kind<9);
        sound.active(true);
        sound.sky(kind%7);
        sound.tap(kind%9);
        const buffer=await offline.startRendering();
        sound.active(false);
        let peak=0,energy=0;
        for (let ch=0;ch<2;ch++) {
          const samples=buffer.getChannelData(ch);
          for (let j=0;j<samples.length;j++) {
            peak=Math.max(peak,Math.abs(samples[j]));
            energy+=samples[j]*samples[j];
          }
        }
        results.push({kind,peak,energy:+energy.toFixed(6)});
      }
      return results;
    });
    for (const t of taps.slice(0,9)) assert(t.peak>0 && t.peak<.45,"tap "+t.kind+" peak "+t.peak);
    assert.equal(taps[9].peak,0);
    assert(new Set(taps.slice(0,9).map(t=>t.energy)).size>=7);
    console.log("PASS: stereo flight cue, four synth scores, punctuation chord taps, silence on pause, peak "+Math.max(...mixes.map(m=>m.peak)).toFixed(3));
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
