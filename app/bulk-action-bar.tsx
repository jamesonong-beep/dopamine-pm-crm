'use client';
import {useState} from 'react';
import {Calendar,Check,Layers,UserCheck,X} from 'lucide-react';
import {pipelineStages,type State} from '../lib/model';
import type {BulkEntity,BulkOperation} from '../lib/stage3-actions';

type BulkCommitPayload={
 entity:BulkEntity;
 ids:string[];
 operation:BulkOperation;
 owner?:string;
 dateMode?:'+1d'|'+3d'|'nextWeek'|'custom';
 customDate?:string;
 status?:string;
};

type Props={
 entity:BulkEntity;
 selectedIds:string[];
 state:State;
 busy:boolean;
 onClear:()=>void;
 onCommit:(payload:BulkCommitPayload)=>Promise<void>;
};

export default function BulkActionBar({entity,selectedIds,state,busy,onClear,onCommit}:Props){
 const [mode,setMode]=useState<BulkOperation|null>(null);
 const [owner,setOwner]=useState(state.people[0]?.name||'');
 const [dateMode,setDateMode]=useState<'+1d'|'+3d'|'nextWeek'|'custom'>('+1d');
 const [customDate,setCustomDate]=useState('');
 const [status,setStatus]=useState('');

 if(!selectedIds.length)return null;

 const entityLabel=entity==='task'?'task':entity==='contact'?'contact':entity==='opportunity'?'deal':'project';
 const statusOptions=entity==='task'
  ? state.taskStatuses.map(s=>s.name)
  : entity==='opportunity'
   ? [...pipelineStages]
   : entity==='project'
    ? (state.projectStatuses||['Planning','Bidding','In progress','Complete','On hold'])
    : ['Unrated','Cold','Warm','Hot'];
 const statusLabel=entity==='opportunity'?'Stage':entity==='contact'?'Warmth':'Status';

 const openMode=(next:BulkOperation)=>{
  setMode(next);
  if(next==='owner'&&!owner&&state.people[0])setOwner(state.people[0].name);
  if(next==='status'&&(!status||!statusOptions.includes(status)))setStatus(statusOptions[0]||'');
 };

 const canConfirm=mode==='owner'
  ? Boolean(owner.trim())
  : mode==='reschedule'
   ? (dateMode!=='custom'||/^\d{4}-\d{2}-\d{2}$/.test(customDate))
   : mode==='status'
    ? Boolean(status)
    : false;

 const confirm=async()=>{
  if(!mode||!canConfirm)return;
  await onCommit({
   entity,
   ids:selectedIds,
   operation:mode,
   ...(mode==='owner'?{owner}:{}),
   ...(mode==='reschedule'?{dateMode,customDate:dateMode==='custom'?customDate:undefined}:{}),
   ...(mode==='status'?{status}:{})
  });
  setMode(null);
 };

 return (
  <div className="bulk-bar" role="region" aria-label="Bulk actions">
   <div className="bulk-bar-top">
    <span className="bulk-count">
     <strong>{selectedIds.length}</strong> {entityLabel}{selectedIds.length===1?'':'s'} selected
    </span>
    <div className="bulk-bar-btns">
     <button type="button" className={`ledger-btn${mode==='owner'?' p':''}`} disabled={busy} onClick={()=>openMode('owner')}>
      <UserCheck size={13}/> Reassign owner
     </button>
     {entity!=='contact'&&(
      <button type="button" className={`ledger-btn${mode==='reschedule'?' p':''}`} disabled={busy} onClick={()=>openMode('reschedule')}>
       <Calendar size={13}/> Reschedule
      </button>
     )}
     <button type="button" className={`ledger-btn${mode==='status'?' p':''}`} disabled={busy} onClick={()=>openMode('status')}>
      <Layers size={13}/> {statusLabel}
     </button>
     <button type="button" className="ledger-btn" disabled={busy} onClick={()=>{setMode(null);onClear();}} aria-label="Clear selection">
      <X size={13}/> Clear
     </button>
    </div>
   </div>

   {mode&&(
    <div className="bulk-confirm">
     {mode==='owner'&&(
      <label className="bulk-field">
       <span>New owner for {selectedIds.length} {entityLabel}{selectedIds.length===1?'':'s'}</span>
       <select value={owner} onChange={e=>setOwner(e.target.value)}>
        {state.people.map(p=><option key={p.id} value={p.name}>{p.name}</option>)}
       </select>
      </label>
     )}
     {mode==='reschedule'&&(
      <div className="bulk-field">
       <span>Shift date for {selectedIds.length} {entityLabel}{selectedIds.length===1?'':'s'}</span>
       <div className="bulk-date-pills">
        {(['+1d','+3d','nextWeek','custom'] as const).map(opt=>(
         <button
          key={opt}
          type="button"
          className={`ledger-btn${dateMode===opt?' p':''}`}
          onClick={()=>setDateMode(opt)}
         >
          {opt==='nextWeek'?'Next week':opt==='custom'?'Custom':opt}
         </button>
        ))}
        {dateMode==='custom'&&(
         <input type="date" value={customDate} onChange={e=>setCustomDate(e.target.value)} aria-label="Custom date"/>
        )}
       </div>
      </div>
     )}
     {mode==='status'&&(
      <label className="bulk-field">
       <span>Set {statusLabel.toLowerCase()} for {selectedIds.length} {entityLabel}{selectedIds.length===1?'':'s'}</span>
       <select value={status} onChange={e=>setStatus(e.target.value)}>
        {statusOptions.map(opt=><option key={opt} value={opt}>{opt}</option>)}
       </select>
      </label>
     )}
     <div className="bulk-confirm-actions">
      <button type="button" className="ledger-btn" disabled={busy} onClick={()=>setMode(null)}>Cancel</button>
      <button type="button" className="ledger-btn p" disabled={busy||!canConfirm} onClick={confirm}>
       <Check size={13}/> Confirm ({selectedIds.length})
      </button>
     </div>
    </div>
   )}
  </div>
 );
}
