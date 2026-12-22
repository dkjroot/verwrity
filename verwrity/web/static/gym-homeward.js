import { catalogue, pack } from "./gym-catalogue.js";

// Only the printed cues enter the catalogue. Personalise a fresh copy on
// display and never use an author's names in the rotation or storage keys.
export function homewardDeck(mode, homeward=true) {
  return mode===6 && !homeward ? "meet6" : "home"+mode;
}

export function homewardCue(mode, homeward=true, pair) {
  const deck=homewardDeck(mode,homeward);
  const card=catalogue.take(deck,deck+"a-1");
  if (!card) return null;
  if (mode!==6) return [...card.steps];
  // Replace both tokens in one pass. Names may themselves contain tokens,
  // dollar signs or markup-like text and must come through literally.
  return card.steps[0].replace(/@(first|second)\b/g,(_,key)=>pair[key==="first" ? 0 : 1]);
}

function add(deck,group,family,subject,tone,difficulty,entries) {
  catalogue.add(...pack(deck,deck+group,family,subject,tone,difficulty,entries));
}

// Before we met. The last beat points back to the work in progress.
add("home4","a","past decisions","life choices","dramatic",2,[
  ["What did they promise never to do?","Who heard the promise?","Why might they break it today?"],
  ["What job did they turn down?","What did they do instead?","Who still questions that decision?"],
  ["What did they sell in a hurry?","What did the money pay for?","Who has the item now?"],
  ["Who did they once defend?","What did they get wrong?","How could they put it right?"],
  ["Which rule did they break first?","How did they get away with it?","When would they try it again?"],
  ["What did they leave unfinished?","Why did they stop?","What would persuade them to finish?"],
  ["Who asked them to stay?","Why did they go anyway?","What would bring them back?"],
  ["What did they give up to fit in?","Who noticed?","How does the loss show now?"],
  ["What risk once paid off?","Who took the credit?","How do they react to praise now?"],
  ["What did they refuse to sign?","Who signed instead?","What has changed since then?"],
  ["Where did they take a wrong turn?","What did they find there?","Why do they avoid that route now?"],
  ["When did they last run away?","Who caught up with them?","What makes them want to run again?"],
  ["Which warning did they ignore?","What happened next?","Who would they warn today?"],
  ["Who offered them a way out?","What was the price?","Would they pay it now?"],
  ["When did they choose the easy option?","Who had to pick up the pieces?","What debt remains?"],
  ["What did they agree to in public?","What did they do in private?","Who might notice the difference?"],
]);
add("home4","b","memory","early influences","intimate",1,[
  ["Who taught them a useful skill?","What was the hardest part?","Where could they use it next?"],
  ["What frightened them as a child?","Who made them feel safe?","What brings the fear back?"],
  ["Where did they go to be alone?","What did they keep there?","Who knows about it now?"],
  ["What do they remember about their first home?","Which detail might be wrong?","Who could tell them the truth?"],
  ["What sound did they wake up to?","What did it mean?","Where might they hear it again?"],
  ["What did they collect?","Which piece went missing?","What would it be worth to them now?"],
  ["Who first made them laugh?","What was the joke?","Why might it fall flat today?"],
  ["What did they hate wearing?","Who made them wear it?","What do they choose for themselves now?"],
  ["What could they never afford?","Who let them try it once?","How has that shaped their taste?"],
  ["Which lesson came too late?","How did they learn it?","Who needs that lesson today?"],
  ["Where did they first feel important?","Who was watching?","How do they chase that feeling now?"],
  ["What did they believe about adults?","When did they change their mind?","What would they tell a child now?"],
  ["Who gave them a nickname?","What did it mean?","How would they react to hearing it now?"],
  ["What did they build with their hands?","Who helped?","What remains of it?"],
  ["What happened on their worst holiday?","What was the one good moment?","What reminder did they bring home?"],
  ["What did they read in secret?","What did it teach them?","Where do those words surface now?"],
]);
add("home4","c","relationships","hidden ties","tense",2,[
  ["Whose example did they follow?","When did they see a flaw?","Which habit do they still share?"],
  ["Who did them a quiet kindness?","Why did they keep it quiet?","How might they repay it?"],
  ["Who did they leave waiting?","What was the excuse?","What would they say if asked again?"],
  ["When did they feel like an outsider?","Who let them in?","Who is on the outside now?"],
  ["Who once trusted them with a key?","Which door did it open?","Why does the key still matter?"],
  ["Who did they compete with?","What did winning cost?","What would a rematch settle?"],
  ["What did they overhear by accident?","Who thought they were alone?","What has been awkward ever since?"],
  ["Who made them change their name?","What did they choose?","Who still uses the old one?"],
  ["Who copied their work?","How did they find out?","What would count as a fair apology?"],
  ["Who did they take in?","What did the guest leave behind?","Where is it now?"],
  ["Who did they envy?","What turned out to be an illusion?","What do they want instead?"],
  ["What family tradition did they abandon?","Who objected?","What has taken its place?"],
  ["Who walked away without saying goodbye?","What explanation did they invent?","What would disprove it?"],
  ["Who asked them to keep a secret?","How close did they come to telling?","Who deserves to hear it now?"],
  ["Who believed them when nobody else did?","What evidence came to light?","Who still has doubts?"],
  ["Who did they once rescue?","What nearly went wrong?","How has the balance of power shifted?"],
]);

