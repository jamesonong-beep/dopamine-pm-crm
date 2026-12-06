import {day,type State} from './model';
import {emitNotification,type AssignmentMeta} from './notifications';
import {parseQuickNoteLines,type QuickNoteCreatedItem,type QuickNoteLink} from './quick-note';
import {appendTimeline,extractMentions,sectionForTimelineTarget,type TimelineTargetType} from './timeline';
import {mergeWorkflowRules,type WorkflowRules} from './workflow-rules';

type ActionCtx={
 s:State;
 actor:string;
 actorId:string;
 now:string;
 today:string;
 uid:()=>string;
};

export function handleTimelineComment(
 ctx:ActionCtx,
 v:{targetType:TimelineTargetType;targetId:string;text:string}
):{description:string;section:string}{
 const {s,actor,now}=ctx;
 const mentions=extractMentions(v.text,s.people);
 const section=sectionForTimelineTarget(v.targetType);
 appendTimeline(s,{
  targetType:v.targetType,
  targetId:v.targetId,
  kind:'comment',
  text:v.text,
  actor,
  at:now,
  mentions
 });
 const targetMeta=resolveTargetMeta(s,v.targetType,v.targetId);
 for(const recipient of mentions){
  emitNotification(s,{
   eventType:'mention',
   recipient,
   actor,
   title:`${actor} mentioned you on ${targetMeta.title}`,
   body:v.text.slice(0,160),
   targetType:v.targetType,
   targetId:v.targetId,
   section,
   projectId:targetMeta.projectId,
   opportunityId:targetMeta.opportunityId,
   createdAt:now
  });
 }
 return {description:`Commented on ${targetMeta.title}`,section};
}

export function resolvePersonIdByName(s:State,name?:string):string|undefined{
 const clean=(name||'').trim().toLowerCase();
 if(!clean)return undefined;
 const matches=s.people.filter(p=>p.name.trim().toLowerCase()===clean);
 return matches.length===1?matches[0].id:undefined;
}

