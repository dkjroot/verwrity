import { catalogue, pack } from "./gym-catalogue.js";
import { button } from "./gym-history.js";

export const workshopNames=["Break Something","Awful First Draft","Step into the Frame","Chain Reaction"];
export const workshopDeck=mode=>["break","draft","frame","drift"][mode-52];

catalogue.add(
  ...pack("break","br1","disruption","cast","tense",1,[
    ["Who has the most power in your scene?","What takes it away?","Write the next order they give."],
    ["Who should arrive last?","Bring them in first. What do they see?","What do they hide?"],
    ["Who would make this scene worse?","Why have they come?","Write their first line."],
    ["Who can’t be trusted?","Give them the only key.","What do they unlock?"],
    ["Who has kept quiet so far?","What have they misunderstood?","Write the accusation."],
    ["Who’s telling the story?","What do they miss?","Describe it through someone else’s eyes."],
    ["Who wants to leave?","What makes them stay?","How do they explain it?"],
    ["Who can fix the problem?","Send them home. Who takes over?","What’s their first mistake?"],
    ["Who’s listening?","What do they mishear?","What do they do about it?"],
    ["Who needs an ally?","Who switches sides?","What do they demand in return?"],
    ["Who has the best excuse?","What spoils it?","Write their second attempt."],
    ["Who was supposed to come alone?","Who’s with them?","What happens to the plan?"],
  ]),
  ...pack("break","br2","disruption","scene","playful",2,[
    ["Where are they?","Move the scene somewhere crowded.","What can no longer be said?"],
    ["What are they waiting for?","Make it happen right now.","What aren’t they ready for?"],
    ["How should the scene end?","Start there instead.","What’s the first new problem?"],
    ["What has to go right?","Make it go wrong.","Who’s delighted?"],
    ["What object matters most?","Break it in half.","Who wants the other half?"],
    ["What could they buy?","Make the price absurd.","What do they trade instead?"],
    ["What will happen tomorrow?","Jump ahead a year.","What hasn’t changed?"],
    ["What do they want?","Give it to them immediately.","Why can’t they keep it?"],
    ["What should be a secret?","Make it public.","Who pretends to be surprised?"],
    ["What’s the safest place nearby?","Put the danger there.","Where do they go instead?"],
    ["What’s the obvious answer?","Rule it out.","What’s the wildest remaining possibility?"],
    ["What’s holding up the scene?","Cut it out.","Write the first line after the cut."],
  ]),
  ...pack("draft","ad1","rough","style","comic",1,[
    "Write the scene with far too many weather reports.",
    "Give every character a completely unnecessary entrance.",
    "Start with a dreadful pun. Keep going.",
    "Write your scene as an argument about parking.",
    "Retell the plot to a very sceptical cat.",
    "Explain every joke in painful detail.",
    "Write the scene as if the furniture were the main attraction.",
    "Let everybody speak in advertising slogans.",
    "Make the narrator forget everyone’s name.",
    "Describe a trivial decision as a matter of national security.",
    "Give the villain a long speech about good manners.",
    "Write the most disappointing reunion imaginable.",
    "Describe each person by the contents of their fridge.",
    "Write a love scene with the atmosphere of a dental appointment.",
    "Give your hero an absurd number of titles.",
    "Write a battle where everyone is painfully polite.",
  ]),
  ...pack("draft","ad2","rough","momentum","warm",1,[
    "Tell a friend what happens next. Leave in all the bits you’re unsure of.",
    "Start halfway through an argument. Skip the explanation.",
    "Write the end first. Guess how they got there.",
    "Write only what your character does with their hands.",
    "Use square brackets for any detail you can’t be bothered to invent.",
    "Skip the difficult bit. Write the morning after.",
    "Write the conversation without saying who’s speaking.",
    "Take the first idea you rejected and give it a page.",
    "Write what you wish your character would say.",
    "Start every sentence with ‘And then’.",
    "Write the scene as a list of things that could go wrong.",
    "Write the version where nobody learns a thing.",
  ]),
  ...pack("frame","fr1","doorway","island","mysterious",1,[
    ["How cold are the steps?","What’s humming behind the door?","Why must you cross now?"],
    ["What’s the air like this high up?","Whose footsteps can you hear?","Why can’t you look back?"],
    ["Describe the first step underfoot.","What’s holding the island up?","What makes it drop?"],
    ["What do you smell through the doorway?","What does the handle feel like?","Who opens it first?"],
    ["What’s falling from the island?","What sound does it make?","Who’s waiting underneath?"],
    ["What can you hear far below?","What’s written on the top step?","What changes when you read it?"],
    ["What’s in your pocket?","Why does it grow heavier?","Where do you leave it?"],
    ["What’s growing between the steps?","What happens when you touch it?","Which way do you run?"],
    ["What do you see through the door?","How old are you on the other side?","What do you ask yourself?"],
    ["What does the light feel like?","Where’s your shadow?","What’s it doing without you?"],
    ["Who built these stairs?","Why is one step loose?","What’s hidden inside it?"],
    ["Describe the taste of the air.","What’s burning on the other side?","What must you rescue?"],
  ]),
  ...pack("frame","fr2","passage","threshold","strange",2,[
    ["Who else can see the island?","Why do they hate it?","What do they dare you to do?"],
    ["What are you carrying up the steps?","Who ordered it?","Why won’t they accept it?"],
    ["How did you get here?","What did it cost?","How do you buy a ticket back?"],
    ["What does the wind sound like?","Which word do you recognise?","What do you shout back?"],
    ["What colour is the dust on your shoes?","Where did it come from?","Why does it frighten the doorkeeper?"],
    ["What’s the first thing you drop?","Why doesn’t it fall?","What follows it upwards?"],
    ["What’s caught on the door frame?","Who left it there?","Why do you take it?"],
    ["What can you see reflected in the door?","Who’s missing?","How do you bring them back?"],
    ["What do the stones feel like?","Which one is alive?","What does it want?"],
    ["Who’s singing on the steps?","Where did you hear that song before?","What stops the music?"],
    ["What’s the view from the top?","What’s moving out there?","Where will it land?"],
    ["What’s the first thing you notice?","What changes when you blink?","What if you shut your eyes?"],
  ]),
);