// Three beats. Plan one scene in three short answers.
add("home5","a","structure","scene turns","dramatic",1,[
  ["What do they want in this scene?","What gets in the way?","What changes by the end?"],
  ["What do they expect to happen?","What surprises them?","What do they do instead?"],
  ["What do they need to finish?","What shortens the deadline?","What gets left undone?"],
  ["What are they avoiding?","Who forces the issue?","What choice do they make?"],
  ["What is almost within reach?","What slips away?","What do they gain instead?"],
  ["What is the plan?","Which part fails first?","How do they improvise?"],
  ["What do they risk by staying?","What makes leaving harder?","Where do they end up?"],
  ["What do they need to prove?","What goes against them?","Whose mind changes?"],
  ["What line won’t they cross?","What tempts them?","What is their final decision?"],
  ["What bad news arrives?","What do they try to save?","What does it cost them?"],
  ["What can they fix quickly?","What bigger problem does that reveal?","Who do they call on?"],
  ["Who needs their help?","What condition do they set?","What happens when it’s refused?"],
  ["What do they get for free?","What’s the catch?","How do they respond?"],
  ["What do they think is over?","What starts it up again?","What is different this time?"],
  ["What do they hide at the start?","Who gets too close?","What do they reveal instead?"],
  ["What is their first mistake?","Who takes advantage?","What chance remains?"],
]);
add("home5","b","dialogue","power shifts","tense",2,[
  ["Who speaks first?","Which word changes the mood?","Who ends the conversation?"],
  ["What question do they bring?","Which answer is too easy?","What do they ask next?"],
  ["Who has the upper hand?","What shifts the balance?","Who gives the final order?"],
  ["What can’t they say aloud?","How do they hint at it?","Who understands?"],
  ["Who wants an apology?","What do they hear instead?","Who leaves angry?"],
  ["What do they agree on?","Which detail divides them?","What compromise is possible?"],
  ["What story do they tell?","Who spots the gap?","How do they fill it?"],
  ["Who interrupts them?","What must they pretend?","What gives them away?"],
  ["What promise do they ask for?","What assurance must they give?","Who doubts their word?"],
  ["Who tries to charm them?","What makes them suspicious?","How do they test it?"],
  ["What rumour reaches them?","Who denies it?","Which detail makes it worse?"],
  ["What do they offer in trade?","What demand do they face?","Who walks away with more?"],
  ["Who refuses to speak?","What breaks the silence?","What is still left unsaid?"],
  ["Which old grievance resurfaces?","Who makes a joke of it?","Who takes it seriously?"],
  ["What do they mishear?","How do they act on it?","When does the truth come out?"],
  ["Who asks for their opinion?","What would honesty cost?","What answer do they give?"],
]);
add("home5","c","setting","physical beats","concrete",1,[
  ["Where do they start?","What blocks their way?","How do they get past it?"],
  ["What are they carrying?","When must they put it down?","Who picks it up?"],
  ["What routine task begins the scene?","Which step goes wrong?","What gets broken?"],
  ["What do they notice first?","What makes them look again?","What did they miss?"],
  ["Who is already there?","Where do they move?","Who takes their place?"],
  ["What are they searching for?","Where do they look last?","What else is there?"],
  ["What noise interrupts the scene?","How close is it?","What do they do when it stops?"],
  ["What do they touch?","What feels wrong?","What do they check next?"],
  ["What can they see from here?","What disappears from view?","What takes its place?"],
  ["Where do they find privacy?","Who might overhear?","Where do they go next?"],
  ["What has moved since their last visit?","Who could have moved it?","What clue remains?"],
  ["How do they enter?","Where do they hesitate?","How do they leave?"],
  ["What do their hands do at first?","What makes them stop?","What do their hands do at the end?"],
  ["Which detail suggests danger?","What makes it seem safe?","What proves it isn’t?"],
  ["What brings them to a halt?","What catches up with them?","What gets them moving again?"],
  ["What small mess do they make?","Who tries to help?","What does the clean-up uncover?"],
]);

