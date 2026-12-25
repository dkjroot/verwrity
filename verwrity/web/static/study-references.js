import {ui, panel, group, node, btn, field, choice, id, go, status, jumps} from "./study-ui.js";
import {data, api, changed, details, byId} from "./study-data.js";
import {libraryActions, metadata} from "./study-library.js";
import {reference, resolve, label, citations, searchEvidence, writingTools} from "./study-write.js";

export function saveFile(name,content,type="text/plain;charset=utf-8"){
  const a=node("a");
  a.download=name;
  a.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const references=body=>api("/references",body);
const formats={"CSL JSON":"json",BibTeX:"bib",BibLaTeX:"bib",RIS:"ris"};
function review(records) {
  const list=node("div");
  function show(){
    list.replaceChildren();
    for(const s of records){
      const match=data.sources.find(r=>(r.doi && r.doi===s.doi)||r.title.toLowerCase()===s.title.toLowerCase());
      list.append(details((match?"Possible duplicate · ":"")+s.title,
        node("pre",JSON.stringify(s.imported||s,null,2)),btn("Review and add",()=>metadata(s)),
        ...(match?[btn("Review changes to "+match.title,()=>{
          const copy={...match,...s,id:match.id};
          panel("Compare records",node("p",JSON.stringify(match)),node("p",JSON.stringify(copy)),
            btn("Apply metadata",()=>{Object.assign(match,copy);changed();go("Read");}));
        })]:[])));
    }
  }
  show();
  panel("Review "+records.length+" references",node("p","Original fields stay in the project. Exchange files use common fields only. Check dates, names, editors, identifiers and special publication types."),list,
    btn("Add non-duplicates",()=>{
      for(const s of records)if(!data.sources.some(r=>(r.doi&&r.doi===s.doi)||r.title.toLowerCase()===s.title.toLowerCase()))data.sources.push(s);
      changed();go("Read");
    }));
}
function exchange(){
  const file=node("input");
  file.type="file";
  let format="CSL JSON";
  const fmt=choice("Reference format",Object.keys(formats),format,v=>format=v);
  const identifier=field("DOI or ISBN");
  panel("Exchange references",node("p","Export a collection from Zotero, then choose its format and file here."),fmt,file,
    btn("Preview import",async()=>{
      if(!file.files.length)throw Error("Choose a file first.");
      review((await references({action:"import",format,text:await file.files[0].text()})).records);
    }),btn("Export reading list",async()=>{
      const records=data.sources.filter(s=>!s.detached);
      saveFile("Reading list."+formats[format],(await references({action:"export",records,format})).text);
    }),node("small","Common fields only. Annotations, attachments and format-specific fields are omitted."),
    details("Look up an identifier online",identifier,btn("Check destination",async()=>{
      const key=identifier.lastChild.value.trim(), doi=key.startsWith("10.");
      if(!key)throw Error("Enter a DOI or ISBN.");
      const url=doi?"https://api.crossref.org/works/"+encodeURIComponent(key)+"/transform/application/vnd.citationstyles.csl+json":
        "https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:"+key.replace(/[^\dX]/gi,"");
      if(!await window.verwrityDialog.confirm("Send only the identifier to "+url+"?",{acceptLabel:"Look up"}))return;
      const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer"});
      if(!response.ok)throw Error("Identifier unavailable.");
      const book=Object.values(await response.clone().json())[0];
      if(doi)return review((await references({action:"import",format:"CSL JSON",text:await response.text()})).records);
      if(!book)throw Error("Unknown ISBN.");
      review([{id:id(),title:book.title,author:book.authors?.map(a=>a.name).join("\n"),year:book.publish_date?.match(/\d{4}/)?.[0],isbn:key,imported:book}]);
    })));
}
libraryActions.push(()=>btn("Exchange references",exchange));
const styles=[["apa","APA"],["harvard-anglia-ruskin-university","Harvard · Anglia Ruskin"],
  ["modern-language-association","MLA"],["chicago-fullnote-bibliography","Chicago · full notes"]];
function settings(e){
  const style=field("Installed CSL style ID",e.style||"apa");
  const locale=field("Locale",e.locale||"en-GB");
  panel("Citations",choice("Style",styles,e.style||"apa",v=>style.lastChild.value=v),style,locale,
    node("small","Use a bundled citeproc style ID. Check punctuation and disambiguation against your course guide."),
    btn("Use style",async()=>{
      const result=await format({...e,style:style.lastChild.value,locale:locale.lastChild.value});
      Object.assign(e,{style:result.style,version:result.version,locale:result.locale});changed();go("Write",e.id);
    }));
}
export const cluster=key=>data.essays.flatMap(e=>e.clusters||[]).find(c=>c.ref===key);
export const parts=key=>cluster(key)?.parts||[{key}];
export async function format(e){
  const records=new Map(),groups=[],positions=[],inline=[],footnotes=[];
  const matches=citations(e.text);
  matches.forEach((m,i)=>{
    const group=[];
    for(const p of parts(m[1])){
      const {source,mark}=resolve(p.key);
      if(source){
        records.set(source.id,source);
        group.push({id:source.id, locator:p.locator??mark?.locator});
      }
    }
    if(group.length!==parts(m[1]).length)inline[i]="[Missing reference]";
    else {groups.push(group);positions.push(i);}
  });
  const r=await references({action:"format",style:e.style,locale:e.locale,records:[...records.values()],groups});
  r.inline.forEach((text,i)=>{
    const pos=positions[i], first=groups[i][0], c=cluster(matches[pos][1]);
    if(r.notes){footnotes.push(text);inline[pos]="["+footnotes.length+"]";}
    else if(c?.prose){
      const author=records.get(first.id).author?.split("\n")[0].split(",")[0].replace(/[{}]/g,"");
      inline[pos]=author && text.includes(author)?text.replace("("+author+", ",author+" (").replace("("+author+" ",author+" ("):text;
    }else inline[pos]=text;
  });
  return {...r,inline,footnotes};
}
function compose(e,record,insert,items=[]){
  const entry={key:reference(record)};
  const fields=[...items,entry];
  const where=field("Locator override",record.locator||"","text",v=>entry.locator=v);
  let prose=false;
  panel("Citation group",...fields.map(p=>node("p",label(p.key))),where,
    btn("Add another work",()=>searchEvidence("Add work",r=>compose(e,r,insert,fields))),
    choice("Author",["In citation","In prose"],"In citation",v=>prose=v==="In prose"),
    btn("Insert group",()=>{
      const c={ref:"cite-"+id(),parts:fields,prose};
      (e.clusters||=[]).push(c);
      insert("[@"+c.ref+"]");
    }));
}
ui.compose=compose;
ui.cluster=cluster;
ui.format=format;
writingTools.push((tools,e,editor,insert)=>{
  tools.append(btn("Citations",()=>settings(e)));
  ui.insertCitation=()=>searchEvidence("Insert citation",r=>compose(e,r,insert));
});
jumps.push(()=>ui.page==="Write"&&document.querySelector(".study-draft")?[["Insert citation",()=>ui.insertCitation()]]:[]);
