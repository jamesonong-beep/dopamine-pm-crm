import type {State} from './model';

export const notificationEventTypes=['assignment','handoff','approval','blocker','overdue','mention'] as const;
export type NotificationEventType=(typeof notificationEventTypes)[number];

export const notificationEventLabels:Record<NotificationEventType,string>={
 assignment:'Assignments & reassignments',
 handoff:'Delivery handoffs',
 approval:'Approvals requested & decided',
 blocker:'Blockers added & cleared',
 overdue:'Overdue tasks & escalations',
 mention:'@mentions in comments & notes'
};

export type EmailEventPrefs=Record<NotificationEventType,boolean>;

export const defaultEmailEventPrefs=():EmailEventPrefs=>({
 assignment:true,
 handoff:true,
 approval:true,
 blocker:true,
 overdue:true,
 mention:true
});

export type WorkflowRules={
 handoffReminderHours:number;
 handoffEscalateHours:number;
 overdueEscalateDays:number;
 approvalReminderDays:number;
 unlinkedNoteReminderHours:number;
 escalationTarget:'creator';
 quietHoursStart:string;
 quietHoursEnd:string;
 timezone:string;
 senderEmail:string;
 staleWarnDays:number;
 staleFlagDays:number;
 winBackLeadDays:number;
 renewalPromptDays:number;
};

export const defaultWorkflowRules=():WorkflowRules=>({
 handoffReminderHours:24,
 handoffEscalateHours:48,
 overdueEscalateDays:2,
 approvalReminderDays:2,
 unlinkedNoteReminderHours:24,
 escalationTarget:'creator',
 quietHoursStart:'20:00',
 quietHoursEnd:'08:00',
 timezone:'Asia/Manila',
 senderEmail:'',
 staleWarnDays:7,
 staleFlagDays:14,
 winBackLeadDays:3,
 renewalPromptDays:30
});

export function mergeWorkflowRules(input?:Partial<WorkflowRules>):WorkflowRules{
 const base=defaultWorkflowRules();
 if(!input)return base;
 return {
  handoffReminderHours:Number.isFinite(input.handoffReminderHours)&&Number(input.handoffReminderHours)>=1?Math.min(720,Math.round(Number(input.handoffReminderHours))):base.handoffReminderHours,
  handoffEscalateHours:Number.isFinite(input.handoffEscalateHours)&&Number(input.handoffEscalateHours)>=1?Math.min(720,Math.round(Number(input.handoffEscalateHours))):base.handoffEscalateHours,
  overdueEscalateDays:Number.isFinite(input.overdueEscalateDays)&&Number(input.overdueEscalateDays)>=1?Math.min(90,Math.round(Number(input.overdueEscalateDays))):base.overdueEscalateDays,
  approvalReminderDays:Number.isFinite(input.approvalReminderDays)&&Number(input.approvalReminderDays)>=1?Math.min(90,Math.round(Number(input.approvalReminderDays))):base.approvalReminderDays,
  unlinkedNoteReminderHours:Number.isFinite(input.unlinkedNoteReminderHours)&&Number(input.unlinkedNoteReminderHours)>=1?Math.min(720,Math.round(Number(input.unlinkedNoteReminderHours))):base.unlinkedNoteReminderHours,
  escalationTarget:'creator',
  quietHoursStart:/^\d{2}:\d{2}$/.test(input.quietHoursStart||'')?input.quietHoursStart!:base.quietHoursStart,
  quietHoursEnd:/^\d{2}:\d{2}$/.test(input.quietHoursEnd||'')?input.quietHoursEnd!:base.quietHoursEnd,
  timezone:input.timezone?.trim()||base.timezone,
  senderEmail:typeof input.senderEmail==='string'?input.senderEmail.trim():base.senderEmail,
  staleWarnDays:Number.isFinite(input.staleWarnDays)&&Number(input.staleWarnDays)>=1?Math.min(180,Math.round(Number(input.staleWarnDays))):base.staleWarnDays,
  staleFlagDays:Number.isFinite(input.staleFlagDays)&&Number(input.staleFlagDays)>=1?Math.min(365,Math.round(Number(input.staleFlagDays))):base.staleFlagDays,
  winBackLeadDays:Number.isFinite(input.winBackLeadDays)&&Number(input.winBackLeadDays)>=0?Math.min(60,Math.round(Number(input.winBackLeadDays))):base.winBackLeadDays,
  renewalPromptDays:Number.isFinite(input.renewalPromptDays)&&Number(input.renewalPromptDays)>=1?Math.min(365,Math.round(Number(input.renewalPromptDays))):base.renewalPromptDays
 };
}

function toMinutes(hhmm:string):number{
 const [h,m]=hhmm.split(':').map(Number);
 return (Number.isFinite(h)?h:0)*60+(Number.isFinite(m)?m:0);
}

export function isInQuietHours(now:Date, rules:WorkflowRules):boolean{
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:rules.timezone||'Asia/Manila',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(now);
 const hh=Number(parts.find(p=>p.type==='hour')?.value||'0');
 const mm=Number(parts.find(p=>p.type==='minute')?.value||'0');
 const cur=hh*60+mm;
 const start=toMinutes(rules.quietHoursStart);
 const end=toMinutes(rules.quietHoursEnd);
 if(start===end)return false;
 if(start<end)return cur>=start&&cur<end;
 return cur>=start||cur<end;
}

export type UnownedRecord={
 kind:'opportunity'|'task'|'waiting'|'approval'|'touchpoint';
 id:string;
 title:string;
 section:string;
 projectId?:string;
 opportunityId?:string;
};

export function findUnownedRecords(state:State):UnownedRecord[]{
 const out:UnownedRecord[]=[];
 for(const deal of state.opportunities){
  if(!deal.owner?.trim())out.push({kind:'opportunity',id:deal.id,title:deal.name,section:'CRM Pipeline',opportunityId:deal.id});
 }
 for(const task of state.tasks){
  if(!task.owner?.trim())out.push({kind:'task',id:task.id,title:task.name,section:task.projectId?'Projects':'My Day',projectId:task.projectId||undefined});
 }
 for(const item of state.waiting){
  if(!item.owner?.trim())out.push({kind:'waiting',id:item.id,title:item.name,section:'Waiting on',projectId:item.projectId});
 }
 for(const approval of state.approvals){
  const effectiveOwner=approval.owner?.trim()||approval.reviewer?.trim();
  if(!effectiveOwner)out.push({kind:'approval',id:approval.id,title:approval.name,section:'Approvals',projectId:approval.projectId});
 }
 for(const touch of state.touchpoints){
  if(!touch.owner?.trim())out.push({kind:'touchpoint',id:touch.id,title:touch.nextAction||touch.summary,section:'Touchpoints',projectId:touch.projectId||undefined,opportunityId:touch.opportunityId||undefined});
 }
 return out;
}