export function handleAssignmentRespond(
 ctx:ActionCtx&{isOwner?:boolean;actorPersonId?:string},
 v:{targetType:'opportunity'|'task'|'waiting'|'approval'|'touchpoint';targetId:string;decision:'accept'|'decline'|'reassign';reason:string;newOwner?:string}
):{description:string;section:string}{
 const {s,actor,now,isOwner,actorPersonId}=ctx;
 const rec=findAssignableRecord(s,v.targetType,v.targetId);
 if(!rec)throw Error('Record not found');
 const matchingOwners=rec.owner?s.people.filter(p=>p.name.trim().toLowerCase()===rec.owner.trim().toLowerCase()):[];
 const resolvedOwnerId=rec.ownerId||(matchingOwners.length===1?matchingOwners[0].id:undefined);
 const isAssigneeById=Boolean(actorPersonId&&resolvedOwnerId&&actorPersonId===resolvedOwnerId);
 const isUniqueNameMatch=Boolean(!actorPersonId&&!resolvedOwnerId&&matchingOwners.length<=1&&rec.owner&&rec.owner.trim().toLowerCase()===actor.trim().toLowerCase());
 if(!isAssigneeById&&!isUniqueNameMatch&&!isOwner){
  throw Error('Only the current assignee can respond to this assignment');
 }
 if((v.decision==='accept'||v.decision==='decline')&&rec.assignment?.status!=='pending'){
  throw Error('Only a pending assignment can be accepted or declined');
 }
 const section=v.targetType==='touchpoint'?'Touchpoints':sectionForTimelineTarget(v.targetType);
 const targetMeta=resolveTargetMeta(s,v.targetType==='touchpoint'?'opportunity':v.targetType,v.targetId,v.targetType==='touchpoint'?rec.title:undefined);
 const prevAssignedBy=rec.assignment?.assignedBy||rec.createdBy||'';

 if(v.decision==='accept'){
  rec.setAssignment({
   assignedBy:prevAssignedBy||actor,
   assignedAt:rec.assignment?.assignedAt||now,
   status:'accepted',
   reason:v.reason||'',
   decidedAt:now
  });
  if(v.targetType!=='touchpoint'){
   appendTimeline(s,{targetType:v.targetType,targetId:v.targetId,kind:'assignment',text:`${actor} accepted assignment${v.reason?`: ${v.reason}`:''}`,actor,at:now});
  }
  if(prevAssignedBy&&prevAssignedBy!==actor){
   emitNotification(s,{
    eventType:'assignment',
    recipient:prevAssignedBy,
    actor,
    title:`${actor} accepted: ${rec.title}`,
    body:v.reason||undefined,
    targetType:v.targetType,
    targetId:v.targetId,
    section,
    projectId:rec.projectId,
    opportunityId:rec.opportunityId,
    createdAt:now
   });
  }
  return {description:`Accepted assignment: ${rec.title}`,section};
 }

 if(v.decision==='decline'){
  if(!v.reason.trim())throw Error('Provide a reason when declining an assignment');
  rec.setAssignment({
   assignedBy:prevAssignedBy||actor,
   assignedAt:rec.assignment?.assignedAt||now,
   status:'declined',
   reason:v.reason.trim(),
   decidedAt:now
  });
  if(v.targetType!=='touchpoint'){
   appendTimeline(s,{targetType:v.targetType,targetId:v.targetId,kind:'assignment',text:`${actor} declined assignment: ${v.reason.trim()}`,actor,at:now});
  }
  if(prevAssignedBy){
   emitNotification(s,{
    eventType:'assignment',
    recipient:prevAssignedBy,
    actor,
    title:`${actor} declined: ${rec.title}`,
    body:v.reason.trim(),
    targetType:v.targetType,
    targetId:v.targetId,
    section,
    projectId:rec.projectId,
    opportunityId:rec.opportunityId,
    createdAt:now
   });
  }
  return {description:`Declined assignment (${rec.title}): ${v.reason.trim()}`,section};
 }

 // reassign
 const nextOwner=(v.newOwner||'').trim();
 if(!nextOwner)throw Error('Select a new owner to reassign to');
 if(!s.people.some(p=>p.name===nextOwner))throw Error('Select a valid owner from People');
 if(!v.reason.trim())throw Error('Provide a reason when reassigning');
 const prevOwner=rec.owner;
 rec.setOwner(nextOwner,resolvePersonIdByName(s,nextOwner));
 rec.setAssignment({
  assignedBy:actor,
  assignedAt:now,
  status:'pending',
  reason:v.reason.trim(),
  decidedAt:now
 });
 if(v.targetType!=='touchpoint'){
  appendTimeline(s,{targetType:v.targetType,targetId:v.targetId,kind:'assignment',field:'owner',from:prevOwner,to:nextOwner,text:`${actor} reassigned from ${prevOwner||'Unowned'} to ${nextOwner}: ${v.reason.trim()}`,actor,at:now});
 }
 emitNotification(s,{
  eventType:'assignment',
  recipient:nextOwner,
  actor,
  assignedBy:actor,
  title:`Assigned by ${actor}: ${rec.title}`,
  body:v.reason.trim(),
  targetType:v.targetType,
  targetId:v.targetId,
  section,
  projectId:rec.projectId,
  opportunityId:rec.opportunityId,
  createdAt:now
 });
 void targetMeta;
 return {description:`Reassigned ${rec.title} to ${nextOwner}: ${v.reason.trim()}`,section};
}

