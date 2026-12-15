export function eventInput(b){
 if(!b||typeof b!=='object')return null;
 const fields=['title','date','time','location','description'],max=[120,10,5,180,800];
 if(!fields.every((k,i)=>typeof b[k]==='string'&&b[k].trim().length<=max[i]&&!b[k].includes('\u0000')))return null;
 const [title,date,time,location,description]=fields.map(k=>b[k].trim());
 if(title.length<2||!location||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'2000-01-01'||date>'2100-12-31'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const parsed=new Date(date+'T00:00:00Z');if(!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==date)return null;
 return {title,date,time,location,description};
}
export const eventSelect="SELECT id,title,event_date::text AS date,to_char(event_time,'HH24:MI') AS time,location,description FROM community_events";
export const validId=x=>typeof x==='string'&&/^[1-9][0-9]{0,17}$/.test(x);
