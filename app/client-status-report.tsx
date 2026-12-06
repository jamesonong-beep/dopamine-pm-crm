'use client';
import {useMemo,useState} from 'react';
import {Check,Copy,Printer} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {ResponsiveModal} from '@/components/ui/responsive-modal';
import {category,pipelineStages,type Opportunity,type Project,type State} from '../lib/model';
import {formatWaitingAge} from '../lib/workspace-links';

type ClientStatusReportProps={
 open:boolean;
 project?:Project|null;
 opportunity?:Opportunity|null;
 state:State;
 today:string;
 canFinancials?:boolean;
 onClose:()=>void;
};

const fmtMoney=(n:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0}).format(n||0);

export default function ClientStatusReport({open,project,opportunity,state,today,canFinancials=false,onClose}:ClientStatusReportProps){
 const [includeTimeline,setIncludeTimeline]=useState(true);
 const [includeCompleted,setIncludeCompleted]=useState(true);
 const [includeNextSteps,setIncludeNextSteps]=useState(true);
 const [includeBlockers,setIncludeBlockers]=useState(true);
 const [includeWaiting,setIncludeWaiting]=useState(true);
 const [includeDocs,setIncludeDocs]=useState(true);
 const [summaryNote,setSummaryNote]=useState('');
 const [copied,setCopied]=useState(false);

 const isDeal=Boolean(!project&&opportunity);
 const company=state.companies.find(c=>c.id===(project?.companyId||opportunity?.companyId));
 const brand=state.brands.find(b=>b.id===(project?.brandId||opportunity?.brandId));
 const linkedProjects=useMemo(
  ()=>project?[project]:opportunity?state.projects.filter(p=>p.opportunityId===opportunity.id):[],
  [project,opportunity,state.projects]
 );
 const linkedProjectIds=useMemo(()=>new Set(linkedProjects.map(p=>p.id)),[linkedProjects]);

 const tasks=useMemo(()=>state.tasks.filter(t=>linkedProjectIds.has(t.projectId)),[state.tasks,linkedProjectIds]);
 const completedTasks=tasks.filter(t=>category(state,t.status)==='done');
 const openTasks=tasks.filter(t=>category(state,t.status)!=='done');
 // Strictly client-facing items only: never include confidential notes, internal-only timeline entries, internal documents, or supplier costs.
 const clientWaiting=state.waiting.filter(w=>linkedProjectIds.has(w.projectId)&&!w.resolved&&w.party==='Client');
 const openApprovals=state.approvals.filter(a=>linkedProjectIds.has(a.projectId)&&a.status!=='Approved');
 const clientDocs=(state.documents||[]).filter(d=>
  d.audience==='client-sharing'&&d.links.some(l=>(l.type==='project'&&linkedProjectIds.has(l.id))||(opportunity&&l.type==='opportunity'&&l.id===opportunity.id))
 );

 const stageIndex=opportunity?Math.max(0,(pipelineStages as readonly string[]).indexOf(opportunity.stage)):0;
 const progressText=project
  ? `${completedTasks.length} of ${tasks.length} tasks complete`
  : opportunity
   ? opportunity.stage==='Lost'
    ? 'Closed (Lost)'
    : `${stageIndex+1} of ${pipelineStages.length} pipeline stages (${opportunity.stage})`
   : '';

 const asOf=new Date().toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'})+' PHT';
 const title=project?project.name:opportunity?opportunity.name:'';

 const plainText=useMemo(()=>{
  if(!project&&!opportunity)return '';
  const lines:string[]=[];
  lines.push(`${isDeal?'CLIENT DEAL STATUS REPORT':'CLIENT PROJECT STATUS REPORT'}: ${title}`);
  lines.push(`${company?.name||'Client'}${brand?` / ${brand.name}`:''} · As of ${asOf}`);
  lines.push('');
  if(summaryNote.trim()){
   lines.push(`Summary: ${summaryNote.trim()}`);
   lines.push('');
  }
  if(includeTimeline){
   if(project){
    lines.push(`Status: ${project.status} | Progress: ${progressText}`);
    lines.push(`Timeline: ${project.start} – ${project.due} | Lead: ${project.owner}`);
   }else if(opportunity){
    lines.push(`Stage: ${opportunity.stage} | Progress: ${progressText}`);
    lines.push(`Owner: ${opportunity.owner}${opportunity.deliveryStart||opportunity.deliveryDue?` | Target delivery: ${opportunity.deliveryStart||'TBD'} – ${opportunity.deliveryDue||'TBD'}`:''}`);
   }
   lines.push('');
  }
  if(includeCompleted){
   lines.push(`Completed (${completedTasks.length}):`);
   if(completedTasks.length)for(const t of completedTasks)lines.push(`- ${t.name}`);
   else if(opportunity?.stageHistory?.length)for(const h of opportunity.stageHistory)lines.push(`- Reached ${h.to} (${h.at.slice(0,10)})`);
   else lines.push('- None yet.');
   lines.push('');
  }
  if(includeNextSteps){
   lines.push('Next steps:');
   if(opportunity?.nextAction)lines.push(`- ${opportunity.nextAction}${opportunity.nextActionDate?` (target ${opportunity.nextActionDate})`:''}`);
   for(const t of openTasks.slice(0,10))lines.push(`- ${t.name} (${t.status}, target ${t.due})`);
   if(!opportunity?.nextAction&&!openTasks.length)lines.push('- No open next steps.');
   lines.push('');
  }
  if(includeBlockers){
   lines.push(`Open blockers & approvals (${openApprovals.length+clientWaiting.length}):`);
   for(const a of openApprovals)lines.push(`- Approval: ${a.name} v${a.version} — ${a.status} (Reviewer: ${a.reviewer}, due ${a.due})`);
   for(const w of clientWaiting)lines.push(`- Waiting on client: ${w.name} (${w.person}, needed by ${w.due})`);
   if(!openApprovals.length&&!clientWaiting.length)lines.push('- No open client blockers.');
   lines.push('');
  }
  if(includeWaiting&&clientWaiting.length){
   lines.push(`Waiting on client (${clientWaiting.length}):`);
   for(const w of clientWaiting)lines.push(`- ${w.name} — ${w.person} · Needed by ${w.due} (${formatWaitingAge(w.requested,today)})`);
   lines.push('');
  }
  if(includeDocs&&clientDocs.length){
   lines.push(`Shared documents (${clientDocs.length}):`);
   for(const d of clientDocs)lines.push(`- ${d.title} (v${d.version}, ${d.status}): ${d.url}`);
  }
  return lines.join('\n').trim();
 },[project,opportunity,isDeal,title,company,brand,asOf,summaryNote,includeTimeline,progressText,includeCompleted,completedTasks,includeNextSteps,openTasks,includeBlockers,openApprovals,clientWaiting,includeWaiting,today,includeDocs,clientDocs]);

 if(!project&&!opportunity)return null;

 const copyText=async()=>{
  try{
   await navigator.clipboard.writeText(plainText);
   setCopied(true);
   window.setTimeout(()=>setCopied(false),2000);
  }catch{
   setCopied(false);
  }
 };

 return <ResponsiveModal open={open} onOpenChange={(next)=>{if(!next)onClose();}} title={`Client Status Report: ${title}`}>
  <div style={{display:'flex',flexDirection:'column',gap:'0.85rem'}}>
   <div className="notice lavender">
    Confidential notes, internal-only timeline entries, internal documents, financials, and supplier costs are always excluded.
   </div>

   <div className="permission-list" style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(185px,1fr))',gap:'0.35rem'}}>
    <label><input type="checkbox" checked={includeTimeline} onChange={e=>setIncludeTimeline(e.target.checked)}/>Status &amp; progress</label>
    <label><input type="checkbox" checked={includeCompleted} onChange={e=>setIncludeCompleted(e.target.checked)}/>Completed ({completedTasks.length})</label>
    <label><input type="checkbox" checked={includeNextSteps} onChange={e=>setIncludeNextSteps(e.target.checked)}/>Next steps ({openTasks.length+(opportunity?.nextAction?1:0)})</label>
    <label><input type="checkbox" checked={includeBlockers} onChange={e=>setIncludeBlockers(e.target.checked)}/>Open blockers ({openApprovals.length+clientWaiting.length})</label>
    <label><input type="checkbox" checked={includeWaiting} onChange={e=>setIncludeWaiting(e.target.checked)}/>Waiting on client ({clientWaiting.length})</label>
    <label><input type="checkbox" checked={includeDocs} onChange={e=>setIncludeDocs(e.target.checked)}/>Shared links ({clientDocs.length})</label>
   </div>

   <label style={{display:'flex',flexDirection:'column',gap:'0.25rem',fontSize:13}}>
    Optional executive summary note for client
    <textarea rows={2} placeholder="Add a short status update or next milestone highlight…" value={summaryNote} onChange={e=>setSummaryNote(e.target.value)}/>
   </label>

   <div className="panel printable-status-report" style={{padding:'1.1rem',border:'1px solid #d9cbb8',background:'#fff'}}>
    <div style={{borderBottom:'1px solid #e6dac8',paddingBottom:'0.6rem',marginBottom:'0.75rem'}}>
     <div style={{fontSize:11,letterSpacing:'0.08em',color:'#AA3931',fontWeight:700}}>{isDeal?'CLIENT DEAL STATUS REPORT':'CLIENT PROJECT STATUS REPORT'}</div>
     <h3 style={{margin:'0.2rem 0'}}>{title}</h3>
     <small>{company?.name||'Client'}{brand?` / ${brand.name}`:''}{project?.engagement?` · ${project.engagement}`:''} · As of {asOf}</small>
    </div>

    {summaryNote.trim()&&<p style={{marginBottom:'0.75rem'}}><strong>Summary:</strong> {summaryNote.trim()}</p>}

    {includeTimeline&&<div style={{marginBottom:'0.75rem',fontSize:13}}>
     {project?(
      <><strong>Status:</strong> {project.status} · <strong>Progress:</strong> {progressText} · <strong>Timeline:</strong> {project.start} – {project.due} · <strong>Lead:</strong> {project.owner}</>
     ):opportunity?(
      <><strong>Stage:</strong> {opportunity.stage} · <strong>Progress:</strong> {progressText} · <strong>Owner:</strong> {opportunity.owner}</>
     ):null}
    </div>}

    {includeCompleted&&<div style={{marginBottom:'0.75rem'}}>
     <strong style={{fontSize:13}}>Completed ({completedTasks.length})</strong>
     <ul style={{margin:'0.35rem 0 0 1.1rem',fontSize:13}}>
      {completedTasks.map(t=><li key={t.id}>{t.name}</li>)}
      {!completedTasks.length&&opportunity?.stageHistory?.map((h,i)=><li key={i}>Reached {h.to} ({h.at.slice(0,10)})</li>)}
      {!completedTasks.length&&!opportunity?.stageHistory?.length&&<li>No completed items recorded yet.</li>}
     </ul>
    </div>}

    {includeNextSteps&&<div style={{marginBottom:'0.75rem'}}>
     <strong style={{fontSize:13}}>Next Steps</strong>
     <ul style={{margin:'0.35rem 0 0 1.1rem',fontSize:13}}>
      {opportunity?.nextAction&&<li>{opportunity.nextAction}{opportunity.nextActionDate?` (Target: ${opportunity.nextActionDate})`:''}</li>}
      {openTasks.map(t=><li key={t.id}>{t.name} — <em>{t.status}</em> (Target: {t.due})</li>)}
      {!opportunity?.nextAction&&!openTasks.length&&<li>No open next steps.</li>}
     </ul>
    </div>}

    {includeBlockers&&<div style={{marginBottom:'0.75rem'}}>
     <strong style={{fontSize:13}}>Open Blockers &amp; Approvals ({openApprovals.length+clientWaiting.length})</strong>
     <ul style={{margin:'0.35rem 0 0 1.1rem',fontSize:13}}>
      {openApprovals.map(a=><li key={a.id}>{a.name} (v{a.version}) — {a.status} · Reviewer: {a.reviewer} · Due {a.due}</li>)}
      {clientWaiting.map(w=><li key={w.id}>{w.name} — Waiting on {w.person} · Needed by {w.due}</li>)}
      {!openApprovals.length&&!clientWaiting.length&&<li>No open blockers.</li>}
     </ul>
    </div>}

    {includeWaiting&&<div style={{marginBottom:'0.75rem'}}>
     <strong style={{fontSize:13}}>Waiting on Client ({clientWaiting.length})</strong>
     <ul style={{margin:'0.35rem 0 0 1.1rem',fontSize:13}}>
      {clientWaiting.map(w=><li key={w.id}>{w.name} — {w.person} · Needed by {w.due} ({formatWaitingAge(w.requested,today)})</li>)}
      {!clientWaiting.length&&<li>No pending client inputs.</li>}
     </ul>
    </div>}

    {includeDocs&&<div>
     <strong style={{fontSize:13}}>Shared Documents ({clientDocs.length})</strong>
     <ul style={{margin:'0.35rem 0 0 1.1rem',fontSize:13}}>
      {clientDocs.map(d=><li key={d.id}><a href={d.url} target="_blank" rel="noopener noreferrer">{d.title} (v{d.version} · {d.status})</a></li>)}
      {!clientDocs.length&&<li>No client-sharing document links attached.</li>}
     </ul>
    </div>}
   </div>

   <div className="modal-actions">
    <Button type="button" variant="outline" onClick={onClose}>Close</Button>
    <Button type="button" variant="outline" onClick={copyText}>
     {copied?<><Check size={15}/> Copied text</>:<><Copy size={15}/> Copy text</>}
    </Button>
    <Button type="button" onClick={()=>window.print()}><Printer size={15}/> Print / Save as PDF</Button>
   </div>
  </div>
 </ResponsiveModal>;
}