export function handleQuickNoteSave(
 ctx:ActionCtx&{writer?:string;writerId?:string},
 v:{id?:string;clientId?:string;text:string;link?:QuickNoteLink;createItems?:boolean}
):{createdId:string;description:string;createdItems:QuickNoteCreatedItem[]}{
 const {s,actor,now,today,uid}=ctx;
 const writer=(ctx.writer||actor).trim()||actor;
 const writerId=ctx.writerId;
 s.quickNotes ||= [];
 if(v.clientId){
  const existingByClient=s.quickNotes.find(n=>n.clientId===v.clientId);
  if(existingByClient){
   return {createdId:existingByClient.id,description:'',createdItems:existingByClient.createdItems||[]};
  }
 }
 let note=v.id?s.quickNotes.find(n=>n.id===v.id):undefined;
 if(v.id&&!note)throw Error('Quick Note not found');
 if(v.link)validateQuickNoteLink(s,v.link);

 if(note){
  note.text=v.text;
  if(writerId&&!note.writerId)note.writerId=writerId;
  if(v.link){note.link=v.link;note.linkedAt ||= now;}
  note.updatedBy=actor;
  note.updatedAt=now;
 }else{
  note={
   id:uid(),
   ...(v.clientId?{clientId:v.clientId}:{}),
   text:v.text,
   writer,
   ...(writerId?{writerId}:{}),
   ...(v.link?{link:v.link,linkedAt:now}:{}),
   createdItems:[],
   createdBy:actor,
   createdAt:now,
   updatedBy:actor,
   updatedAt:now
  };
  s.quickNotes.unshift(note);
  if(s.quickNotes.length>500)s.quickNotes=s.quickNotes.slice(0,500);
 }

 const createdItems:QuickNoteCreatedItem[]=[];
 if(v.createItems&&!(note.createdItems&&note.createdItems.length>0)){
  const parsed=parseQuickNoteLines(v.text,s.people,writer,today);
  const todoStatus=s.taskStatuses.find(x=>x.category==='todo')?.name||'To do';
  const linkedProject=note.link?.type==='project'?s.projects.find(p=>p.id===note.link!.id):undefined;
  const linkedDeal=note.link?.type==='opportunity'?s.opportunities.find(o=>o.id===note.link!.id):undefined;
  const linkedContact=note.link?.type==='contact'?s.contacts.find(c=>c.id===note.link!.id):undefined;
  const companyId=linkedProject?.companyId||linkedDeal?.companyId||linkedContact?.companyId||'';

  for(const line of parsed){
   if(line.tag==='todo'){
    const tid=uid();
    const links=linkedProject?[{type:'project' as const,id:linkedProject.id}]:linkedContact?[{type:'contact' as const,id:linkedContact.id}]:[];
    const assigned=line.owner!==actor?{assignedBy:actor,assignedAt:now,status:'pending' as const}:undefined;
    s.tasks.push({
     id:tid,
     projectId:linkedProject?.id||'',
     name:line.title,
     owner:line.owner,
     hat:'General',
     supplierId:'',
     due:line.date||today,
     originalDue:line.date||today,
     status:todoStatus,
     dependsOn:'',
     ...(links.length?{links}:{}),
     ...(assigned?{assignment:assigned}:{}),
     ...(line.defaultedOwner?{defaultedOwner:true}:{}),
     createdBy:actor,
     createdAt:now,
     updatedBy:actor,
     updatedAt:now
    });
    appendTimeline(s,{targetType:'task',targetId:tid,kind:'assignment',text:`Created from Quick Note by ${actor}${line.defaultedOwner?' (owner defaulted to writer)':''}`,actor,at:now,sourceNoteId:note.id});
    if(line.owner!==actor){
     emitNotification(s,{
      eventType:'assignment',
      recipient:line.owner,
      actor,
      assignedBy:actor,
      title:`Assigned by ${actor}: ${line.title}`,
      body:`Due ${line.date||today} · from Quick Note`,
      targetType:'task',
      targetId:tid,
      section:linkedProject?'Projects':'My Day',
      projectId:linkedProject?.id,
      createdAt:now
     });
    }
    createdItems.push({kind:'task',id:tid,label:line.title,owner:line.owner,defaultedOwner:line.defaultedOwner});
   }else if(line.tag==='sched'){
    const mid=uid();
    s.meetings ||= [];
    const startTime=line.time||'09:00';
    const [sh,sm]=startTime.split(':').map(Number);
    const endHour=String((sh+1)%24).padStart(2,'0');
    const endTime=`${endHour}:${String(sm||0).padStart(2,'0')}`;
    s.meetings.unshift({
     id:mid,
     title:line.title,
     date:line.date||today,
     startTime,
     endTime,
     owner:line.owner,
     attendees:[...new Set([actor,line.owner,...line.mentions])].filter(Boolean),
     agenda:`Created from Quick Note by ${actor}`,
     status:'Scheduled',
     ...(linkedProject?{projectId:linkedProject.id,companyId:linkedProject.companyId}:{}),
     ...(linkedDeal?{opportunityId:linkedDeal.id,companyId:linkedDeal.companyId}:{}),
     createdBy:actor,
     createdAt:now
    });
    createdItems.push({kind:'meeting',id:mid,label:line.title,owner:line.owner,defaultedOwner:line.defaultedOwner});
   }else if(line.tag==='decision'){
    const eid=uid();
    const targetType:TimelineTargetType=linkedProject?'project':linkedDeal?'opportunity':linkedContact?'contact':'project';
    const targetId=linkedProject?.id||linkedDeal?.id||linkedContact?.id||s.projects[0]?.id||'';
    if(targetId){
     appendTimeline(s,{id:eid,targetType,targetId,kind:'decision',text:line.title,actor,at:now,mentions:line.mentions,sourceNoteId:note.id});
     for(const m of line.mentions){
      emitNotification(s,{
       eventType:'mention',
       recipient:m,
       actor,
       title:`Decision logged by ${actor}: ${line.title.slice(0,80)}`,
       targetType,
       targetId,
       section:sectionForTimelineTarget(targetType),
       projectId:linkedProject?.id,
       opportunityId:linkedDeal?.id,
       createdAt:now
      });
     }
    }
    createdItems.push({kind:'decision',id:eid,label:line.title,owner:actor});
   }else if(line.tag==='wait'){
    if(linkedProject){
     const wid=uid();
     const assigned=line.owner!==actor?{assignedBy:actor,assignedAt:now,status:'pending' as const}:undefined;
     s.waiting.push({
      id:wid,
      projectId:linkedProject.id,
      taskId:'',
      name:line.title,
      party:'Client',
      person:line.mentions[0]||line.owner,
      owner:line.owner,
      hat:'Project lead',
      requested:today,
      due:line.date||today,
      followup:line.date||today,
      impact:'Logged from Quick Note',
      resolved:false,
      resolution:'',
      ...(assigned?{assignment:assigned}:{}),
      createdBy:actor,
      createdAt:now,
      updatedBy:actor,
      updatedAt:now
     });
     appendTimeline(s,{targetType:'waiting',targetId:wid,kind:'change',text:`Waiting item logged from Quick Note by ${actor}`,actor,at:now,sourceNoteId:note.id});
     if(line.owner!==actor){
      emitNotification(s,{eventType:'blocker',recipient:line.owner,actor,assignedBy:actor,title:`Waiting item assigned by ${actor}: ${line.title}`,targetType:'waiting',targetId:wid,section:'Waiting on',projectId:linkedProject.id,createdAt:now});
     }
     createdItems.push({kind:'waiting',id:wid,label:line.title,owner:line.owner,defaultedOwner:line.defaultedOwner});
    }else if(companyId){
     const tpid=uid();
     const assigned=line.owner!==actor?{assignedBy:actor,assignedAt:now,status:'pending' as const}:undefined;
     s.touchpoints.push({
      id:tpid,
      companyId,
      contactId:linkedContact?.id||'',
      opportunityId:linkedDeal?.id||'',
      projectId:'',
      channel:'Meeting',
      summary:line.title,
      owner:line.owner,
      hat:'Sales',
      nextAction:line.title,
      followup:line.date||today,
      done:false,
      ...(assigned?{assignment:assigned}:{}),
      createdBy:actor,
      createdAt:now,
      updatedBy:actor,
      updatedAt:now
     });
     if(line.owner!==actor){
      emitNotification(s,{eventType:'assignment',recipient:line.owner,actor,assignedBy:actor,title:`Follow-up assigned by ${actor}: ${line.title}`,targetType:'touchpoint',targetId:tpid,section:'Touchpoints',opportunityId:linkedDeal?.id,createdAt:now});
     }
     createdItems.push({kind:'touchpoint',id:tpid,label:line.title,owner:line.owner,defaultedOwner:line.defaultedOwner});
    }else{
     const tid=uid();
     s.tasks.push({
      id:tid,
      projectId:'',
      name:`Waiting on: ${line.title}`,
      owner:line.owner,
      hat:'General',
      supplierId:'',
      due:line.date||today,
      originalDue:line.date||today,
      status:todoStatus,
      dependsOn:'',
      ...(line.defaultedOwner?{defaultedOwner:true}:{}),
      createdBy:actor,
      createdAt:now,
      updatedBy:actor,
      updatedAt:now
     });
     createdItems.push({kind:'task',id:tid,label:`Waiting on: ${line.title}`,owner:line.owner,defaultedOwner:line.defaultedOwner});
    }
   }
  }
  if(createdItems.length){
   note.createdItems=[...(note.createdItems||[]),...createdItems];
  }
 }

 // Also notify @mentions in the note body
 const mentions=extractMentions(v.text,s.people);
 for(const recipient of mentions){
  emitNotification(s,{
   eventType:'mention',
   recipient,
   actor,
   title:`${actor} mentioned you in a Quick Note`,
   body:v.text.slice(0,140),
   targetType:note.link&&note.link.type!=='meeting'?note.link.type:'quickNote',
   targetId:note.link&&note.link.type!=='meeting'?note.link.id:note.id,
   section:note.link?.type==='opportunity'?'CRM Pipeline':note.link?.type==='project'?'Projects':note.link?.type==='contact'?'Contacts':'My Day',
   projectId:note.link?.type==='project'?note.link.id:undefined,
   opportunityId:note.link?.type==='opportunity'?note.link.id:undefined,
   createdAt:now
  });
 }

 return {
  createdId:note.id,
  createdItems,
  description:createdItems.length?`Saved Quick Note and created ${createdItems.length} item${createdItems.length===1?'':'s'}`:'Saved Quick Note'
 };
}

