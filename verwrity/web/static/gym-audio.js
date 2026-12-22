// Local synth only. No microphone, analysis of typing, streaming or samples.
// The envelopes return to zero before the oscillator stops.
const scales=[
  [146.83,110,130.81,98],
  [130.81,164.81,196,146.83,110,130.81],
  [110,98,82.41,98,73.42,82.41],
];
export const scores=["Off","Starlight","Music box","Deep water"];
export function chimes() {
  let audio, master, pad, timer, phrase=0, music=0, playing=false;
  function voice(bus,frequency,volume,delay,attack,length,pan=0,end=frequency) {
    const wave=audio.createOscillator(), gain=audio.createGain();
    const t=audio.currentTime+delay;
    wave.frequency.setValueAtTime(frequency,t);
    if (end!==frequency) wave.frequency.exponentialRampToValueAtTime(end,t+length);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,t+length);
    wave.connect(gain);
    if (pan && audio.createStereoPanner) {
      const position=audio.createStereoPanner();
      position.pan.value=pan;
      gain.connect(position).connect(bus);
    } else gain.connect(bus);
    wave.start(t);
    wave.stop(t+length+.01);
  }
  function chord() {
    const line=scales[music-1];
    const root=line[phrase++ % line.length];
    const deep=music===3;
    [1,1.5,2,2.25].forEach((ratio,i)=>{
      const pitch=root*ratio;
      voice(pad,pitch,.017,i*.41,1.55,10,(i-1.5)*.31,deep ? pitch*.984 : pitch);
    });
    if (music===2) {
      [2,3,4.5,4,3,2].forEach((ratio,i)=>{
        voice(pad,root*ratio,.015,i*.72,.036,2.9,.45*Math.sin(i+phrase));
      });
    }
    if (deep) voice(pad,root*5,.012,1.1,1.65,6,.38,root*2);
  }
  function score() {
    if (!audio || !music || !playing) {
      clearInterval(timer);
      timer=null;
      pad?.disconnect();
      pad=null;
      return;
    }
    if (timer) return;
    pad=audio.createGain();
    pad.connect(master);
    chord();
    timer=setInterval(chord,4900);
  }
  function note(index,delay) {
    const hz=[293.66,369.99,440,554.37,659.25][index%5];
    voice(master,hz,.042,delay,.016,.98);
    voice(master,hz*2.004,.007,delay,.01,.52);
  }
  return {
    music(id) {
      music=0;
      score();
      music=id;
      phrase=0;
      score();
    },
    active(on) {
      playing=on;
      if (audio) master.gain.setTargetAtTime(on ? 1 : 0,audio.currentTime,.012);
      score();
    },
    toggle(on) {
      if (!on) {
        audio?.close();
        audio=master=null;
      } else if (!audio) {
        try {
          audio=new AudioContext();
          master=audio.createGain();
          master.connect(audio.destination);
        } catch { audio?.close(); audio=master=null; return false; }
      }
      score();
      return !!audio;
    },
    fly() {
      if (!audio || !playing) return;
      // Short Doppler sweep under the departure chord.
      voice(master,123,.029,0,.24,1.32,-.46,51);
      voice(master,185,.019,.19,.23,1.02,.42,73);
    },
    play(step,completed=false) {
      if (!audio || !playing) return;
      if (completed) [0,2,3,4].forEach((n,i)=>note(n,i*.09));
      else note(step,0);
    },
  };
}
