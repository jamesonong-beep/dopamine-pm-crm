import {day,type State,type Task,type Touchpoint} from './model';
import {appendTimeline} from './timeline';

export const recurrenceRules=['daily','weekly','monthly'] as const;
export type RecurrenceRule=(typeof recurrenceRules)[number];

export function recurrenceLabel(rule?:RecurrenceRule|''):string{
 if(rule==='daily')return 'Daily';
 if(rule==='weekly')return 'Weekly';
 if(rule==='monthly')return 'Monthly';
 return '';
}

export function nextRecurrenceDate(dateStr:string,rule:RecurrenceRule):string{
 const base=dateStr&&/^\d{4}-\d{2}-\d{2}$/.test(dateStr)?dateStr:day();
 const [y,m,d]=base.split('-').map(Number);
 const dt=new Date(Date.UTC(y,m-1,d));
 if(rule==='daily'){
  dt.setUTCDate(dt.getUTCDate()+1);
 }else if(rule==='weekly'){
  dt.setUTCDate(dt.getUTCDate()+7);
 }else{
  const targetMonth=m; // 0-indexed next month = m
  const nextYear=y+Math.floor(targetMonth/12);
  const nextMonthIdx=targetMonth%12;
  const maxDay=new Date(Date.UTC(nextYear,nextMonthIdx+1,0)).getUTCDate();
  dt.setUTCFullYear(nextYear,nextMonthIdx,Math.min(d,maxDay));
 }
 return dt.toISOString().slice(0,10);
}

export function shiftDate(dateStr:string,mode:'+1d'|'+3d'|'nextWeek'|'custom',customDate?:string,fallbackToday=day()):string{
 if(mode==='custom'){
  if(!customDate||!/^\d{4}-\d{2}-\d{2}$/.test(customDate))throw Error('Choose a valid custom date');
  return customDate;
 }
 const base=dateStr&&/^\d{4}-\d{2}-\d{2}$/.test(dateStr)?dateStr:fallbackToday;
 const [y,m,d]=base.split('-').map(Number);
 const dt=new Date(Date.UTC(y,m-1,d));
 const add=mode==='+1d'?1:mode==='+3d'?3:7;
 dt.setUTCDate(dt.getUTCDate()+add);
 return dt.toISOString().slice(0,10);
}

export function spawnNextRecurringTask(
 s:State,
 task:Task,
 actor:string,
 now:string,
 uid:()=>string
):Task|null{
 if(!task.recurrence)return null;
 const todoStatus=s.taskStatuses.find(x=>x.category==='todo')?.name||'To do';
 const nextDue=nextRecurrenceDate(task.due||day(),task.recurrence);
 const nextId=uid();
 const nextTask:Task={
  id:nextId,
  projectId:task.projectId,
  name:task.name,
  owner:task.owner,
  hat:task.hat||'General',
  supplierId:task.supplierId||'',
  due:nextDue,
  originalDue:nextDue,
  status:todoStatus,
  dependsOn:'',
  ...(task.links?.length?{links:task.links.map(l=>({...l}))}:{}),
  recurrence:task.recurrence,
  createdBy:actor,
  createdAt:now,
  updatedBy:actor,
  updatedAt:now
 };
 s.tasks.push(nextTask);
 appendTimeline(s,{
  targetType:'task',
  targetId:nextId,
  kind:'change',
  text:`Created recurring (${task.recurrence}) occurrence · owner ${task.owner} · due ${nextDue}`,
  actor,
  at:now
 });
 appendTimeline(s,{
  targetType:'task',
  targetId:task.id,
  kind:'change',
  text:`Scheduled next ${task.recurrence} occurrence for ${nextDue}`,
  actor,
  at:now
 });
 return nextTask;
}

export function spawnNextRecurringTouchpoint(
 s:State,
 tp:Touchpoint,
 actor:string,
 now:string,
 uid:()=>string
):Touchpoint|null{
 if(!tp.recurrence)return null;
 const nextDue=nextRecurrenceDate(tp.followup||day(),tp.recurrence);
 const nextId=uid();
 const nextTp:Touchpoint={
  id:nextId,
  companyId:tp.companyId,
  contactId:tp.contactId,
  opportunityId:tp.opportunityId,
  projectId:tp.projectId,
  channel:tp.channel,
  summary:tp.summary,
  owner:tp.owner,
  hat:tp.hat||'Sales',
  nextAction:tp.nextAction,
  followup:nextDue,
  done:false,
  recurrence:tp.recurrence,
  createdBy:actor,
  createdAt:now,
  updatedBy:actor,
  updatedAt:now
 };
 s.touchpoints.push(nextTp);
 return nextTp;
}
