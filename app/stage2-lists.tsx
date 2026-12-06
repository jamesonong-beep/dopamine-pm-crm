'use client';
import {useState} from 'react';
import {Check,Clock3,Mail,Phone,SlidersHorizontal,X,ArrowRight} from 'lucide-react';
import type {Approval,Contact,Project,State,Waiting} from '../lib/model';
import type {UrlRecordRef} from '../lib/url-state';

const fmtShort=(s?:string)=>s?new Date(`${s.slice(0,10)}T00:00:00`).toLocaleDateString('en-PH',{month:'short',day:'numeric'}):'—';
const telHref=(phone?:string)=>{
 const digits=(phone||'').replace(/[^\d+]/g,'');
 return digits?`tel:${digits}`:'';
};

/* === Restyled Approvals List (one-tap Approve / Decline on row) === */
export function Stage2ApprovalsList({
 state,
 approvals,
 today,
 editable,
 busy,
 onSelectRecord,
 onApprove,
 onRequestChanges
}:{
 state:State;
 approvals:Approval[];
 today:string;
 editable:boolean;
 busy:boolean;
 onSelectRecord:(r:UrlRecordRef)=>void;
 onApprove:(a:Approval)=>void|Promise<void>;
 onRequestChanges:(a:Approval)=>void;
}){
 const projectName=(pid:string)=>state.projects.find(p=>p.id===pid)?.name||'Project';
 return (
  <div className="stage2-list">
   {approvals.map(a=>{
    const overdue=a.status!=='Approved'&&Boolean(a.due&&a.due<today);
    return (
     <div
      key={a.id}
      id={`approval:${a.id}`}
      className="ledger-row"
      role="button"
      tabIndex={0}
      onClick={()=>onSelectRecord({type:'approval',id:a.id})}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectRecord({type:'approval',id:a.id});}}}
     >
      <span className={`ledger-tag${a.status==='Approved'?' g':overdue||a.status==='Changes requested'?' r':''}`}>
       {a.status}
      </span>
      <div className="ledger-row-main">
       <b>{a.name} · v{a.version}</b>
       <small>{projectName(a.projectId)} · Reviewer: {a.reviewer} · Due {fmtShort(a.due)}</small>
      </div>
      {editable&&a.status==='Pending'&&(
       <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
        <button type="button" className="ledger-btn p" disabled={busy} onClick={()=>onApprove(a)}>
         <Check size={12}/> Approve
        </button>
        <button type="button" className="ledger-btn" disabled={busy} onClick={()=>onRequestChanges(a)}>
         <X size={12}/> Decline
        </button>
       </div>
      )}
     </div>
    );
   })}
   {!approvals.length&&<div className="empty">No approvals in this view.</div>}
  </div>
 );
}

/* === Restyled Waiting On List (one-tap +3d snooze & Resolve) === */
export function Stage2WaitingList({
 state,
 items,
 today,
 editable,
 busy,
 onSelectRecord,
 onSnooze3d,
 onResolve
}:{
 state:State;
 items:Waiting[];
 today:string;
 editable:boolean;
 busy:boolean;
 onSelectRecord:(r:UrlRecordRef)=>void;
 onSnooze3d:(w:Waiting)=>void|Promise<void>;
 onResolve:(w:Waiting)=>void;
}){
 const projectName=(pid:string)=>state.projects.find(p=>p.id===pid)?.name||'Project';
 return (
  <div className="stage2-list">
   {items.map(w=>{
    const overdue=!w.resolved&&Boolean(w.due&&w.due<today);
    return (
     <div
      key={w.id}
      id={`waiting:${w.id}`}
      className="ledger-row"
      role="button"
      tabIndex={0}
      onClick={()=>onSelectRecord({type:'waiting',id:w.id})}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectRecord({type:'waiting',id:w.id});}}}
     >
      <span className={`ledger-tag${w.resolved?' g':overdue?' r':''}`}>
       {w.resolved?'Resolved':overdue?'Overdue':w.party}
      </span>
      <div className="ledger-row-main">
       <b>{w.name}</b>
       <small>{projectName(w.projectId)} · Owed by {w.person} · Owner {w.owner} · Chase {fmtShort(w.followup)}</small>
      </div>
      {editable&&!w.resolved&&(
       <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
        <button type="button" className="ledger-btn" disabled={busy} onClick={()=>onSnooze3d(w)}>
         <Clock3 size={12}/> +3d
        </button>
        <button type="button" className="ledger-btn p" disabled={busy} onClick={()=>onResolve(w)}>
         Resolve
        </button>
       </div>
      )}
     </div>
    );
   })}
   {!items.length&&<div className="empty">Nothing waiting right now.</div>}
  </div>
 );
}

