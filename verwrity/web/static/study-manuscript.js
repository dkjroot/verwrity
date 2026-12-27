import {ui,desk,main,btn,go,heading,node,group,choice,panel} from "./study-ui.js";
import {printSnapshot} from "./manuscript-print.js";
import {data,byId,flush} from "./study-data.js";
import {searchEvidence,token,label,reference,rendered,visit,citations} from "./study-write.js";
import {styles,format,saveFile} from "./study-references.js";
import {printOnly} from "./study-submit.js";

export function captureScene() {
  ui.scene=window.verwrityCaptureScene?.();
}

ui.insertScene=async(value,outline=false)=>{
  if (!value.trim()) throw Error("Choose some wording to insert.");
  if (!await flush() || await window.verwritySavePlans?.()===false) return;
  if (!ui.scene?.insert(value,outline))
    throw Error("The scene has changed. Return to the manuscript and choose the insertion point again.");
  await window.verwrityDismissStudy();
};

ui.cite=record=>panel("Cite in scene",node("p",label(reference(record))),
  node("p","Insert a reference at the cursor in “"+ui.scene.title+"”. The manuscript keeps the link so you can change citation styles when you export."),
  btn("Insert citation",()=>ui.insertScene(token(record)),"primary"));

async function preview(whole,style) {
  const epoch=ui.epoch;
  if (await window.verwritySaveActiveScene?.()===false || !await flush())
    throw Error("Save the scene and its references first.");
  const snapshot=await printSnapshot(whole?"manuscript":"scene");
  const text=snapshot.scenes.map(s=>s.text).join("\n\n");
  const result=await format({text,style,locale:"en-GB"});
  if (!desk.open || epoch!==ui.epoch) return;
  let i=0;
  const body=text.replace(/\[@([\w-]+)\]/g,()=>result.inline[i++]);
  const paper=node("div","","sheet prose");
  paper.append(node("p",body));
  const notes=result.footnotes.map((note,n)=>(n+1)+". "+note);
  for (const [title,items] of [["Notes",notes],["References",result.bibliography]]) {
    if (items.length) paper.append(node("h2",title),...items.map(item=>node("p",item)));
  }
  main.replaceChildren(heading(whole?"Whole manuscript":"Current scene",btn("Back",()=>go("Manuscript"))),
    node("p","This is a plain text copy with formatted references. Check the citations before sharing. Your manuscript keeps the original links."),
    group(btn("Print / PDF",()=>printOnly(paper)),
      btn("Save text",()=>saveFile("Manuscript.txt",paper.innerText)),
      btn("Bibliography",()=>saveFile("References.txt",result.bibliography.join("\n\n")))),paper);
  if (result.inline.includes("[Missing reference]"))
    paper.before(node("p","Some references are missing. Check the links in your scenes.","error"));
}

export function manuscript(outline=false) {
  const scene=ui.scene;
  if (scene && outline) {
    data.arguments||=[];
    return ui.outline(byId(data.arguments,scene.id)||{id:scene.id},scene);
  }
  main.append(heading(scene?.title||"Manuscript"));
  if (scene) {
    main.append(group(btn("Cite in scene",()=>searchEvidence("Choose a reference",ui.cite),"primary"),
      btn("Plan an argument",()=>go("Manuscript",true))),
      node("p","Citations and outline sections go at the cursor you left in the scene. Select a citation below to revisit its source."));
  } else main.append(node("p","Open an editable scene to add citations or plan an argument."));
  const style=choice("Citation style",styles,ui.manuscriptStyle||"apa",v=>ui.manuscriptStyle=v);
  const actions=group(style);
  if (scene) actions.append(btn("Preview scene",()=>preview(false,style.lastChild.value)));
  actions.append(btn("Preview whole manuscript",()=>preview(true,style.lastChild.value)));
  main.append(actions);
  if (scene) {
    const text=window.verwrityEditor.getText();
    main.append(node("p",citations(text).length+" citations in this scene"),
      rendered(text,key=>visit(key,()=>go("Manuscript"))));
  }
}