const island="A staircase floats in space. At the top, a glowing door stands on an island of rock.";
export function workshopDeal(mode) {
  const card=catalogue.take(workshopDeck(mode));
  if (!card) return null;
  const prompts=[...card.steps];
  const context=mode===54 ? island : mode===52 ? "Use your own scene or invent one." : "";
  return {mode,id:crypto.randomUUID(),index:0,context,prompts,answers:prompts.map(()=>""),duration:mode===53 ? 300 : mode===55 ? 90 : 0};
}

export function workshopText(round) {
  const {mode,answers,prompts,context}=round;
  if (mode<52 || mode>55 || !answers.some(s=>s.trim())) return "";
  // A carried phrase is a cue, never part of the new piece.
  if (round.link) return answers[0];
  return [context,...answers.map((answer,i)=>prompts[i]+"\n"+answer)].filter(Boolean).join("\n\n");
}

export function workshop(gym,input,start,shelf) {
  const link=button(gym.querySelector(".g-helm"),"",()=>{});
  link.hidden=true;
  link.dataset.linkPhrase="";
  link.setAttribute("aria-keyshortcuts","Alt+y");
  function clear() {
    link.hidden=true;
    link.onclick=null;
  }
  function draw(round) {
    clear();
    if (round.mode===55) {
      link.hidden=false;
      link.textContent="Alt+Y Start from selection";
      link.onclick=()=>{
        const phrase=input.value.slice(input.selectionStart,input.selectionEnd).trim();
        if (!phrase) {
          link.textContent="Select a phrase first · Alt+Y";
          input.focus();
          return;
        }
        const next={mode:55,link:round.id,number:(round.number || 1)+1,id:crypto.randomUUID(),
          index:0,prompts:["Write from your chosen phrase."],context:phrase,answers:[""],duration:90};
        start(55,true,next);
      };
      gym.querySelector("[data-mode]").textContent="Chain Reaction · "+(round.number || 1);
    }
    if ([52,54].includes(round.mode) && round.index) {
      const previous=gym.querySelector("[data-previous-line]");
      previous.textContent=round.answers[round.index-1];
      previous.hidden=!previous.textContent.trim();
    }
  }
  function restore(round) {
    if (!round?.link || shelf.has(round.link)) return;
    round.context="";
    const cue=gym.querySelector("[data-context]");
    cue.hidden=true;
    cue.textContent="";
  }
  return {draw,clear,restore};
}
