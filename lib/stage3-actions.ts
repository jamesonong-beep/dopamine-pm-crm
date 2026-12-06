import {category,pipelineStages,type AccessMember,type State} from './model';
import {assertRecordAccess,requiredSectionsForAction} from './access';
import {appendTimeline} from './timeline';
import {emitNotification} from './notifications';
import {shiftDate,spawnNextRecurringTask} from './recurrence';
import {mergeExistingRecords,mergeIncomingIntoCompany,mergeIncomingIntoContact,mergeIncomingIntoDeal,normalizeName,type DuplicateKind} from './duplicates';
import type {CsvEntityKind,CsvRowAction} from './csv-import';

export type Stage3Ctx={
 s:State;
 actor:string;
 actorId:string;
 now:string;
 today:string;
 uid:()=>string;
 canFinancials:boolean;
 member?:AccessMember|null;
};

export type BulkEntity='task'|'contact'|'opportunity'|'project';
export type BulkOperation='owner'|'reschedule'|'status';

export type BulkSnapshot={
 id:string;
 owner?:string;
 due?:string;
 nextActionDate?:string;
 status?:string;
 stage?:string;
 warmth?:string;
 completedAt?:string;
 reopenedAt?:string;
};

export type BulkUndoPayload={
 undoId?:string;
 entity:BulkEntity;
 snapshots:BulkSnapshot[];
 spawnedTaskIds:string[];
};

function recordServerBulkUndo(
 s:State,
 actorId:string,
 entity:BulkEntity,
 snapshots:BulkSnapshot[],
 afterValues:Record<string,Record<string,unknown>>,
 spawnedTaskIds:string[],
 spawnedTaskSnapshots:Record<string,Record<string,unknown>>,
 now:string,
 undoId:string
):BulkUndoPayload{
 s.bulkUndoRecords ||= [];
 s.bulkUndoRecords.unshift({id:undoId,actorId,entity,snapshots,afterValues,spawnedTaskIds,spawnedTaskSnapshots,createdAt:now});
 if(s.bulkUndoRecords.length>30)s.bulkUndoRecords=s.bulkUndoRecords.slice(0,30);
 return {undoId,entity,snapshots,spawnedTaskIds};
}

