'use client';
import {Clock3,MessageSquarePlus,RotateCcw,Sparkles,X,AlertTriangle} from 'lucide-react';
import type {Opportunity,Project,State} from '../lib/model';
import {computeWinBackPrompts,computeRenewalPrompts} from '../lib/win-back';
import {staleDealsSummary} from '../lib/stale-deals';

const money=(n:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0}).format(n||0);

type Props={
 state:State;
 today:string;
 currentPerson:string;
 financials:boolean;
 editable:boolean;
 busy:boolean;
 online:boolean;
 onSelectDeal:(id:string)=>void;
 onSelectProject:(id:string)=>void;
 onLogCheckIn:(deal:Opportunity)=>void;
 onSnoozeDeal3d:(deal:Opportunity)=>void;
 onMarkLost:(deal:Opportunity)=>void;
 onReopenDeal:(deal:Opportunity)=>void;
 onSnoozeWinBack30d:(deal:Opportunity)=>void;
 onCloseForGood:(deal:Opportunity)=>void;
 onRenewalCheckIn:(project:Project)=>void;
 onRenewalDismiss:(project:Project)=>void;
};

export default function WinBackAndStaleSection({
 state,today,currentPerson,financials,editable,busy,online,
 onSelectDeal,onSelectProject,onLogCheckIn,onSnoozeDeal3d,onMarkLost,
 onReopenDeal,onSnoozeWinBack30d,onCloseForGood,onRenewalCheckIn,onRenewalDismiss
}:Props){
 const me=currentPerson.trim().toLowerCase();
 const isMine=(owner?:string)=>!me||Boolean(owner&&owner.trim().toLowerCase()===me);

 const {all:staleAll}=staleDealsSummary(state,today);
 const myStale=staleAll.filter(x=>isMine(x.deal.owner));
 const winBacks=computeWinBackPrompts(state,today).filter(x=>isMine(x.deal.owner));
 const renewals=computeRenewalPrompts(state,today).filter(x=>isMine(x.project.owner));

 if(!myStale.length&&!winBacks.length&&!renewals.length)return null;

 const disabled=!editable||busy||!online;

 return (
  <div className="stage4-prompts">
   {myStale.length>0&&(
    <div className="ledger-group">
     <div className="ledger-sec">Stale &amp; quiet deals · {myStale.length}</div>
     {myStale.map(item=>(
      <div
       key={`stale:${item.deal.id}`}
       className="ledger-row"
       role="button"
       tabIndex={0}
       onClick={()=>onSelectDeal(item.deal.id)}
       onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectDeal(item.deal.id);}}}
      >
       <span className={`ledger-tag${item.level==='stale'?' r':''}`}>
        {item.level==='stale'?`Stale · ${item.daysSince}d`:`Quiet · ${item.daysSince}d`}
       </span>
       <div className="ledger-row-main">
        <b>{item.deal.name}</b>
        <small>
         {state.companies.find(c=>c.id===item.deal.companyId)?.name||'Client'} · {item.deal.stage} · Last contact {item.daysSince}d ago ({item.lastActivityDate})
        </small>
       </div>
       {editable&&(
        <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
         <button type="button" className="ledger-btn p" disabled={disabled} onClick={()=>onLogCheckIn(item.deal)}>
          <MessageSquarePlus size={12}/> Check-in
         </button>
         <button type="button" className="ledger-btn" disabled={disabled} onClick={()=>onSnoozeDeal3d(item.deal)}>
          <Clock3 size={12}/> +3d
         </button>
         <button type="button" className="ledger-btn" disabled={disabled} onClick={()=>onMarkLost(item.deal)}>
          <AlertTriangle size={12}/> Lost
         </button>
        </div>
       )}
      </div>
     ))}
    </div>
   )}

   {winBacks.length>0&&(
    <div className="ledger-group">
     <div className="ledger-sec">Win-back prompts · {winBacks.length}</div>
     {winBacks.map(item=>(
      <div
       key={`wb:${item.deal.id}`}
       className="ledger-row"
       role="button"
       tabIndex={0}
       onClick={()=>onSelectDeal(item.deal.id)}
       onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectDeal(item.deal.id);}}}
      >
       <span className="ledger-tag r">Win-back</span>
       <div className="ledger-row-main">
        <b>
         {item.deal.name}
         {financials&&item.value>0&&<span className="repeat-badge">{money(item.value)}</span>}
        </b>
        <small>
         {item.companyName} · Retarget {item.retargetDate} · Lost ({item.lostFrom}): {item.lostReason}
         {item.lastTouchpoint?` · Last touch (${item.lastTouchpoint.channel}): ${item.lastTouchpoint.summary.slice(0,70)}`:''}
        </small>
       </div>
       {editable&&(
        <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
         <button type="button" className="ledger-btn p" disabled={disabled} onClick={()=>onReopenDeal(item.deal)}>
          <RotateCcw size={12}/> Re-open
         </button>
         <button type="button" className="ledger-btn" disabled={disabled} onClick={()=>onLogCheckIn(item.deal)}>
          Check-in
         </button>
         <button type="button" className="ledger-btn" disabled={disabled} onClick={()=>onSnoozeWinBack30d(item.deal)}>
          +30d
         </button>
         <button type="button" className="ledger-btn" disabled={disabled} onClick={()=>onCloseForGood(item.deal)} title="Close for good">
          <X size={12}/>
         </button>
        </div>
       )}
      </div>
     ))}
    </div>
   )}

   {renewals.length>0&&(
    <div className="ledger-group">
     <div className="ledger-sec">Renewal check-ins · {renewals.length}</div>
     {renewals.map(item=>(
      <div
       key={`ren:${item.project.id}`}
       className="ledger-row"
       role="button"
       tabIndex={0}
       onClick={()=>onSelectProject(item.project.id)}
       onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectProject(item.project.id);}}}
      >
       <span className="ledger-tag g"><Sparkles size={10} style={{verticalAlign:'-1px',marginRight:3}}/>Renewal</span>
       <div className="ledger-row-main">
        <b>Check in about a renewal — {item.companyName}</b>
        <small>
         {item.project.name} completed {item.daysSinceComplete}d ago ({item.completedAt})
        </small>
       </div>
       {editable&&(
        <div className="stage2-row-actions" onClick={e=>e.stopPropagation()}>
         <button type="button" className="ledger-btn p" disabled={disabled} onClick={()=>onRenewalCheckIn(item.project)}>
          Check-in
         </button>
         <button type="button" className="ledger-btn" disabled={disabled} onClick={()=>onRenewalDismiss(item.project)}>
          Dismiss
         </button>
        </div>
       )}
      </div>
     ))}
    </div>
   )}
  </div>
 );
}
