import { catalogue, pack } from "./gym-catalogue.js";
import { button } from "./gym-history.js";

export const bossNames = ["The White Page","Cliché Kraken"];
export const bossVisuals = new WeakMap();

// The marked phrases supply both visible targets and literal match rules.
// Nobody judges the rewrite. One strike can cut all three tentacles.
catalogue.add(...pack("kraken","kraken1","suspense","danger","dramatic",2,[
  "At the |crack of dawn| a stranger appeared |out of thin air|. My |blood ran cold|.",
  "The |dead of night|. A |bloodcurdling scream|. Then a |deafening silence|.",
  "My |heart skipped a beat| as the door |creaked open|. It was my |worst nightmare|.",
  "I was |frozen with fear|. My |life flashed before my eyes|. Then I |woke with a start|.",
  "A |chill ran down my spine|. In the |blink of an eye| the house |went up in flames|.",
  "The streets were |eerily quiet|. I |held my breath|. All |hell broke loose|.",
  "He was |armed to the teeth|. I was |a sitting duck|. The cavalry arrived |just in time|.",
  "We were |running out of time|. The |clock was ticking|. A |race against the odds|.",
  "It was |pitch black|. I |felt my way| down the corridor, |heart in my mouth|.",
  "We were |like rats in a trap|. She |broke the silence|. “We go down |fighting to the end|.”",
  "We were |on the run|. He knew these woods |like the back of his hand|. We |never looked back|.",
  "It was |a dark and stormy night|. The rain |came down in sheets|. The wind |howled like a wolf|.",
]));
catalogue.add(...pack("kraken","kraken2","relationships","romance","comic",2,[
  "Our |eyes met across the room|. I went |weak at the knees|. It was |love at first sight|.",
  "We were |made for each other|. He |swept me off my feet|. We lived |happily ever after|.",
  "She had |a smile that lit up the room|, |a heart of gold| and |eyes like pools|.",
  "He was |tall, dark and handsome|. I was |head over heels|. The |rest is history|.",
  "She was |the love of my life|. He was |my best friend|. They |ran off together|.",
  "I was |on cloud nine|. I had |butterflies in my stomach|. We were |tying the knot|.",
  "We were |two peas in a pod|. The |honeymoon was over|. Now we |fight like cats and dogs|.",
  "She |broke my heart|. I |cried myself to sleep|. They say |time heals all wounds|.",
  "He |poured his heart out|. I was |lost for words|. We |kissed and made up|.",
  "I was |young and foolish|. She was |too good to be true|. I fell for her |hook, line and sinker|.",
  "She was |a breath of fresh air|. He was |set in his ways|. They say |opposites attract|.",
  "He |popped the question|. She was |over the moon|. It was |a match made in heaven|.",
]));
catalogue.add(...pack("kraken","kraken3","work","meetings","comic",2,[
  "We need to |think outside the box|. Let’s |hit the ground running| and |raise the bar|.",
  "Sales |hit rock bottom|. We |went back to basics|. Now |the sky’s the limit|.",
  "It’s |a tough call|. Let’s |sleep on it| and |touch base| tomorrow.",
  "He |climbed the ladder|, |burned his bridges| and |fell from grace|.",
  "She |took the reins|. It was |a baptism of fire|. Now she |runs a tight ship|.",
  "I |worked my fingers to the bone|. He |took all the credit|. That was |the last straw|.",
  "The |ball is in your court|. Do you |play it safe| or |take the plunge|?",
  "It’s |all hands on deck|. We’ve |got our work cut out|. We’re |in the same boat|.",
  "The |writing was on the wall|. The boss |dropped a bombshell|. We were |out on our ears|.",
  "I |drew a blank|. They told me to |go back to the drawing board|. I |threw in the towel|.",
  "She |went the extra mile|. The deal was |in the bag|. Then the client |got cold feet|.",
  "We’ve |turned a corner|. We can see |light at the end of the tunnel|. It’s |plain sailing| now.",
]));
catalogue.add(...pack("kraken","kraken4","adventure","journey","light",2,[
  "They |set sail| with |the wind in their hair| and |not a care in the world|.",
  "I was |in the middle of nowhere|, |miles from civilisation|. It was |now or never|.",
  "The |mist rolled in|. We were |lost at sea|. Rescue was |a long shot|.",
  "We left |bright and early|. We took |the scenic route| and |got hopelessly lost|.",
  "It was |a leap of faith|. We |packed our bags| and left |in search of adventure|.",
  "The road |stretched into the distance|. The sun |beat down|. We were |dead on our feet|.",
  "The village was |off the beaten track|. A |hidden gem|, |untouched by time|.",
  "The ship |sank like a stone|. He |fought for his life| in |the icy depths|.",
  "We |reached the summit|. The view |took my breath away|. I felt |on top of the world|.",
  "The desert went on |as far as the eye could see|. I was |dying of thirst|. I |prayed for a miracle|.",
  "It was |a once in a lifetime| trip. I |conquered my fears| and |made memories|.",
  "We were |homeward bound|. Our boots had |seen better days|. We were |ready for anything|.",
]));

