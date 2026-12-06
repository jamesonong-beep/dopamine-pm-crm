'use client';
import {useState} from 'react';
import {Calendar,Check,Copy,RefreshCw,Trash2} from 'lucide-react';
import type {CalendarTokenRecord} from '../lib/calendar-feed';

type Props={
 tokenMeta?:CalendarTokenRecord|null;
 freshToken:string;
 busy:boolean;
 signed:boolean;
 onGenerate:()=>Promise<void>|void;
 onRevoke:()=>Promise<void>|void;
};

export default function CalendarSubscribePanel({tokenMeta,freshToken,busy,signed,onGenerate,onRevoke}:Props){
 const [copied,setCopied]=useState(false);
 const [showTips,setShowTips]=useState(false);

 const origin=typeof window!=='undefined'?window.location.origin:'';
 const feedUrl=freshToken&&origin?`${origin}/api/calendar/${freshToken}`:'';

 const copyLink=async()=>{
  if(!feedUrl)return;
  try{
   await navigator.clipboard.writeText(feedUrl);
   setCopied(true);
   window.setTimeout(()=>setCopied(false),2000);
  }catch{
   setCopied(false);
  }
 };

 return (
  <section className="panel cal-sub-panel">
   <div className="section-heading">
    <div>
     <h2><Calendar size={17} style={{verticalAlign:'-3px',marginRight:6}}/>Subscribe to my calendar</h2>
     <p>One-way private <code>.ics</code> feed for your own tasks, follow-ups, deal dates, meetings, and Quick Note <code>/sched</code> items (Asia/Manila). Confidential notes and financials are never included.</p>
    </div>
   </div>
   <div className="cal-sub-body">
    {!signed?(
     <p className="muted">Sign in to generate your private calendar subscribe link.</p>
    ):(
     <>
      <div className="cal-sub-status">
       {tokenMeta?(
        <span>Active private link · created {new Date(tokenMeta.createdAt).toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})}</span>
       ):(
        <span>No subscribe link created yet.</span>
       )}
       <div className="cal-sub-actions">
        <button type="button" className="ledger-btn p" disabled={busy} onClick={onGenerate}>
         <RefreshCw size={13}/> {tokenMeta?'Regenerate link':'Generate link'}
        </button>
        {tokenMeta&&(
         <button type="button" className="ledger-btn" disabled={busy} onClick={onRevoke}>
          <Trash2 size={13}/> Revoke
         </button>
        )}
       </div>
      </div>

      {feedUrl&&(
       <div className="cal-sub-url-box">
        <div className="notice lavender" style={{margin:0}}>
         Copy this private link now — for security, the full link is only shown once when generated. Anyone with this link can view your feed; revoke or regenerate anytime.
        </div>
        <div className="cal-sub-url-row">
         <input type="text" readOnly value={feedUrl} aria-label="Private calendar subscribe URL" onFocus={e=>e.currentTarget.select()}/>
         <button type="button" className="ledger-btn p" onClick={copyLink}>
          {copied?<><Check size={13}/> Copied</>:<><Copy size={13}/> Copy link</>}
         </button>
        </div>
       </div>
      )}

      <details className="cal-sub-tips" open={showTips} onToggle={e=>setShowTips((e.currentTarget as HTMLDetailsElement).open)}>
       <summary>How to add in Google Calendar, Outlook, or Apple Calendar</summary>
       <ul>
        <li><strong>Google Calendar:</strong> On the left sidebar next to <em>Other calendars</em>, click <strong>+</strong> → <strong>From URL</strong> → paste your link → <strong>Add calendar</strong>.</li>
        <li><strong>Outlook:</strong> Go to <strong>Calendar</strong> → <strong>Add calendar</strong> → <strong>Subscribe from web</strong> → paste your link → <strong>Import</strong>.</li>
        <li><strong>Apple Calendar:</strong> In the menu bar choose <strong>File → New Calendar Subscription…</strong> → paste your link → set Auto-refresh to every hour.</li>
       </ul>
      </details>
     </>
    )}
   </div>
  </section>
 );
}
