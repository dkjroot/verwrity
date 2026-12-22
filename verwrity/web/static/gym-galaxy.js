import { shortcut, keyHint } from "./gym-keys.js";
import { button } from "./gym-history.js";
import { games, bossModes } from "./gym-decks.js";
import { heartAtlas } from "./gym-hearts.js";
import { crowns } from "./gym-boss.js";
import { scores } from "./gym-audio.js";

export const galaxyVisuals = new WeakMap();

const regions = [
  ["Spark Fields",0,1,2],
  ["Asteroid Belt",8,9,10],
  ["Masquerade",11,12,13,14],
  ["Butterfly Nebula",15,16,17],
  ["Boss battles",18,19],
  ["Imaginarium",20,21,22,23],
  ["Laboratory",24,25,26,27],
  ["Junkyard",28,29,30,31],
  ["Deep Space",32,33,34,35],
  ["Observatory",36,37,38,39],
  ["Infinite Library",40,41,42,43],
  ["Story Forge",44,45,46,47],
  ["The Vortex",48,49,50,51],
  ["The Dark Side",64,65,66,67],
  ["Emergency Workshop",52,53,54,55],
  ["Boss battles · The gauntlet",56,57,58,59],
  ["Boss battles · Final frontier",60,61,62],
];
const destinations = regions.flatMap(([, ...ids])=>ids);
export const modes = destinations.filter(id=>!bossModes.includes(id)).sort((a,b)=>a-b);

const localKey = "verwrity.gym.sky.1";
const skies = ["Deep space","Aurora","Fireflies","The Abyss","Rain on glass","Solar eclipse","Infinite Library"];
const trails = ["Planet colours","Stardust","Embers","Sea glass"];

// The existing stars are shared by every companion. Changing species,
// choosing None or discarding the writing never loses a growth stage.
const growth=[0,5,20,60];
const forms=[
  ["None"],
  ["Baby space whale","Reef whale","Star whale","Aurora whale"],
  ["Moon rabbit","Moon runner","Winged rabbit","Lunar guardian"],
  ["Flying saucer","Scout saucer","Ring ship","Star cruiser"],
  ["Tiny squid","Reef squid","Lantern squid","Nebula squid"],
];
const fittings = {
  sky:["Sky",skies], trail:["Caret trail",trails],
  ship:["Ship",["Swift","Manta","Bumblebee","Paper plane"]],
  paint:["Paint",["Moonstone","Copper","Kingfisher","Candyfloss","Emerald"]],
  hat:["Hat",["None","Top hat","Wizard hat","Propeller cap","Royal crown"]],
  pet:["Companion",forms],
};

function awards({counts,crowns}) {
  const medals=[];
  if (Object.keys(counts).length) medals.push("One small step");
  if (counts[15]) medals.push("The plot thickens");
  if (counts[6] && counts[1]) medals.push("A word in private");
  if (counts[31] && counts[29]) medals.push("Civil servant");
  if (counts[33]>=5) medals.push("Green fingers");
  if (counts[8] && counts[9] && counts[10]) medals.push("Asteroid pilot");
  if (counts[48] && counts[49] && counts[50] && counts[51]) medals.push("Storm chaser");
  if (counts[64] && counts[65] && counts[66] && counts[67]) medals.push("Night owl");
  if (Object.values(counts).some(n=>n>=10)) medals.push("Local resident");
  if (modes.every(id=>counts[id])) medals.push("Around the galaxy");
  if (crowns.length===bossModes.length) medals.push("Nine lives");
  return medals;
}