export function handleBulkUpdate(
 ctx:Stage3Ctx,
 v:{
  entity:BulkEntity;
  ids:string[];
  operation:BulkOperation;
  owner?:string;
  dateMode?:'+1d'|'+3d'|'nextWeek'|'custom';
  customDate?:string;
  status?:string;
 }
):{section:string;description:string;undoPayload:BulkUndoPayload}{
 const {s,actor,now,today,uid}=ctx;
 const ids=[...new Set(v.ids)];
 if(!ids.length)throw Error('Select at least one record');
 const snapshots:BulkSnapshot[]=[];
 const afterValues:Record<string,Record<string,unknown>>={};
 const spawnedTaskIds:string[]=[];
 const spawnedTaskSnapshots:Record<string,Record<string,unknown>>={};
 const notifiedOwners=new Map<string,{count:number;firstId:string;firstLabel:string;projectId?:string;opportunityId?:string}>();

 const queueOwnerNotice=(newOwner:string,recId:string,label:string,extra?:{projectId?:string;opportunityId?:string})=>{
  if(!newOwner||newOwner===actor)return;
  const cur=notifiedOwners.get(newOwner);
  if(cur)cur.count++;
  else notifiedOwners.set(newOwner,{count:1,firstId:recId,firstLabel:label,...extra});
 };

 if(v.entity==='task'){
  if(v.operation==='status'&&(!v.status||!s.taskStatuses.some(x=>x.name===v.status)))throw Error('Unknown task status');
  if(v.operation==='owner'&&!v.owner?.trim())throw Error('Select an owner');
  for(const tid of ids){
   const t=s.tasks.find(x=>x.id===tid);
   if(!t)throw Error('Task not found');
   snapshots.push({id:t.id,owner:t.owner,due:t.due,status:t.status,completedAt:t.completedAt,reopenedAt:t.reopenedAt});
   if(v.operation==='owner'){
    const prev=t.owner;
    t.owner=v.owner!.trim();
    delete t.defaultedOwner;
    if(prev!==t.owner){
     t.assignment={assignedBy:actor,assignedAt:now,status:'pending'};
     appendTimeline(s,{targetType:'task',targetId:t.id,kind:'assignment',field:'owner',from:prev,to:t.owner,text:`Bulk reassigned owner from ${prev||'Unowned'} to ${t.owner}`,actor,at:now});
     queueOwnerNotice(t.owner,t.id,t.name,{projectId:t.projectId||undefined});
    }
   }else if(v.operation==='reschedule'){
    const prev=t.due;
    const next=shiftDate(t.due,v.dateMode||'+1d',v.customDate,today);
    if(prev!==next){
     t.originalDue ||= t.due;
     t.reschedules ||= [];
     t.reschedules.push({from:prev,to:next,at:now,by:actor});
     t.due=next;
     appendTimeline(s,{targetType:'task',targetId:t.id,kind:'change',field:'due',from:prev,to:next,text:`Bulk rescheduled due date from ${prev||'none'} to ${next}`,actor,at:now});
    }
   }else if(v.operation==='status'){
    const nextStatus=v.status!;
    const prevCat=category(s,t.status);
    const nextCat=category(s,nextStatus);
    if(nextCat==='done'&&s.approvals.some(a=>a.taskId===t.id&&a.status!=='Approved'))throw Error(`Resolve linked approvals on "${t.name}" first`);
    if(nextCat==='done'&&s.waiting.some(w=>w.taskId===t.id&&!w.resolved))throw Error(`Resolve linked waiting items on "${t.name}" first`);
    if(nextCat!=='todo'&&t.dependsOn&&category(s,s.tasks.find(x=>x.id===t.dependsOn)?.status||'')!=='done')throw Error(`Complete the preceding task for "${t.name}" first`);
    const prevStatus=t.status;
    t.status=nextStatus;
    if(prevCat!=='done'&&nextCat==='done'){
     t.completedAt=now;
     const spawned=spawnNextRecurringTask(s,t,actor,now,uid);
     if(spawned){
      spawnedTaskIds.push(spawned.id);
      spawnedTaskSnapshots[spawned.id]=JSON.parse(JSON.stringify(spawned)) as Record<string,unknown>;
     }
    }else if(prevCat==='done'&&nextCat!=='done'){
     t.reopenedAt=now;
    }
    appendTimeline(s,{targetType:'task',targetId:t.id,kind:'change',field:'status',from:prevStatus,to:nextStatus,text:`Bulk status changed from ${prevStatus} to ${nextStatus}`,actor,at:now});
   }
   afterValues[t.id]={owner:t.owner,due:t.due,status:t.status};
  }
  for(const [owner,info] of notifiedOwners){
   emitNotification(s,{eventType:'assignment',recipient:owner,actor,assignedBy:actor,title:info.count===1?`Assigned by ${actor}: ${info.firstLabel}`:`Assigned ${info.count} tasks by ${actor}`,body:info.count>1?`Including "${info.firstLabel}"`:undefined,targetType:'task',targetId:info.firstId,section:'Projects',projectId:info.projectId,createdAt:now});
  }
  return {section:'Projects',description:`Bulk updated ${ids.length} task${ids.length===1?'':'s'}`,undoPayload:recordServerBulkUndo(s,ctx.actorId,'task',snapshots,afterValues,spawnedTaskIds,spawnedTaskSnapshots,now,uid())};
 }

 if(v.entity==='contact'){
  if(v.operation==='reschedule')throw Error('Contacts do not have a schedule date to shift');
  if(v.operation==='owner'&&!v.owner?.trim())throw Error('Select an owner');
  if(v.operation==='status'&&!['Unrated','Cold','Warm','Hot'].includes(v.status||''))throw Error('Choose a valid warmth rating');
  for(const cid of ids){
   const ct=s.contacts.find(x=>x.id===cid);
   if(!ct)throw Error('Contact not found');
   snapshots.push({id:ct.id,owner:ct.owner,warmth:ct.warmth});
   if(v.operation==='owner'){
    const prev=ct.owner;
    ct.owner=v.owner!.trim();
    if(prev!==ct.owner){
     appendTimeline(s,{targetType:'contact',targetId:ct.id,kind:'assignment',field:'owner',from:prev,to:ct.owner,text:`Bulk reassigned owner from ${prev||'Unowned'} to ${ct.owner}`,actor,at:now});
     queueOwnerNotice(ct.owner,ct.id,ct.name);
    }
   }else if(v.operation==='status'){
    const prev=ct.warmth||'Unrated';
    ct.warmth=v.status!;
    appendTimeline(s,{targetType:'contact',targetId:ct.id,kind:'change',field:'warmth',from:prev,to:ct.warmth,text:`Bulk warmth changed from ${prev} to ${ct.warmth}`,actor,at:now});
   }
   afterValues[ct.id]={owner:ct.owner,warmth:ct.warmth};
  }
  for(const [owner,info] of notifiedOwners){
   emitNotification(s,{eventType:'assignment',recipient:owner,actor,assignedBy:actor,title:info.count===1?`Contact assigned by ${actor}: ${info.firstLabel}`:`Assigned ${info.count} contacts by ${actor}`,targetType:'contact',targetId:info.firstId,section:'Contacts',createdAt:now});
  }
  return {section:'Contacts',description:`Bulk updated ${ids.length} contact${ids.length===1?'':'s'}`,undoPayload:recordServerBulkUndo(s,ctx.actorId,'contact',snapshots,afterValues,spawnedTaskIds,spawnedTaskSnapshots,now,uid())};
 }

 if(v.entity==='opportunity'){
  if(v.operation==='owner'&&!v.owner?.trim())throw Error('Select an owner');
  if(v.operation==='status'&&!(pipelineStages as readonly string[]).includes(v.status||''))throw Error('Choose a valid pipeline stage');
  for(const oid of ids){
   const o=s.opportunities.find(x=>x.id===oid);
   if(!o)throw Error('Opportunity not found');
   snapshots.push({id:o.id,owner:o.owner,nextActionDate:o.nextActionDate||'',stage:o.stage});
   if(v.operation==='owner'){
    const prev=o.owner;
    o.owner=v.owner!.trim();
    if(prev!==o.owner){
     o.assignment={assignedBy:actor,assignedAt:now,status:'pending'};
     appendTimeline(s,{targetType:'opportunity',targetId:o.id,kind:'assignment',field:'owner',from:prev,to:o.owner,text:`Bulk reassigned owner from ${prev||'Unowned'} to ${o.owner}`,actor,at:now});
     queueOwnerNotice(o.owner,o.id,o.name,{opportunityId:o.id});
    }
   }else if(v.operation==='reschedule'){
    const prev=o.nextActionDate||'';
    const next=shiftDate(prev,v.dateMode||'+1d',v.customDate,today);
    o.nextActionDate=next;
    appendTimeline(s,{targetType:'opportunity',targetId:o.id,kind:'change',field:'nextActionDate',from:prev,to:next,text:`Bulk rescheduled next action date to ${next}`,actor,at:now});
   }else if(v.operation==='status'){
    const prev=o.stage;
    const next=v.status!;
    if(prev!==next){
     o.stage=next;
     o.stageHistory ||= [];
     o.stageHistory.push({from:prev,to:next,at:now,by:actor});
     appendTimeline(s,{targetType:'opportunity',targetId:o.id,kind:'change',field:'stage',from:prev,to:next,text:`Bulk stage changed from ${prev} to ${next}`,actor,at:now});
    }
   }
   afterValues[o.id]={owner:o.owner,nextActionDate:o.nextActionDate||'',stage:o.stage};
  }
  for(const [owner,info] of notifiedOwners){
   emitNotification(s,{eventType:'assignment',recipient:owner,actor,assignedBy:actor,title:info.count===1?`Deal assigned by ${actor}: ${info.firstLabel}`:`Assigned ${info.count} deals by ${actor}`,targetType:'opportunity',targetId:info.firstId,section:'CRM Pipeline',opportunityId:info.opportunityId,createdAt:now});
  }
  return {section:'CRM Pipeline',description:`Bulk updated ${ids.length} deal${ids.length===1?'':'s'}`,undoPayload:recordServerBulkUndo(s,ctx.actorId,'opportunity',snapshots,afterValues,spawnedTaskIds,spawnedTaskSnapshots,now,uid())};
 }

 // project
 if(v.operation==='owner'&&!v.owner?.trim())throw Error('Select an owner');
 if(v.operation==='status'&&(!v.status||!s.projectStatuses!.includes(v.status)))throw Error('Unknown project status');
 for(const pid of ids){
  const p=s.projects.find(x=>x.id===pid);
  if(!p)throw Error('Project not found');
  snapshots.push({id:p.id,owner:p.owner,due:p.due,status:p.status,completedAt:p.completedAt});
  if(v.operation==='owner'){
   if(p.deliveryHandoff)throw Error(`"${p.name}" uses delivery handoff ownership`);
   const prev=p.owner;
   p.owner=v.owner!.trim();
   if(prev!==p.owner){
    appendTimeline(s,{targetType:'project',targetId:p.id,kind:'assignment',field:'owner',from:prev,to:p.owner,text:`Bulk reassigned owner from ${prev||'Unowned'} to ${p.owner}`,actor,at:now});
    queueOwnerNotice(p.owner,p.id,p.name,{projectId:p.id});
   }
  }else if(v.operation==='reschedule'){
   const prev=p.due;
   const next=shiftDate(p.due,v.dateMode||'+1d',v.customDate,today);
   if(p.start&&next<p.start)throw Error(`Due date for "${p.name}" must be on or after start date`);
   p.due=next;
   appendTimeline(s,{targetType:'project',targetId:p.id,kind:'change',field:'due',from:prev,to:next,text:`Bulk rescheduled due date from ${prev} to ${next}`,actor,at:now});
  }else if(v.operation==='status'){
   const next=v.status!;
   if(next==='Complete'&&(s.tasks.some(t=>t.projectId===p.id&&category(s,t.status)!=='done')||s.waiting.some(w=>w.projectId===p.id&&!w.resolved)||s.approvals.some(a=>a.projectId===p.id&&a.status!=='Approved'))){
    throw Error(`Complete tasks, waiting items, and approvals before closing "${p.name}"`);
   }
   const prev=p.status;
   p.status=next;
   if(next==='Complete')p.completedAt=now;
   else if(prev==='Complete')delete p.completedAt;
   appendTimeline(s,{targetType:'project',targetId:p.id,kind:'change',field:'status',from:prev,to:next,text:`Bulk status changed from ${prev} to ${next}`,actor,at:now});
  }
  afterValues[p.id]={owner:p.owner,due:p.due,status:p.status};
 }
 for(const [owner,info] of notifiedOwners){
  emitNotification(s,{eventType:'assignment',recipient:owner,actor,assignedBy:actor,title:info.count===1?`Project assigned by ${actor}: ${info.firstLabel}`:`Assigned ${info.count} projects by ${actor}`,targetType:'project',targetId:info.firstId,section:'Projects',projectId:info.projectId,createdAt:now});
 }
 return {section:'Projects',description:`Bulk updated ${ids.length} project${ids.length===1?'':'s'}`,undoPayload:recordServerBulkUndo(s,ctx.actorId,'project',snapshots,afterValues,spawnedTaskIds,spawnedTaskSnapshots,now,uid())};
}

