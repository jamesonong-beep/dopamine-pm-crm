import {category,day,effectiveDealValue,type Contact,type DocumentRecord,type Opportunity,type Project,type State,type Supplier} from './model';
import {daysBetween} from './notifications';

export type ThreadStageStatus='done'|'now'|'todo';

export type ThreadStage={
 key:'signed'|'handoff'|'delivery'|'golive'|'report';
 label:string;
 sub?:string;
 status:ThreadStageStatus;
};

export type ThreadNextStep={
 kind:'waiting'|'approval'|'handoff'|'task'|'deal';
 id:string;
 title:string;
 owner:string;
 waitingOn?:string;
 waitDays:number;
 blocking:boolean;
 projectId?:string;
 opportunityId?:string;
 lastNudgedAt?:string;
};

export type ThreadFeedItem={
 id:string;
 kind:'note'|'decision'|'approval'|'handoff'|'waiting'|'touchpoint'|'task';
 title:string;
 meta:string;
 at:string;
 sourceType:'project'|'opportunity'|'task'|'waiting'|'approval'|'touchpoint'|'contact'|'quickNote'|'company';
 sourceId:string;
};

export type AccountThreadData={
 companyId:string;
 companyName:string;
 totalValue:number;
 totalSites:number;
 stages:ThreadStage[];
 progressPercent:number;
 nextStep:ThreadNextStep|null;
 feed:ThreadFeedItem[];
 salesOwner:string;
 deliveryLead:string;
 handoffAccepted:boolean;
 contacts:Contact[];
 suppliers:Supplier[];
 documents:DocumentRecord[];
 deals:Opportunity[];
 projects:Project[];
};

