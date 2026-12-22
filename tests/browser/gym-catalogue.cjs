/* Offline content checks and repeat simulation. No browser or server needed. */
const assert = require("node:assert/strict");
const {buildSync} = require("esbuild");

async function loadCards() {
  // Load the actual browser modules, including their side-effect registrations,
  // without changing the package's Node module type or writing a test bundle.
  const {outputFiles} = buildSync({
    stdin:{resolveDir:"verwrity/web/static",contents:[
      'export * from "./gym-catalogue.js";',
      'export { dailyShuffle,shuffleBag,deckFor } from "./gym-decks.js";',
      'export { modes } from "./gym-galaxy.js";',
      'export { isRegion,regionDeck } from "./gym-regions.js";',
      'export { workshopDeck } from "./gym-workshop.js";',
      'import "./gym-arcade-words.js";',
      'import "./gym-boss.js";',
      'import "./gym-regions-cards.js";',
      'import "./gym-workshop.js";',
      'import "./gym-homeward.js";',
    ].join("\n")},
    bundle:true, format:"esm", write:false
  });
  return import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"));
}

function checkGameShuffle(shuffleBag) {
  const draw = shuffleBag([0,1,2]);
  let last;
  for (let i = 0; i < 50; i++) {
    const turns = [draw(),draw(),draw()];
    assert.notEqual(turns[0],last);
    last = turns[2];
    assert.deepEqual(turns.sort(),[0,1,2]);
  }
  const route=shuffleBag([0,1,2,3,4,5],3,[2,3,4]);
  assert.deepEqual([route(),route()].sort(),[2,4]);
  assert.deepEqual([route(),route(),route()].sort(),[0,1,5]);
  assert.deepEqual(Array.from({length:6},()=>route()).sort(),[0,1,2,3,4,5]);
  for (const first of [0,1,2]) {
    const next = shuffleBag([0,1,2],first);
    assert.deepEqual([first,next(),next()].sort(),[0,1,2]);
  }
}

function validate(cards) {
  const slots = {five:1, character:2, bonus:1, drift:1, meteors:1,
    plot11:5, plot12:4, plot13:5, "plot14.person":1, "plot14.place":1, "plot14.problem":1,
    plot15:2, plot16:1, plot17:1, kraken:1, hydra:1, exposition:1, plothole:1,
    region36:2, region37:2, region38:1, region39:1, region40:2, region41:1, region42:3, region43:5,
    region44:1, region45:2, region46:1, region47:1,
    region64:1, region65:2, region66:3, region67:1,
    break:3, draft:1, frame:3,
    home4:3, home5:3, home6:1, meet6:1, home7:1, home63:3};
  for (let mode=20;mode<=31;mode++) slots["region"+mode] = mode === 24 ? 6 : 1;
  const inventory = new Map(), lines = new Map(), fields = new Set(), terms = [];
  const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
  for (const {deck,id,family,subject,tone,difficulty,steps} of cards) {
    assert.match(id,/^[a-z0-9]+-[1-9]\d*$/);
    assert.equal(steps.length,slots[deck],deck+" slots for "+id);
    assert([1,2,3].includes(difficulty),id+" difficulty");
    for (const text of [family,subject,tone,...steps]) {
      assert.equal(typeof text,"string",id);
      assert(text.trim() && text.trim() === text,id+" space or empty slot");
      assert(!/[\n\r{}<>]|\s{2,}/.test(text),id+" markup or extra spaces");
    }
    if (deck === "five") assert.match(steps[0],/^Five .+\.$/);
    if (deck === "home6" || deck === "meet6") {
      const tokens = steps[0].match(/@[a-z]+/gi) || [];
      assert.deepEqual(tokens.sort(),["@first","@second"],id+" speaker placeholders");
    }
    if (deck === "kraken" || deck === "hydra") {
      const targets = steps[0].split("|");
      assert.equal(targets.length,7,id+" three target phrases");
      for (const index of [1,3,5]) assert(targets[index].trim(),id+" empty target");
    }
    if (deck === "meteors") assert.match(steps[0],/^[\p{L}]+$/u);
    if (["character","bonus"].includes(deck)) {
      for (const label of steps) {
        assert(label.length <= 55,id+" long label");
        assert(!fields.has(normalize(label)),id+" repeated character question: "+label);
        fields.add(normalize(label));
      }
    }
    const key = normalize(steps.join(" "));
    assert(!lines.has(key),"Duplicate cards "+id+" and "+lines.get(key));
    lines.set(key,id);
    if (!inventory.has(deck)) inventory.set(deck,[]);
    inventory.get(deck).push(id);
    const words = new Set(key.split(" ").filter(word=>word.length>2 &&
      !["they","their","who","the","what","why","for","how","five","things","you","that","and","are"].includes(word)));
    if (words.size >= 3) terms.push({id,words});
  }
  for (const deck of Object.keys(slots)) assert(inventory.has(deck),"No cards for "+deck);
  // Review probable overlaps without treating stock game instructions as
  // repeated premises. A verbose run prints the closest pairs for a reader.
  // A posting list per word avoids checking every pair of unrelated cards.
  const close = [], index = new Map();
  for (const a of terms) {
    const shared = new Map();
    for (const word of a.words) {
      if (!index.has(word)) index.set(word,[]);
      const entries = index.get(word);
      for (const b of entries) shared.set(b,(shared.get(b)||0)+1);
      entries.push(a);
    }
    for (const [b,common] of shared) {
      const similarity = common/(a.words.size+b.words.size-common);
      if (similarity >= .45) close.push([similarity,b.id,a.id]);
    }
  }
  close.sort((a,b)=>b[0]-a[0]);
  if (process.argv.includes("--review")) {
    const show = id => id+" "+cards.find(card=>card.id === id).steps.join(" / ");
    for (const [deck,ids] of inventory) console.log(deck,show(ids[Math.floor(ids.length/2)]));
    for (const [score,a,b] of close.slice(0,15)) console.log(score.toFixed(2),show(a),"vs",show(b));
  }
  assert(!close.some(([score])=>score >= .9),"Check near duplicates "+JSON.stringify(close.slice(0,5)));
  return inventory;
}