export function handleBulkUndo(
 ctx:Stage3Ctx,
 v:BulkUndoPayload
):{section:string;description:string}{
 const {s,actor,actorId,now,member}=ctx;
 const recIdx=(s.bulkUndoRecords||[]).findIndex(r=>r.id===v.undoId&&r.actorId===actorId&&r.entity===v.entity);
 if(recIdx===-1)throw Error('Bulk undo expired or not authorized');
 const rec=s.bulkUndoRecords![recIdx];
 const snapshots=rec.snapshots as BulkSnapshot[];
 const storedPayload={entity:rec.entity,snapshots,spawnedTaskIds:rec.spawnedTaskIds};
 if(member){
  if(!member.canEdit)throw Error('Record access denied');
  const reqSecs=requiredSectionsForAction(s,'bulkUndo',storedPayload);
  if(!reqSecs||!reqSecs.length||!reqSecs.every(sec=>member.sections.includes(sec)))throw Error('Record access denied');
  assertRecordAccess(s,member,'bulkUndo',storedPayload);
 }
 s.bulkUndoRecords!.splice(recIdx,1);
 const afterValues=rec.afterValues||{};
 if(rec.spawnedTaskIds?.length){
  const removeSet=new Set(rec.spawnedTaskIds);
  const spSnaps=rec.spawnedTaskSnapshots||{};
  s.tasks=s.tasks.filter(t=>{
   if(!removeSet.has(t.id))return true;
   const sp=spSnaps[t.id];
   if(!sp)return true;
   return JSON.stringify(t)!==JSON.stringify(sp);
  });
 }
 for(const snap of snapshots){
  const expected=afterValues[snap.id]||{};
  if(rec.entity==='task'){
   const t=s.tasks.find(x=>x.id===snap.id);if(!t)continue;
   if(snap.owner!==undefined&&t.owner===expected.owner)t.owner=snap.owner;
   if(snap.due!==undefined&&t.due===expected.due)t.due=snap.due;
   if(snap.status!==undefined&&t.status===expected.status){
    t.status=snap.status;
    if(snap.completedAt)t.completedAt=snap.completedAt;else delete t.completedAt;
    if(snap.reopenedAt)t.reopenedAt=snap.reopenedAt;else delete t.reopenedAt;
   }
   appendTimeline(s,{targetType:'task',targetId:t.id,kind:'change',text:'Undid bulk update',actor,at:now});
  }else if(rec.entity==='contact'){
   const c=s.contacts.find(x=>x.id===snap.id);if(!c)continue;
   if(snap.owner!==undefined&&c.owner===expected.owner)c.owner=snap.owner;
   if(snap.warmth!==undefined&&c.warmth===expected.warmth)c.warmth=snap.warmth;
   appendTimeline(s,{targetType:'contact',targetId:c.id,kind:'change',text:'Undid bulk update',actor,at:now});
  }else if(rec.entity==='opportunity'){
   const o=s.opportunities.find(x=>x.id===snap.id);if(!o)continue;
   if(snap.owner!==undefined&&o.owner===expected.owner)o.owner=snap.owner;
   if(snap.nextActionDate!==undefined&&(o.nextActionDate||'')===(expected.nextActionDate||'')){if(snap.nextActionDate)o.nextActionDate=snap.nextActionDate;else delete o.nextActionDate;}
   if(snap.stage!==undefined&&o.stage===expected.stage)o.stage=snap.stage;
   appendTimeline(s,{targetType:'opportunity',targetId:o.id,kind:'change',text:'Undid bulk update',actor,at:now});
  }else if(rec.entity==='project'){
   const p=s.projects.find(x=>x.id===snap.id);if(!p)continue;
   if(snap.owner!==undefined&&p.owner===expected.owner)p.owner=snap.owner;
   if(snap.due!==undefined&&p.due===expected.due)p.due=snap.due;
   if(snap.status!==undefined&&p.status===expected.status){
    p.status=snap.status;
    if(snap.completedAt)p.completedAt=snap.completedAt;else delete p.completedAt;
   }
   appendTimeline(s,{targetType:'project',targetId:p.id,kind:'change',text:'Undid bulk update',actor,at:now});
  }
 }
 const sec=rec.entity==='contact'?'Contacts':rec.entity==='opportunity'?'CRM Pipeline':'Projects';
 return {section:sec,description:`Undid bulk update on ${snapshots.length} record${snapshots.length===1?'':'s'}`};
}

