import {category,type State} from './model';

export type CalendarTokenRecord={
 tokenHash:string;
 createdAt:string;
 lastUsedAt?:string;
 personId?:string;
 personName:string;
};

export function generateCalendarToken():string{
 const bytes=new Uint8Array(32);
 crypto.getRandomValues(bytes);
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}

export async function hashCalendarToken(token:string):Promise<string>{
 const bytes=new TextEncoder().encode(`dopamine-cal-v1:${token}`);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}

export function escapeIcsText(value:string):string{
 return (value||'')
  .replace(/\\/g,'\\\\')
  .replace(/\r\n|\r|\n/g,'\\n')
  .replace(/;/g,'\\;')
  .replace(/,/g,'\\,');
}

export function foldIcsLine(line:string):string{
 if(line.length<=75)return line;
 const out:string[]=[];
 let i=0;
 while(i<line.length){
  const chunk=i===0?line.slice(0,75):' '+line.slice(i,i+74);
  out.push(chunk);
  i+=i===0?75:74;
 }
 return out.join('\r\n');
}

function fmtDateCompact(isoDate:string):string{
 return isoDate.slice(0,10).replace(/-/g,'');
}

function nextIsoDay(isoDate:string):string{
 const [y,m,d]=isoDate.slice(0,10).split('-').map(Number);
 const dt=new Date(Date.UTC(y,m-1,d+1));
 return dt.toISOString().slice(0,10);
}

function fmtStampUtc(date:Date):string{
 return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
}

function fmtManilaDateTime(isoDate:string,hhmm:string):string{
 const cleanDate=fmtDateCompact(isoDate);
 const [h='09',m='00']=(hhmm||'09:00').split(':');
 return `${cleanDate}T${h.padStart(2,'0')}${m.padStart(2,'0')}00`;
}