// Only aggregate discoveries, game preferences and decoration. No dates,
// round IDs, manuscript references, typed words, moods or scores.
function empty() {
  return {counts:{}, favourites:[], crowns:[], sky:0, trail:0, ship:0, paint:0, hat:0, pet:0};
}
export function galaxy(gym,space,sound,choose,popup,dismiss,shelf) {
  const get = key => gym.querySelector("[data-"+key+"]");
  const map = get("map"), planets = map.querySelector(".g-worlds");
  const sectorNav = map.querySelector(".g-sector");
  const strip = document.createElement("div");
  strip.className = "g-sector-strip";
  strip.dataset.sectorStrip = "";
  sectorNav.after(strip);
  let data=empty(), page=0, temporary=false, music=0;
  const sectors = regions.map(([, ...ids])=>ids);
  function read() {
    if (temporary) return;
    try {
      const stored = JSON.parse(localStorage.getItem(localKey));
      data = empty();
      if (!stored) return;
      for (let id=0;id<games.length;id++) {
        const n=stored.counts?.[id];
        if (Number.isSafeInteger(n) && n>0) data.counts[id]=n;
      }
      data.favourites = destinations.filter(id=>Array.isArray(stored.favourites) && stored.favourites.includes(id));
      data.crowns = bossModes.filter(id=>Array.isArray(stored.crowns) && stored.crowns.includes(id));
      for (const [key,[,values]] of Object.entries(fittings)) {
        if (Number.isInteger(stored[key]) && Object.hasOwn(values,stored[key])) data[key]=stored[key];
      }
    } catch { temporary=true; }
  }
  function apply() {
    for (const key of Object.keys(fittings)) gym.dataset[key]=data[key];
    const stars=Object.values(data.counts).reduce((sum,n)=>sum+n,0);
    gym.dataset.stars=stars;
    gym.dataset.petStage=growth.findLastIndex(n=>stars>=n);
    sound.sky?.(data.sky);
    galaxyVisuals.set(gym,{
      sectors,
      counts:{...data.counts},
      crowned:[...data.crowns],
      favourites:[...data.favourites],
      stamp:JSON.stringify([data.counts,data.crowns,data.favourites]),
    });
    space.updateStill();
  }
  function store() {
    try { localStorage.setItem(localKey,JSON.stringify(data)); }
    catch { temporary=true; }
    apply();
  }
  read();
  apply();
  function complete(mode,trophy) {
    read();
    if (trophy && !data.crowns.includes(mode)) data.crowns.push(mode);
    data.counts[mode]=(data.counts[mode]||0)+1;
    store();
  }
  function selection(mode) {
    const fav=get("favourite");
    fav.hidden=!destinations.includes(mode);
    fav.setAttribute("aria-pressed",data.favourites.includes(mode));
    fav.textContent=(data.favourites.includes(mode) ? "★ Unfavourite" : "☆ Favourite")+keyHint(" · Alt+F");
    fav.onclick=()=>{
      read();
      if (data.favourites.includes(mode)) data.favourites=data.favourites.filter(n=>n!==mode);
      else data.favourites.push(mode);
      store();
      selection(mode);
      if (get("drawer").open) dismiss();
      sound.play(4);
    };
  }
  let prefix="", lastKey=0;
  function jumpTo(target) {
    const delta=(target-page+regions.length)%regions.length;
    if (!delta) return;
    render(delta<=regions.length/2 ? delta : delta-regions.length);
  }
  function render(delta=0, match=null) {
    read();
    if (match===null) {
      prefix="";
      page=delta ? (page+delta+regions.length)%regions.length : 0;
    } else page=regions.findIndex(row=>row.includes(match));
    gym.dataset.sector=page;
    gym.dataset.sectorTotal=regions.length;
    const [region,...ids]=regions[page];
    get("region").textContent=region;
    get("coordinates").textContent="Region "+(page+1)+" / "+regions.length+
      (match===null ? "   ·   Press 1–"+ids.length+" or type a game name" : "   ·   Enter to play "+games[match]);
    strip.replaceChildren();
    regions.forEach(([title,...worldIds],idx)=>{
      const litCount=worldIds.filter(id=>data.counts[id]).length;
      const dot=document.createElement("button");
      dot.type="button";
      dot.tabIndex=-1;
      dot.dataset.sectorDot=idx;
      dot.className=litCount===worldIds.length ? "g-sector-full" : litCount ? "g-sector-lit" : "";
      dot.setAttribute("aria-current",idx===page);
      dot.title=title+" ("+litCount+"/"+worldIds.length+" explored)";
      dot.setAttribute("aria-label",dot.title);
      dot.onclick=()=>jumpTo(idx);
      strip.append(dot);
    });
    planets.replaceChildren();
    planets.style.setProperty("--worlds",ids.length);
    ids.forEach((id,i)=>{
      const planet=button(planets,"",()=>choose(id));
      planet.dataset.game=id;
      planet.setAttribute("aria-keyshortcuts",i+1);
      const art=document.createElement("span");
      art.className="g-art";
      const label=document.createElement("span");
      label.className="g-name";
      label.textContent=(i+1)+"  "+games[id];
      const stars=document.createElement("span");
      stars.className="g-type";
      stars.textContent=(data.favourites.includes(id) ? "★ " : "")+(data.counts[id] ? "✦ "+data.counts[id] : "Unexplored");
      planet.append(art,label,stars);
    });
    apply();
    if (match!==null) planets.querySelector('[data-game="'+match+'"]').focus();
    if (delta) {
      sound.play(page);
      space.burst(innerWidth*.5,innerHeight*.55,34);
      if (!map.contains(document.activeElement)) get("random").focus();
    }
  }
  get("west").onclick=()=>render(-1);
  get("east").onclick=()=>render(1);
  gym.addEventListener("keydown",event=>{
    if (map.hidden || get("drawer").open || event.altKey || event.ctrlKey || event.metaKey ||
        event.isComposing || event.defaultPrevented) return;
    if (/^\p{L}$/u.test(event.key)) {
      event.preventDefault();
      if (event.repeat) return;
      const now=performance.now();
      const normal=s=>s.normalize("NFD").replace(/[^a-zA-Z]/g,"").toLowerCase();
      const find=q=>destinations.find(id=>normal(games[id].replace(/^The /,"")).startsWith(q)) ??
        destinations.find(id=>normal(games[id]).startsWith(q)) ??
        destinations.find(id=>games[id].split(" ").some((_,i,words)=>normal(words.slice(i).join(" ")).startsWith(q)));
      const letter=normal(event.key);
      if (!letter) return;
      const q=(now-lastKey<1500 ? prefix : "")+letter;
      prefix=find(q)===undefined ? letter : q;
      lastKey=now;
      const match=find(prefix);
      if (match!==undefined) render(0,match);
      return;
    }
    if (event.key===" " && prefix && performance.now()-lastKey<1500) {
      event.preventDefault();
      lastKey=performance.now();
      return;
    }
    if (event.shiftKey) return;
    const action=event.key==="ArrowLeft" ? get("west") : event.key==="ArrowRight" ? get("east") :
      /^[1-4]$/.test(event.key) ? planets.children[Number(event.key)-1] : null;
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) action.click();
  });

  function cabinet(focus="sky") {
    read();
    gym.dataset.overlay="galaxy";
    get("drawer").scrollTop=0;
    get("drawer").querySelector("h2").textContent="My galaxy";
    apply();
    const panel=get("panel");
    panel.replaceChildren();
    const note=document.createElement("p");
    const worlds=Object.keys(data.counts).length;
    note.textContent=gym.dataset.stars+(gym.dataset.stars==="1" ? " star" : " stars")+
      " · "+worlds+(worlds===1 ? " world" : " worlds")+" explored"+
      (temporary ? " · Progress lasts only on this page" : " · Saved on this device");
    panel.append(note);
    if (data.crowns.length) {
      const trophies=document.createElement("p");
      trophies.textContent=data.crowns.map(id=>"♛ "+crowns[id]+" crown").join(" · ");
      panel.append(trophies);
    }
    const cycle=key=>{
      const [label,list]=fittings[key];
      const option=button(panel,"",()=>change(1));
      function describe() {
        if (key!=="pet") return label+" · "+list[data[key]];
        const stage=Number(gym.dataset.petStage);
        const next=growth[stage+1];
        const name=forms[data.pet][stage] || "None";
        if (!data.pet) return label+" · "+name;
        return name+" · "+(next ? "Grows at "+next+" stars" : "Fully grown");
      }
      option.dataset.fitting=key;
      option.onkeydown=event=>{
        if (event.key!=="ArrowLeft" && event.key!=="ArrowRight") return;
        event.preventDefault();
        change(event.key==="ArrowLeft" ? -1 : 1);
      };
      function change(delta) {
        read();
        data[key]=(data[key]+delta+list.length)%list.length;
        store();
        option.textContent=describe();
        sound.play(data[key]);
      }
      option.textContent=describe();
    };
    cycle("sky");
    cycle("trail");
    const tune=button(panel,"Music · "+scores[music],()=>track(1));
    function track(delta) {
      music=(music+delta+scores.length)%scores.length;
      sound.music(music);
      tune.textContent="Music · "+scores[music];
    }
    tune.onkeydown=event=>{
      if (event.key==="ArrowLeft" || event.key==="ArrowRight") {
        event.preventDefault();
        track(event.key==="ArrowLeft" ? -1 : 1);
      }
    };
    const stars=button(panel,"♥ Loved stars",()=>{
      gym.dataset.overlay="hearts";
      get("drawer").querySelector("h2").textContent="Loved stars";
      heartAtlas(panel,shelf,space,()=>cabinet("hearts"));
    });
    stars.dataset.fitting="hearts";
    const hangar=document.createElement("p");
    hangar.textContent="Your ship   ·   ↑ ↓ Choose   ·   ← → Change";
    panel.append(hangar);
    for (const key of ["ship","paint","hat","pet"]) cycle(key);
    const medals=awards(data);
    if (medals.length) {
      const line=document.createElement("p");
      line.className="g-medals";
      line.textContent="✦ "+medals.join("   ✦   ");
      panel.append(line);
    }
    const favs=document.createElement("p");
    favs.textContent=keyHint("Your favourites · Press Alt+F during a game to add or remove it");
    panel.append(favs);
    for (const mode of data.favourites) button(panel,"★ "+games[mode],()=>{
      dismiss();
      if (!get("drawer").open) choose(mode);
    });

    button(panel,"Reset galaxy",async()=>{
      if (await window.verwrityDialog.confirm("Reset stars, medals, crowns, favourites, ship, sky and trail on this device? Recent, Loved and prompt history will stay.",{title:"Reset galaxy",acceptLabel:"Reset galaxy"})) {
        data=empty();
        store();
        if (!map.hidden) render();
        cabinet();
      }
    });
    panel.querySelector('[data-fitting="'+focus+'"]').focus();
    space.updateStill();
  }
  function open() {
    popup("My galaxy","galaxy");
    cabinet();
  }
  get("galaxy").onclick=open;
  gym.addEventListener("keydown",event=>{
    if (!shortcut(event) || event.key.toLowerCase()!=="z") return;
    if (get("drawer").open && !["galaxy","hearts"].includes(gym.dataset.overlay)) return;
    event.preventDefault();
    if (!event.repeat) get("drawer").open ? dismiss() : open();
  });
  return {render,complete,selection};
}