export type CsvUndoPayload={
 entity:CsvEntityKind;
 createdCompanyIds:string[];
 createdBrandIds:string[];
 createdContactIds:string[];
 createdDealIds:string[];
 mergedSnapshots:Array<{kind:'company'|'brand'|'contact'|'opportunity';snapshot:Record<string,unknown>}>;
};

export function handleCsvImportCommit(
 ctx:Stage3Ctx,
 v:{
  entity:CsvEntityKind;
  rows:Array<{action:CsvRowAction;targetId?:string;data:Record<string,string>}>;
 }
):{section:string;description:string;undoPayload:CsvUndoPayload;counts:{created:number;merged:number;skipped:number}}{
 const {s,actor,now,uid,canFinancials}=ctx;
 const undoPayload:CsvUndoPayload={
  entity:v.entity,
  createdCompanyIds:[],
  createdBrandIds:[],
  createdContactIds:[],
  createdDealIds:[],
  mergedSnapshots:[]
 };
 let created=0,merged=0,skipped=0;

 const ensureCompany=(name:string)=>{
  const existing=s.companies.find(c=>normalizeName(c.name)===normalizeName(name));
  if(existing)return existing;
  const cid=uid();
  const co={id:cid,name:name.trim(),contact:'',createdBy:actor,createdAt:now};
  s.companies.push(co);
  undoPayload.createdCompanyIds.push(cid);
  return co;
 };

 const ensureBrand=(companyId:string,name?:string)=>{
  if(!name?.trim())return '';
  const existing=s.brands.find(b=>b.companyId===companyId&&normalizeName(b.name)===normalizeName(name));
  if(existing)return existing.id;
  const bid=uid();
  s.brands.push({id:bid,companyId,name:name.trim(),warmth:'Unrated',createdBy:actor,createdAt:now});
  undoPayload.createdBrandIds.push(bid);
  return bid;
 };

 for(const row of v.rows){
  if(row.action==='skip'){skipped++;continue;}
  const d=row.data;
  if(v.entity==='companies'){
   if(row.action==='merge'&&row.targetId){
    const target=s.companies.find(c=>c.id===row.targetId);
    if(!target){skipped++;continue;}
    undoPayload.mergedSnapshots.push({kind:'company',snapshot:JSON.parse(JSON.stringify(target))});
    mergeIncomingIntoCompany(s,target,{name:d.name,contact:d.contact},actor,now);
    appendTimeline(s,{targetType:'company',targetId:target.id,kind:'change',text:'imported from CSV (merged)',actor,at:now});
    merged++;
   }else{
    const cid=uid();
    s.companies.push({id:cid,name:d.name.trim(),contact:(d.contact||'').trim(),createdBy:actor,createdAt:now});
    undoPayload.createdCompanyIds.push(cid);
    appendTimeline(s,{targetType:'company',targetId:cid,kind:'change',text:'imported from CSV',actor,at:now});
    created++;
   }
  }else if(v.entity==='brands'){
   const co=ensureCompany(d.company);
   if(row.action==='merge'&&row.targetId){
    const target=s.brands.find(b=>b.id===row.targetId);
    if(!target){skipped++;continue;}
    undoPayload.mergedSnapshots.push({kind:'brand',snapshot:JSON.parse(JSON.stringify(target))});
    if(d.warmth&&['Unrated','Cold','Warm','Hot'].includes(d.warmth))target.warmth=d.warmth;
    target.updatedBy=actor;target.updatedAt=now;
    merged++;
   }else{
    const bid=uid();
    const warmth=['Unrated','Cold','Warm','Hot'].includes(d.warmth||'')?d.warmth:'Unrated';
    s.brands.push({id:bid,companyId:co.id,name:d.name.trim(),warmth,createdBy:actor,createdAt:now});
    undoPayload.createdBrandIds.push(bid);
    created++;
   }
  }else if(v.entity==='contacts'){
   const owner=(d.owner||'').trim()||actor;
   if(row.action==='merge'&&row.targetId){
    const target=s.contacts.find(c=>c.id===row.targetId);
    if(!target){skipped++;continue;}
    undoPayload.mergedSnapshots.push({kind:'contact',snapshot:JSON.parse(JSON.stringify(target))});
    mergeIncomingIntoContact(s,target,{name:d.name,title:d.title,email:d.email,phone:d.phone,owner,warmth:d.warmth},actor,now);
    appendTimeline(s,{targetType:'contact',targetId:target.id,kind:'change',text:'imported from CSV (merged)',actor,at:now});
    merged++;
   }else{
    const co=ensureCompany(d.company);
    const brandId=ensureBrand(co.id,d.brand);
    const cid=uid();
    const warmth=['Unrated','Cold','Warm','Hot'].includes(d.warmth||'')?d.warmth:'Unrated';
    s.contacts.push({
     id:cid,
     companyId:co.id,
     brandId,
     name:d.name.trim(),
     title:(d.title||'').trim(),
     email:(d.email||'').trim(),
     phone:(d.phone||'').trim(),
     warmth,
     owner,
     hat:'Account management',
     createdBy:actor,
     createdAt:now
    });
    undoPayload.createdContactIds.push(cid);
    appendTimeline(s,{targetType:'contact',targetId:cid,kind:'change',text:'imported from CSV',actor,at:now});
    created++;
   }
  }else if(v.entity==='deals'){
   const owner=(d.owner||'').trim()||actor;
   const parsedVal=canFinancials?Math.max(0,Number(String(d.value||'0').replace(/[,₱\s]/g,''))||0):0;
   const stage=(pipelineStages as readonly string[]).includes(d.stage||'')?d.stage:'New leads';
   if(row.action==='merge'&&row.targetId){
    const target=s.opportunities.find(o=>o.id===row.targetId);
    if(!target){skipped++;continue;}
    undoPayload.mergedSnapshots.push({kind:'opportunity',snapshot:JSON.parse(JSON.stringify(target))});
    mergeIncomingIntoDeal(s,target,{name:d.name,owner,value:parsedVal,nextAction:d.nextAction,nextActionDate:d.nextActionDate},actor,now);
    appendTimeline(s,{targetType:'opportunity',targetId:target.id,kind:'change',text:'imported from CSV (merged)',actor,at:now});
    merged++;
   }else{
    const co=ensureCompany(d.company);
    const brandId=ensureBrand(co.id,d.brand);
    const oid=uid();
    s.opportunities.push({
     id:oid,
     companyId:co.id,
     brandId,
     name:d.name.trim(),
     owner,
     hat:'Sales',
     value:parsedVal,
     stage,
     nextAction:(d.nextAction||'').trim(),
     ...(d.nextActionDate&&/^\d{4}-\d{2}-\d{2}$/.test(d.nextActionDate)?{nextActionDate:d.nextActionDate}:{}),
     stageHistory:[{from:'',to:stage,at:now,by:actor}],
     createdBy:actor,
     createdAt:now
    });
    undoPayload.createdDealIds.push(oid);
    appendTimeline(s,{targetType:'opportunity',targetId:oid,kind:'change',text:'imported from CSV',actor,at:now});
    created++;
   }
  }
 }

 const sec=v.entity==='contacts'?'Contacts':v.entity==='deals'?'CRM Pipeline':'Companies & brands';
 return {
  section:sec,
  description:`CSV import (${v.entity}): ${created} created, ${merged} merged, ${skipped} skipped`,
  undoPayload,
  counts:{created,merged,skipped}
 };
}

