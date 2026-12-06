import {category, type State} from './model';
import type {RecurrenceRule} from './recurrence';

export type DayAction = {
 kind:'task'|'deal'|'touchpoint'|'waiting'|'approval'|'handoff'|'quickNote';
 id:string;
 title:string;
 next:string;
 owner:string;
 date:string;
 hat?:string;
 projectId?:string;
 blocking?:boolean;
 pinned?:boolean;
 assignedBy?:string;
 assignmentStatus?:'pending'|'accepted'|'declined';
 defaultedOwner?:boolean;
 recurrence?:RecurrenceRule;
};

export function myDayActions(state:State, options:{owner:string;hat:string;day:string;through:string;pinned:string[]}):DayAction[]{
 const {owner,hat,day,through,pinned}=options;
 const projects=new Map(state.projects.map(project=>[project.id,project]));
 const tasks=new Map(state.tasks.map(task=>[task.id,task]));
 const rows:DayAction[]=[];
 for(const task of state.tasks){
  if(category(state,task.status)==='done')continue;
  const blocked=state.waiting.some(item=>item.taskId===task.id&&!item.resolved)
   ||state.approvals.some(item=>item.taskId===task.id&&item.status!=='Approved')
   ||Boolean(task.dependsOn&&category(state,tasks.get(task.dependsOn)?.status||'')!=='done');
  rows.push({kind:'task',id:task.id,title:task.name,next:blocked?'Review blockers':'Work on task',owner:task.owner,date:task.due,hat:task.hat,projectId:task.projectId,pinned:pinned.includes(task.id),assignedBy:task.assignment?.assignedBy,assignmentStatus:task.assignment?.status,defaultedOwner:task.defaultedOwner,recurrence:task.recurrence});
 }
 for(const deal of state.opportunities){
  if(deal.stage==='Contract Signed'){
   if(!state.projects.some(project=>project.opportunityId===deal.id))
    rows.push({kind:'deal',id:deal.id,title:deal.name,next:'Start delivery',owner:deal.owner,date:deal.updatedAt?.slice(0,10)||'',hat:deal.hat,blocking:true,assignedBy:deal.assignment?.assignedBy,assignmentStatus:deal.assignment?.status});
   continue;
  }
  if(deal.stage==='Lost'&&!deal.retargetDate)continue;
  rows.push({kind:'deal',id:deal.id,title:deal.name,next:deal.stage==='Lost'?'Retarget deal':deal.nextAction||'Set next action',owner:deal.owner,date:(deal.stage==='Lost'?deal.retargetDate:deal.nextActionDate)||'',hat:deal.hat,assignedBy:deal.assignment?.assignedBy,assignmentStatus:deal.assignment?.status});
 }
 for(const touch of state.touchpoints){
  if(touch.done||touch.followupTaskId&&tasks.has(touch.followupTaskId))continue;
  rows.push({kind:'touchpoint',id:touch.id,title:touch.summary,next:touch.nextAction,owner:touch.owner,date:touch.followup,hat:touch.hat,assignedBy:touch.assignment?.assignedBy,assignmentStatus:touch.assignment?.status,recurrence:touch.recurrence});
 }
 for(const item of state.waiting){
  if(item.resolved)continue;
  const date=[item.followup,item.due].filter(Boolean).sort()[0]||'';
  rows.push({kind:'waiting',id:item.id,title:item.name,next:`Chase ${item.person}`,owner:item.owner,date,hat:item.hat,blocking:Boolean(item.taskId&&category(state,tasks.get(item.taskId)?.status||'')!=='done'),assignedBy:item.assignment?.assignedBy,assignmentStatus:item.assignment?.status});
 }
 for(const approval of state.approvals){
  if(approval.status==='Approved')continue;
  const project=projects.get(approval.projectId);
  const internal=state.people.find(person=>person.name.toLowerCase()===approval.reviewer.trim().toLowerCase());
  rows.push({kind:'approval',id:approval.id,title:`${approval.name} · v${approval.version}`,next:approval.status==='Changes requested'?'Prepare revised version':internal?'Review deliverable':`Chase ${approval.reviewer}`,owner:approval.owner||(approval.status==='Changes requested'?project?.owner:internal?.name||project?.owner)||approval.reviewer,date:approval.due,hat:project?.hat,projectId:approval.projectId,blocking:Boolean(approval.taskId&&category(state,tasks.get(approval.taskId)?.status||'')!=='done'),assignedBy:approval.assignment?.assignedBy,assignmentStatus:approval.assignment?.status});
 }
 for(const project of state.projects){
  if(!project.deliveryHandoff||project.deliveryHandoff.acceptedAt)continue;
  rows.push({kind:'handoff',id:project.id,title:project.name,next:'Accept delivery handoff',owner:project.owner,date:project.start,hat:project.hat,blocking:true,assignedBy:project.deliveryHandoff.handedOffBy});
 }
 for(const note of state.quickNotes||[]){
  if(note.link)continue;
  rows.push({kind:'quickNote',id:note.id,title:note.text.replace(/\s+/g,' ').slice(0,80)||'Quick Note',next:'Link this note',owner:note.writer,date:note.createdAt?.slice(0,10)||day});
 }
 const isOverdue=(row:DayAction)=>Boolean(row.date&&row.date<day);
 return rows.filter(row=>(!owner||row.owner===owner)&&(!hat||row.hat===hat)&&(!row.date||row.date<=through||row.blocking||row.pinned||row.kind==='quickNote'))
  .sort((a,b)=>Number(isOverdue(b)&&b.blocking)-Number(isOverdue(a)&&a.blocking)
   ||Number(isOverdue(b))-Number(isOverdue(a))||Number(Boolean(b.blocking))-Number(Boolean(a.blocking))
   ||Number(Boolean(b.pinned))-Number(Boolean(a.pinned))||(a.date||'9999').localeCompare(b.date||'9999')||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
