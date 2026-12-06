'use client';
import {useMemo} from 'react';
import {ArrowLeft,BellRing,Check,ExternalLink,FileText,Mail,Phone} from 'lucide-react';
import type {State} from '../lib/model';
import {buildAccountThread} from '../lib/account-thread';
import type {UrlRecordRef} from '../lib/url-state';

type Props={
 state:State;
 companyId:string;
 today:string;
 financials:boolean;
 editable:boolean;
 busy:boolean;
 onBack:()=>void;
 onOpenRecord:(record:UrlRecordRef)=>void;
 onNudge:(kind:'waiting'|'approval'|'handoff', id:string)=>void|Promise<void>;
};

const money=(v:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0}).format(v);
const fmtShort=(iso:string)=>{
 if(!iso)return '';
 const d=new Date(iso);
 if(Number.isNaN(d.getTime()))return iso.slice(0,10);
 return d.toLocaleDateString('en-PH',{month:'short',day:'numeric'});
};
const telHref=(phone:string)=>{
 const digits=phone.replace(/[^\d+]/g,'');
 return digits?`tel:${digits}`:'';
};

export default function AccountThreadView({
 state,
 companyId,
 today,
 financials,
 editable,
 busy,
 onBack,
 onOpenRecord,
 onNudge
}:Props){
 const thread=useMemo(()=>buildAccountThread(state,companyId,today),[state,companyId,today]);

 if(!thread){
  return (
   <div className="content">
    <button type="button" className="mini-btn" onClick={onBack}><ArrowLeft size={14}/> Back</button>
    <div className="empty" style={{marginTop:16}}>Account not found or outside your permissions.</div>
   </div>
  );
 }

 const completedStages=thread.stages.filter(st=>st.status==='done').length;
 const fillScale=Math.min(1,Math.max(0,completedStages/Math.max(1,thread.stages.length-1)));

 return (
  <div className="thread-shell">
   <div className="thread-header">
    <div className="thread-header-left">
     <button type="button" className="mini-btn" onClick={onBack} aria-label="Back from account thread">
      <ArrowLeft size={14}/> Back
     </button>
     <div style={{minWidth:0}}>
      <h1>{thread.companyName}</h1>
      <div className="thread-badges">
       {financials&&thread.totalValue>0&&<span className="ledger-tag">{money(thread.totalValue)}</span>}
       {thread.totalSites>0&&<span className="ledger-tag">{thread.totalSites} {thread.totalSites===1?'site':'sites'}</span>}
       <span className="ledger-tag g">{thread.deals.length} deal{thread.deals.length===1?'':'s'} · {thread.projects.length} project{thread.projects.length===1?'':'s'}</span>
      </div>
     </div>
    </div>
   </div>

   <div className="thread-body">
    <div className="thread-main">
     {/* 5-stage progress rail */}
     <section className="thread-rail-card" aria-label="Account progress">
      <div className="thread-rail">
       <div className="thread-rail-track" aria-hidden="true">
        <div className="thread-rail-fill" style={{transform:`scaleX(${fillScale})`}}/>
       </div>
       {thread.stages.map(st=>(
        <div key={st.key} className={`thread-node ${st.status}`}>
         <span className="thread-dot" aria-hidden="true">{st.status==='done'&&<Check size={10}/>}</span>
         <strong>{st.label}</strong>
         {st.sub&&<small>{st.sub}</small>}
        </div>
       ))}
      </div>
     </section>

     {/* Next step & blocker */}
     <div className="ledger-sec">Next step &amp; owner</div>
     {thread.nextStep?(
      <div
       className="ledger-row"
       role="button"
       tabIndex={0}
       onClick={()=>onOpenRecord({type:thread.nextStep!.kind==='deal'?'deal':thread.nextStep!.kind,id:thread.nextStep!.id})}
       onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpenRecord({type:thread.nextStep!.kind==='deal'?'deal':thread.nextStep!.kind,id:thread.nextStep!.id});}}}
      >
       <span className={`ledger-tag${thread.nextStep.blocking?' r':''}`}>
        {thread.nextStep.blocking?'blocked':thread.nextStep.kind}
       </span>
       <div className="ledger-row-main">
        <b>{thread.nextStep.title}</b>
        <small>
         Owner: {thread.nextStep.owner}
         {thread.nextStep.waitingOn?` · Waiting on ${thread.nextStep.waitingOn}`:''}
         {thread.nextStep.waitDays>0?` · ${thread.nextStep.waitDays}d`:''}
        </small>
       </div>
       {editable&&(thread.nextStep.kind==='waiting'||thread.nextStep.kind==='approval'||thread.nextStep.kind==='handoff')&&(()=>{
        const nudgedMs=thread.nextStep!.lastNudgedAt?Date.now()-Date.parse(thread.nextStep!.lastNudgedAt):Infinity;
        const inCooldown=Number.isFinite(nudgedMs)&&nudgedMs>=0&&nudgedMs<3600000;
        const mins=inCooldown?Math.floor(nudgedMs/60000):0;
        const label=inCooldown?(mins<1?'Nudged just now':`Nudged ${mins} min ago`):'Nudge';
        return (
         <button
          type="button"
          className={`ledger-btn${inCooldown?'':' p'}`}
          disabled={busy||inCooldown}
          onClick={e=>{e.stopPropagation();onNudge(thread.nextStep!.kind as 'waiting'|'approval'|'handoff',thread.nextStep!.id);}}
         >
          <BellRing size={12}/> {label}
         </button>
        );
       })()}
      </div>
     ):(
      <p className="muted" style={{fontSize:13}}>No open next step or blocker on this account.</p>
     )}

     {/* Everything on this account, newest first */}
     <div className="ledger-sec">Everything on this account ({thread.feed.length})</div>
     <div className="thread-feed">
      {thread.feed.map(item=>(
       <div
        key={item.id}
        className="ledger-row"
        role="button"
        tabIndex={0}
        onClick={()=>onOpenRecord({type:item.sourceType==='company'?'account':item.sourceType,id:item.sourceId})}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpenRecord({type:item.sourceType==='company'?'account':item.sourceType,id:item.sourceId});}}}
       >
        <span className={`ledger-tag${item.kind==='waiting'?' r':item.kind==='note'||item.kind==='decision'?' g':''}`}>
         {item.kind}
        </span>
        <div className="ledger-row-main">
         <b>{item.title}</b>
         <small>{item.meta}{item.at?` · ${fmtShort(item.at)}`:''}</small>
        </div>
        <span className="muted" style={{fontSize:11}}>Open &rarr;</span>
       </div>
      ))}
      {!thread.feed.length&&<p className="muted" style={{fontSize:13}}>No recorded activity, notes, or items on this account yet.</p>}
     </div>
    </div>

    {/* Side panel: People + Files */}
    <aside className="thread-side">
     <div className="ledger-sec" style={{marginTop:0}}>People</div>
     <dl className="unified-detail-list">
      <div className="unified-detail-row"><dt>Sales owner</dt><dd>{thread.salesOwner}</dd></div>
      <div className="unified-detail-row">
       <dt>Delivery lead</dt>
       <dd>{thread.deliveryLead} {thread.projects.length>0&&(thread.handoffAccepted?<span className="ledger-tag g">accepted</span>:<span className="ledger-tag r">pending</span>)}</dd>
      </div>
     </dl>

     {thread.contacts.length>0&&(
      <>
       <div className="ledger-sec">Client contacts</div>
       <div style={{display:'grid',gap:8}}>
        {thread.contacts.map(c=>{
         const tel=telHref(c.phone||'');
         return (
          <div key={c.id} className="thread-person-card">
           <div style={{minWidth:0,flex:1}}>
            <button type="button" className="text-button" style={{textAlign:'left',fontWeight:600}} onClick={()=>onOpenRecord({type:'contact',id:c.id})}>{c.name}</button>
            <small className="muted" style={{display:'block'}}>{c.title||'Contact'}</small>
           </div>
           <div style={{display:'flex',gap:4}}>
            {tel&&<a href={tel} className="ledger-btn" aria-label={`Call ${c.name}`} title={`Call ${c.phone}`}><Phone size={12}/></a>}
            {c.email&&<a href={`mailto:${c.email}`} className="ledger-btn" aria-label={`Email ${c.name}`} title={`Email ${c.email}`}><Mail size={12}/></a>}
           </div>
          </div>
         );
        })}
       </div>
      </>
     )}

     {thread.suppliers.length>0&&(
      <>
       <div className="ledger-sec">Suppliers</div>
       <div style={{display:'grid',gap:6}}>
        {thread.suppliers.map(sup=>(
         <div key={sup.id} className="thread-person-card">
          <div><strong>{sup.name}</strong><small className="muted" style={{display:'block'}}>{sup.service||sup.contact}</small></div>
         </div>
        ))}
       </div>
      </>
     )}

     <div className="ledger-sec">Files &amp; links ({thread.documents.length})</div>
     <div style={{display:'grid',gap:6}}>
      {thread.documents.map(doc=>(
       <a key={doc.id} href={doc.url} target="_blank" rel="noopener noreferrer" className="unified-link-card">
        <FileText size={14}/>
        <div style={{minWidth:0,flex:1}}>
         <strong>{doc.title}</strong>
         <small style={{display:'block'}}>{doc.docType} · v{doc.version} · {doc.status}</small>
        </div>
        <ExternalLink size={12}/>
       </a>
      ))}
      {!thread.documents.length&&<p className="muted" style={{fontSize:12,margin:0}}>No files linked yet.</p>}
     </div>
    </aside>
   </div>
  </div>
 );
}
