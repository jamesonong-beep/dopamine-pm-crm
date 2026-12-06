'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {
 DOPAMINE_REVIEW_STAGES,
 sheetReviewRowId,
 type SheetReviewContact,
 type SheetReviewPipeline,
} from '../../lib/sheet-review-data';
import './review.css';

type Decision=''|'keep'|'existing'|'info'|'skip';

interface SavedEntry{
 decision:Decision;
 fields:Record<string,string>;
 updatedBy:string;
 updatedAt:string;
}

const STATE_LABELS:Record<string,string>={
 keep:'Keep as new',
 existing:'Already exists',
 skip:'Skip',
 info:'Need info',
 unreviewed:'Not reviewed',
};

const norm=(s:unknown)=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
const normPhone=(s:unknown)=>String(s??'').replace(/\D/g,'');

function dupGroup(reason:string):string|null{
 const m=String(reason||'').match(/Possible duplicate group\s+(\d+)/i);
 return m?m[1]:null;
}

function csvCell(v:unknown):string{
 return '"'+String(v??'').replace(/"/g,'""')+'"';
}

function downloadCsv(name:string,headers:string[],rows:unknown[][]){
 const csv=[headers,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
 a.download=name;
 a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export default function ReviewConsole(){
 const [kind,setKind]=useState<'contacts'|'pipeline'>('contacts');
 const [idx,setIdx]=useState(0);
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState('all');
 const [contacts,setContacts]=useState<SheetReviewContact[]>([]);
 const [pipeline,setPipeline]=useState<SheetReviewPipeline[]>([]);
 const [entries,setEntries]=useState<Record<string,SavedEntry>>({});
 const [draftFields,setDraftFields]=useState<Record<string,string>>({});
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [accessError,setAccessError]=useState('');
 const [statusMsg,setStatusMsg]=useState('');

 const loadEntries=useCallback(async()=>{
  setLoading(true);
  setAccessError('');
  try{
   const res=await fetch('/api/sheet-review',{cache:'no-store'});
   const data=await res.json() as {
    contacts?:SheetReviewContact[];
    pipeline?:SheetReviewPipeline[];
    entries?:Record<string,SavedEntry>;
    error?:string;
   };
   if(!res.ok){
    setAccessError(data.error||'Unable to load shared review queue');
    return;
   }
   setContacts(data.contacts||[]);
   setPipeline(data.pipeline||[]);
   setEntries(data.entries||{});
  }catch{
   setAccessError('Network error loading shared review queue');
  }finally{
   setLoading(false);
  }
 },[]);

 useEffect(()=>{
  loadEntries();
 },[loadEntries]);

 const valFor=useCallback((k:'contacts'|'pipeline',r:SheetReviewContact|SheetReviewPipeline,key:string)=>{
  const id=sheetReviewRowId(k,r);
  const saved=entries[id]?.fields?.[key];
  if(saved!==undefined)return saved;
  return (r as unknown as Record<string,string>)[key]??'';
 },[entries]);

 const decisionFor=useCallback((k:'contacts'|'pipeline',r:SheetReviewContact|SheetReviewPipeline):Decision=>{
  return entries[sheetReviewRowId(k,r)]?.decision||'';
 },[entries]);

 const list=kind==='contacts'?contacts:pipeline;

 const filtered=useMemo(()=>{
  const q=query.toLowerCase();
  return list.filter(r=>{
   const d=decisionFor(kind,r);
   const matchesFilter=filter==='all'||(!d&&filter==='unreviewed')||d===filter;
   if(!matchesFilter)return false;
   if(!q)return true;
   const rawText=Object.values(r).join(' ').toLowerCase();
   const editedText=Object.keys(r).map(k=>String(valFor(kind,r,k))).join(' ').toLowerCase();
   return rawText.includes(q)||editedText.includes(q);
  });
 },[list,kind,query,filter,decisionFor,valFor]);

 const clampedIdx=filtered.length?Math.min(idx,filtered.length-1):0;
 const currentRow=filtered[clampedIdx]||null;
 const currentId=currentRow?sheetReviewRowId(kind,currentRow):'';

 useEffect(()=>{
  if(!currentRow){
   setDraftFields({});
   return;
  }
  if(kind==='contacts'){
   const c=currentRow as SheetReviewContact;
   const savedCo=entries[currentId]?.fields?.['Company'];
   setDraftFields({
    'Company':savedCo!==undefined?savedCo:(c['Suggested company (verify)']||c['Company']||''),
    'Contact name':valFor('contacts',c,'Contact name'),
    'Phone / Viber':valFor('contacts',c,'Phone / Viber'),
    'Role / title':valFor('contacts',c,'Role / title'),
    'Email':valFor('contacts',c,'Email'),
   });
  }else{
   const p=currentRow as SheetReviewPipeline;
   setDraftFields({
    'Opportunity':valFor('pipeline',p,'Opportunity'),
    'Location / company candidate':valFor('pipeline',p,'Location / company candidate'),
    'Dopamine stage (review needed)':valFor('pipeline',p,'Dopamine stage (review needed)'),
    'Owner':valFor('pipeline',p,'Owner'),
    'Est. value (PHP)':valFor('pipeline',p,'Est. value (PHP)'),
    'Next step':valFor('pipeline',p,'Next step'),
    'Next action date':valFor('pipeline',p,'Next action date'),
   });
  }
 },[currentId,currentRow,kind,entries,valFor]);

 const summary=useMemo(()=>{
  const counts:Record<string,number>={};
  for(const r of list){
   const d=decisionFor(kind,r)||'unreviewed';
   counts[d]=(counts[d]||0)+1;
  }
  return Object.entries(counts)
   .map(([k,v])=>`${STATE_LABELS[k]||k}: ${v}`)
   .join(' · ');
 },[list,kind,decisionFor]);

 async function saveDecision(dec:Decision){
  if(!currentRow||!currentId)return;
  if(kind==='pipeline'&&dec==='keep'&&!draftFields['Dopamine stage (review needed)']){
   setStatusMsg('Choose a Dopamine stage before keeping this deal.');
   return;
  }
  setSaving(true);
  setStatusMsg('');
  try{
   const res=await fetch('/api/sheet-review',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'decide',rowId:currentId,decision:dec,fields:draftFields}),
   });
   const data=await res.json() as {entry?:SavedEntry;error?:string};
   if(!res.ok||!data.entry){
    setStatusMsg(data.error||'Could not save decision');
    return;
   }
   setEntries(prev=>({...prev,[currentId]:data.entry!}));
   setStatusMsg(`Saved "${STATE_LABELS[dec]||dec}" for all co-owners.`);
  }catch{
   setStatusMsg('Network error saving decision');
  }finally{
   setSaving(false);
  }
 }

 async function handleDatasetFile(file:File|undefined){
  if(!file)return;
  setSaving(true);
  setStatusMsg('');
  try{
   const text=await file.text();
   let parsed:unknown;
   if(file.name.toLowerCase().endsWith('.html')){
    const m=text.match(/const DATA=(\{[\s\S]*?\});/);
    if(!m)throw new Error('Could not find DATA payload in HTML file');
    parsed=JSON.parse(m[1]);
   }else{
    parsed=JSON.parse(text);
   }
   const obj=parsed as {contacts?:unknown;pipeline?:unknown};
   const res=await fetch('/api/sheet-review',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'loadDataset',contacts:obj.contacts||[],pipeline:obj.pipeline||[]}),
   });
   const data=await res.json() as {loaded?:{contacts:number;pipeline:number};error?:string};
   if(!res.ok||!data.loaded){
    setStatusMsg(data.error||'Could not load review dataset');
    return;
   }
   setStatusMsg(`Loaded ${data.loaded.contacts} contacts and ${data.loaded.pipeline} pipeline rows into private storage.`);
   await loadEntries();
  }catch(e){
   setStatusMsg(e instanceof Error?e.message:'Invalid dataset file');
  }finally{
   setSaving(false);
  }
 }

 function jumpToContact(targetId:string){
  setKind('contacts');
  setQuery('');
  setFilter('all');
  const nextIdx=contacts.findIndex(r=>sheetReviewRowId('contacts',r)===targetId);
  if(nextIdx>=0)setIdx(nextIdx);
 }

 function exportKept(){
  if(kind==='contacts'){
   const headers=['Contact name','Company name','Brand name','Role / title','Email','Phone / Viber','Owner','Warmth'];
   const rows=contacts
    .filter(r=>decisionFor('contacts',r)==='keep')
    .map(r=>[
     valFor('contacts',r,'Contact name'),
     valFor('contacts',r,'Company'),
     '',
     valFor('contacts',r,'Role / title'),
     valFor('contacts',r,'Email'),
     valFor('contacts',r,'Phone / Viber'),
     '',
     'Unrated',
    ]);
   downloadCsv('dopamine-reviewed-contacts.csv',headers,rows);
  }else{
   const headers=['Deal name','Company name','Brand name','Owner','Value (PHP)','Stage','Next action','Next action date'];
   const rows=pipeline
    .filter(r=>decisionFor('pipeline',r)==='keep'&&valFor('pipeline',r,'Dopamine stage (review needed)'))
    .map(r=>[
     valFor('pipeline',r,'Opportunity'),
     valFor('pipeline',r,'Location / company candidate'),
     '',
     valFor('pipeline',r,'Owner'),
     valFor('pipeline',r,'Est. value (PHP)'),
     valFor('pipeline',r,'Dopamine stage (review needed)'),
     valFor('pipeline',r,'Next step'),
     valFor('pipeline',r,'Next action date'),
    ]);
   downloadCsv('dopamine-reviewed-deals.csv',headers,rows);
  }
 }

 function exportAll(){
  const keys=Object.keys(list[0]||{});
  const rows=list.map(r=>{
   const id=sheetReviewRowId(kind,r);
   const e=entries[id];
   return [
    id,
    e?.decision||'unreviewed',
    e?.updatedBy||'',
    e?.updatedAt||'',
    ...keys.map(k=>valFor(kind,r,k)),
   ];
  });
  downloadCsv(`${kind}-review-decisions.csv`,['Review ID','Decision','Updated by','Updated at',...keys],rows);
 }

 if(loading){
  return <div className="sr-page"><main className="sr-wrap"><div className="sr-card">Loading shared co-owner review queue…</div></main></div>;
 }

 if(accessError){
  return (
   <div className="sr-page">
    <main className="sr-wrap">
     <div className="sr-card">
      <h1>Co-owner access required</h1>
      <p className="sr-error">{accessError}</p>
      <a href="/" className="sr-btn" style={{display:'inline-block',textDecoration:'none'}}>Back to Dopamine</a>
     </div>
    </main>
   </div>
  );
 }

 const curEntry=currentId?entries[currentId]:undefined;
 const curDecision=curEntry?.decision||'';

 return (
  <div className="sr-page">
   <main className="sr-wrap">
    <div className="sr-top">
     <div>
      <h1>Sheet review queue</h1>
      <div className="sr-muted">Shared co-owner review for held contacts and unmapped pipeline rows before Dopamine import.</div>
     </div>
     <div className="sr-top-links">
      <a href="/">← Back to Dopamine</a>
      <a href="https://docs.google.com/spreadsheets/d/1qrFcPocAuEV4bSRILrK1Wo0Grli9BFLr0pSaS9ZUaCc/edit" target="_blank" rel="noreferrer">Open source copy ↗</a>
      <button type="button" className="sr-btn sr-btn-sm" onClick={loadEntries}>Refresh</button>
     </div>
    </div>

    <div className="sr-banner">
     <strong>Shared co-owner queue.</strong> Rows and decisions are stored in private Pilot storage so all co-owners see the same choices. Nothing is imported into Dopamine CRM until you export and run an import.
    </div>

    {contacts.length===0&&pipeline.length===0?(
     <div className="sr-card">
      <h2>No review dataset loaded yet</h2>
      <p className="sr-muted">Upload the private review JSON (or `dopamine-sheet-review.html`) to load rows into private Pilot storage for co-owners.</p>
      <input type="file" accept=".json,.html" disabled={saving} onChange={e=>handleDatasetFile(e.target.files?.[0])}/>
      {statusMsg&&<div className="sr-meta"><strong>{statusMsg}</strong></div>}
     </div>
    ):(
     <>
      <div className="sr-tabs">
       <button type="button" className={`sr-tab ${kind==='contacts'?'on':''}`} onClick={()=>{setKind('contacts');setIdx(0);setStatusMsg('');}}>
        Contacts ({contacts.length})
       </button>
       <button type="button" className={`sr-tab ${kind==='pipeline'?'on':''}`} onClick={()=>{setKind('pipeline');setIdx(0);setStatusMsg('');}}>
        Pipeline ({pipeline.length})
       </button>
      </div>

      <div className="sr-toolbar">
       <input value={query} onChange={e=>{setQuery(e.target.value);setIdx(0);}} placeholder="Search name, company, email, reason…" aria-label="Search review rows"/>
       <select value={filter} onChange={e=>{setFilter(e.target.value);setIdx(0);}} aria-label="Filter by status">
        <option value="all">All statuses</option>
        <option value="unreviewed">Not reviewed</option>
        <option value="keep">Keep as new</option>
        <option value="existing">Already exists</option>
        <option value="info">Need info</option>
        <option value="skip">Skip</option>
       </select>
       <span className="sr-count">{summary}</span>
      </div>

      <div className="sr-navrow">
       <button type="button" className="sr-btn" disabled={clampedIdx<=0} onClick={()=>setIdx(Math.max(0,clampedIdx-1))}>← Previous</button>
       <span className="sr-count">{filtered.length?`Item ${clampedIdx+1} of ${filtered.length} shown · ${list.length} total`:'No rows match'}</span>
       <button type="button" className="sr-btn" disabled={clampedIdx>=filtered.length-1} onClick={()=>setIdx(Math.min(filtered.length-1,clampedIdx+1))}>Next →</button>
      </div>

      {!currentRow?(
       <div className="sr-card">Nothing in this view. Change the search or status filter.</div>
      ):(
       <article className="sr-card">
        {kind==='contacts'?<ContactCard contact={currentRow as SheetReviewContact} allContacts={contacts} decision={curDecision} draftFields={draftFields} setDraftFields={setDraftFields} decisionFor={decisionFor} onJump={jumpToContact}/>:<PipelineCard pipeline={currentRow as SheetReviewPipeline} decision={curDecision} draftFields={draftFields} setDraftFields={setDraftFields}/>}

        <div className="sr-actions">
         <button type="button" disabled={saving} className={`sr-btn sr-btn-good ${curDecision==='keep'?'selected':''}`} onClick={()=>saveDecision('keep')}>
          {kind==='contacts'?'Keep as new':'Keep this deal'}
         </button>
         {kind==='contacts'&&(
          <button type="button" disabled={saving} className={`sr-btn ${curDecision==='existing'?'selected':''}`} onClick={()=>saveDecision('existing')}>
           Already exists
          </button>
         )}
         <button type="button" disabled={saving} className={`sr-btn sr-btn-warn ${curDecision==='info'?'selected':''}`} onClick={()=>saveDecision('info')}>
          Need info
         </button>
         <button type="button" disabled={saving} className={`sr-btn ${curDecision==='skip'?'selected':''}`} onClick={()=>saveDecision('skip')}>
          Skip
         </button>
        </div>

        <ul className="sr-help">
         {kind==='contacts'?(
          <>
           <li><strong>Keep as new</strong> adds this contact to the CSV for later import.</li>
           <li><strong>Already exists</strong> marks a duplicate you confirmed in Dopamine. Excluded from the import CSV.</li>
          </>
         ):(
          <li><strong>Keep this deal</strong> adds the deal to the CSV for later import. Choose a Dopamine stage first.</li>
         )}
         <li><strong>Need info</strong> holds the row for another review. Excluded from the import CSV for now.</li>
         <li><strong>Skip</strong> leaves the row out of the import CSV.</li>
        </ul>

        {curEntry?.updatedBy&&(
         <div className="sr-meta">
          Last saved by <strong>{curEntry.updatedBy}</strong>{curEntry.updatedAt?` · ${new Date(curEntry.updatedAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'})}`:''}
         </div>
        )}
        {statusMsg&&<div className="sr-meta"><strong>{statusMsg}</strong></div>}

        <div className="sr-navrow sr-navrow-bottom">
         <button type="button" className="sr-btn" disabled={clampedIdx<=0} onClick={()=>setIdx(Math.max(0,clampedIdx-1))}>← Previous item</button>
         <span className="sr-count">Item {clampedIdx+1} of {filtered.length}</span>
         <button type="button" className="sr-btn" disabled={clampedIdx>=filtered.length-1} onClick={()=>setIdx(Math.min(filtered.length-1,clampedIdx+1))}>Next item →</button>
        </div>
       </article>
      )}

      <div className="sr-export">
       <button type="button" className="sr-btn sr-btn-primary" onClick={exportKept}>Download kept rows as CSV</button>
       <button type="button" className="sr-btn" onClick={exportAll}>Download all decisions as CSV</button>
      </div>
     </>
    )}
   </main>
  </div>
 );
}