// Six lines. Both names start clauses, so role labels like "The visitor"
// also read naturally. Leave the novel's facts and setting to the writer.
add("home6","a","dialogue","requests","tense",2,[
  "@first needs a favour. @second will refuse. Neither can name the favour.",
  "@first wants another chance. @second sets an impossible condition.",
  "@first wants to go alone. @second insists on coming too.",
  "@first needs a name. @second will give only a description.",
  "@first wants an honest answer. @second can only speak in questions.",
  "@first asks for more time. @second needs a decision now.",
  "@first wants to borrow something valuable. @second wants to know why.",
  "@first offers a reward. @second wants something money can’t buy.",
  "@first asks for directions. @second is trying to delay the journey.",
  "@first wants a witness. @second refuses to be seen here.",
  "@first wants to talk in private. @second won’t be left alone.",
  "@first asks for advice. @second knows the decision is already made.",
  "@first needs an introduction. @second fears what will happen if they meet.",
  "@first begs to be left out. @second has already given both names.",
  "@first wants something returned. @second thought it was a gift.",
  "@first needs a place to stay. @second has one rule.",
]);
add("home6","b","conflict","concealment","suspenseful",2,[
  "@first is hiding an injury. @second has noticed.",
  "@first admits a small lie. @second knows about a bigger one.",
  "@first wants to change the subject. @second keeps coming back to one detail.",
  "@first must sound calm. @second has just heard a scream.",
  "@first is giving a warning. @second mistakes it for a threat.",
  "@first expects bad news. @second is trying to soften the blow.",
  "@first suspects a trap. @second needs a show of trust.",
  "@first pretends to be lost. @second recognises a familiar trick.",
  "@first has been listening at the door. @second wants to know how much got through.",
  "@first feels watched. @second has seen the watcher before.",
  "@first knows where to look. @second needs that place to stay hidden.",
  "@first thinks the danger has passed. @second sees it coming back.",
  "@first wants to protect a friend. @second has evidence against that friend.",
  "@first has a secret to share. @second can’t afford to hear it.",
  "@first tries to sound surprised. @second wants to catch a slip.",
  "@first plans to leave tonight. @second has already found out.",
]);
add("home6","c","relationships","mixed feelings","tender",2,[
  "@first offers comfort. @second would rather have a practical solution.",
  "@first is ready to celebrate. @second is counting the cost.",
  "@first has good news. @second can’t bear another change.",
  "@first wants to make peace. @second misses the arguments.",
  "@first gives a compliment. @second hears criticism.",
  "@first wants to remember. @second would rather forget.",
  "@first has rehearsed a goodbye. @second thinks this is the beginning.",
  "@first tries to be funny. @second takes every word literally.",
  "@first wants to be forgiven. @second needs to hear the whole story first.",
  "@first thinks the worst is over. @second is afraid to hope.",
  "@first wants to thank someone. @second needs the good deed to stay quiet.",
  "@first takes the blame. @second refuses to let that happen.",
  "@first is proud of a decision. @second feels left behind.",
  "@first is falling asleep. @second has waited all day to talk.",
  "@first feels out of place. @second makes room.",
  "@first offers a fresh start. @second asks what will be different.",
]);