// Model 4 complete rounds a day on the default shuffle, starting from an
// empty profile. Include all eight meteors and all three collision slots.
// Deliberate map choices, rerolls, extra questions and optional bosses have
// different consumption patterns and are outside this projection.
function tour(modules,cards) {
  const {modes,rotation,deckFor,isRegion,regionDeck,workshopDeck,dailyShuffle}=modules;
  const storage=memoryStorage();
  let seed=654321;
  const random=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const state=rotation(()=>storage,random);
  state.add(...cards);
  let next;
  const seen=new Set(), counts=new Map();
  let round=0;
  function use(deck) {
    const card=state.take(deck);
    assert(card,"Pack "+deck+" ran out at round "+(round+1));
    assert(!seen.has(card.id),"Repeated "+card.id+" at round "+(round+1));
    seen.add(card.id);
  }
  for (;round<365*3*4;round++) {
    if (round%4===0) next=dailyShuffle(modes,()=>storage,random);
    const mode=next();
    counts.set(mode,(counts.get(mode)||0)+1);
    if (mode===10) {
      for(let i=0;i<8;i++) use("meteors");
    } else if (mode===14) {
      for (const slot of ["person","place","problem"]) use("plot14."+slot);
    } else if (mode>=11 && mode<=17) use("plot"+mode);
    else if (isRegion(mode)) use(regionDeck(mode));
    else if (mode>=52) use(workshopDeck(mode));
    else use(deckFor(mode));
  }
  assert.equal(counts.size,53);
  assert.equal(Math.min(...counts.values()),82);
  assert.equal(Math.max(...counts.values()),83);
  console.log("PASS: "+round+" shuffled games across "+counts.size+" worlds, "+seen.size+" distinct cards without replay.");
}

function memoryStorage() {
  const data = new Map();
  return { data, getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key) };
}

