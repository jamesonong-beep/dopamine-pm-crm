'use client';
import {useEffect,useState} from 'react';
import {Settings2,Mail,Clock3} from 'lucide-react';
import {defaultWorkflowRules,mergeWorkflowRules,type WorkflowRules} from '../lib/workflow-rules';

type Props={
 rules?:WorkflowRules;
 isOwner:boolean;
 busy:boolean;
 onSave:(rules:WorkflowRules)=>void|Promise<void>;
};

export default function WorkflowRulesPanel({rules,isOwner,busy,onSave}:Props){
 const merged=mergeWorkflowRules(rules);
 const [form,setForm]=useState<WorkflowRules>(merged);

 useEffect(()=>{
  setForm(mergeWorkflowRules(rules));
 },[rules]);

 const submit=(e:React.FormEvent)=>{
  e.preventDefault();
  onSave(form);
 };

 return (
  <section className="panel access" style={{marginTop:16}}>
   <div className="section-heading" style={{padding:'0 0 12px'}}>
    <div>
     <h2><Settings2 size={17} style={{display:'inline',marginRight:6,verticalAlign:'-3px'}}/>Settings &rarr; Workflow rules</h2>
     <p>Edit handoff reminders, overdue escalations, and email quiet hours without code changes.</p>
    </div>
    {!isOwner&&<span className="pill">View only (Owner editable)</span>}
   </div>

   <form onSubmit={submit} style={{display:'grid',gap:12}}>
    <div className="two-column">
     <label>
      Unaccepted handoff reminder (hours)
      <input type="number" min={1} max={720} disabled={!isOwner||busy} value={form.handoffReminderHours} onChange={e=>setForm({...form,handoffReminderHours:Number(e.target.value)||24})}/>
      <small className="muted">Reminds the delivery lead if handoff is not accepted.</small>
     </label>
     <label>
      Unaccepted handoff escalation to sales owner (hours)
      <input type="number" min={1} max={720} disabled={!isOwner||busy} value={form.handoffEscalateHours} onChange={e=>setForm({...form,handoffEscalateHours:Number(e.target.value)||48})}/>
      <small className="muted">Escalates back to the sales owner if still unaccepted.</small>
     </label>
     <label>
      Overdue task escalation to creator (days)
      <input type="number" min={1} max={90} disabled={!isOwner||busy} value={form.overdueEscalateDays} onChange={e=>setForm({...form,overdueEscalateDays:Number(e.target.value)||2})}/>
      <small className="muted">Owner is notified on due date; escalates to record creator after this many days.</small>
     </label>
     <label>
      Approval waiting reminder (days)
      <input type="number" min={1} max={90} disabled={!isOwner||busy} value={form.approvalReminderDays} onChange={e=>setForm({...form,approvalReminderDays:Number(e.target.value)||2})}/>
      <small className="muted">Reminds approver/owner if an approval sits pending.</small>
     </label>
     <label>
      Unlinked Quick Note reminder (hours)
      <input type="number" min={1} max={720} disabled={!isOwner||busy} value={form.unlinkedNoteReminderHours} onChange={e=>setForm({...form,unlinkedNoteReminderHours:Number(e.target.value)||24})}/>
      <small className="muted">Reminds the writer in My Day to link the note.</small>
     </label>
     <label>
      Escalation target
      <input type="text" value="Record creator only" disabled/>
      <small className="muted">Escalations always go to the record creator.</small>
     </label>
     <label>
      Stale deal soft warning (days without activity)
      <input type="number" min={1} max={180} disabled={!isOwner||busy} value={form.staleWarnDays} onChange={e=>setForm({...form,staleWarnDays:Number(e.target.value)||7})}/>
      <small className="muted">Active deals (stages 01–06) show a quiet warning after this many days.</small>
     </label>
     <label>
      Stale deal flag (days without activity)
      <input type="number" min={1} max={365} disabled={!isOwner||busy} value={form.staleFlagDays} onChange={e=>setForm({...form,staleFlagDays:Number(e.target.value)||14})}/>
      <small className="muted">Flags deal as Stale in Pipeline, My Day, and notifies the owner once.</small>
     </label>
     <label>
      Win-back prompt lead time (days before retarget date)
      <input type="number" min={0} max={60} disabled={!isOwner||busy} value={form.winBackLeadDays} onChange={e=>{const n=Number(e.target.value);setForm({...form,winBackLeadDays:e.target.value===''?0:Number.isFinite(n)?Math.max(0,Math.min(60,Math.floor(n))):0});}}/>
      <small className="muted">Surfaces Lost deals in My Day &amp; Notifications as their retarget date approaches.</small>
     </label>
     <label>
      Post-completion renewal prompt (days after project completes)
      <input type="number" min={1} max={365} disabled={!isOwner||busy} value={form.renewalPromptDays} onChange={e=>setForm({...form,renewalPromptDays:Number(e.target.value)||30})}/>
      <small className="muted">One-time renewal check-in reminder on finished projects.</small>
     </label>
    </div>

    <div className="two-column" style={{borderTop:'1px solid var(--border)',paddingTop:12}}>
     <label>
      <Clock3 size={13} style={{display:'inline',marginRight:4}}/> Email quiet hours start ({form.timezone})
      <input type="time" disabled={!isOwner||busy} value={form.quietHoursStart} onChange={e=>setForm({...form,quietHoursStart:e.target.value||'20:00'})}/>
      <small className="muted">In-app notices still appear; emails queue for the morning summary.</small>
     </label>
     <label>
      Email quiet hours end ({form.timezone})
      <input type="time" disabled={!isOwner||busy} value={form.quietHoursEnd} onChange={e=>setForm({...form,quietHoursEnd:e.target.value||'08:00'})}/>
     </label>
    </div>

    <div style={{borderTop:'1px solid var(--border)',paddingTop:12}}>
     <label>
      <Mail size={13} style={{display:'inline',marginRight:4}}/> Sending email address (optional, for Pilot mail provider)
      <input type="email" placeholder="Not configured — local Pilot cannot send real email" disabled={!isOwner||busy} value={form.senderEmail} onChange={e=>setForm({...form,senderEmail:e.target.value})}/>
      <small className="muted">Current Pilot status: no sending email address or mail provider is connected. Real email is disabled locally.</small>
     </label>
    </div>

    {isOwner&&(
     <div className="actions">
      <button type="submit" className="primary" disabled={busy}>Save workflow rules</button>
      <button type="button" disabled={busy} onClick={()=>setForm(defaultWorkflowRules())}>Reset to defaults</button>
     </div>
    )}
   </form>
  </section>
 );
}
