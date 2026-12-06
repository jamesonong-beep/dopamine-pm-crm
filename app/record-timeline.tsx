'use client';
import {useState} from 'react';
import {MessageSquare,Clock3,Check,X,UserCheck} from 'lucide-react';
import type {Person,State} from '../lib/model';
import type {AssignmentMeta} from '../lib/notifications';
import {recordTimeline,type TimelineTargetType} from '../lib/timeline';

type Props={
 state:State;
 targetType:TimelineTargetType;
 targetId:string;
 currentPerson:string;
 people:Person[];
 editable:boolean;
 busy:boolean;
 assignment?:AssignmentMeta;
 canRespondAssignment?:boolean;
 onAddComment:(targetType:TimelineTargetType, targetId:string, text:string)=>void|Promise<void>;
 onRespondAssignment?:(decision:'accept'|'decline'|'reassign', reason:string, newOwner?:string)=>void|Promise<void>;
};

const fmtTime=(iso:string)=>{
 if(!iso)return '';
 const d=new Date(iso);
 if(Number.isNaN(d.getTime()))return iso;
 return d.toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
};

export default function RecordTimeline({
 state,
 targetType,
 targetId,
 currentPerson,
 people,
 editable,
 busy,
 assignment,
 canRespondAssignment,
 onAddComment,
 onRespondAssignment
}:Props){
 const [comment,setComment]=useState('');
 const [respondMode,setRespondMode]=useState<''|'decline'|'reassign'>('');
 const [reason,setReason]=useState('');
 const [newOwner,setNewOwner]=useState('');

 const entries=recordTimeline(state,targetType,targetId);

 const submitComment=async (e:React.FormEvent)=>{
  e.preventDefault();
  const trimmed=comment.trim();
  if(!trimmed)return;
  await onAddComment(targetType,targetId,trimmed);
  setComment('');
 };

 const submitResponse=async (decision:'accept'|'decline'|'reassign')=>{
  if(!onRespondAssignment)return;
  if(decision!=='accept'&&!reason.trim())return;
  if(decision==='reassign'&&!newOwner)return;
  await onRespondAssignment(decision,reason.trim(),decision==='reassign'?newOwner:undefined);
  setRespondMode('');
  setReason('');
  setNewOwner('');
 };

 return (
  <div className="panel" style={{marginTop:12,padding:12}}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,marginBottom:8}}>
    <strong style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:13}}>
     <Clock3 size={14}/> Activity &amp; Comments ({entries.length})
    </strong>
    {assignment?.assignedBy&&<span className="pill" style={{fontSize:11}}>
     Assigned by {assignment.assignedBy} · {assignment.status}
    </span>}
   </div>

   {canRespondAssignment&&editable&&onRespondAssignment&&assignment?.status==='pending'&&(
    <div style={{background:'var(--surface-2, #f6efe2)',border:'1px solid var(--border)',borderRadius:8,padding:10,marginBottom:10}}>
     <div style={{fontSize:12,marginBottom:6}}>
      <strong>Assigned by {assignment.assignedBy}</strong> — respond to this assignment:
     </div>
     <div className="actions" style={{gap:6,flexWrap:'wrap'}}>
      <button type="button" className="primary" disabled={busy} onClick={()=>submitResponse('accept')}><Check size={13}/> Accept</button>
      <button type="button" disabled={busy} onClick={()=>setRespondMode(respondMode==='decline'?'':'decline')}><X size={13}/> Decline</button>
      <button type="button" disabled={busy} onClick={()=>setRespondMode(respondMode==='reassign'?'':'reassign')}><UserCheck size={13}/> Reassign</button>
     </div>
     {respondMode&&(
      <div style={{marginTop:8,display:'grid',gap:6}}>
       {respondMode==='reassign'&&(
        <select value={newOwner} onChange={e=>setNewOwner(e.target.value)} aria-label="Reassign to">
         <option value="">Select new owner…</option>
         {people.filter(p=>p.name!==currentPerson).map(p=><option key={p.id} value={p.name}>{p.name}</option>)}
        </select>
       )}
       <input
        type="text"
        value={reason}
        onChange={e=>setReason(e.target.value)}
        placeholder={respondMode==='decline'?'Reason for declining (required)':'Reason for reassigning (required)'}
       />
       <div className="actions">
        <button type="button" className="primary" disabled={busy||!reason.trim()||(respondMode==='reassign'&&!newOwner)} onClick={()=>submitResponse(respondMode)}>
         Confirm {respondMode}
        </button>
        <button type="button" onClick={()=>{setRespondMode('');setReason('');setNewOwner('');}}>Cancel</button>
       </div>
      </div>
     )}
    </div>
   )}

   {editable&&(
    <form onSubmit={submitComment} style={{display:'grid',gap:6,marginBottom:10}}>
     <textarea
      rows={2}
      value={comment}
      onChange={e=>setComment(e.target.value)}
      placeholder="Add a comment or decision… use @Name to mention a teammate"
      disabled={busy}
     />
     <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
       {people.slice(0,5).map(p=>(
        <button
         key={p.id}
         type="button"
         style={{fontSize:11,padding:'2px 6px'}}
         onClick={()=>setComment(prev=>`${prev}${prev&&!prev.endsWith(' ')?' ':''}@${p.name} `)}
        >
         @{p.name.split(' ')[0]}
        </button>
       ))}
      </div>
      <button type="submit" className="primary" disabled={busy||!comment.trim()}>
       <MessageSquare size={13}/> Post comment
      </button>
     </div>
    </form>
   )}

   <div style={{display:'grid',gap:8,maxHeight:260,overflowY:'auto'}}>
    {entries.map(entry=>(
     <div key={entry.id} style={{borderLeft:'2px solid var(--border)',paddingLeft:10,fontSize:12}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:8}}>
       <strong>{entry.actor}</strong>
       <span className="muted" style={{fontSize:11}}>{fmtTime(entry.at)}</span>
      </div>
      <div style={{marginTop:2}}>
       <span className="pill" style={{fontSize:10,marginRight:6}}>{entry.kind}</span>
       <span>{entry.text}</span>
      </div>
     </div>
    ))}
    {!entries.length&&<p className="muted" style={{fontSize:12,margin:0}}>No timeline entries yet. Changes, notes, and comments appear here automatically.</p>}
   </div>
  </div>
 );
}
