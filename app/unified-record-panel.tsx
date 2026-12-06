'use client';
import {useEffect,useMemo,useState} from 'react';
import {ArrowLeft,ExternalLink,FileText,Link2,X,Check,Clock3,Edit3} from 'lucide-react';
import type {State} from '../lib/model';
import {category} from '../lib/model';
import type {UrlRecordRef} from '../lib/url-state';
import type {TimelineTargetType} from '../lib/timeline';
import RecordTimeline from './record-timeline';

type PanelTab='details'|'links'|'timeline'|'files';

type Props={
 state:State;
 record:UrlRecordRef|null;
 variant:'inline'|'overlay';
 currentPerson:string;
 today:string;
 editable:boolean;
 busy:boolean;
 onClose:()=>void;
 onQuickAction:(action:'done'|'approve'|'changes'|'acceptHandoff'|'snooze3d'|'edit'|'openFull', record:UrlRecordRef)=>void|Promise<void>;
 onAddComment:(targetType:TimelineTargetType, targetId:string, text:string)=>void|Promise<void>;
 onRespondAssignment:(targetType:'opportunity'|'task'|'waiting'|'approval'|'touchpoint', targetId:string, decision:'accept'|'decline'|'reassign', reason:string, newOwner?:string)=>void|Promise<void>;
 onSelectRecord:(next:UrlRecordRef)=>void;
 onOpenAccountThread?:(companyId:string)=>void;
};

const fmtDate=(s?:string)=>s?new Date(`${s.slice(0,10)}T00:00:00`).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}):'—';