/* === Restyled Contacts List (one-tap Call / Email + Account Thread) === */
export function Stage2ContactsList({
 state,
 contacts,
 onSelectRecord,
 onOpenThread,
 selectedIds=[],
 onToggleSelect
}:{
 state:State;
 contacts:Contact[];
 onSelectRecord:(r:UrlRecordRef)=>void;
 onOpenThread:(companyId:string)=>void;
 selectedIds?:string[];
 onToggleSelect?:(id:string)=>void;
}){
 const companyName=(cid:string)=>state.companies.find(c=>c.id===cid)?.name||'Company';
 return (
  <div className="stage2-list">
   {contacts.map(c=>{
    const tel=telHref(c.phone);
    const checked=selectedIds.includes(c.id);
    return (
     <div
      key={c.id}
      className={`ledger-row${checked?' bulk-checked':''}`}
      role="button"
      tabIndex={0}
      onClick={()=>onSelectRecord({type:'contact',id:c.id})}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectRecord({type:'contact',id:c.id});}}}
     >
      {onToggleSelect&&(
       <input
        type="checkbox"
        className="bulk-check"
        checked={checked}
        aria-label={`Select ${c.name}`}
        onClick={e=>e.stopPropagation()}
        onChange={()=>onToggleSelect(c.id)}
       />
      )}
      <span className={`ledger-tag${c.warmth==='Hot'?' r':c.warmth==='Warm'?'':' g'}`}>
       {c.warmth||'Contact'}
      </span>
      <div className="ledger-row-main">
       <b>{c.name}</b>
       <small>{companyName(c.companyId)}{c.title?` · ${c.title}`:''}{c.owner?` · ${c.owner}`:''}</small>
      </div>
      <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
       {tel&&<a href={tel} className="ledger-btn" aria-label={`Call ${c.name}`} title={`Call ${c.phone}`}><Phone size={12}/></a>}
       {c.email&&<a href={`mailto:${c.email}`} className="ledger-btn" aria-label={`Email ${c.name}`} title={`Email ${c.email}`}><Mail size={12}/></a>}
       <button type="button" className="ledger-btn" onClick={()=>onOpenThread(c.companyId)} title="Open Account Thread">
        Thread <ArrowRight size={11}/>
       </button>
      </div>
     </div>
    );
   })}
   {!contacts.length&&<div className="empty">No contacts match these filters.</div>}
  </div>
 );
}

/* === Mobile-friendly Collapsible Filters Wrapper === */
export function MobileCollapsibleFilters({
 label='Filters',
 activeCount=0,
 children
}:{
 label?:string;
 activeCount?:number;
 children:React.ReactNode;
}){
 const [open,setOpen]=useState(false);
 return (
  <div className="stage2-filter-wrap">
   <button
    type="button"
    className="mini-btn stage2-filter-toggle"
    aria-expanded={open}
    onClick={()=>setOpen(x=>!x)}
   >
    <SlidersHorizontal size={13}/> {label}{activeCount>0?` (${activeCount})`:''}
   </button>
   <div className={`stage2-filter-body${open?' is-open':''}`}>
    {children}
   </div>
  </div>
 );
}

/* === Restyled Projects List (cards/rows on phone, Account Thread shortcut) === */
export function Stage2ProjectsRows({
 state,
 projects,
 onSelectProject,
 onOpenThread,
 selectedIds=[],
 onToggleSelect
}:{
 state:State;
 projects:Project[];
 onSelectProject:(id:string)=>void;
 onOpenThread:(companyId:string)=>void;
 selectedIds?:string[];
 onToggleSelect?:(id:string)=>void;
}){
 const companyName=(cid:string)=>state.companies.find(c=>c.id===cid)?.name||'Company';
 return (
  <div className="stage2-list">
   {projects.map(p=>{
    const pTasks=state.tasks.filter(t=>t.projectId===p.id);
    const doneCount=pTasks.filter(t=>state.taskStatuses.find(st=>st.name===t.status)?.category==='done').length;
    const pendingHandoff=Boolean(p.deliveryHandoff&&!p.deliveryHandoff.acceptedAt);
    const checked=selectedIds.includes(p.id);
    return (
     <div
      key={p.id}
      className={`ledger-row${checked?' bulk-checked':''}`}
      role="button"
      tabIndex={0}
      onClick={()=>onSelectProject(p.id)}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectProject(p.id);}}}
     >
      {onToggleSelect&&(
       <input
        type="checkbox"
        className="bulk-check"
        checked={checked}
        aria-label={`Select ${p.name}`}
        onClick={e=>e.stopPropagation()}
        onChange={()=>onToggleSelect(p.id)}
       />
      )}
      <span className={`ledger-tag${pendingHandoff?' r':p.status==='Complete'?' g':''}`}>
       {pendingHandoff?'Handoff':p.status}
      </span>
      <div className="ledger-row-main">
       <b>{p.name}</b>
       <small>{companyName(p.companyId)} · {p.owner} · {doneCount}/{pTasks.length} tasks · Due {fmtShort(p.due)}</small>
      </div>
      <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
       <button type="button" className="ledger-btn" onClick={()=>onOpenThread(p.companyId)}>
        Thread <ArrowRight size={11}/>
       </button>
      </div>
     </div>
    );
   })}
   {!projects.length&&<div className="empty">No projects match these filters.</div>}
  </div>
 );
}

/* === Restyled Companies List for mobile (<= 760px) === */
export function Stage2CompaniesList({
 state,
 onSelectCompany,
 onOpenThread
}:{
 state:State;
 onSelectCompany:(companyId:string)=>void;
 onOpenThread:(companyId:string)=>void;
}){
 return (
  <div className="stage2-list">
   {state.companies.map(c=>{
    const dealCount=state.opportunities.filter(o=>o.companyId===c.id).length;
    const projCount=state.projects.filter(p=>p.companyId===c.id).length;
    return (
     <div
      key={c.id}
      className="ledger-row"
      role="button"
      tabIndex={0}
      onClick={()=>onSelectCompany(c.id)}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectCompany(c.id);}}}
     >
      <span className="ledger-tag g">{projCount} proj</span>
      <div className="ledger-row-main">
       <b>{c.name}</b>
       <small>{c.contact||'No primary contact'} · {dealCount} deal{dealCount===1?'':'s'}</small>
      </div>
      <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
       <button type="button" className="ledger-btn" onClick={()=>onOpenThread(c.id)}>
        Thread <ArrowRight size={11}/>
       </button>
      </div>
     </div>
    );
   })}
   {!state.companies.length&&<div className="empty">No companies yet.</div>}
  </div>
 );
}
