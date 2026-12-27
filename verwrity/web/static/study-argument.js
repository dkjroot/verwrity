import {main,ui,group,btn,node,id,go,panel,field,heading,choice} from "./study-ui.js";
import {data,edit,changed,byId,details} from "./study-data.js";
import {briefFields,writingTools,searchEvidence,reference,label,visit,essayHistory} from "./study-write.js";
import {placeConcept} from "./plan-map.js";

briefFields.push(["task","Task words"],["terms","Key terms"],["assumptions","Assumptions","area"],
  ["answer","Provisional answer","area"],["scope","Scope"],["rubric","Rubric","area"]);
const boards=()=>window.verwrityBoards;
const fields=[["title","Claim"],["budget","Word budget","number"],["objection","Counterargument","area"],
  ["response","Response","area"],["limit","Qualification"],["role","Role (e.g. conclusion)"]];
const relations=["supports","challenges","depends on","qualifies","contradicts"];

function outline(e,scene){
  const plan=byId(boards().list(),e.board);
  const items=plan?.items||[], links=plan?.links||[];
  const info=e.claims||{};
  const again=()=>outline(e,scene);
  const title=scene?scene.title:e.title;
  function mutate(fn){
    e.board||=id();
    boards().edit(e.board,"Argument · "+title,fn);
    if (scene && !data.arguments.includes(e)) data.arguments.push(e);
    changed();again();
  }
  function claim(item,split=false){
    const copy={...info[item?.id],id:item?.id||id(),title:item?.title||""};
    if(split){copy.id=id();copy.title+=" (part 2)";}
    edit(split?"Split section":"Argument",copy,fields,()=>{
      const {title,id:key,...note}=copy;
      (e.claims||={})[key]=note;
      mutate(p=>{
        const current=byId(p.items,key);
        if(current)current.title=title;
        else {
          const card={id:key,title,track:null,color:p.items.length%6};
          placeConcept(p,card);
          p.items.splice(split?p.items.findIndex(c=>c.id===item.id)+1:p.items.length,0,card);
        }
      });
    });
  }
  function connect(item){
    const others=items.filter(o=>o!==item);
    let target=others[0].id, relation=relations[0];
    panel("Link ideas",node("p",item.title),choice("Relationship",relations,relation,v=>relation=v),
      choice("Other claim",others.map(o=>[o.id,o.title]),target,v=>target=v),
      btn("Apply link",()=>mutate(p=>{
        const edge=p.links.find(l=>l.source===item.id&&l.target===target);
        if(edge)edge.label=relation;
        else p.links.push({source:item.id,target,label:relation});
        for(const c of p.items)if([item.id,target].includes(c.id)&&!c.position)placeConcept(p,c);
      })));
  }
  function choose(item){
    searchEvidence("Attach evidence",mark=>{
      if(!mark.source)throw Error("Choose a passage for evidence. A whole work can be cited in the draft.");
      const notes=(e.claims||={})[item.id]||={};
      notes.keys=[...new Set([...(notes.keys||[]),reference(mark)])];changed();again();
    });
  }
  function preview(){
    const text=items.filter(c=>info[c.id]?.include!==false).map(c=>{
      const n=info[c.id]||{};
      return ["## "+c.title,...(n.keys||[]).map(key=>"[@"+key+"]"),n.objection,n.response,n.limit].filter(Boolean).join("\n");
    }).join("\n\n");
    const value=field(scene?"Sections to insert":"Sections to append",text,"area");
    if (scene) return panel("Preview sections",value,
      btn("Insert in scene",()=>ui.insertScene(value.lastChild.value,true)));
    panel("Preview sections",value,btn("Append to draft",()=>{
      const history=essayHistory(e);
      e.text+=[e.text?"\n\n":"",value.lastChild.value].join("");
      history.edit(e.text,"Outline appended");
      changed();go("Write",e.id);
    }));
  }
  main.replaceChildren(heading(title,scene?btn("Return to manuscript",()=>go("Manuscript")):btn("Return to draft",()=>go("Write",e.id))),
    node("p",e.question||""),node("p",e.answer||""),
    group(btn("+ Claim",()=>claim(),"primary"),btn("Argument map",()=>{
      if(!plan)mutate(()=>{});
      boards().open(e.board,"map",()=>{if(ui.page===(scene?"Manuscript":"Write"))again();});
    }),btn("Preview sections",preview)),
    node("p",items.reduce((s,c)=>s+Number(info[c.id]?.budget||0),0)+" planned words · target "+(e.target||"unset")));
  const sources=new Set();
  items.forEach((c,i)=>{
    const n=info[c.id]||{}, keys=n.keys||[];
    for(const k of keys)sources.add(data.marks.find(m=>reference(m)===k)?.source);
    const concerns=[];
    if(!keys.length)concerns.push("No passage attached");
    if(n.objection&&!n.response)concerns.push("Unanswered objection");
    if(n.role?.toLowerCase()==="conclusion"&&!links.some(l=>l.target===c.id))concerns.push("No path into conclusion");
    const move=delta=>mutate(p=>p.items.splice(i+delta,0,...p.items.splice(i,1)));
    const row=group(btn("Edit claim",()=>claim(c)),btn("Evidence",()=>choose(c)),btn("Split",()=>claim(c,true)));
    if(items.length>1)row.append(btn("Link ideas",()=>connect(c)));
    if(i)row.append(btn("Earlier",()=>move(-1)));
    if(i+1<items.length)row.append(btn("Later",()=>move(1)));
    row.append(btn(n.include===false?"Include":"Set aside",()=>{
      ((e.claims||={})[c.id]||={}).include=n.include===false;changed();again();
    }));
    main.append(details((i+1)+". "+c.title+" · "+(n.budget||0)+" words"+(n.include===false?" · Alternative":""),
      row,node("p",[n.objection,n.response,n.limit].filter(Boolean).join("\n"),"prose"),
      ...links.filter(l=>l.source===c.id).map(l=>node("p",l.label+" → "+byId(items,l.target)?.title)),
      ...keys.map(k=>group(btn(label(k),()=>visit(k,()=>scene?go("Manuscript",true):go("Write",e.id,{outline:true})),"link"),
        btn("Detach",()=>{n.keys=keys.filter(x=>x!==k);changed();again();})))));
    if(concerns.length)main.append(node("small","Review · "+concerns.join(" · ")));
  });
  if(sources.size===1&&items.length>1)main.append(node("p","Check whether one source can support this argument."));
}
ui.outline=outline;
writingTools.push((tools,e)=>tools.append(btn("Outline",()=>outline(e))));