export function buildAccountThread(state:State, companyId:string, today=day()):AccountThreadData|null{
 const company=state.companies.find(c=>c.id===companyId);
 if(!company)return null;

 const deals=state.opportunities.filter(o=>o.companyId===companyId);
 const projects=state.projects.filter(p=>p.companyId===companyId);
 const projectIds=new Set(projects.map(p=>p.id));
 const dealIds=new Set(deals.map(d=>d.id));
 const contacts=state.contacts.filter(c=>c.companyId===companyId);
 const contactIds=new Set(contacts.map(c=>c.id));

 const tasks=state.tasks.filter(t=>t.projectId&&projectIds.has(t.projectId));
 const doneTasks=tasks.filter(t=>category(state,t.status)==='done').length;
 const totalTasks=tasks.length;

 const waiting=state.waiting.filter(w=>projectIds.has(w.projectId));
 const approvals=state.approvals.filter(a=>projectIds.has(a.projectId));
 const touchpoints=state.touchpoints.filter(tp=>tp.companyId===companyId);

 const hasSigned=deals.some(d=>d.stage==='Contract Signed')||projects.length>0;
 const handoffProj=projects.find(p=>Boolean(p.deliveryHandoff));
 const handoffAccepted=Boolean(handoffProj?.deliveryHandoff?.acceptedAt)||(projects.length>0&&!projects.some(p=>p.deliveryHandoff&&!p.deliveryHandoff.acceptedAt));
 const deliveryComplete=totalTasks>0&&doneTasks===totalTasks;
 const goLiveDone=projects.some(p=>p.status==='Complete')||tasks.some(t=>/go.?live|launch/i.test(t.name)&&category(state,t.status)==='done');
 const firstReportDone=projects.some(p=>p.status==='Complete')||tasks.some(t=>/report/i.test(t.name)&&category(state,t.status)==='done');

 const rawDone=[hasSigned,hasSigned&&handoffAccepted,deliveryComplete,goLiveDone,firstReportDone];
 const firstIncomplete=rawDone.findIndex(v=>!v);
 const statusAt=(idx:number):ThreadStageStatus=>{
  if(rawDone[idx])return 'done';
  if(idx===firstIncomplete)return 'now';
  return 'todo';
 };

 const stages:ThreadStage[]=[
  {key:'signed',label:'Deal signed',status:statusAt(0)},
  {key:'handoff',label:'Handoff accepted',status:statusAt(1)},
  {key:'delivery',label:'Delivery',sub:totalTasks?`${doneTasks} of ${totalTasks} tasks`:'No tasks yet',status:statusAt(2)},
  {key:'golive',label:'Go-live',status:statusAt(3)},
  {key:'report',label:'First report',status:statusAt(4)}
 ];
 const completedCount=rawDone.filter(Boolean).length;
 const progressPercent=Math.round((completedCount/stages.length)*100);

 // Next step & primary blocker
 let nextStep:ThreadNextStep|null=null;
 const openWait=waiting.filter(w=>!w.resolved).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
 const openApproval=approvals.filter(a=>a.status!=='Approved').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
 const pendingHandoff=projects.find(p=>p.deliveryHandoff&&!p.deliveryHandoff.acceptedAt);
 const openTask=tasks.filter(t=>category(state,t.status)!=='done').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0];
 const activeDeal=deals.find(d=>d.stage!=='Lost'&&d.stage!=='Contract Signed')||deals[0];

 if(openWait){
  nextStep={
   kind:'waiting',
   id:openWait.id,
   title:openWait.name,
   owner:openWait.owner,
   waitingOn:openWait.person,
   waitDays:Math.max(0,daysBetween(openWait.requested||openWait.createdAt||today,today)),
   blocking:true,
   projectId:openWait.projectId
  };
 }else if(openApproval){
  nextStep={
   kind:'approval',
   id:openApproval.id,
   title:`${openApproval.name} · v${openApproval.version}`,
   owner:openApproval.owner||projects.find(p=>p.id===openApproval.projectId)?.owner||openApproval.reviewer,
   waitingOn:openApproval.reviewer,
   waitDays:Math.max(0,daysBetween(openApproval.createdAt||openApproval.due||today,today)),
   blocking:true,
   projectId:openApproval.projectId
  };
 }else if(pendingHandoff){
  nextStep={
   kind:'handoff',
   id:pendingHandoff.id,
   title:`Accept delivery handoff — ${pendingHandoff.name}`,
   owner:pendingHandoff.owner,
   waitingOn:pendingHandoff.owner,
   waitDays:Math.max(0,daysBetween(pendingHandoff.deliveryHandoff?.handedOffAt||pendingHandoff.createdAt||today,today)),
   blocking:true,
   projectId:pendingHandoff.id
  };
 }else if(openTask){
  nextStep={
   kind:'task',
   id:openTask.id,
   title:openTask.name,
   owner:openTask.owner,
   waitDays:Math.max(0,daysBetween(openTask.due||today,today)),
   blocking:Boolean(openTask.due&&openTask.due<today),
   projectId:openTask.projectId
  };
 }else if(activeDeal){
  nextStep={
   kind:'deal',
   id:activeDeal.id,
   title:activeDeal.nextAction||activeDeal.name,
   owner:activeDeal.owner,
   waitDays:Math.max(0,daysBetween(activeDeal.nextActionDate||today,today)),
   blocking:false,
   opportunityId:activeDeal.id
  };
 }

 if(nextStep&&(nextStep.kind==='waiting'||nextStep.kind==='approval'||nextStep.kind==='handoff')){
  const targetType=nextStep.kind==='handoff'?'project':nextStep.kind;
  const latestNudge=(state.timelineEntries||[])
   .filter(e=>e.targetType===targetType&&e.targetId===nextStep!.id&&e.text.startsWith('Nudged '))
   .sort((a,b)=>(b.at||'').localeCompare(a.at||''))[0];
  if(latestNudge?.at)nextStep.lastNudgedAt=latestNudge.at;
 }

 // Everything on this account, newest first
 const feed:ThreadFeedItem[]=[];
 for(const n of state.notes||[]){
  if(n.links.some(l=>(l.type==='company'&&l.id===companyId)||(l.type==='project'&&projectIds.has(l.id))||(l.type==='contact'&&contactIds.has(l.id)))){
   feed.push({
    id:`note:${n.id}`,
    kind:'note',
    title:n.title||n.text.slice(0,80),
    meta:`${n.updatedBy||n.createdBy||'Team'} · note`,
    at:n.updatedAt||n.createdAt||'',
    sourceType:n.links.find(l=>l.type==='project')?'project':'contact',
    sourceId:n.links.find(l=>l.type==='project')?.id||n.links.find(l=>l.type==='contact')?.id||projects[0]?.id||contacts[0]?.id||companyId
   });
  }
 }
 for(const qn of state.quickNotes||[]){
  if(qn.link&&((qn.link.type==='opportunity'&&dealIds.has(qn.link.id))||(qn.link.type==='project'&&projectIds.has(qn.link.id))||(qn.link.type==='contact'&&contactIds.has(qn.link.id)))){
   feed.push({
    id:`qn:${qn.id}`,
    kind:'note',
    title:qn.text.replace(/\s+/g,' ').slice(0,90),
    meta:`${qn.writer} · Quick Note${qn.createdItems?.length?` · ${qn.createdItems.length} created`:''}`,
    at:qn.updatedAt||qn.createdAt||'',
    sourceType:qn.link.type==='opportunity'?'opportunity':qn.link.type==='project'?'project':'contact',
    sourceId:qn.link.id
   });
  }
 }
 for(const e of state.timelineEntries||[]){
  const matchesAccount=(e.targetType==='company'&&e.targetId===companyId)
   ||(e.targetType==='opportunity'&&dealIds.has(e.targetId))
   ||(e.targetType==='project'&&projectIds.has(e.targetId))
   ||(e.targetType==='contact'&&contactIds.has(e.targetId))
   ||(e.targetType==='task'&&tasks.some(t=>t.id===e.targetId))
   ||(e.targetType==='waiting'&&waiting.some(w=>w.id===e.targetId))
   ||(e.targetType==='approval'&&approvals.some(a=>a.id===e.targetId));
  if(!matchesAccount)continue;
  if(e.kind==='decision'||e.kind==='handoff'||e.kind==='comment'||(e.targetType==='company'&&e.kind==='change')){
   feed.push({
    id:`tl:${e.id}`,
    kind:e.kind==='handoff'?'handoff':e.kind==='decision'?'decision':'note',
    title:e.text,
    meta:`${e.actor} · ${e.kind}`,
    at:e.at,
    sourceType:e.targetType,
    sourceId:e.targetId
   });
  }
 }
 for(const a of approvals){
  feed.push({
   id:`app:${a.id}`,
   kind:'approval',
   title:`${a.name} · v${a.version} (${a.status})`,
   meta:`Reviewer: ${a.reviewer}${a.due?` · due ${a.due}`:''}`,
   at:a.decidedAt||a.updatedAt||a.createdAt||`${a.due}T00:00:00.000Z`,
   sourceType:'approval',
   sourceId:a.id
  });
 }
 for(const w of waiting){
  feed.push({
   id:`wait:${w.id}`,
   kind:'waiting',
   title:`${w.name}${w.resolved?' (Resolved)':''}`,
   meta:`Waiting on ${w.person} (${w.party}) · owner ${w.owner}`,
   at:w.resolvedAt||w.updatedAt||w.createdAt||`${w.requested}T00:00:00.000Z`,
   sourceType:'waiting',
   sourceId:w.id
  });
 }
 for(const tp of touchpoints){
  feed.push({
   id:`tp:${tp.id}`,
   kind:'touchpoint',
   title:tp.summary,
   meta:`${tp.channel} · ${tp.owner} · next: ${tp.nextAction}`,
   at:tp.updatedAt||tp.createdAt||`${tp.followup}T00:00:00.000Z`,
   sourceType:'touchpoint',
   sourceId:tp.id
  });
 }
 for(const t of tasks){
  feed.push({
   id:`task:${t.id}`,
   kind:'task',
   title:`${t.name} (${t.status})`,
   meta:`Owner: ${t.owner}${t.due?` · due ${t.due}`:''}`,
   at:t.completedAt||t.updatedAt||t.createdAt||`${t.due||today}T00:00:00.000Z`,
   sourceType:'task',
   sourceId:t.id
  });
 }

 feed.sort((a,b)=>(b.at||'').localeCompare(a.at||''));

 const supplierIds=new Set<string>([
  ...deals.map(d=>d.supplierId||''),
  ...projects.map(p=>p.supplierId||''),
  ...tasks.map(t=>t.supplierId||'')
 ].filter(Boolean));
 const suppliers=state.suppliers.filter(sup=>supplierIds.has(sup.id));

 const documents=(state.documents||[]).filter(d=>d.links.some(l=>
  (l.type==='company'&&l.id===companyId)
  ||(l.type==='opportunity'&&dealIds.has(l.id))
  ||(l.type==='project'&&projectIds.has(l.id))
 ));

 const totalValue=deals.reduce((sum,d)=>sum+effectiveDealValue(d),0);
 const totalSites=Math.max(
  deals.reduce((sum,d)=>sum+(d.siteCount||0),0),
  projects.reduce((sum,p)=>sum+(p.siteCount||0),0)
 );

 return {
  companyId,
  companyName:company.name,
  totalValue,
  totalSites,
  stages,
  progressPercent,
  nextStep,
  feed,
  salesOwner:deals[0]?.owner||'—',
  deliveryLead:projects[0]?.owner||'—',
  handoffAccepted,
  contacts,
  suppliers,
  documents,
  deals,
  projects
 };
}