export function handleQuickNoteLink(ctx:ActionCtx, v:{id:string;link:QuickNoteLink}):{description:string}{
 const {s,actor,now}=ctx;
 const note=(s.quickNotes||[]).find(n=>n.id===v.id);
 if(!note)throw Error('Quick Note not found');
 validateQuickNoteLink(s,v.link);
 note.link=v.link;
 note.linkedAt=now;
 note.updatedBy=actor;
 note.updatedAt=now;
 if(v.link.type!=='meeting'){
  appendTimeline(s,{targetType:v.link.type,targetId:v.link.id,kind:'note',text:note.text,actor,at:now,sourceNoteId:note.id});
 }
 return {description:`Linked Quick Note to ${v.link.type}`};
}

export function handleQuickNoteUndo(ctx:ActionCtx, v:{id:string}):{description:string}{
 const {s}=ctx;
 const note=(s.quickNotes||[]).find(n=>n.id===v.id);
 if(!note)return {description:'Quick Note batch already undone'};
 const items=note.createdItems||[];
 const taskIds=new Set(items.filter(i=>i.kind==='task').map(i=>i.id));
 const meetingIds=new Set(items.filter(i=>i.kind==='meeting').map(i=>i.id));
 const decisionIds=new Set(items.filter(i=>i.kind==='decision').map(i=>i.id));
 const waitingIds=new Set(items.filter(i=>i.kind==='waiting').map(i=>i.id));
 const touchIds=new Set(items.filter(i=>i.kind==='touchpoint').map(i=>i.id));
 s.tasks=s.tasks.filter(t=>!taskIds.has(t.id));
 s.meetings=(s.meetings||[]).filter(m=>!meetingIds.has(m.id));
 s.timelineEntries=(s.timelineEntries||[]).filter(e=>!decisionIds.has(e.id)&&e.sourceNoteId!==note.id);
 s.waiting=s.waiting.filter(w=>!waitingIds.has(w.id));
 s.touchpoints=s.touchpoints.filter(t=>!touchIds.has(t.id));
 s.notifications=(s.notifications||[]).filter(n=>!(n.targetType==='quickNote'&&n.targetId===note.id)&&!taskIds.has(n.targetId)&&!waitingIds.has(n.targetId)&&!touchIds.has(n.targetId));
 s.quickNotes=(s.quickNotes||[]).filter(n=>n.id!==note.id);
 return {description:`Undid Quick Note batch (${items.length} item${items.length===1?'':'s'} removed)`};
}