export function buildPersonalIcsFeed(params:{
 state:State;
 personId?:string;
 personName:string;
 origin:string;
 now?:Date;
}):string{
 const {state,personId,personName,origin,now=new Date()}=params;
 const targetPerson=personId?state.people.find(p=>p.id===personId):undefined;
 const resolvedName=(targetPerson?.name||personName||'').trim();
 const me=resolvedName.toLowerCase();
 const duplicateDisplayName=Boolean(me&&state.people.filter(p=>p.name.trim().toLowerCase()===me).length>1);
 const isMe=(name?:string,ownerId?:string)=>{
  if(ownerId&&!personId)return false;
  if(ownerId&&personId)return ownerId===personId;
  if(duplicateDisplayName)return false;
  return Boolean(me&&name&&name.trim().toLowerCase()===me);
 };
 const stamp=fmtStampUtc(now);
 const baseOrigin=origin.replace(/\/+$/,'');
 const lines:string[]=[
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Dopamine CRM//Personal Calendar Feed//EN',
  'CALSCALE:GREGORIAN',
  'METHOD:PUBLISH',
  `X-WR-CALNAME:${escapeIcsText(`Dopamine — ${personName}`)}`,
  'X-WR-TIMEZONE:Asia/Manila',
  'BEGIN:VTIMEZONE',
  'TZID:Asia/Manila',
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:+0800',
  'TZOFFSETTO:+0800',
  'TZNAME:PHT',
  'END:STANDARD',
  'END:VTIMEZONE'
 ];

 const pushEvent=(ev:{
  uid:string;
  summary:string;
  description?:string;
  location?:string;
  url?:string;
  allDayDate?:string;
  startLocal?:string;
  endLocal?:string;
  status?:'CONFIRMED'|'CANCELLED'|'TENTATIVE';
 })=>{
  lines.push('BEGIN:VEVENT');
  lines.push(`UID:${ev.uid}@dopamine-crm`);
  lines.push(`DTSTAMP:${stamp}`);
  if(ev.allDayDate){
   lines.push(`DTSTART;VALUE=DATE:${fmtDateCompact(ev.allDayDate)}`);
   lines.push(`DTEND;VALUE=DATE:${fmtDateCompact(nextIsoDay(ev.allDayDate))}`);
  }else if(ev.startLocal&&ev.endLocal){
   lines.push(`DTSTART;TZID=Asia/Manila:${ev.startLocal}`);
   lines.push(`DTEND;TZID=Asia/Manila:${ev.endLocal}`);
  }
  lines.push(`SUMMARY:${escapeIcsText(ev.summary)}`);
  if(ev.description)lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
  if(ev.location)lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
  if(ev.url)lines.push(`URL:${ev.url}`);
  lines.push(`STATUS:${ev.status||'CONFIRMED'}`);
  lines.push('END:VEVENT');
 };

 const companyName=(cid?:string)=>state.companies.find(c=>c.id===cid)?.name||'';
 const projectName=(pid?:string)=>state.projects.find(p=>p.id===pid)?.name||'';

 // 1. Tasks with due dates owned by this person (completed tasks marked CANCELLED/done or omitted if old — include active + recently completed)
 for(const t of state.tasks){
  if(!isMe(t.owner,t.ownerId)||!t.due)continue;
  const done=category(state,t.status)==='done';
  const proj=projectName(t.projectId);
  pushEvent({
   uid:`task-${t.id}`,
   summary:`${done?'[Done] ':''}Task: ${t.name}`,
   description:[proj?`Project: ${proj}`:'','Status: '+t.status].filter(Boolean).join('\n'),
   url:`${baseOrigin}/?view=My+Day&record=task:${encodeURIComponent(t.id)}`,
   allDayDate:t.due,
   status:done?'CANCELLED':'CONFIRMED'
  });
 }

 // 2. Follow-ups (touchpoints) owned by this person
 for(const tp of state.touchpoints){
  if(!isMe(tp.owner,tp.ownerId)||!tp.followup)continue;
  const co=companyName(tp.companyId);
  pushEvent({
   uid:`touch-${tp.id}`,
   summary:`${tp.done?'[Done] ':''}Follow-up: ${tp.nextAction||tp.summary}`,
   description:[co?`Company: ${co}`:'',`Channel: ${tp.channel}`,tp.summary].filter(Boolean).join('\n'),
   url:`${baseOrigin}/?view=Touchpoints&record=touchpoint:${encodeURIComponent(tp.id)}`,
   allDayDate:tp.followup,
   status:tp.done?'CANCELLED':'CONFIRMED'
  });
 }

 // 3. Deal next-action dates & retarget dates (NEVER include financials!)
 for(const o of state.opportunities){
  if(!isMe(o.owner,o.ownerId))continue;
  const co=companyName(o.companyId);
  if(o.stage!=='Lost'&&o.stage!=='Contract Signed'&&o.nextActionDate){
   pushEvent({
    uid:`deal-next-${o.id}`,
    summary:`Deal next step: ${o.name}`,
    description:[co?`Company: ${co}`:'',`Stage: ${o.stage}`,o.nextAction?`Next: ${o.nextAction}`:''].filter(Boolean).join('\n'),
    url:`${baseOrigin}/?view=CRM+Pipeline&record=opportunity:${encodeURIComponent(o.id)}`,
    allDayDate:o.nextActionDate,
    status:'CONFIRMED'
   });
  }
  if(o.stage==='Lost'&&o.retargetDate&&!o.closedForGood){
   pushEvent({
    uid:`deal-retarget-${o.id}`,
    summary:`Win-back check-in: ${o.name}`,
    description:[co?`Company: ${co}`:'',o.lostReason?`Previous reason: ${o.lostReason}`:''].filter(Boolean).join('\n'),
    url:`${baseOrigin}/?view=CRM+Pipeline&record=opportunity:${encodeURIComponent(o.id)}`,
    allDayDate:o.retargetDate,
    status:'CONFIRMED'
   });
  }
 }

 // 4. Meetings (includes Quick Note /sched meetings)
 for(const m of state.meetings||[]){
  const involved=isMe(m.owner,m.ownerId)||(m.attendees||[]).some(a=>isMe(a));
  if(!involved||!m.date)continue;
  pushEvent({
   uid:`meeting-${m.id}`,
   summary:m.title,
   description:m.agenda||undefined,
   location:m.locationOrLink||undefined,
   url:`${baseOrigin}/?view=Calendar`,
   startLocal:fmtManilaDateTime(m.date,m.startTime||'09:00'),
   endLocal:fmtManilaDateTime(m.date,m.endTime||'10:00'),
   status:m.status==='Canceled'?'CANCELLED':'CONFIRMED'
  });
 }

 lines.push('END:VCALENDAR');
 return lines.map(foldIcsLine).join('\r\n')+'\r\n';
}
