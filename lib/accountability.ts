import {category,day,type State} from './model';
import {daysBetween,hoursSince} from './notifications';
import {findUnownedRecords,type UnownedRecord} from './workflow-rules';

export type AccountabilityLink={
 section:string;
 targetType:'opportunity'|'project'|'task'|'waiting'|'approval'|'touchpoint'|'quickNote';
 targetId:string;
 projectId?:string;
 opportunityId?:string;
};

export type OverdueItem=AccountabilityLink&{
 id:string;
 kind:'task'|'touchpoint'|'waiting';
 title:string;
 owner:string;
 due:string;
 overdueDays:number;
};

export type UnacceptedHandoffItem=AccountabilityLink&{
 id:string;
 projectName:string;
 deliveryLead:string;
 salesOwner:string;
 waitHours:number;
};

export type WaitingApprovalItem=AccountabilityLink&{
 id:string;
 kind:'waiting'|'approval';
 title:string;
 person:string;
 owner:string;
 ageDays:number;
 status:string;
};

export type UnlinkedQuickNoteItem=AccountabilityLink&{
 id:string;
 writer:string;
 preview:string;
 ageHours:number;
};

export type AccountabilitySummary={
 overdueByOwner:{owner:string;items:OverdueItem[]}[];
 unacceptedHandoffs:UnacceptedHandoffItem[];
 waitingAndApprovals:WaitingApprovalItem[];
 unownedRecords:UnownedRecord[];
 unlinkedQuickNotes:UnlinkedQuickNoteItem[];
 people:string[];
};