export function handleWorkflowRulesSave(ctx:ActionCtx, v:Partial<WorkflowRules>):{description:string}{
 ctx.s.workflowRules=mergeWorkflowRules({...ctx.s.workflowRules,...v});
 return {description:'Updated workflow & escalation rules'};
}

function validateQuickNoteLink(s:State, link:QuickNoteLink){
 if(link.type==='opportunity'&&!s.opportunities.some(o=>o.id===link.id))throw Error('Linked deal not found');
 if(link.type==='project'&&!s.projects.some(p=>p.id===link.id))throw Error('Linked project not found');
 if(link.type==='contact'&&!s.contacts.some(c=>c.id===link.id))throw Error('Linked contact not found');
 if(link.type==='meeting'&&!(s.meetings||[]).some(m=>m.id===link.id))throw Error('Linked meeting not found');
}

function resolveTargetMeta(s:State, targetType:TimelineTargetType, targetId:string, fallbackTitle?:string){
 if(targetType==='opportunity'){
  const o=s.opportunities.find(x=>x.id===targetId);
  return {title:o?.name||fallbackTitle||'Deal',opportunityId:o?.id,projectId:undefined};
 }
 if(targetType==='project'){
  const p=s.projects.find(x=>x.id===targetId);
  return {title:p?.name||fallbackTitle||'Project',projectId:p?.id,opportunityId:p?.opportunityId};
 }
 if(targetType==='task'){
  const t=s.tasks.find(x=>x.id===targetId);
  return {title:t?.name||fallbackTitle||'Task',projectId:t?.projectId||undefined,opportunityId:undefined};
 }
 if(targetType==='waiting'){
  const w=s.waiting.find(x=>x.id===targetId);
  return {title:w?.name||fallbackTitle||'Waiting item',projectId:w?.projectId,opportunityId:undefined};
 }
 if(targetType==='approval'){
  const a=s.approvals.find(x=>x.id===targetId);
  return {title:a?.name||fallbackTitle||'Approval',projectId:a?.projectId,opportunityId:undefined};
 }
 const c=s.contacts.find(x=>x.id===targetId);
 return {title:c?.name||fallbackTitle||'Contact',projectId:undefined,opportunityId:undefined};
}

