import { button } from "./gym-history.js";
import { games } from "./gym-decks.js";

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
  ["Emergency Workshop",52,53,54,55],
];
const destinations = regions.flatMap(([, ...ids])=>ids);
export const modes = destinations.filter(id=>id!==18 && id!==19);

const localKey = "verwrity.gym.sky.1";
const skies = ["Deep space","Aurora","Fireflies"];
const trails = ["Planet colours","Stardust","Embers","Sea glass"];

// Only aggregate discoveries, game preferences and decoration. No dates,
// round IDs, manuscript references, typed words, moods or scores.
function empty() {
  return {counts:{}, favourites:[], crowns:[], sky:0, trail:0};
}
export function galaxy(gym,space,sound,choose,popup,dismiss) {
  const get = key => gym.querySelector("[data-"+key+"]");
  const map = get("map"), planets = map.querySelector(".g-worlds");
  let data=empty(), page=0, temporary=false, music=false;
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
      data.crowns = [18,19].filter(id=>Array.isArray(stored.crowns) && stored.crowns.includes(id));
      if (Object.hasOwn(skies,stored.sky) && Number.isInteger(stored.sky)) data.sky=stored.sky;
      if (Object.hasOwn(trails,stored.trail) && Number.isInteger(stored.trail)) data.trail=stored.trail;
    } catch { temporary=true; }
  }
  function apply() {
    gym.dataset.sky=data.sky;
    gym.dataset.trail=data.trail;
    gym.dataset.stars=Object.values(data.counts).reduce((sum,n)=>sum+n,0);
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
    fav.textContent=(data.favourites.includes(mode) ? "★ Unfavourite" : "☆ Favourite")+" · Alt+F";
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
  function render(delta=0, match=null) {
    read();
    if (match===null) {
      prefix="";
      page=delta ? (page+delta+regions.length)%regions.length : 0;
    } else page=regions.findIndex(row=>row.includes(match));
    const [region,...ids]=regions[page];
    get("region").textContent=region;
    get("coordinates").textContent="Region "+(page+1)+" / "+regions.length+
      (match===null ? "   ·   Press 1–"+ids.length+" or type a game name" : "   ·   Enter to play "+games[match]);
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
      space.burst(innerWidth*.5,innerHeight*.55,50);
      if (!map.contains(document.activeElement)) get("random").focus();
    }
  }
  get("west").onclick=()=>render(-1);
  get("east").onclick=()=>render(1);
  gym.addEventListener("keydown",event=>{
    if (map.hidden || get("drawer").open || event.altKey || event.ctrlKey || event.metaKey ||
        event.isComposing || event.defaultPrevented) return;
    // Only match prefixes of known game titles. Don't echo or store free
    // text. Spacing, accented letters and a leading “The” are optional.
    if (/^\p{L}$/u.test(event.key)) {
      event.preventDefault();
      if (event.repeat) return;
      const now=performance.now();
      const normal=s=>s.normalize("NFD").replace(/[^a-zA-Z]/g,"").toLowerCase();
      const find=q=>destinations.find(id=>[games[id],games[id].replace(/^The /,"")].some(title=>normal(title).startsWith(q)));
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

  function cabinet() {
    const panel=get("panel");
    panel.replaceChildren();
    const note=document.createElement("p");
    note.textContent=gym.dataset.stars+" stars · "+Object.keys(data.counts).length+" worlds explored"+
      (temporary ? " · Progress lasts only on this page" : " · Saved on this device");
    panel.append(note);
    if (data.crowns.length) {
      const trophies=document.createElement("p");
      trophies.textContent=data.crowns.map(id=>id===18 ? "♛ Paper crown" : "♛ Coral crown").join(" · ");
      panel.append(trophies);
    }
    const cycle=(label,key,list)=>{
      button(panel,label+" · "+list[data[key]],()=>{
        read();
        data[key]=(data[key]+1)%list.length;
        store();
        cabinet();
        panel.querySelectorAll("button")[key==="sky" ? 0 : 1].focus();
      });
    };
    cycle("Sky","sky",skies);
    cycle("Caret trail","trail",trails);
    const tune=button(panel,"",()=>{
      music=!music;
      sound.music(music);
      tune.textContent="Music · "+(music ? "On" : "Off");
    });
    tune.textContent="Music · "+(music ? "On" : "Off");
    const favs=document.createElement("p");
    favs.textContent="Your favourites · Press Alt+F during a game to add or remove it";
    panel.append(favs);
    for (const mode of data.favourites) button(panel,"★ "+games[mode],()=>{ dismiss(); choose(mode); });
    button(panel,"♥ Read loved pieces",()=>{
      dismiss();
      get("history").click();
      get("panel").querySelector(".g-tabs button:last-of-type")?.click();
    });
    button(panel,"Reset galaxy",async()=>{
      if (await window.verwrityDialog.confirm("Reset stars, crowns, favourites, sky and trail on this device? Recent, Loved and prompt history will stay.",{title:"Reset galaxy",acceptLabel:"Reset galaxy"})) {
        data=empty();
        store();
        render();
        cabinet();
        panel.querySelector("button").focus();
      }
    });
  }
  get("galaxy").onclick=()=>{
    popup("My galaxy","galaxy");
    cabinet();
    get("panel").querySelector("button").focus();
  };
  return {render,complete,selection};
}
