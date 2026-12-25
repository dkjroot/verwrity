// Civil days, independent of the length of a daylight-saving day.
export function day(date=new Date(),timeZone){
  return new Intl.DateTimeFormat("sv-SE",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}
export function offset(key,n){
  const d=new Date(key+"T12:00:00Z");
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
export function allocate({start,due,minutes,days,blocked,rows,busy={}}){
  const available={};
  const capacity=date=>days.includes(String(new Date(date+"T12:00Z").getUTCDay()))&&!blocked.includes(date)?minutes:0;
  function reserve(date,n){
    available[date]=(available[date]??capacity(date)-(busy[date]||0))-n;
  }
  const result=structuredClone(rows);
  for(const row of result)if(row.fixed&&!row.done&&row.date)reserve(row.date,row.minutes);
  let date=offset(due,-1);
  for(const row of result.reverse()){
    if(row.done)continue;
    if(row.fixed){
      if(row.date&&row.date<date)date=row.date;
      continue;
    }
    row.date="";
    while(date>=start){
      reserve(date,0);
      if(available[date]>=row.minutes){
        reserve(date,row.minutes);row.date=date;break;
      }
      date=offset(date,-1);
    }
  }
  const missing=result.filter(r=>!r.date&&!r.done).reduce((total,r)=>total+r.minutes,0);
  const excess=Object.values(available).reduce((n,m)=>n+Math.max(0,-m),0);
  return {rows:result.reverse(),shortfall:missing+excess};
}