export function handleCsvImportUndo(
 ctx:Stage3Ctx,
 v:CsvUndoPayload
):{section:string;description:string}{
 const {s}=ctx;
 const delDeals=new Set(v.createdDealIds||[]);
 const delContacts=new Set(v.createdContactIds||[]);
 const delBrands=new Set(v.createdBrandIds||[]);
 const delCompanies=new Set(v.createdCompanyIds||[]);
 if(delDeals.size)s.opportunities=s.opportunities.filter(o=>!delDeals.has(o.id));
 if(delContacts.size)s.contacts=s.contacts.filter(c=>!delContacts.has(c.id));
 if(delBrands.size)s.brands=s.brands.filter(b=>!delBrands.has(b.id));
 if(delCompanies.size)s.companies=s.companies.filter(c=>!delCompanies.has(c.id));
 s.timelineEntries=(s.timelineEntries||[]).filter(e=>!((e.targetType==='contact'&&delContacts.has(e.targetId))||(e.targetType==='opportunity'&&delDeals.has(e.targetId))||(e.targetType==='company'&&delCompanies.has(e.targetId))));
 for(const item of v.mergedSnapshots||[]){
  const snap=item.snapshot as {id:string};
  if(item.kind==='company'){
   const idx=s.companies.findIndex(c=>c.id===snap.id);
   if(idx>=0)s.companies[idx]=snap as State['companies'][number];
  }else if(item.kind==='brand'){
   const idx=s.brands.findIndex(b=>b.id===snap.id);
   if(idx>=0)s.brands[idx]=snap as State['brands'][number];
  }else if(item.kind==='contact'){
   const idx=s.contacts.findIndex(c=>c.id===snap.id);
   if(idx>=0)s.contacts[idx]=snap as State['contacts'][number];
  }else if(item.kind==='opportunity'){
   const idx=s.opportunities.findIndex(o=>o.id===snap.id);
   if(idx>=0)s.opportunities[idx]=snap as State['opportunities'][number];
  }
 }
 const sec=v.entity==='contacts'?'Contacts':v.entity==='deals'?'CRM Pipeline':'Companies & brands';
 return {section:sec,description:`Undid CSV import (${v.entity})`};
}

