import { keyHint } from "./gym-keys.js";
// Each heart comes from the current archive, never a local bookmark.
// A deleted or renamed scene is reflected the next time the sky opens.
import { button } from "./gym-history.js";

export async function heartAtlas(panel,shelf,space,back) {
  const atlas=document.createElement("section");
  atlas.className="g-atlas";
  panel.replaceChildren(atlas);
  panel.closest("dialog").scrollTop=0;
  const add=(tag,text="")=>{
    const node=document.createElement(tag);
    node.textContent=text;
    atlas.append(node);
    return node;
  };
  button(atlas,"↑ My galaxy",back).focus();
  const note=add("p","Opening Writing Exercises…");
  note.role="status";
  space.updateStill();
  let pieces;
  try { pieces=await shelf.loved(); }
  catch (error) {
    note.textContent="Couldn’t open Loved. "+error.message;
    return;
  }
  if (!atlas.isConnected) return;
  if (!pieces.length) {
    note.textContent=keyHint("No loved pieces yet. Press Alt+L after a round to keep it here.");
    return;
  }
  note.textContent="← → Browse   ·   Enter Read   ·   Home Newest   ·   End Oldest";
  const orbit=add("nav");
  orbit.setAttribute("aria-label","Writing Exercises");
  const info=add("div");
  info.className="g-type";
  const title=add("h3");
  title.dir="auto";
  title.setAttribute("aria-live","polite");
  const open=button(atlas,"Read this piece",read);
  const prose=add("pre");
  prose.dataset.reading="";
  prose.dir="auto";
  prose.tabIndex=0;
  const actions=add("div");
  const size=7;
  let current=0, selected;
  function select(index) {
    current=index;
    info.textContent=(index+1)+" / "+pieces.length;
    title.textContent=pieces[index].title;
    prose.hidden=actions.hidden=true;
    prose.textContent="";
    actions.replaceChildren();
    open.hidden=false;
    for (const star of orbit.children) {
      const here=Number(star.dataset.heartStar)===current;
      star.setAttribute("aria-current",here);
      star.tabIndex=here ? 0 : -1;
      if (here) selected=star;
    }
    space.updateStill();
  }
  function read() {
    if (!prose.hidden) {
      select(current);
      selected.focus();
      return;
    }
    const item=pieces[current];
    prose.hidden=actions.hidden=false;
    open.hidden=true;
    prose.textContent=item.text;
    prose.scrollTop=0;
    shelf.controls(actions,{...item,saved:true});
    button(actions,"Back to stars",read);
    prose.focus();
  }
  function jump(index) {
    const start=Math.floor(index/size)*size;
    if (!orbit.children.length || Math.floor(current/size)!==Math.floor(index/size)) {
      orbit.replaceChildren();
      pieces.slice(start,start+size).forEach((item,i)=>{
        const slot=start+i;
        const star=button(orbit,String(slot+1),()=>{
          if (current!==slot) select(slot);
          read();
        });
        star.dataset.heartStar=slot;
        star.setAttribute("aria-label",(slot+1)+" · "+item.title);
      });
    }
    select(index);
    selected.focus();
  }
  atlas.addEventListener("keydown",event=>{
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.isComposing) return;
    const key=event.key;
    if (key==="Enter" && event.target===prose) {
      event.preventDefault();
      if (!event.repeat) read();
      return;
    }
    const delta={ArrowLeft:-1,ArrowRight:1,PageUp:-size,PageDown:size}[key];
    if (!prose.hidden && key!=="ArrowLeft" && key!=="ArrowRight") return;
    if (!delta && key!=="Home" && key!=="End") return;
    event.preventDefault();
    const index=key==="Home" ? 0 : key==="End" ? pieces.length-1 : current+delta;
    jump(Math.max(0,Math.min(index,pieces.length-1)));
  });
  jump(0);
}
