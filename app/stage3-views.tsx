'use client';
import {Check,Clock3,Repeat,ArrowRight} from 'lucide-react';
import type {Person,State,Supplier,Touchpoint} from '../lib/model';
import {recurrenceLabel} from '../lib/recurrence';

const fmtShort=(s?:string)=>s?new Date(`${s.slice(0,10)}T00:00:00`).toLocaleDateString('en-PH',{month:'short',day:'numeric'}):'—';

/* === Restyled Touchpoints Ledger List (with repeat badge + one-tap Done / +3d) === */
export function Stage3TouchpointsList({
 state,
 items,
 today,
 editable,
 busy,
 onMarkDone,
 onSnooze3d,
 onEdit,
 onOpenThread
}:{
 state:State;
 items:Touchpoint[];
 today:string;
 editable:boolean;
 busy:boolean;
 onMarkDone:(tp:Touchpoint)=>void|Promise<void>;
 onSnooze3d:(tp:Touchpoint)=>void|Promise<void>;
 onEdit:(tp:Touchpoint)=>void;
 onOpenThread:(companyId:string)=>void;
}){
 const companyName=(cid:string)=>state.companies.find(c=>c.id===cid)?.name||'Company';
 return (
  <div className="stage2-list">
   {items.map(t=>{
    const overdue=!t.done&&Boolean(t.followup&&t.followup<today);
    return (
     <div
      key={t.id}
      className="ledger-row"
      role="button"
      tabIndex={0}
      onClick={()=>onEdit(t)}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onEdit(t);}}}
     >
      <span className={`ledger-tag${t.done?' g':overdue?' r':''}`}>
       {t.done?'Done':overdue?'Overdue':t.channel}
      </span>
      <div className="ledger-row-main">
       <b>
        {t.nextAction||t.summary}
        {t.recurrence&&<span className="repeat-badge" title={`Repeats ${t.recurrence}`}><Repeat size={10}/> {recurrenceLabel(t.recurrence)}</span>}
       </b>
       <small>
        {companyName(t.companyId)} · {t.owner} · {t.channel} · {fmtShort(t.followup)}
       </small>
      </div>
      <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
       {editable&&!t.done&&(
        <>
         <button type="button" className="ledger-btn" disabled={busy} onClick={()=>onSnooze3d(t)}>
          <Clock3 size={12}/> +3d
         </button>
         <button type="button" className="ledger-btn p" disabled={busy} onClick={()=>onMarkDone(t)}>
          <Check size={12}/> Done
         </button>
        </>
       )}
       <button type="button" className="ledger-btn" onClick={()=>onOpenThread(t.companyId)} title="Open Account Thread">
        Thread <ArrowRight size={11}/>
       </button>
      </div>
     </div>
    );
   })}
   {!items.length&&<div className="empty">No touchpoints match these filters.</div>}
  </div>
 );
}

/* === Restyled Suppliers Ledger List (mobile & compact) === */
export function Stage3SuppliersList({
 state,
 suppliers,
 editable,
 onEdit
}:{
 state:State;
 suppliers:Supplier[];
 editable:boolean;
 onEdit:(s:Supplier)=>void;
}){
 return (
  <div className="stage2-list">
   {suppliers.map(sup=>{
    const taskCount=state.tasks.filter(t=>t.supplierId===sup.id).length;
    return (
     <div
      key={sup.id}
      className="ledger-row"
      role="button"
      tabIndex={0}
      onClick={()=>{if(editable)onEdit(sup);}}
      onKeyDown={e=>{if(editable&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onEdit(sup);}}}
     >
      <span className="ledger-tag">{taskCount} task{taskCount===1?'':'s'}</span>
      <div className="ledger-row-main">
       <b>{sup.name}</b>
       <small>{sup.service||'General supplier'}{sup.contact?` · ${sup.contact}`:''}</small>
      </div>
     </div>
    );
   })}
   {!suppliers.length&&<div className="empty">No suppliers yet.</div>}
  </div>
 );
}

/* === Restyled People Ledger List (mobile & compact) === */
export function Stage3PeopleList({
 state,
 people,
 editable,
 onEdit
}:{
 state:State;
 people:Person[];
 editable:boolean;
 onEdit:(p:Person)=>void;
}){
 return (
  <div className="stage2-list">
   {people.map(p=>{
    const openTasks=state.tasks.filter(t=>t.owner===p.name&&state.taskStatuses.find(st=>st.name===t.status)?.category!=='done').length;
    return (
     <div
      key={p.id}
      className="ledger-row"
      role="button"
      tabIndex={0}
      onClick={()=>{if(editable)onEdit(p);}}
      onKeyDown={e=>{if(editable&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onEdit(p);}}}
     >
      <span className="ledger-tag g">{openTasks} open</span>
      <div className="ledger-row-main">
       <b>{p.name}</b>
       <small>{p.email||'No email'}{p.hats?.length?` · ${p.hats.join(', ')}`:''}</small>
      </div>
     </div>
    );
   })}
   {!people.length&&<div className="empty">No team members yet.</div>}
  </div>
 );
}