function ContactCard({
 contact:r,
 allContacts,
 decision,
 draftFields,
 setDraftFields,
 decisionFor,
 onJump,
}:{
 contact:SheetReviewContact;
 allContacts:SheetReviewContact[];
 decision:Decision;
 draftFields:Record<string,string>;
 setDraftFields:React.Dispatch<React.SetStateAction<Record<string,string>>>;
 decisionFor:(k:'contacts'|'pipeline',row:SheetReviewContact|SheetReviewPipeline)=>Decision;
 onJump:(id:string)=>void;
}){
 const grp=dupGroup(r['Review reason']);
 const myId=sheetReviewRowId('contacts',r);
 const myName=norm(r['Contact name']);
 const myEmail=norm(r['Email']);
 const myPhone=normPhone(r['Phone / Viber']);
 const myCo=norm(r['Company']);

 const matches=allContacts.filter(other=>{
  if(sheetReviewRowId('contacts',other)===myId)return false;
  if(grp&&dupGroup(other['Review reason'])===grp)return true;
  if(myEmail&&norm(other['Email'])===myEmail)return true;
  if(myPhone&&myPhone.length>=7&&normPhone(other['Phone / Viber'])===myPhone)return true;
  if(myName&&norm(other['Contact name'])===myName&&myCo&&norm(other['Company'])===myCo)return true;
  return false;
 });

 const matchReasons:string[]=[];
 if(myEmail&&matches.some(o=>norm(o['Email'])===myEmail))matchReasons.push('Email');
 if(myPhone&&myPhone.length>=7&&matches.some(o=>normPhone(o['Phone / Viber'])===myPhone))matchReasons.push('Phone');
 if(myName&&matches.some(o=>norm(o['Contact name'])===myName))matchReasons.push('Name');
 if(myCo&&matches.some(o=>norm(o['Company'])===myCo))matchReasons.push('Company');

 const rawPairs:[string,string][]=[
  ['Source tab',r['Source tab']],
  ['Source row',r['Source row']],
  ['Source status',r['Source status']],
  ['Industry',r['Industry']],
  ['Company (raw)',r['Company']],
  ['Suggested company',r['Suggested company (verify)']],
  ['Contact name (raw)',r['Contact name']],
  ['Role / title (raw)',r['Role / title']],
  ['Email (raw)',r['Email']],
  ['Phone / Viber (raw)',r['Phone / Viber']],
  ['Instructions',r['Instructions']],
  ['Notes',r['Notes']],
 ].filter(([,v])=>String(v||'').trim()!=='') as [string,string][];

 const set=(k:string,v:string)=>setDraftFields(prev=>({...prev,[k]:v}));

 return (
  <>
   <div className="sr-headrow">
    <div>
     <div className="sr-eyebrow">CONTACT · SOURCE {r['Source tab']} · ROW {r['Source row']}</div>
     <h2>{draftFields['Contact name']||r['Contact name']||'Unnamed contact'}</h2>
    </div>
    <span className={`sr-pill ${decision?'done':''}`}>{STATE_LABELS[decision||'unreviewed']}</span>
   </div>
   <div className="sr-reason"><strong>Review flag:</strong> {r['Review reason']}</div>

   <div className="sr-evidence">
    <h3>Evidence from source copy <span className="sr-badge">{r['Source tab']} · Row {r['Source row']}</span></h3>
    <ul className="sr-ev-list">
     {!norm(r['Contact name'])&&<li><strong>Missing required field:</strong> <code>Contact name</code> is blank in source tab <strong>{r['Source tab']}</strong>, row <strong>{r['Source row']}</strong>.</li>}
     {!norm(r['Company'])&&norm(r['Suggested company (verify)'])&&<li><strong>Company blank in source:</strong> Original <code>Company</code> cell is empty; sheet review suggested <strong>{r['Suggested company (verify)']}</strong>.</li>}
     {String(r['Source tab']||'').toUpperCase()==='PERSONAL'&&<li><strong>Personal tab origin:</strong> Row comes from the <code>PERSONAL</code> tab (row {r['Source row']}).</li>}
     {matches.length>0&&(
      <li>
       <strong>Matched {matches.length} other held row{matches.length>1?'s':''}</strong>{grp?` (Duplicate group ${grp})`:''} on:{' '}
       {matchReasons.length?matchReasons.map(x=><span key={x} className="sr-badge match" style={{marginRight:4}}>{x}</span>):'same group'}
      </li>
     )}
    </ul>

    {matches.length>0&&(
     <div className="sr-ev-table-wrap">
      <table className="sr-ev-table">
       <thead><tr><th>Source</th><th>Company</th><th>Contact</th><th>Email</th><th>Phone / Viber</th><th>Status</th><th/></tr></thead>
       <tbody>
        {[r,...matches].map(row=>{
         const rowId=sheetReviewRowId('contacts',row);
         const isCur=rowId===myId;
         const rowDec=decisionFor('contacts',row);
         return (
          <tr key={rowId} className={isCur?'is-current':''}>
           <td>{row['Source tab']} · Row {row['Source row']} {isCur&&<span className="sr-badge">This row</span>}</td>
           <td>{row['Company']||row['Suggested company (verify)']||'—'}</td>
           <td>{row['Contact name']||'—'}</td>
           <td>{row['Email']||'—'}</td>
           <td>{row['Phone / Viber']||'—'}</td>
           <td>{STATE_LABELS[rowDec||'unreviewed']}</td>
           <td>{!isCur&&<button type="button" className="sr-btn sr-btn-sm" onClick={()=>onJump(rowId)}>Jump</button>}</td>
          </tr>
         );
        })}
       </tbody>
      </table>
     </div>
    )}

    <div className="sr-ev-kv">
     {rawPairs.map(([k,v])=><div key={k}><strong>{k}:</strong> {v}</div>)}
    </div>
   </div>

   <div className="sr-grid">
    <div className="sr-field"><label>Company name to import</label><input value={draftFields['Company']??''} onChange={e=>set('Company',e.target.value)}/></div>
    <div className="sr-field"><label>Original company in sheet</label><div className="sr-readonly">{r['Company']||'—'}</div></div>
    <div className="sr-field"><label>Contact name</label><input value={draftFields['Contact name']??''} onChange={e=>set('Contact name',e.target.value)}/></div>
    <div className="sr-field"><label>Phone / Viber</label><input value={draftFields['Phone / Viber']??''} onChange={e=>set('Phone / Viber',e.target.value)}/></div>
    <div className="sr-field"><label>Role / title</label><input value={draftFields['Role / title']??''} onChange={e=>set('Role / title',e.target.value)}/></div>
    <div className="sr-field"><label>Email</label><input value={draftFields['Email']??''} onChange={e=>set('Email',e.target.value)}/></div>
    <div className="sr-field"><label>Source status</label><div className="sr-readonly">{r['Source status']||'—'}</div></div>
    <div className="sr-field"><label>Industry</label><div className="sr-readonly">{r['Industry']||'—'}</div></div>
    <div className="sr-field wide"><label>Instructions / next step from source</label><div className="sr-readonly">{r['Instructions']||'—'}</div></div>
    <div className="sr-field wide"><label>Source notes</label><div className="sr-readonly">{r['Notes']||'—'}</div></div>
   </div>
  </>
 );
}

