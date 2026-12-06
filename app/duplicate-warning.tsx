'use client';
import {AlertTriangle,GitMerge} from 'lucide-react';
import type {DuplicateMatch} from '../lib/duplicates';

type Props={
 matches:DuplicateMatch[];
 entityLabel:string;
 busy?:boolean;
 onMerge:(targetId:string)=>void;
};

export default function DuplicateWarningBanner({matches,entityLabel,busy,onMerge}:Props){
 if(!matches.length)return null;
 return (
  <div className="dup-warning" role="alert">
   <div className="dup-warning-head">
    <AlertTriangle size={15}/>
    <strong>Possible duplicate {entityLabel}{matches.length===1?'':'s'} found</strong>
   </div>
   <div className="dup-warning-list">
    {matches.slice(0,3).map(m=>(
     <div key={m.id} className="dup-warning-row">
      <div className="dup-warning-info">
       <b>{m.name}</b>
       <small>{m.reasons.join(', ')}{m.detail?` · ${m.detail}`:''}</small>
      </div>
      <button type="button" className="ledger-btn p" disabled={busy} onClick={()=>onMerge(m.id)}>
       <GitMerge size={12}/> Merge into existing
      </button>
     </div>
    ))}
   </div>
  </div>
 );
}
