'use client';
import {AlertTriangle} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {ResponsiveModal} from '@/components/ui/responsive-modal';
import type {SaveConflictInfo} from '../lib/merge-saves';

type Props={
 open:boolean;
 conflict:SaveConflictInfo|null;
 busy:boolean;
 onKeepMine:()=>void;
 onUseTheirs:()=>void;
 onClose:()=>void;
};

export default function ConflictModal({open,conflict,busy,onKeepMine,onUseTheirs,onClose}:Props){
 if(!conflict)return null;
 return (
  <ResponsiveModal open={open} onOpenChange={v=>{if(!v&&!busy)onClose();}} title="Edit conflict — same field changed">
   <div style={{display:'flex',flexDirection:'column',gap:'0.85rem'}}>
    <div className="dup-warning" role="alert">
     <div className="dup-warning-head">
      <AlertTriangle size={16}/>
      <strong>{conflict.actor} changed this just now</strong>
     </div>
     <p style={{margin:0,fontSize:13,color:'var(--ink)'}}>
      Conflicting field{conflict.fields.length===1?'':'s'}: <strong>{conflict.fields.join(', ')}</strong>. Your draft is still preserved. Choose which version to keep.
     </p>
    </div>

    {conflict.currentRecord&&(
     <div className="panel" style={{padding:'0.75rem 0.9rem',fontSize:13}}>
      <div className="ledger-sec" style={{marginBottom:6}}>Their latest saved values</div>
      {conflict.fields.map(f=>(
       <div key={f} style={{display:'flex',justifyContent:'space-between',gap:8,padding:'3px 0',borderBottom:'1px solid #efe5d7'}}>
        <span style={{color:'var(--muted)'}}>{f}</span>
        <strong>{String(conflict.currentRecord?.[f]??'—')}</strong>
       </div>
      ))}
     </div>
    )}

    <div className="modal-actions">
     <Button type="button" variant="outline" disabled={busy} onClick={onUseTheirs}>
      Use theirs
     </Button>
     <Button type="button" disabled={busy} onClick={onKeepMine}>
      Keep mine
     </Button>
    </div>
   </div>
  </ResponsiveModal>
 );
}