function PipelineCard({
 pipeline:r,
 decision,
 draftFields,
 setDraftFields,
}:{
 pipeline:SheetReviewPipeline;
 decision:Decision;
 draftFields:Record<string,string>;
 setDraftFields:React.Dispatch<React.SetStateAction<Record<string,string>>>;
}){
 const rawStage=String(r['Source stage']||'').trim();
 const rawDate=String(r['Last update']||'').trim();
 const rawPairs:[string,string][]=[
  ['Source row',r['Source row']],
  ['Opportunity (raw)',r['Opportunity']],
  ['Location / company',r['Location / company candidate']],
  ['Contact / source',r['Contact / source (not imported)']],
  ['Requirement',r['Requirement']],
  ['Size',r['Size']],
  ['Est. value (PHP)',r['Est. value (PHP)']],
  ['Source stage (raw)',r['Source stage']],
  ['Owner',r['Owner']],
  ['Last update (raw)',r['Last update']],
  ['Next step',r['Next step']],
  ['Notes',r['Notes']],
 ].filter(([,v])=>String(v||'').trim()!=='') as [string,string][];

 const set=(k:string,v:string)=>setDraftFields(prev=>({...prev,[k]:v}));

 return (
  <>
   <div className="sr-headrow">
    <div>
     <div className="sr-eyebrow">PIPELINE · SOURCE ROW {r['Source row']}</div>
     <h2>{draftFields['Opportunity']||r['Opportunity']||'Unnamed opportunity'}</h2>
    </div>
    <span className={`sr-pill ${decision?'done':''}`}>{STATE_LABELS[decision||'unreviewed']}</span>
   </div>
   <div className="sr-reason"><strong>Review flag:</strong> {r['Review flag']}</div>

   <div className="sr-evidence">
    <h3>Evidence from source copy <span className="sr-badge">PIPELINE · Row {r['Source row']}</span></h3>
    <ul className="sr-ev-list">
     <li><strong>Stage mismatch:</strong> Source stage is <code>{rawStage||'(blank)'}</code>, which is not one of Dopamine’s 7 allowed stages.</li>
     {rawDate&&<li><strong>Non-import date field:</strong> Source <code>Last update</code> is <code>{rawDate}</code> (not <code>YYYY-MM-DD</code>).</li>}
     {!String(r['Opportunity']||'').trim()&&<li><strong>Blank opportunity:</strong> Source row {r['Source row']} has no <code>Opportunity</code> title.</li>}
    </ul>
    <div className="sr-ev-kv">
     {rawPairs.map(([k,v])=><div key={k}><strong>{k}:</strong> {v}</div>)}
    </div>
   </div>

   <div className="sr-grid">
    <div className="sr-field"><label>Deal name (Opportunity)</label><input value={draftFields['Opportunity']??''} onChange={e=>set('Opportunity',e.target.value)}/></div>
    <div className="sr-field"><label>Company candidate</label><input value={draftFields['Location / company candidate']??''} onChange={e=>set('Location / company candidate',e.target.value)}/></div>
    <div className="sr-field"><label>Source stage (in sheet)</label><div className="sr-readonly">{r['Source stage']||'—'}</div></div>
    <div className="sr-field">
     <label>Dopamine stage (required to keep)</label>
     <select value={draftFields['Dopamine stage (review needed)']??''} onChange={e=>set('Dopamine stage (review needed)',e.target.value)}>
      <option value="">Choose stage…</option>
      {DOPAMINE_REVIEW_STAGES.map(s=><option key={s} value={s}>{s}</option>)}
     </select>
    </div>
    <div className="sr-field"><label>Owner</label><input value={draftFields['Owner']??''} onChange={e=>set('Owner',e.target.value)}/></div>
    <div className="sr-field"><label>Est. value (PHP)</label><input value={draftFields['Est. value (PHP)']??''} onChange={e=>set('Est. value (PHP)',e.target.value)}/></div>
    <div className="sr-field wide"><label>Next action</label><input value={draftFields['Next step']??''} onChange={e=>set('Next step',e.target.value)}/></div>
    <div className="sr-field"><label>Next action date (YYYY-MM-DD)</label><input type="date" value={draftFields['Next action date']??''} onChange={e=>set('Next action date',e.target.value)}/></div>
    <div className="sr-field"><label>Last update in source</label><div className="sr-readonly">{r['Last update']||'—'}</div></div>
    <div className="sr-field wide"><label>Contact / source (not imported)</label><div className="sr-readonly">{r['Contact / source (not imported)']||'—'}</div></div>
    <div className="sr-field wide"><label>Requirement / size / notes</label><div className="sr-readonly">{[r['Requirement'],r['Size'],r['Notes']].filter(Boolean).join(' · ')||'—'}</div></div>
   </div>
  </>
 );
}