export function handleMergeRecord(
 ctx:Stage3Ctx,
 v:{
  kind:DuplicateKind;
  targetId:string;
  sourceId?:string;
  incoming?:Record<string,unknown>;
 }
):{section:string;description:string}{
 const {s,actor,now,canFinancials}=ctx;
 if(v.sourceId){
  const res=mergeExistingRecords(s,v.kind,v.sourceId,v.targetId,actor,now);
  const sec=v.kind==='contact'?'Contacts':v.kind==='opportunity'?'CRM Pipeline':'Companies & brands';
  return {section:sec,description:res.description};
 }
 const incoming=v.incoming||{};
 if(v.kind==='company'){
  const target=s.companies.find(c=>c.id===v.targetId);
  if(!target)throw Error('Company not found');
  mergeIncomingIntoCompany(s,target,{name:String(incoming.name||''),contact:String(incoming.contact||'')},actor,now);
  return {section:'Companies & brands',description:`Merged duplicate info into company ${target.name}`};
 }
 if(v.kind==='contact'){
  const target=s.contacts.find(c=>c.id===v.targetId);
  if(!target)throw Error('Contact not found');
  mergeIncomingIntoContact(s,target,{
   name:String(incoming.name||''),
   title:String(incoming.title||''),
   email:String(incoming.email||''),
   phone:String(incoming.phone||''),
   brandId:String(incoming.brandId||''),
   typeId:String(incoming.typeId||''),
   owner:String(incoming.owner||''),
   warmth:String(incoming.warmth||'')
  },actor,now);
  return {section:'Contacts',description:`Merged duplicate info into contact ${target.name}`};
 }
 const target=s.opportunities.find(o=>o.id===v.targetId);
 if(!target)throw Error('Opportunity not found');
 mergeIncomingIntoDeal(s,target,{
  name:String(incoming.name||''),
  owner:String(incoming.owner||''),
  value:canFinancials?Number(incoming.value||0):0,
  nextAction:String(incoming.nextAction||''),
  nextActionDate:String(incoming.nextActionDate||''),
  referredBy:String(incoming.referredBy||''),
  deliveryScope:String(incoming.deliveryScope||''),
  brandId:String(incoming.brandId||'')
 },actor,now);
 return {section:'CRM Pipeline',description:`Merged duplicate info into deal ${target.name}`};
}