// A new encounter. No information from the character rounds is needed
// beyond the two names the writer chose to bring along.
add("meet6","a","encounter","crossed wires","dry",1,[
  "@first came to apologise. @second has no idea why.",
  "@first brought flowers. @second expected a locksmith.",
  "@first is here for an interview. @second is here for a date.",
  "@first has a winning ticket. @second has the same number.",
  "@first was told to wait here. @second has been told to clear the building.",
  "@first is rehearsing a speech. @second thinks it’s a proposal.",
  "@first is posing for a portrait. @second has never picked up a brush.",
  "@first has the wrong coat. @second wants something in the pocket.",
  "@first wants to report a theft. @second is trying to sell the missing item.",
  "@first came to buy the house. @second didn’t know it was for sale.",
  "@first has just finished a race. @second came to explain the rules.",
  "@first has a reservation for two. @second was promised the last table.",
  "@first is learning a new language. @second has mistaken a greeting for an insult.",
  "@first needs a lift to the airport. @second is collecting someone else.",
  "@first is looking for a lost dog. @second has just adopted one.",
  "@first is about to make a toast. @second knows it’s the wrong party.",
]);
add("meet6","b","encounter","unlikely allies","dramatic",2,[
  "@first found a key in the street. @second won’t say what it opens.",
  "@first is trapped in a lift. @second is on the other side of the doors.",
  "@first is fleeing a wedding. @second is the only taxi driver in town.",
  "@first is stranded on a roof. @second has a ladder and a grudge.",
  "@first wants to cross the border. @second has one spare uniform.",
  "@first is about to expose a fraud. @second will lose a job if that happens.",
  "@first needs a stranger to play along. @second wants payment up front.",
  "@first has missed the last boat. @second can row but can’t swim.",
  "@first is about to bid at an auction. @second made the forgery.",
  "@first has a map with no landmarks. @second knows the way by smell.",
  "@first is carrying a heavy box. @second can hear breathing inside.",
  "@first needs somewhere to hide. @second has already hidden someone.",
  "@first has found a body. @second recognises the shoes.",
  "@first is taking a night watch. @second has been awake for two days.",
  "@first is missing a day of memories. @second remembers every minute.",
  "@first is the only passenger left. @second is afraid to stop the train.",
]);
add("meet6","c","invention","impossible meetings","strange",2,[
  "@first has come to collect a shadow. @second has two to spare.",
  "@first remembers the end of the world. @second is organising it.",
  "@first is trying to return a dream. @second needs a receipt.",
  "@first has never seen rain. @second is about to sell the last cloud.",
  "@first is hiding a pair of wings. @second has seen the feathers.",
  "@first has found a door to yesterday. @second has been guarding it for years.",
  "@first can hear the trees talking. @second planted a microphone.",
  "@first is the last human on Earth. @second wants proof.",
  "@first is invisible until sunset. @second has a pot of paint.",
  "@first claims to be a ghost. @second is charging rent anyway.",
  "@first collects forgotten words. @second has one that nobody should say.",
  "@first can grant one wish. @second wants to pass it on.",
  "@first predicts a comet. @second is travelling on it.",
  "@first is selling bottled courage. @second wants to see a demonstration.",
  "@first has been asleep for a century. @second is delivering the overdue post.",
  "@first is looking for the author. @second suspects this is the last page.",
]);

add("home7","a","action","body language","quiet",1,[
  "First physical action in the next scene",
  "Describe what they do with their hands before speaking.",
  "Show them trying to hide a smile.",
  "Start with a movement they regret.",
  "Describe the first step they take towards someone.",
  "Show them deciding against a gesture.",
  "Write the moment their shoulders relax.",
  "Show them struggling to stay still.",
  "Describe how they steady themselves.",
  "Show a habit that gives away their nerves.",
  "Start with them looking over a shoulder.",
  "Show them testing an old injury.",
  "Describe how they make themselves smaller.",
  "Show a change of mood in the way they walk.",
  "Write the first movement after a long silence.",
  "Show them turning away too late.",
]);
add("home7","b","action","objects","concrete",1,[
  "Begin with something slipping from their grip.",
  "Describe how they open the nearest door.",
  "Start with them putting something back in the wrong place.",
  "Show them making space for someone.",
  "Write the first thing they do with something borrowed.",
  "Start with them checking for damage.",
  "Show them hiding a small object.",
  "Describe how they put down something heavy.",
  "Begin with them reaching for something that isn’t there.",
  "Show them trying to clean a mark off something.",
  "Describe what they keep within reach.",
  "Write the moment they let go of something.",
  "Start with them adjusting a piece of clothing.",
  "Show them handling something fragile.",
  "Begin with them trying to fix a small fault.",
  "Describe how they leave a trace behind.",
]);
add("home7","c","action","scene entrances","tense",1,[
  "Begin with them avoiding a patch of light.",
  "Show how they react to an unexpected voice.",
  "Start with them moving to get a better view.",
  "Describe how they enter without being heard.",
  "Write their first action when the way ahead is blocked.",
  "Show them trying to catch someone’s attention.",
  "Start with them stopping in the wrong place.",
  "Describe how they get out of someone’s way.",
  "Show them moving towards a sound.",
  "Begin with a sudden change of direction.",
  "Show them putting distance between two people.",
  "Write the moment they decide to follow someone.",
  "Describe their first action when the light changes.",
  "Start with them trying to keep up.",
  "Show them checking the route back.",
  "Begin with them taking someone else’s place.",
]);
