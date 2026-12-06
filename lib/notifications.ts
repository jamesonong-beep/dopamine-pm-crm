import {category,day,defaultReminderPreference,type State} from './model';
import type {TimelineTargetType} from './timeline';
import {defaultEmailEventPrefs,isInQuietHours,mergeWorkflowRules,type NotificationEventType} from './workflow-rules';
import {computeWinBackPrompts} from './win-back';

export type AssignmentStatus='pending'|'accepted'|'declined';
export type AssignmentMeta={
 assignedBy:string;
 assignedAt:string;
 status:AssignmentStatus;
 reason?:string;
 decidedAt?:string;
};

export type NotificationTargetType=TimelineTargetType|'touchpoint'|'quickNote';

export type WorkflowNotification={
 id:string;
 eventType:NotificationEventType;
 recipient:string;
 actor:string;
 assignedBy?:string;
 title:string;
 body?:string;
 targetType:NotificationTargetType;
 targetId:string;
 section:string;
 projectId?:string;
 opportunityId?:string;
 createdAt:string;
 readBy?:string[];
 emailStatus?:'queued_morning_summary'|'not_connected'|'off_by_pref';
};

export function resolveEmailStatus(state:State, recipientName:string, eventType:NotificationEventType, now=new Date()):WorkflowNotification['emailStatus']{
 const person=state.people.find(p=>p.name.toLowerCase()===recipientName.trim().toLowerCase());
 const member=person?state.members?.find(m=>m.personId===person.id):undefined;
 const prefEntry=Object.entries(state.reminderPrefs||{}).find(([uid])=>{
  if(person&&person.id===`account-${uid}`)return true;
  if(member&&member.personId===person?.id)return false;
  return false;
 });
 const pref=prefEntry?.[1]||defaultReminderPreference();
 const eventPrefs={...defaultEmailEventPrefs(),...(pref.events||{})};
 if(!pref.email&&!pref.dailyDigest)return 'off_by_pref';
 if(eventPrefs[eventType]===false)return 'off_by_pref';
 const rules=mergeWorkflowRules(state.workflowRules);
 if(isInQuietHours(now,rules))return 'queued_morning_summary';
 return 'not_connected';
}

export function emitNotification(
 state:State,
 input:Omit<WorkflowNotification,'id'|'createdAt'|'readBy'|'emailStatus'>&{createdAt?:string}
):WorkflowNotification|null{
 const recipient=input.recipient.trim();
 if(!recipient)return null;
 // Avoid notifying actor about their own silent edit unless explicitly an escalation or self-assignment
 if(recipient.toLowerCase()===input.actor.trim().toLowerCase()&&input.eventType!=='overdue')return null;
 state.notifications ||= [];
 const createdAt=input.createdAt||new Date().toISOString();
 const rec:WorkflowNotification={
  id:crypto.randomUUID(),
  eventType:input.eventType,
  recipient,
  actor:input.actor,
  ...(input.assignedBy?{assignedBy:input.assignedBy}:{}),
  title:input.title,
  ...(input.body?{body:input.body}:{}),
  targetType:input.targetType,
  targetId:input.targetId,
  section:input.section,
  ...(input.projectId?{projectId:input.projectId}:{}),
  ...(input.opportunityId?{opportunityId:input.opportunityId}:{}),
  createdAt,
  readBy:[],
  emailStatus:resolveEmailStatus(state,recipient,input.eventType,new Date(createdAt))
 };
 state.notifications.unshift(rec);
 if(state.notifications.length>500)state.notifications=state.notifications.slice(0,500);
 return rec;
}

export function daysBetween(fromIsoDate:string, toIsoDate:string):number{
 if(!fromIsoDate||!toIsoDate)return 0;
 const a=Date.parse(fromIsoDate.slice(0,10)+'T00:00:00Z');
 const b=Date.parse(toIsoDate.slice(0,10)+'T00:00:00Z');
 if(Number.isNaN(a)||Number.isNaN(b))return 0;
 return Math.floor((b-a)/86400000);
}

export function hoursSince(fromIso:string, nowMs:number):number{
 if(!fromIso)return 0;
 const t=Date.parse(fromIso);
 if(Number.isNaN(t))return 0;
 return Math.max(0,Math.floor((nowMs-t)/3600000));
}

