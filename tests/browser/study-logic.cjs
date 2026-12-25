const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=name=>import("data:text/javascript;base64,"+fs.readFileSync("verwrity/web/static/study-"+name+".js").toString("base64"));
(async()=>{
  const {day,offset,allocate}=await read("dates");
  assert.equal(day(new Date("2026-07-01T23:30:00Z"),"Europe/London"),"2026-07-02");
  assert.equal(offset("2026-03-29",1),"2026-03-30");
  const rows=[{minutes:20,date:"2026-03-25",done:true},{minutes:45,fixed:true,date:"2026-03-28"},{minutes:40}];
  const cfg={start:"2026-03-26",due:"2026-03-31",minutes:60,days:"1234560",blocked:["2026-03-30"],rows};
  const result=allocate(cfg);
  assert.deepEqual(result.rows.map(r=>r.date),["2026-03-25","2026-03-28","2026-03-29"]);
  assert.equal(allocate({...cfg,start:"2026-04-01"}).shortfall,40);
  const {dueDate}=await read("dates");
  const card={id:"x",version:1};
  const attempt={card:"x",rating:2,date:"2026-05-01",version:1};
  const due=(history,now="2026-05-02")=>dueDate(card,history,now);
  assert.equal(due([attempt]).due,"2026-05-03");
  assert.equal(due([attempt],"2026-05-04").state,"Due");
  assert.equal(due([attempt,{...attempt,date:"2026-05-02"}]).due,"2026-05-07");
  const missed={...attempt,rating:0,confidence:"High"};
  assert.equal(due([attempt,missed]).state,"Confidently wrong");
  assert.equal(due([attempt,{...missed,undone:true}]).state,"Recalled");
  card.version=2;
  assert.equal(due([attempt]).state,"Untested");
  // More checks
  console.log("PASS: Study scheduling and review logic.");
})().catch(e=>{console.error(e);process.exitCode=1;});