export function buildAccountabilitySummary(state:State, options?:{person?:string;today?:string;now?:Date}):AccountabilitySummary{
 const today=options?.today||day();
 const nowMs=(options?.now||new Date()).getTime();
 const personFilter=(options?.person||'').trim().toLowerCase();
 const matchPerson=(...names:(string|undefined)[])=>{
  if(!personFilter)return true;
  return names.some(n=>n&&n.trim().toLowerCase()===personFilter);
 };

 const peopleSet=new Set<string>(state.people.map(p=>p.name).filter(Boolean));
 const overdueAll:OverdueItem[]=[];

 for(const task of state.tasks){
  if(category(state,task.status)==='done'||!task.due||task.due>=today)continue;
  const owner=task.owner||'Unowned';
  if(task.owner)peopleSet.add(task.owner);
  if(!matchPerson(task.owner))continue;
  overdueAll.push({
   id:`task:${task.id}`,
   kind:'task',
   title:task.name,
   owner,
   due:task.due,
   overdueDays:daysBetween(task.due,today),
   section:task.projectId?'Projects':'My Day',
   targetType:'task',
   targetId:task.id,
   projectId:task.projectId||undefined
  });
 }

 for(const touch of state.touchpoints){
  if(touch.done||!touch.followup||touch.followup>=today)continue;
  const owner=touch.owner||'Unowned';
  if(touch.owner)peopleSet.add(touch.owner);
  if(!matchPerson(touch.owner))continue;
  overdueAll.push({
   id:`touch:${touch.id}`,
   kind:'touchpoint',
   title:touch.nextAction||touch.summary,
   owner,
   due:touch.followup,
   overdueDays:daysBetween(touch.followup,today),
   section:'Touchpoints',
   targetType:'touchpoint',
   targetId:touch.id,
   projectId:touch.projectId||undefined,
   opportunityId:touch.opportunityId||undefined
  });
 }

 for(const item of state.waiting){
  if(item.resolved)continue;
  const effectiveDue=item.due||item.followup;
  if(!effectiveDue||effectiveDue>=today)continue;
  const owner=item.owner||'Unowned';
  if(item.owner)peopleSet.add(item.owner);
  if(!matchPerson(item.owner))continue;
  overdueAll.push({
   id:`wait:${item.id}`,
   kind:'waiting',
   title:item.name,
   owner,
   due:effectiveDue,
   overdueDays:daysBetween(effectiveDue,today),
   section:'Waiting on',
   targetType:'waiting',
   targetId:item.id,
   projectId:item.projectId
  });
 }

 const grouped=new Map<string,OverdueItem[]>();
 for(const item of overdueAll){
  const list=grouped.get(item.owner)||[];
  list.push(item);
  grouped.set(item.owner,list);
 }
 const overdueByOwner=[...grouped.entries()]
  .map(([owner,items])=>({owner,items:items.sort((a,b)=>b.overdueDays-a.overdueDays)}))
  .sort((a,b)=>b.items.length-a.items.length||a.owner.localeCompare(b.owner));

 const unacceptedHandoffs:UnacceptedHandoffItem[]=[];
 for(const project of state.projects){
  if(!project.deliveryHandoff||project.deliveryHandoff.acceptedAt)continue;
  const lead=state.people.find(p=>p.id===project.deliveryHandoff!.leadId)?.name||project.owner||'Unassigned';
  const deal=project.opportunityId?state.opportunities.find(o=>o.id===project.opportunityId):undefined;
  const salesOwner=deal?.owner||project.deliveryHandoff.handedOffBy||project.createdBy||'Unassigned';
  peopleSet.add(lead);
  if(salesOwner!=='Unassigned')peopleSet.add(salesOwner);
  if(!matchPerson(lead,salesOwner))continue;
  const startedAt=project.deliveryHandoff.handedOffAt||project.createdAt||(project.start?`${project.start}T00:00:00.000Z`:'');
  unacceptedHandoffs.push({
   id:project.id,
   projectName:project.name,
   deliveryLead:lead,
   salesOwner,
   waitHours:hoursSince(startedAt,nowMs),
   section:'Projects',
   targetType:'project',
   targetId:project.id,
   projectId:project.id,
   opportunityId:project.opportunityId
  });
 }
 unacceptedHandoffs.sort((a,b)=>b.waitHours-a.waitHours);

 const waitingAndApprovals:WaitingApprovalItem[]=[];
 for(const item of state.waiting){
  if(item.resolved)continue;
  if(item.owner)peopleSet.add(item.owner);
  if(!matchPerson(item.owner,item.person))continue;
  waitingAndApprovals.push({
   id:`w:${item.id}`,
   kind:'waiting',
   title:item.name,
   person:item.person,
   owner:item.owner||'Unowned',
   ageDays:Math.max(0,daysBetween(item.requested||item.createdAt||today,today)),
   status:item.party,
   section:'Waiting on',
   targetType:'waiting',
   targetId:item.id,
   projectId:item.projectId
  });
 }
 for(const approval of state.approvals){
  if(approval.status==='Approved')continue;
  const owner=approval.owner||state.projects.find(p=>p.id===approval.projectId)?.owner||approval.reviewer||'Unowned';
  if(owner!=='Unowned')peopleSet.add(owner);
  if(!matchPerson(owner,approval.reviewer))continue;
  waitingAndApprovals.push({
   id:`a:${approval.id}`,
   kind:'approval',
   title:`${approval.name} · v${approval.version}`,
   person:approval.reviewer,
   owner,
   ageDays:Math.max(0,daysBetween(approval.createdAt||approval.due||today,today)),
   status:approval.status,
   section:'Approvals',
   targetType:'approval',
   targetId:approval.id,
   projectId:approval.projectId
  });
 }
 waitingAndApprovals.sort((a,b)=>b.ageDays-a.ageDays);

 const unownedRecords=personFilter?[]:findUnownedRecords(state);

 const unlinkedQuickNotes:UnlinkedQuickNoteItem[]=[];
 for(const note of state.quickNotes||[]){
  if(note.link)continue;
  if(note.writer)peopleSet.add(note.writer);
  if(!matchPerson(note.writer))continue;
  unlinkedQuickNotes.push({
   id:note.id,
   writer:note.writer||'Unknown',
   preview:note.text.replace(/\s+/g,' ').slice(0,110),
   ageHours:hoursSince(note.createdAt||'',nowMs),
   section:'My Day',
   targetType:'quickNote',
   targetId:note.id
  });
 }
 unlinkedQuickNotes.sort((a,b)=>b.ageHours-a.ageHours);

 return {
  overdueByOwner,
  unacceptedHandoffs,
  waitingAndApprovals,
  unownedRecords,
  unlinkedQuickNotes,
  people:[...peopleSet].sort((a,b)=>a.localeCompare(b))
 };
}