export function bossDeal(mode) {
  const card = catalogue.take(mode === 18 ? "drift" : "kraken");
  if (!card) return null;
  const parts = mode === 19 ? card.steps[0].split("|") : null;
  const prompt = parts ? "Rewrite without the clichés.\n"+parts.join("") : card.steps[0];
  return {mode, parts, prompts:[prompt], answers:[""], index:0, id:crypto.randomUUID()};
}

const tokens = text=>text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const phrase = text=>" "+tokens(text).join(" ")+" ";
const segmenter = Intl.Segmenter && new Intl.Segmenter(undefined,{granularity:"word"});
function countWords(text) {
  if (!segmenter) return tokens(text).length;
  let count = 0;
  for (const part of segmenter.segment(text)) {
    if (part.isWordLike && ++count===50) break;
  }
  return count;
}

export function bosses(gym,space,sound) {
  const input = gym.querySelector("textarea");
  const title = gym.querySelector("[data-question]");
  const status = document.createElement("div");
  status.hidden = true;
  status.dataset.boss = "";
  const instruction = document.createElement("span");
  instruction.role = "status";
  const gauge = document.createElement("span");
  status.append(instruction,gauge);
  title.after(status);
  const strike = button(gym.querySelector(".g-helm"),"Alt+J Strike",attack);
  strike.hidden = true;
  strike.dataset.strike = "";
  strike.setAttribute("aria-keyshortcuts","Alt+j");

  let round, effect, targets, active, still;
  function burst(final) {
    sound.play(final ? 4 : 2,final);
    if (still) return;
    const compact = innerWidth<=850 || innerHeight<=590;
    space.burst(innerWidth*(compact ? .5 : .84),innerHeight*(compact ? .21 : .43),final ? 240 : 45);
  }
  function victory() {
    round.trophy = true;
    effect.won = true;
    strike.hidden = true;
    status.dataset.victory = "";
    instruction.textContent = round.mode === 18 ? "Page shattered · Paper crown earned" :
      "Kraken defeated · Coral crown earned";
    gauge.textContent = "";
    burst(true);
    space.updateStill();
  }
  function write() {
    if (!active || round?.mode !== 18 || round.trophy) return;
    const count = countWords(input.value);
    if (count <= effect.peak) return;
    const before = effect.peak;
    effect.peak = count;
    if (count>=50) victory();
    else {
      gauge.textContent = count+" / 50";
      if (Math.floor(count/10)>Math.floor(before/10)) burst(false);
      space.updateStill();
    }
  }
  input.addEventListener("input",event=>{ if (!event.isComposing) write(); });
  input.addEventListener("compositionend",write);
  function attack() {
    if (!active || strike.hidden) return;
    space.land();
    input.focus({preventScroll:true});
    const text = phrase(input.value);
    if (!text.trim()) {
      instruction.textContent = "Write your version first.";
      return;
    }
    targets.forEach((node,i)=>{
      effect.intact[i] = text.includes(phrase(node.textContent));
      node.classList.toggle("g-cut",!effect.intact[i]);
    });
    const left = effect.intact.filter(Boolean).length;
    if (!left) victory();
    else {
      instruction.textContent = "Replace the highlighted phrases and strike again.";
      gauge.textContent = left+" left";
      burst(false);
      space.updateStill();
    }
  }
  gym.addEventListener("keydown",event=>{
    if (strike.hidden || !active || !event.altKey || event.shiftKey || event.ctrlKey || event.metaKey ||
        event.defaultPrevented || event.isComposing || event.getModifierState("AltGraph") ||
        event.key.toLowerCase()!=="j") return;
    event.preventDefault();
    if (!event.repeat) attack();
  });
  return {
    run(playing,reduced) { active = playing; still = reduced; },
    start(next) {
      if (![18,19].includes(next.mode)) return;
      round = next;
      effect = {mode:round.mode,peak:0,intact:[true,true,true]};
      bossVisuals.set(gym,effect);
      status.hidden = false;
      if (round.mode === 18) {
        instruction.textContent = "Write 50 words to shatter the page.";
        gauge.textContent = "0 / 50";
      } else {
        title.replaceChildren();
        targets = [];
        round.parts.forEach((part,index)=>{
          if (index%2) {
            const node = document.createElement("em");
            node.textContent = part;
            targets.push(node);
            title.append(node);
          } else title.append(part);
        });
        instruction.textContent = "Rewrite without the highlighted phrases.";
        gauge.textContent = "3 left";
        strike.hidden = false;
      }
      input.setAttribute("aria-label",instruction.textContent+" "+title.textContent);
      space.updateStill();
    },
    clear() {
      round = effect = targets = null;
      status.hidden = strike.hidden = true;
      delete status.dataset.victory;
      bossVisuals.delete(gym);
    },
  };
}
