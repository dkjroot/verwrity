// Keep the study modules off the startup path for writing projects.
const launcher=document.querySelector("[data-study-open]");
const research=document.querySelector("[data-research-open]");
function enable(on){
  launcher.hidden=!on;
  research.hidden=on;
  document.querySelector("[data-planning-open]").hidden=on;
  if(on){
    const omit=document.querySelector("[data-omit-originals]");
    if(omit)omit.hidden=false;
  }
}
enable(document.querySelector("#study").dataset.enabled==="1");
window.addEventListener("verwrity-project-features-changed",e=>enable(!!e.detail.study_mode));
async function start(ref){
  try{
    const workspace=await import("./study.js");
    document.querySelector("[data-omit-originals]")?.removeAttribute("hidden");
    await workspace.showStudy(ref,launcher.hidden);
  }catch(e){await window.verwrityDialog.alert(e.message||"Study could not open. Check the local server.");}
}
launcher.onclick=()=>start();
research.onclick=()=>start();
window.addEventListener("verwrity-study-reference",e=>start(e.detail));