function findAssignableRecord(s:State, targetType:'opportunity'|'task'|'waiting'|'approval'|'touchpoint', targetId:string){
 if(targetType==='opportunity'){
  const o=s.opportunities.find(x=>x.id===targetId);
  if(!o)return null;
  return {title:o.name,owner:o.owner,ownerId:o.ownerId,createdBy:o.createdBy,assignment:o.assignment,projectId:undefined,opportunityId:o.id,setOwner:(n:string,oid?:string)=>{o.owner=n;if(oid)o.ownerId=oid;else delete o.ownerId;},setAssignment:(a:AssignmentMeta)=>{o.assignment=a}};
 }
 if(targetType==='task'){
  const t=s.tasks.find(x=>x.id===targetId);
  if(!t)return null;
  return {title:t.name,owner:t.owner,ownerId:t.ownerId,createdBy:t.createdBy,assignment:t.assignment,projectId:t.projectId||undefined,opportunityId:undefined,setOwner:(n:string,oid?:string)=>{t.owner=n;if(oid)t.ownerId=oid;else delete t.ownerId;delete t.defaultedOwner},setAssignment:(a:AssignmentMeta)=>{t.assignment=a}};
 }
 if(targetType==='waiting'){
  const w=s.waiting.find(x=>x.id===targetId);
  if(!w)return null;
  return {title:w.name,owner:w.owner,ownerId:undefined as string|undefined,createdBy:w.createdBy,assignment:w.assignment,projectId:w.projectId,opportunityId:undefined,setOwner:(n:string)=>{w.owner=n},setAssignment:(a:AssignmentMeta)=>{w.assignment=a}};
 }
 if(targetType==='approval'){
  const a=s.approvals.find(x=>x.id===targetId);
  if(!a)return null;
  return {title:a.name,owner:a.owner||a.reviewer,ownerId:undefined as string|undefined,createdBy:a.createdBy,assignment:a.assignment,projectId:a.projectId,opportunityId:undefined,setOwner:(n:string)=>{a.owner=n},setAssignment:(meta:AssignmentMeta)=>{a.assignment=meta}};
 }
 const tp=s.touchpoints.find(x=>x.id===targetId);
 if(!tp)return null;
 return {title:tp.nextAction||tp.summary,owner:tp.owner,ownerId:tp.ownerId,createdBy:tp.createdBy,assignment:tp.assignment,projectId:tp.projectId||undefined,opportunityId:tp.opportunityId||undefined,setOwner:(n:string,oid?:string)=>{tp.owner=n;if(oid)tp.ownerId=oid;else delete tp.ownerId;},setAssignment:(a:AssignmentMeta)=>{tp.assignment=a}};
}