(async () => {
  const modules=await loadCards();
  const {catalogue,rotation,shuffleBag,pack} = modules;
  checkGameShuffle(shuffleBag);
  const save=memoryStorage(), daily=()=>modules.dailyShuffle([0,1,2],()=>save,()=>.25);
  const a=daily(), b=daily();
  assert.deepEqual([a(),b(),a()].sort(),[0,1,2]);
  const key="verwrity.gym.shuffle.1";
  for (const broken of ["[42,42,1]","[1,1]","[null,1]","invalid JSON"]) {
    save.setItem(key,broken);
    const next=daily();
    assert.deepEqual([next(),next(),next()].sort(),[0,1,2]);
  }
  const denied=modules.dailyShuffle([0,1,2],()=>{ throw new Error("Blocked"); });
  assert.deepEqual([denied(),denied(),denied()].sort(),[0,1,2]);
  const cards = catalogue.inventory(), inventory = validate(cards);
  tour(modules,cards);
  let seed = 32;
  const random = () => (seed = (1664525*seed+1013904223)>>>0)/4294967296;
  const tab = (storage,entries=cards) => {
    const state = rotation(()=>storage,random);
    state.add(...entries);
    return state;
  };

  // Two tabs with the same origin, alternating draws and periodic page reloads.
  const store = memoryStorage(), tabs = [tab(store),tab(store)];
  const taken = new Set();
  for (const [deck,ids] of inventory) {
    for (let i=0;i<ids.length;i++) {
      if (i%37 === 0) tabs[0] = tab(store);
      const card = tabs[i%2].take(deck);
      assert(card && ids.includes(card.id) && !taken.has(card.id),deck+" repeat at draw "+i);
      taken.add(card.id);
    }
    assert.equal(tabs[0].take(deck),null,"Automatic repeat in "+deck);
    assert.equal(tab(store).available(deck),0);
  }
  assert.equal(taken.size,cards.length);
  for (const [key,value] of store.data) {
    assert.match(key,/^verwrity\.gym\.cards\.1\.(recent|[a-z0-9]+-\d+)$/);
    if (key.endsWith(".recent")) assert(value.split(",").every(id=>taken.has(id)));
    else assert.equal(value,"1");
  }
  const upgrade = pack("five","test","work","craft","light",1,["Test card"]);
  const newer = tab(store,[...cards,...upgrade].reverse());
  assert.equal(newer.take("five"),upgrade[0]);
  assert.equal(newer.take("five"),null);
  assert.throws(()=>newer.add(...upgrade),/Duplicate/);
  newer.restart("five");
  assert.equal(newer.available("five"),inventory.get("five").length+1);
  assert.equal(newer.available("bonus"),0);
  assert.notEqual(newer.take("five").id,upgrade[0].id);

  for (const storage of [null,{...memoryStorage(),setItem(){throw new Error("Quota");}}]) {
    const blocked = tab(storage);
    const cycle = new Set(inventory.get("five").map(()=>blocked.take("five").id));
    assert(blocked.temporary && cycle.size === inventory.get("five").length);
    assert.equal(blocked.take("five"),null);
  }

  // Prefer a different subject even where the family is fixed.
  const example = tab(memoryStorage(),[
    ...pack("tiny","aa","nature","birds","quiet",1,["Robin","Sparrow"]),
    ...pack("tiny","ab","nature","trees","quiet",1,["Ash","Oak"]),
  ]);
  assert.notEqual(example.take("tiny").subject,example.take("tiny").subject);
  assert.equal(example.available("tiny"),2);
  const starter = tab(memoryStorage(),pack("entry","intro","voice","lines","warm",1,["One","Two","Three"]));
  assert.equal(starter.take("entry","intro-2").id,"intro-2");
  assert.notEqual(starter.take("entry","intro-2").id,"intro-2");
  assert(starter.take("entry","unknown"));
  assert.equal(starter.take("entry","intro-2"),null);

  // Three years at four cards a day, choosing replay only after a deck ends.
  seed = 1234;
  const play = tab(memoryStorage()), history = new Map();
  let replays = 0, familyRepeats = 0, last;
  const mixed = ["five","bonus","character","drift"];
  const turns = 365*3*4;
  for (let i=0;i<turns;i++) {
    const deck = mixed[Math.floor(random()*mixed.length)];
    if (!history.has(deck)) history.set(deck,new Set());
    const cycle = history.get(deck);
    let card = play.take(deck);
    if (!card) {
      assert.equal(cycle.size,inventory.get(deck).length);
      play.restart(deck);
      cycle.clear();
      replays++;
      card = play.take(deck);
    }
    assert(!cycle.has(card.id),deck+" repeated before exhaustion");
    assert.notEqual(last?.id,card.id);
    if (last?.family === card.family) familyRepeats++;
    last = card;
    cycle.add(card.id);
  }
  assert(familyRepeats < turns/30,"Unexpected loss of variety");
  console.log("PASS: "+taken.size+" cards across "+inventory.size+" decks. "+turns+
    " mixed draws, "+replays+" explicit replays, "+familyRepeats+" adjacent families, no early repeats.");
  if (process.argv.includes("--review")) console.log(Object.fromEntries([...inventory].map(([k,v])=>[k,v.length])));
})().catch(error => { console.error(error.message); process.exitCode=1; });
