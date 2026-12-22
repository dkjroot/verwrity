// Local synth only. No microphone, analysis of typing, streaming or samples.
// The envelopes return to zero before the oscillator stops.
const scales=[
  [146.83,110,130.81,98],
  [130.81,164.81,196,146.83,110,130.81],
  [110,98,82.41,98,73.42,82.41],
  [146.83,123.47,130.81,110,98,110],
];
const tapRoots=[146.83,123.47,130.81,110,98,110,130.81,164.81];
const melody=[2,2.25,2.5,3,3.375,4,3.375,2.5];
const spaceVoices=[1,1.5,1.25,2,2.25,3,2.5,4];
export const scores=["Off","Starlight","Music box","Deep water","Library hearth"];

export function chimes() {
  let audio, master, pad, timer, phrase=0, music=0, sky=0, playing=false;
  let activeRoot=tapRoots[0], tapBar=0, tapStep=0, spaceBuild=0;
  let lastLetter=-1, lastSpace=-1, lastChord=-1, lastChordKind=-1;

  function voice(bus,frequency,volume,delay,attack,length,pan=0,end=frequency,type="sine") {
    const wave=audio.createOscillator(), gain=audio.createGain();
    const t=audio.currentTime+delay;
    wave.type=type;
    wave.frequency.setValueAtTime(frequency,t);
    if (end!==frequency) wave.frequency.exponentialRampToValueAtTime(end,t+length);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,t+length);
    wave.connect(gain);
    if (pan && audio.createStereoPanner) {
      const position=audio.createStereoPanner();
      position.pan.value=Math.max(-1,Math.min(1,pan));
      gain.connect(position).connect(bus);
    } else gain.connect(bus);
    wave.start(t);
    wave.stop(t+length+.01);
  }

  function chord() {
    const line=scales[music-1];
    const root=line[phrase++ % line.length];
    activeRoot=root;
    spaceBuild=0;
    const deep=music===3, hearth=music===4;
    const type=hearth ? "triangle" : "sine";
    const gain=hearth ? .012 : .017;
    [1,1.5,2,2.25].forEach((ratio,i)=>{
      const pitch=root*ratio;
      voice(pad,pitch,gain,i*.41,1.55,10,(i-1.5)*.31,deep ? pitch*.984 : pitch,type);
    });
    if (music===2) {
      [2,3,4.5,4,3,2].forEach((ratio,i)=>{
        voice(pad,root*ratio,.015,i*.72,.036,2.9,.45*Math.sin(i+phrase));
      });
    }
    if (deep) voice(pad,root*5,.012,1.1,1.65,6,.38,root*2);
    if (hearth) {
      voice(pad,root*.5,.015,.2,1.9,9.4,-.12,root*.5,"sine");
      [2.5,3,3.75].forEach((ratio,i)=>{
        voice(pad,root*ratio,.007,1.3+i*.85,.09,3.4,(i-1)*.36,root*ratio,"sine");
      });
    }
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

  function currentRoot(advance=false) {
    if (music) return activeRoot;
    if (advance) {
      tapBar=(tapBar+1)%tapRoots.length;
      spaceBuild=0;
    }
    return tapRoots[tapBar];
  }

  // Receive only an integer category (0..8) for the latest keystroke class.
  // Weave quiet harmonic pulses and punctuation chords in the current key.
  function tap(kind) {
    if (!audio || !playing || kind<0) return;
    const now=performance.now()/1000;
    const abyss=sky===3, rain=sky===4, eclipse=sky===5, library=sky===6;
    const tone=library || eclipse ? "triangle" : "sine";
    const drift=abyss ? .993 : 1;

    if (kind===0) {
      const gap=lastLetter<0 ? 1 : now-lastLetter;
      if (gap<.085) return;
      lastLetter=now;
      const ratio=melody[tapStep++ % melody.length];
      const root=currentRoot(false);
      const hush=gap<.16 ? .65 : 1;
      const pan=.26*Math.sin(tapStep*.9);
      const hz=root*ratio*(rain ? 1.5 : 1);
      voice(master,hz,.0062*hush,0,.022,.36,pan,hz*drift,tone);
      if (rain || sky===1) voice(master,hz*2,.0022*hush,.012,.014,.24,-pan);
      return;
    }

    if (kind===1) {
      // Every space adds another voice to the active chord, resetting to one
      // note whenever the background music (or local progression) changes chord.
      if (lastSpace>=0 && now-lastSpace<.08) return;
      if (!music && (spaceBuild>=6 || (lastSpace>=0 && now-lastSpace>6))) currentRoot(true);
      lastSpace=now;
      const count=Math.min(spaceVoices.length,++spaceBuild);
      const root=currentRoot(false);
      const notes=spaceVoices.slice(0,count).sort((a,b)=>a-b);
      const gain=.015/Math.pow(count,.38);
      const span=count>1 ? Math.min(.68,.16*count) : 0;
      const length=1.05+count*.11;
      notes.forEach((ratio,i)=>{
        const hz=root*ratio;
        const pan=count>1 ? (i/(count-1)-.5)*span : 0;
        const vol=gain/(1+i*.08);
        voice(master,hz,vol,i*.018,.026,length,pan,hz*drift,i===0 ? "triangle" : tone);
      });
      return;
    }

    if (lastChordKind===kind && lastChord>=0 && now-lastChord<.07) return;
    lastChord=now;
    lastChordKind=kind;

    if (kind===2) {
      // Clause pause (comma, semicolon, colon): open sus2 / add9 breath.
      const root=currentRoot(false);
      [1.5,2.25].forEach((ratio,i)=>{
        const hz=root*ratio;
        voice(master,hz,.017,i*.032,.042,1.48,i ? .28 : -.28,hz*drift,tone);
      });
      return;
    }

    if (kind===3) {
      // Dash, bracket or ellipsis: crystalline passing turn.
      const root=currentRoot(false);
      [2.5,3].forEach((ratio,i)=>{
        voice(master,root*ratio,.014,i*.052,.024,1.12,(i-.5)*.44,root*ratio*drift);
      });
      return;
    }

    if (kind===4) {
      // Dialogue quote: warm two-voice sixth.
      const root=currentRoot(false);
      voice(master,root*1.25,.016,0,.032,1.2,-.22,root*1.25,"triangle");
      voice(master,root*2,.011,.028,.032,1.05,.22,root*2);
      return;
    }

    if (kind===5) {
      // Full stop: advance progression and bloom a resolved major-add9 chord.
      const root=currentRoot(true);
      [1,1.25,1.5,2.25].forEach((ratio,i)=>{
        const hz=root*ratio;
        voice(master,hz,.019,i*.028,.062,2.45,(i-1.5)*.24,hz*drift,i===0 ? "triangle" : tone);
      });
      if (eclipse) voice(master,root*.5,.014,.02,.11,2.6,0,root*.5);
      return;
    }

    if (kind===6) {
      // Question mark: upward-inflected Lydian seventh chord left open.
      const root=currentRoot(true);
      [1,1.333,1.875,2.5].forEach((ratio,i)=>{
        const hz=root*ratio;
        const lift=i===3 ? hz*1.012 : hz*drift;
        voice(master,hz,.017,i*.038,.048,2.15,(i-1.5)*.26,lift);
      });
      return;
    }

    if (kind===7) {
      // Exclamation mark: bright rising four-note arpeggio.
      const root=currentRoot(true);
      [1,1.5,2,2.5].forEach((ratio,i)=>{
        voice(master,root*ratio,.018,i*.026,.018,1.95,(i-1.5)*.28);
      });
      return;
    }

    if (kind===8) {
      // Paragraph break: deep grounding bass-root-fifth swell.
      const root=currentRoot(true);
      voice(master,root*.5,.021,0,.13,2.6,-.12,root*.5);
      voice(master,root,.016,.04,.09,2.2,.12,root*drift,"triangle");
      voice(master,root*1.5,.011,.08,.09,2.0,0,root*1.5);
    }
  }

  return {
    sky(id) {
      sky=Number(id) || 0;
    },
    music(id) {
      music=0;
      score();
      music=id;
      phrase=0;
      spaceBuild=0;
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
        spaceBuild=0;
        lastLetter=lastSpace=lastChord=lastChordKind=-1;
      } else if (!audio) {
        try {
          audio=new AudioContext();
          master=audio.createGain();
          master.connect(audio.destination);
          spaceBuild=0;
          lastLetter=lastSpace=lastChord=lastChordKind=-1;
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
    tap,
  };
}
