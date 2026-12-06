'use client';
import {useMemo,useState} from 'react';
import {AlertTriangle,Clock3,UserX,FileText,ArrowRight} from 'lucide-react';
import type {State} from '../lib/model';
import {buildAccountabilitySummary,type AccountabilityLink} from '../lib/accountability';
import {staleDealsSummary} from '../lib/stale-deals';

type Props={
 state:State;
 today:string;
 onOpenTarget:(link:AccountabilityLink)=>void;
 onLinkQuickNote:(noteId:string)=>void;
};

export default function AccountabilityPanel({state,today,onOpenTarget,onLinkQuickNote}:Props){
 const [person,setPerson]=useState('');
 const summary=useMemo(()=>buildAccountabilitySummary(state,{person,today}),[state,person,today]);
 const staleSummary=useMemo(()=>{
  const full=staleDealsSummary(state,today);
  const byOwner=person?full.byOwner.filter(g=>g.owner===person):full.byOwner;
  return {byOwner,total:byOwner.reduce((s,g)=>s+g.deals.length,0)};
 },[state,person,today]);

 const totalIssues=
  summary.overdueByOwner.reduce((sum,g)=>sum+g.items.length,0)
  +summary.unacceptedHandoffs.length
  +summary.waitingAndApprovals.length
  +summary.unownedRecords.length
  +summary.unlinkedQuickNotes.length;

 return (
  <section className="panel" style={{marginTop:16}}>
   <div className="section-heading">
    <div>
     <h2>Accountability</h2>
     <p>Overdue work by owner, unaccepted handoffs, open blockers/approvals, unowned records, and unlinked Quick Notes across your permitted records.</p>
    </div>
    <div style={{display:'flex',gap:8,alignItems:'center'}}>
     <label style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:12}}>
      Filter by person
      <select aria-label="Filter accountability by person" value={person} onChange={e=>setPerson(e.target.value)}>
       <option value="">All people</option>
       {summary.people.map(name=><option key={name} value={name}>{name}</option>)}
      </select>
     </label>
    </div>
   </div>

   {totalIssues===0&&<div className="empty">Everything visible is on track — no overdue items, unaccepted handoffs, unowned records, or unlinked notes.</div>}

   <div className="two-column" style={{marginTop:8}}>
    <div>
     <h3 style={{fontSize:14,marginBottom:8,display:'flex',alignItems:'center',gap:6}}>
      <AlertTriangle size={15}/> Overdue by owner ({summary.overdueByOwner.reduce((s,g)=>s+g.items.length,0)})
     </h3>
     {summary.overdueByOwner.map(group=>(
      <div key={group.owner} style={{marginBottom:10}}>
       <strong style={{fontSize:12}}>{group.owner} ({group.items.length})</strong>
       {group.items.map(item=>(
        <div key={item.id} className="row" style={{padding:'6px 0',borderBottom:'1px solid var(--border)',alignItems:'center',justifyContent:'space-between',gap:8}}>
         <div className="grow">
          <div style={{fontSize:13}}>{item.title}</div>
          <small className="muted">{item.kind} · {item.overdueDays}d overdue · due {item.due}</small>
         </div>
         <button type="button" onClick={()=>onOpenTarget(item)}>Open <ArrowRight size={12}/></button>
        </div>
       ))}
      </div>
     ))}
     {!summary.overdueByOwner.length&&<p className="muted" style={{fontSize:12}}>No overdue items.</p>}

     <h3 style={{fontSize:14,margin:'14px 0 8px',display:'flex',alignItems:'center',gap:6}}>
      <Clock3 size={15}/> Unaccepted handoffs ({summary.unacceptedHandoffs.length})
     </h3>
     {summary.unacceptedHandoffs.map(h=>(
      <div key={h.id} className="row" style={{padding:'6px 0',borderBottom:'1px solid var(--border)',alignItems:'center',justifyContent:'space-between',gap:8}}>
       <div className="grow">
        <div style={{fontSize:13}}><strong>{h.projectName}</strong></div>
        <small className="muted">Lead: {h.deliveryLead} · Sales: {h.salesOwner} · waiting {h.waitHours}h</small>
       </div>
       <button type="button" onClick={()=>onOpenTarget(h)}>Open <ArrowRight size={12}/></button>
      </div>
     ))}
     {!summary.unacceptedHandoffs.length&&<p className="muted" style={{fontSize:12}}>All handoffs accepted.</p>}

     <h3 style={{fontSize:14,margin:'14px 0 8px',display:'flex',alignItems:'center',gap:6}}>
      <AlertTriangle size={15}/> Stale &amp; quiet deals by owner ({staleSummary.total})
     </h3>
     {staleSummary.byOwner.map(group=>(
      <div key={group.owner} style={{marginBottom:10}}>
       <strong style={{fontSize:12}}>{group.owner} ({group.stale} stale · {group.warning} quiet)</strong>
       {group.deals.map(item=>(
        <div key={item.deal.id} className="row" style={{padding:'6px 0',borderBottom:'1px solid var(--border)',alignItems:'center',justifyContent:'space-between',gap:8}}>
         <div className="grow">
          <div style={{fontSize:13}}>{item.deal.name}</div>
          <small className="muted">{item.level==='stale'?'Stale':'Quiet'} · {item.daysSince}d since last activity · {item.deal.stage}</small>
         </div>
         <button type="button" onClick={()=>onOpenTarget({section:'CRM Pipeline',targetType:'opportunity',targetId:item.deal.id,opportunityId:item.deal.id})}>Open <ArrowRight size={12}/></button>
        </div>
       ))}
      </div>
     ))}
     {!staleSummary.byOwner.length&&<p className="muted" style={{fontSize:12}}>No stale or quiet deals.</p>}
    </div>

    <div>
     <h3 style={{fontSize:14,marginBottom:8}}>Blockers &amp; approvals waiting ({summary.waitingAndApprovals.length})</h3>
     {summary.waitingAndApprovals.map(w=>(
      <div key={w.id} className="row" style={{padding:'6px 0',borderBottom:'1px solid var(--border)',alignItems:'center',justifyContent:'space-between',gap:8}}>
       <div className="grow">
        <div style={{fontSize:13}}>{w.title}</div>
        <small className="muted">{w.kind} · waiting on {w.person} · owner {w.owner} · {w.ageDays}d old</small>
       </div>
       <button type="button" onClick={()=>onOpenTarget(w)}>Open <ArrowRight size={12}/></button>
      </div>
     ))}
     {!summary.waitingAndApprovals.length&&<p className="muted" style={{fontSize:12}}>No open blockers or pending approvals.</p>}

     <h3 style={{fontSize:14,margin:'14px 0 8px',display:'flex',alignItems:'center',gap:6}}>
      <UserX size={15}/> Records with no owner ({summary.unownedRecords.length})
     </h3>
     {summary.unownedRecords.map(u=>(
      <div key={`${u.kind}:${u.id}`} className="row" style={{padding:'6px 0',borderBottom:'1px solid var(--border)',alignItems:'center',justifyContent:'space-between',gap:8}}>
       <div className="grow">
        <div style={{fontSize:13}}>{u.title}</div>
        <small className="muted">{u.kind} · {u.section} · needs owner</small>
       </div>
       <button type="button" onClick={()=>onOpenTarget({section:u.section,targetType:u.kind,targetId:u.id,projectId:u.projectId,opportunityId:u.opportunityId})}>Assign <ArrowRight size={12}/></button>
      </div>
     ))}
     {!summary.unownedRecords.length&&<p className="muted" style={{fontSize:12}}>All records have an accountable owner.</p>}

     <h3 style={{fontSize:14,margin:'14px 0 8px',display:'flex',alignItems:'center',gap:6}}>
      <FileText size={15}/> Unlinked Quick Notes ({summary.unlinkedQuickNotes.length})
     </h3>
     {summary.unlinkedQuickNotes.map(n=>(
      <div key={n.id} className="row" style={{padding:'6px 0',borderBottom:'1px solid var(--border)',alignItems:'center',justifyContent:'space-between',gap:8}}>
       <div className="grow">
        <div style={{fontSize:13}}>{n.preview}</div>
        <small className="muted">Writer: {n.writer} · unlinked {n.ageHours}h</small>
       </div>
       <button type="button" onClick={()=>onLinkQuickNote(n.id)}>Link note</button>
      </div>
     ))}
     {!summary.unlinkedQuickNotes.length&&<p className="muted" style={{fontSize:12}}>No unlinked Quick Notes.</p>}
    </div>
   </div>
  </section>
 );
}