export function computedEscalations(state:State, now=new Date()):WorkflowNotification[]{
 const rules=mergeWorkflowRules(state.workflowRules);
 const today=day();
 const nowMs=now.getTime();
 const nowIso=now.toISOString();
 const out:WorkflowNotification[]=[];

 // 1. Unaccepted handoffs: reminder to delivery lead at handoffReminderHours, escalate to sales owner at handoffEscalateHours
 for(const project of state.projects){
  if(!project.deliveryHandoff||project.deliveryHandoff.acceptedAt)continue;
  const startedAt=project.deliveryHandoff.handedOffAt||project.createdAt||(project.start?`${project.start}T00:00:00.000Z`:'');
  const waitHours=hoursSince(startedAt,nowMs);
  const lead=state.people.find(p=>p.id===project.deliveryHandoff!.leadId)?.name||project.owner;
  const deal=project.opportunityId?state.opportunities.find(o=>o.id===project.opportunityId):undefined;
  const salesOwner=deal?.owner||project.deliveryHandoff.handedOffBy||project.createdBy||'';
  if(waitHours>=rules.handoffReminderHours&&lead){
   out.push({
    id:`esc:handoff:lead:${project.id}`,
    eventType:'handoff',
    recipient:lead,
    actor:'Workflow rules',
    assignedBy:salesOwner||undefined,
    title:`Handoff waiting ${waitHours}h: ${project.name}`,
    body:`Unaccepted delivery handoff (reminder after ${rules.handoffReminderHours}h).`,
    targetType:'project',
    targetId:project.id,
    section:'Projects',
    projectId:project.id,
    opportunityId:project.opportunityId,
    createdAt:startedAt||nowIso
   });
  }
  if(waitHours>=rules.handoffEscalateHours&&salesOwner){
   out.push({
    id:`esc:handoff:sales:${project.id}`,
    eventType:'handoff',
    recipient:salesOwner,
    actor:'Workflow rules',
    title:`Escalation — handoff unaccepted for ${waitHours}h: ${project.name}`,
    body:`Delivery lead ${lead||'unassigned'} has not accepted after ${rules.handoffEscalateHours}h.`,
    targetType:'project',
    targetId:project.id,
    section:'Projects',
    projectId:project.id,
    opportunityId:project.opportunityId,
    createdAt:startedAt||nowIso
   });
  }
 }

 // 2. Overdue tasks: escalate to creator after overdueEscalateDays
 for(const task of state.tasks){
  if(category(state,task.status)==='done'||!task.due||task.due>=today)continue;
  const overdueDays=daysBetween(task.due,today);
  const creator=task.createdBy?.trim();
  if(overdueDays>=rules.overdueEscalateDays&&creator){
   out.push({
    id:`esc:task:${task.id}:${task.due}`,
    eventType:'overdue',
    recipient:creator,
    actor:'Workflow rules',
    title:`Escalation — task ${overdueDays}d overdue: ${task.name}`,
    body:`Assigned to ${task.owner||'Unowned'} · due ${task.due}.`,
    targetType:'task',
    targetId:task.id,
    section:task.projectId?'Projects':'My Day',
    projectId:task.projectId||undefined,
    createdAt:nowIso
   });
  }
 }

 // 3. Approval waiting reminder after approvalReminderDays
 for(const approval of state.approvals){
  if(approval.status==='Approved')continue;
  const baseDate=approval.createdAt?.slice(0,10)||approval.due;
  const ageDays=daysBetween(baseDate,today);
  const recipient=approval.owner?.trim()||approval.reviewer?.trim();
  if(ageDays>=rules.approvalReminderDays&&recipient){
   out.push({
    id:`esc:approval:${approval.id}:${approval.version}`,
    eventType:'approval',
    recipient,
    actor:'Workflow rules',
    title:`Approval waiting ${ageDays}d: ${approval.name} (v${approval.version})`,
    body:`Reviewer: ${approval.reviewer} · status: ${approval.status}.`,
    targetType:'approval',
    targetId:approval.id,
    section:'Approvals',
    projectId:approval.projectId,
    createdAt:approval.createdAt||nowIso
   });
  }
 }

 // 4. Unlinked Quick Notes reminder after unlinkedNoteReminderHours
 for(const note of state.quickNotes||[]){
  if(note.link)continue;
  const ageHours=hoursSince(note.createdAt||'',nowMs);
  if(ageHours>=rules.unlinkedNoteReminderHours&&note.writer){
   out.push({
    id:`esc:qnote:${note.id}`,
    eventType:'overdue',
    recipient:note.writer,
    actor:'Workflow rules',
    title:`Link this note (${ageHours}h old)`,
    body:note.text.slice(0,120),
    targetType:'quickNote',
    targetId:note.id,
    section:'My Day',
    createdAt:note.createdAt||nowIso
   });
  }
 }

 // 5. Upcoming & due win-back prompts
 for(const wb of computeWinBackPrompts(state,today)){
  if(!wb.deal.owner)continue;
  const dueText=wb.daysUntil<0?`${Math.abs(wb.daysUntil)}d overdue`:wb.daysUntil===0?'due today':`in ${wb.daysUntil}d`;
  out.push({
   id:`esc:winback:${wb.deal.id}:${wb.retargetDate}`,
   eventType:'overdue',
   recipient:wb.deal.owner,
   actor:'Workflow rules',
   title:`Win-back (${dueText}): ${wb.deal.name}`,
   body:`${wb.companyName} · Retarget ${wb.retargetDate} · Lost (${wb.lostFrom}): ${wb.lostReason}`,
   targetType:'opportunity',
   targetId:wb.deal.id,
   section:'My Day',
   opportunityId:wb.deal.id,
   createdAt:`${wb.retargetDate}T00:00:00.000Z`
  });
 }

 return out;
}