export default function UnifiedRecordPanel({
 state,
 record,
 variant,
 currentPerson,
 today,
 editable,
 busy,
 onClose,
 onQuickAction,
 onAddComment,
 onRespondAssignment,
 onSelectRecord,
 onOpenAccountThread
}:Props){
 const [tab,setTab]=useState<PanelTab>('details');

 useEffect(()=>{
  setTab('details');
 },[record?.type,record?.id]);

 useEffect(()=>{
  if(!record)return;
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){
    e.preventDefault();
    onClose();
   }
  };
  window.addEventListener('keydown',onKey);
  return ()=>window.removeEventListener('keydown',onKey);
 },[record,onClose]);

 const resolved=useMemo(()=>{
  if(!record)return null;
  const t=record.type;
  if(t==='task'){
   const item=state.tasks.find(x=>x.id===record.id);
   if(!item)return null;
   const proj=item.projectId?state.projects.find(p=>p.id===item.projectId):undefined;
   const blockers=[
    ...state.waiting.filter(w=>w.taskId===item.id&&!w.resolved).map(w=>({label:w.name,who:w.person,type:'waiting' as const,id:w.id})),
    ...state.approvals.filter(a=>a.taskId===item.id&&a.status!=='Approved').map(a=>({label:`${a.name} v${a.version}`,who:a.reviewer,type:'approval' as const,id:a.id}))
   ];
   return {
    title:item.name,
    subtitle:`Task · ${proj?proj.name:'Standalone My Day'} · owner ${item.owner||'Unassigned'}`,
    status:item.status,
    due:item.due,
    owner:item.owner,
    projectId:item.projectId||undefined,
    opportunityId:proj?.opportunityId,
    companyId:proj?.companyId,
    timelineType:'task' as TimelineTargetType,
    assignType:'task' as const,
    assignment:item.assignment,
    blockers,
    detailRows:[
     ['Status',item.status],
     ['Owner',item.owner||'Unassigned'],
     ['Due date',fmtDate(item.due)],
     ['Work role',item.hat||'General'],
     ...(proj?[['Project',proj.name]]:[])
    ],
    primaryAction:category(state,item.status)!=='done'&&!blockers.length?{key:'done' as const,label:'Mark done'}:null,
    secondaryAction:{key:'snooze3d' as const,label:'+3d'}
   };
  }
  if(t==='deal'||t==='opportunity'){
   const item=state.opportunities.find(x=>x.id===record.id);
   if(!item)return null;
   const company=state.companies.find(c=>c.id===item.companyId);
   const linkedProjects=state.projects.filter(p=>p.opportunityId===item.id);
   return {
    title:item.name,
    subtitle:`Deal · ${company?.name||''} · ${item.stage}`,
    status:item.stage,
    due:item.nextActionDate||item.retargetDate||'',
    owner:item.owner,
    projectId:linkedProjects[0]?.id,
    opportunityId:item.id,
    companyId:item.companyId,
    timelineType:'opportunity' as TimelineTargetType,
    assignType:'opportunity' as const,
    assignment:item.assignment,
    blockers:[],
    detailRows:[
     ['Stage',item.stage],
     ['Owner',item.owner||'Unassigned'],
     ['Next action',item.nextAction||'—'],
     ['Next action date',fmtDate(item.nextActionDate)],
     ...(item.siteCount?[['Sites',`${item.siteCount} ${item.siteCount===1?'site':'sites'}`]]:[]),
     ...(item.deliveryScope?[['Delivery scope',item.deliveryScope]]:[])
    ],
    primaryAction:null,
    secondaryAction:item.stage!=='Contract Signed'&&item.stage!=='Lost'?{key:'snooze3d' as const,label:'+3d'}:null
   };
  }
  if(t==='project'||t==='handoff'){
   const item=state.projects.find(x=>x.id===record.id);
   if(!item)return null;
   const company=state.companies.find(c=>c.id===item.companyId);
   const pendingHandoff=Boolean(item.deliveryHandoff&&!item.deliveryHandoff.acceptedAt);
   const sites=item.siteCount||(item.opportunityId?state.opportunities.find(o=>o.id===item.opportunityId)?.siteCount:undefined);
   return {
    title:item.name,
    subtitle:`Project · ${company?.name||''} · ${pendingHandoff?'Awaiting handoff acceptance':item.status}`,
    status:pendingHandoff?'Awaiting acceptance':item.status,
    due:item.due,
    owner:item.owner,
    projectId:item.id,
    opportunityId:item.opportunityId,
    companyId:item.companyId,
    timelineType:'project' as TimelineTargetType,
    assignType:null,
    assignment:undefined,
    blockers:[],
    detailRows:[
     ['Status',item.status],
     ['Owner / Lead',item.owner||'Unassigned'],
     ['Window',`${fmtDate(item.start)} – ${fmtDate(item.due)}`],
     ...(sites?[['Sites',`${sites} ${sites===1?'site':'sites'}`]]:[]),
     ...(item.deliveryHandoff?[['Handoff',item.deliveryHandoff.acceptedAt?`Accepted ${fmtDate(item.deliveryHandoff.acceptedAt)}`:'Awaiting acceptance']]:[])
    ],
    primaryAction:pendingHandoff&&item.owner===currentPerson?{key:'acceptHandoff' as const,label:'Accept handoff'}:null,
    secondaryAction:null
   };
  }
  if(t==='approval'){
   const item=state.approvals.find(x=>x.id===record.id);
   if(!item)return null;
   const proj=state.projects.find(p=>p.id===item.projectId);
   const blockedTask=item.taskId?state.tasks.find(x=>x.id===item.taskId):undefined;
   return {
    title:`${item.name} · v${item.version}`,
    subtitle:`Approval · ${proj?.name||''} · reviewer ${item.reviewer}`,
    status:item.status,
    due:item.due,
    owner:item.owner||proj?.owner||item.reviewer,
    projectId:item.projectId,
    opportunityId:proj?.opportunityId,
    companyId:proj?.companyId,
    timelineType:'approval' as TimelineTargetType,
    assignType:'approval' as const,
    assignment:item.assignment,
    blockers:blockedTask?[{label:`Blocks task: ${blockedTask.name}`,who:blockedTask.owner,type:'task' as const,id:blockedTask.id}]:[],
    detailRows:[
     ['Status',item.status],
     ['Reviewer',item.reviewer],
     ['Accountable owner',item.owner||proj?.owner||'—'],
     ['Due date',fmtDate(item.due)],
     ...(blockedTask?[['Blocked task',blockedTask.name]]:[]),
     ...(item.note?[['Note',item.note]]:[])
    ],
    primaryAction:item.status==='Pending'?{key:'approve' as const,label:'Approve'}:null,
    secondaryAction:item.status==='Pending'?{key:'changes' as const,label:'Request changes'}:null
   };
  }
  if(t==='waiting'){
   const item=state.waiting.find(x=>x.id===record.id);
   if(!item)return null;
   const proj=state.projects.find(p=>p.id===item.projectId);
   const blockedTask=item.taskId?state.tasks.find(x=>x.id===item.taskId):undefined;
   return {
    title:item.name,
    subtitle:`Waiting on ${item.person} (${item.party}) · ${proj?.name||''}`,
    status:item.resolved?'Resolved':'Open',
    due:item.due||item.followup,
    owner:item.owner,
    projectId:item.projectId,
    opportunityId:proj?.opportunityId,
    companyId:proj?.companyId,
    timelineType:'waiting' as TimelineTargetType,
    assignType:'waiting' as const,
    assignment:item.assignment,
    blockers:blockedTask?[{label:`Blocks task: ${blockedTask.name}`,who:blockedTask.owner,type:'task' as const,id:blockedTask.id}]:[],
    detailRows:[
     ['Owed by',`${item.person} (${item.party})`],
     ['Chasing owner',item.owner||'Unassigned'],
     ['Expected',fmtDate(item.due)],
     ['Next chase',fmtDate(item.followup)],
     ['Impact',item.impact||'—']
    ],
    primaryAction:null,
    secondaryAction:!item.resolved?{key:'snooze3d' as const,label:'+3d'}:null
   };
  }
  if(t==='touchpoint'){
   const item=state.touchpoints.find(x=>x.id===record.id);
   if(!item)return null;
   const company=state.companies.find(c=>c.id===item.companyId);
   return {
    title:item.nextAction||item.summary,
    subtitle:`Follow-up (${item.channel}) · ${company?.name||''}`,
    status:item.done?'Done':'Open',
    due:item.followup,
    owner:item.owner,
    projectId:item.projectId||undefined,
    opportunityId:item.opportunityId||undefined,
    companyId:item.companyId,
    timelineType:item.opportunityId?('opportunity' as TimelineTargetType):item.projectId?('project' as TimelineTargetType):null,
    timelineTargetId:item.opportunityId||item.projectId||undefined,
    assignType:'touchpoint' as const,
    assignment:item.assignment,
    blockers:[],
    detailRows:[
     ['Channel',item.channel],
     ['Summary',item.summary],
     ['Next action',item.nextAction],
     ['Follow-up date',fmtDate(item.followup)],
     ['Owner',item.owner||'Unassigned']
    ],
    primaryAction:!item.done?{key:'done' as const,label:'Done'}:null,
    secondaryAction:!item.done?{key:'snooze3d' as const,label:'+3d'}:null
   };
  }
  if(t==='contact'){
   const item=state.contacts.find(x=>x.id===record.id);
   if(!item)return null;
   const company=state.companies.find(c=>c.id===item.companyId);
   return {
    title:item.name,
    subtitle:`Contact · ${company?.name||''}${item.title?` · ${item.title}`:''}`,
    status:item.warmth||'Unrated',
    due:'',
    owner:item.owner,
    companyId:item.companyId,
    timelineType:'contact' as TimelineTargetType,
    assignType:null,
    assignment:undefined,
    blockers:[],
    detailRows:[
     ['Title',item.title||'—'],
     ['Email',item.email||'—'],
     ['Phone',item.phone||'—'],
     ['Owner',item.owner||'Unassigned']
    ],
    primaryAction:null,
    secondaryAction:null
   };
  }
  return null;
 },[state,record,currentPerson]);

 const relatedTasks=useMemo(()=>{
  if(!resolved?.projectId)return [];
  return state.tasks.filter(t=>t.projectId===resolved.projectId);
 },[state.tasks,resolved?.projectId]);

 const relatedDocs=useMemo(()=>{
  if(!resolved)return [];
  return (state.documents||[]).filter(d=>d.links.some(l=>
   (resolved.projectId&&l.type==='project'&&l.id===resolved.projectId)
   ||(resolved.opportunityId&&l.type==='opportunity'&&l.id===resolved.opportunityId)
   ||(resolved.companyId&&l.type==='company'&&l.id===resolved.companyId)
  ));
 },[state.documents,resolved]);

 if(!record||!resolved)return null;

 const timelineTargetId=('timelineTargetId'in resolved&&resolved.timelineTargetId)?resolved.timelineTargetId:record.id;

 const panelContent=(
  <aside
   className={`unified-panel unified-panel--${variant}`}
   role="dialog"
   aria-label={resolved.title}
  >
   <header className="unified-panel-head">
    <div className="unified-panel-title">
     <button type="button" className="unified-panel-back" onClick={onClose} aria-label="Back to list">
      <ArrowLeft size={16}/>
     </button>
     <div style={{minWidth:0,flex:1}}>
      <h2>{resolved.title}</h2>
      <small>
       {resolved.subtitle}
       {resolved.companyId&&onOpenAccountThread&&(
        <> · <button type="button" className="text-button" style={{color:'var(--v2-red)',fontWeight:600}} onClick={()=>onOpenAccountThread(resolved.companyId!)}>Open account thread &rarr;</button></>
       )}
      </small>
     </div>
    </div>
    <div className="unified-panel-head-actions">
     <button type="button" className="mini-btn" onClick={()=>onQuickAction('openFull',record)} title="Open full view">
      <ExternalLink size={13}/> Open
     </button>
     <button type="button" className="mini-btn unified-panel-close" onClick={onClose} aria-label="Close record panel" title="Close (Esc)">
      <X size={15}/> Close
     </button>
    </div>
   </header>

   <div className="unified-panel-tabs" role="tablist" aria-label="Record sections">
    {([
     ['details','Details'],
     ['links',`Links / Tasks${relatedTasks.length?` (${relatedTasks.length})`:''}`],
     ['timeline','Timeline & comments'],
     ['files',`Files${relatedDocs.length?` (${relatedDocs.length})`:''}`]
    ] as const).map(([key,label])=>(
     <button
      key={key}
      type="button"
      role="tab"
      aria-selected={tab===key}
      className={'unified-panel-tab'+(tab===key?' active':'')}
      onClick={()=>setTab(key)}
     >
      {label}
     </button>
    ))}
   </div>

   <div className="unified-panel-body">
    {tab==='details'&&(
     <div className="unified-panel-section">
      {resolved.blockers.length>0&&(
       <div className="unified-blocker-box">
        <div className="ledger-sec" style={{marginTop:0}}>Blocker chain</div>
        {resolved.blockers.map(b=>(
         <button
          key={`${b.type}:${b.id}`}
          type="button"
          className="unified-blocker-row"
          onClick={()=>onSelectRecord({type:b.type,id:b.id})}
         >
          <span className="ledger-tag r">blocks</span>
          <span><strong>{b.label}</strong> · {b.who}</span>
         </button>
        ))}
       </div>
      )}

      <dl className="unified-detail-list">
       {resolved.detailRows.map(([k,v])=>(
        <div key={k} className="unified-detail-row">
         <dt>{k}</dt>
         <dd>{v}</dd>
        </div>
       ))}
      </dl>

      {editable&&(
       <div className="unified-panel-actions">
        {resolved.primaryAction&&(
         <button type="button" className="primary" disabled={busy} onClick={()=>onQuickAction(resolved.primaryAction!.key,record)}>
          <Check size={14}/> {resolved.primaryAction.label}
         </button>
        )}
        {resolved.secondaryAction&&(
         <button type="button" disabled={busy} onClick={()=>onQuickAction(resolved.secondaryAction!.key,record)}>
          <Clock3 size={14}/> {resolved.secondaryAction.label}
         </button>
        )}
        <button type="button" disabled={busy} onClick={()=>onQuickAction('edit',record)}>
         <Edit3 size={14}/> Edit
        </button>
       </div>
      )}
     </div>
    )}

    {tab==='links'&&(
     <div className="unified-panel-section">
      {resolved.projectId&&record.type!=='project'&&(
       <button type="button" className="unified-link-card" onClick={()=>onSelectRecord({type:'project',id:resolved.projectId!})}>
        <Link2 size={14}/>
        <span>Project: <strong>{state.projects.find(p=>p.id===resolved.projectId)?.name||'View project'}</strong></span>
       </button>
      )}
      {resolved.opportunityId&&record.type!=='deal'&&record.type!=='opportunity'&&(
       <button type="button" className="unified-link-card" onClick={()=>onSelectRecord({type:'deal',id:resolved.opportunityId!})}>
        <Link2 size={14}/>
        <span>Deal: <strong>{state.opportunities.find(o=>o.id===resolved.opportunityId)?.name||'View deal'}</strong></span>
       </button>
      )}
      {relatedTasks.length>0&&(
       <>
        <div className="ledger-sec">Project tasks ({relatedTasks.length})</div>
        <div className="unified-task-list">
         {relatedTasks.map(t=>(
          <button
           key={t.id}
           type="button"
           className={'unified-task-row'+(record.type==='task'&&record.id===t.id?' active':'')}
           onClick={()=>onSelectRecord({type:'task',id:t.id})}
          >
           <span className={'ledger-tag'+(category(state,t.status)==='done'?' g':t.due&&t.due<today?' r':'')}>{t.status}</span>
           <div style={{minWidth:0,flex:1,textAlign:'left'}}>
            <strong>{t.name}</strong>
            <small>{t.owner||'Unassigned'} · {fmtDate(t.due)}</small>
           </div>
          </button>
         ))}
        </div>
       </>
      )}
      {!resolved.projectId&&!resolved.opportunityId&&!relatedTasks.length&&(
       <p className="muted" style={{fontSize:13}}>No linked tasks or records yet.</p>
      )}
     </div>
    )}

    {tab==='timeline'&&(
     <div className="unified-panel-section">
      {resolved.timelineType?(
       <RecordTimeline
        state={state}
        targetType={resolved.timelineType}
        targetId={timelineTargetId}
        currentPerson={currentPerson}
        people={state.people}
        editable={editable}
        busy={busy}
        assignment={resolved.assignment}
        canRespondAssignment={Boolean(resolved.assignType&&resolved.assignment&&resolved.owner===currentPerson)}
        onAddComment={onAddComment}
        onRespondAssignment={resolved.assignType?(decision,reason,newOwner)=>onRespondAssignment(resolved.assignType!,record.id,decision,reason,newOwner):undefined}
       />
      ):(
       <p className="muted" style={{fontSize:13}}>No timeline linked to this item.</p>
      )}
     </div>
    )}

    {tab==='files'&&(
     <div className="unified-panel-section">
      {relatedDocs.map(doc=>(
       <a key={doc.id} href={doc.url} target="_blank" rel="noopener noreferrer" className="unified-link-card">
        <FileText size={14}/>
        <div style={{minWidth:0,flex:1}}>
         <strong>{doc.title}</strong>
         <small style={{display:'block'}}>{doc.docType} · v{doc.version} · {doc.status}</small>
        </div>
        <ExternalLink size={13}/>
       </a>
      ))}
      {!relatedDocs.length&&<p className="muted" style={{fontSize:13}}>No files linked to this record yet.</p>}
     </div>
    )}
   </div>
  </aside>
 );

 if(variant==='overlay'){
  return (
   <div className="unified-panel-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    {panelContent}
   </div>
  );
 }

 return panelContent;
}
