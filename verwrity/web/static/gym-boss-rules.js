// The clock receives active time, never wall time. edit() reads only for
// counts and the explicit letter rule. No copy of any draft survives a call.
function critic(visual,wordCount) {
  let words=0, pencil=-4;
  return {
    hint:"Write 25 words before the pencil catches you.",
    get count() {
      const lead=Math.ceil(words-pencil);
      const race=lead>0 ? lead+" ahead" : "Caught! Write "+(1-lead)+" more to escape";
      return Math.min(words,25)+" / 25"+(this.untimed ? " · Untimed" : " · "+race);
    },
    get won() { return words>=25 && (this.untimed || words>pencil); },
    edit(value) {
      words=wordCount(value);
      visual.progress=Math.min(1,words/25);
      visual.phase=Math.floor(words/8);
      if (!words) pencil=-4;
      pencil=Math.min(words+1,pencil);
      this.tick(0);
    },
    tick(dt) {
      // Even if caught, another couple of words can always free the writer.
      if (words && !this.untimed) pencil=Math.min(words+1,pencil+dt*.4);
      visual.chase=this.untimed ? 0 : Math.min(1,(pencil+4)/29);
    },
  };
}

function sprints(visual,wordCount) {
  const lengths=[30,20,10];
  let bank=0, words=0, phase=0, remaining=lengths[0], expired=false;
  return {
    get hint() { return expired ? "Time’s up. Type to try this sprint again." : "Write five words per sprint."; },
    get count() {
      return "Sprint "+(phase+1)+" / 3 · "+(words-bank)+" / 5"+
        (this.untimed ? " · Untimed" : " · "+Math.ceil(remaining)+"s");
    },
    get won() { return phase===3; },
    edit(value) {
      const previous=words;
      words=wordCount(value);
      if (words>previous) expired=false;
      bank=Math.min(words,bank);
      while (words-bank>=5 && phase<3) {
        phase++;
        bank+=5;
        remaining=lengths[phase] || 0;
      }
      visual.phase=phase;
      visual.progress=(phase+Math.min(1,(words-bank)/5))/3;
      this.tick(0);
    },
    tick(dt) {
      if (words>bank && !this.untimed) {
        remaining-=dt;
        if (remaining<=0) {
          expired=true;
          bank=words;
          remaining=lengths[phase];
          visual.progress=phase/3;
        }
      }
      visual.sand=this.untimed ? 1 : remaining/(lengths[phase] || 1);
    },
  };
}

function wordEater(visual) {
  const rule="Three lines. Avoid E, then E and T, then E, T and A.";
  const banned=[/e/i,/[et]/i,/[eta]/i];
  return {
    action:"Check lines",
    edit(value,submit) {
      const lines=value.split("\n").filter(line=>line.trim());
      let i=0;
      while (i<3 && lines[i] && !banned[i].test(lines[i])) i++;
      visual.phase=i;
      visual.progress=i/3;
      this.count=i+" / 3";
      this.hint=rule;
      if (!submit) return;
      if (i===3) { this.won=true; return; }
      const found=lines[i]?.match(banned[i]);
      this.count=found ? "Line "+(i+1)+" contains "+found[0].toUpperCase() :
        "Write line "+(i+1)+" next";
    },
  };
}

function lines(visual,dialogue) {
  const goal=dialogue ? 6 : 10;
  return {
    hint:dialogue ? "Tell it in six lines of dialogue. Enter after each line." :
      "Give ten explanations. One per line.",
    edit(value) {
      const n=value.split("\n").filter(line=>line.trim()).length;
      visual.phase=Math.min(n,goal);
      visual.progress=visual.phase/goal;
      this.count=visual.phase+" / "+goal;
      this.won=n>=goal;
    },
  };
}

function perfectionist(visual,wordCount) {
  return {
    action:"Finish draft",
    hint:"Write a terrible first draft. Leave the mistakes in.",
    edit(value,submit) {
      const words=wordCount(value);
      visual.progress=Math.min(.94,words/24);
      visual.phase=Math.floor(visual.progress*4);
      this.count=submit && !value.trim() ? "Write something first" : words+(words===1 ? " word" : " words");
      // No keystroke tracking or blocking corrections. Take their word for it.
      this.won=submit && !!value.trim();
    },
  };
}

export function challenge(visual,wordCount) {
  switch (visual.mode) {
    case 56: return critic(visual,wordCount);
    case 57: return sprints(visual,wordCount);
    case 59: return wordEater(visual);
    case 60: return lines(visual,true);
    case 61: return lines(visual,false);
    case 62: return perfectionist(visual,wordCount);
  }
}
