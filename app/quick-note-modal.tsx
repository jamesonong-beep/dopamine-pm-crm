'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Mic,MicOff,Sparkles,Undo2,Link2,AlertTriangle} from 'lucide-react';
import {ResponsiveModal} from '../components/ui/responsive-modal';
import type {State} from '../lib/model';
import {parseQuickNoteLines,type QuickNote,type QuickNoteLink,type QuickNoteLinkType} from '../lib/quick-note';
import {clearQuickNoteDraft,loadQuickNoteDraft,saveQuickNoteDraft} from '../lib/offline-queue';

type Props={
 open:boolean;
 mode?:'compose'|'link';
 onClose:()=>void;
 state:State;
 accountKey?:string;
 currentPerson:string;
 today:string;
 busy:boolean;
 online?:boolean;
 queuedCount?:number;
 editingNote?:QuickNote|null;
 onSave:(payload:{id?:string;clientId?:string;text:string;link?:QuickNoteLink;createItems:boolean})=>Promise<string|void>;
 onLink:(noteId:string, link:QuickNoteLink)=>Promise<void>;
 onUndo:(noteId:string)=>Promise<void>;
};

const DRAFT_KEY='dopamine:quick-note-draft:v1';

type SpeechRecognitionLike={
 continuous:boolean;
 interimResults:boolean;
 lang:string;
 onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
 onerror:((e:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;
 stop:()=>void;
};

export default function QuickNoteModal({
 open,
 mode='compose',
 onClose,
 state,
 accountKey='anon',
 currentPerson,
 today,
 busy,
 online=true,
 queuedCount=0,
 editingNote,
 onSave,
 onLink,
 onUndo
}:Props){
 const isLinkMode=mode==='link'&&Boolean(editingNote);
 const [text,setText]=useState('');
 const [linkType,setLinkType]=useState<''|QuickNoteLinkType>('');
 const [linkId,setLinkId]=useState('');
 const [savedNoteId,setSavedNoteId]=useState<string>('');
 const [createdBatchCount,setCreatedBatchCount]=useState<number>(0);
 const [batchCreatedForText,setBatchCreatedForText]=useState<string>('');
 const [listening,setListening]=useState(false);
 const [voiceError,setVoiceError]=useState('');
 const [autosavedAt,setAutosavedAt]=useState('');
 const [draftClientId,setDraftClientId]=useState(()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`qn-${Date.now()}`);
 const recRef=useRef<SpeechRecognitionLike|null>(null);
 const draftStorageKey=`${DRAFT_KEY}:${accountKey||'anon'}`;

 const speechSupported=typeof window!=='undefined'&&Boolean((window as unknown as Record<string,unknown>).SpeechRecognition||(window as unknown as Record<string,unknown>).webkitSpeechRecognition);

 useEffect(()=>{
  if(!open)return;
  setCreatedBatchCount(0);
  setBatchCreatedForText('');
  setVoiceError('');
  setDraftClientId(typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`qn-${Date.now()}`);
  if(editingNote){
   setText(editingNote.text);
   setLinkType(editingNote.link?.type||'opportunity');
   setLinkId(editingNote.link?.id||'');
   setSavedNoteId(editingNote.id);
   setAutosavedAt('');
   return;
  }
  setSavedNoteId('');
  try{
   const raw=window.localStorage.getItem(draftStorageKey);
   if(raw){
    const draft=JSON.parse(raw) as {text?:string;linkType?:''|QuickNoteLinkType;linkId?:string};
    setText(draft.text||'');
    setLinkType(draft.linkType||'');
    setLinkId(draft.linkId||'');
   }else{
    loadQuickNoteDraft(accountKey).then(d=>{
     if(d?.text){
      setText(d.text);
      setLinkType(d.link?.type||'');
      setLinkId(d.link?.id||'');
     }else{
      setText('');setLinkType('');setLinkId('');
     }
    }).catch(()=>{setText('');setLinkType('');setLinkId('');});
   }
  }catch{setText('');setLinkType('');setLinkId('');}
 },[open,editingNote,mode,accountKey,draftStorageKey]);

 // Autosave draft locally while typing (compose mode only)
 useEffect(()=>{
  if(!open||isLinkMode||editingNote)return;
  const timer=setTimeout(()=>{
   try{
    if(text.trim()){
     window.localStorage.setItem(draftStorageKey,JSON.stringify({text,linkType,linkId}));
     void saveQuickNoteDraft({text,link:linkType&&linkId?{type:linkType,id:linkId}:undefined,createItems:true},accountKey);
     setAutosavedAt(new Date().toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'}));
    }else{
     window.localStorage.removeItem(draftStorageKey);
     void clearQuickNoteDraft(accountKey);
     setAutosavedAt('');
    }
   }catch{}
  },500);
  return ()=>clearTimeout(timer);
 },[open,isLinkMode,editingNote,text,linkType,linkId,accountKey,draftStorageKey]);

 useEffect(()=>{
  return ()=>{try{recRef.current?.stop();}catch{}};
 },[]);

 const parsed=useMemo(()=>parseQuickNoteLines(text,state.people,currentPerson,today),[text,state.people,currentPerson,today]);

 const toggleVoice=()=>{
  setVoiceError('');
  if(listening){
   try{recRef.current?.stop();}catch{}
   setListening(false);
   return;
  }
  const win=window as unknown as {SpeechRecognition?:new()=>SpeechRecognitionLike;webkitSpeechRecognition?:new()=>SpeechRecognitionLike};
  const Ctor=win.SpeechRecognition||win.webkitSpeechRecognition;
  if(!Ctor){
   setVoiceError('Browser speech recognition is unavailable here. Type your note below.');
   return;
  }
  try{
   const rec=new Ctor();
   rec.continuous=true;
   rec.interimResults=false;
   rec.lang='en-US';
   rec.onresult=(e)=>{
    let appended='';
    for(let i=0;i<e.results.length;i++){
     const seg=e.results[i]?.[0]?.transcript;
     if(seg)appended+=(appended?' ':'')+seg.trim();
    }
    if(appended){
     setText(prev=>prev?`${prev}\n${appended}`:appended);
    }
   };
   rec.onerror=(e)=>{
    setVoiceError(`Voice input stopped (${e.error}). You can keep typing.`);
    setListening(false);
   };
   rec.onend=()=>setListening(false);
   recRef.current=rec;
   rec.start();
   setListening(true);
  }catch{
   setVoiceError('Could not start voice input. You can keep typing.');
   setListening(false);
  }
 };

 const linkOptions=useMemo(()=>{
  if(linkType==='opportunity')return state.opportunities.map(o=>({id:o.id,label:o.name}));
  if(linkType==='project')return state.projects.map(p=>({id:p.id,label:p.name}));
  if(linkType==='contact')return state.contacts.map(c=>({id:c.id,label:c.name}));
  if(linkType==='meeting')return (state.meetings||[]).map(m=>({id:m.id,label:`${m.title} (${m.date})`}));
  return [];
 },[linkType,state.opportunities,state.projects,state.contacts,state.meetings]);

 const handleSave=async (createItems:boolean)=>{
  const trimmed=text.trim();
  if(!trimmed)return;
  if(listening){try{recRef.current?.stop();}catch{}setListening(false);}
  const link:QuickNoteLink|undefined=linkType&&linkId?{type:linkType,id:linkId}:undefined;
  const res=await onSave({id:savedNoteId||undefined,clientId:draftClientId,text:trimmed,link,createItems});
  if(!res)return;
  if(!editingNote){try{window.localStorage.removeItem(draftStorageKey);}catch{}}
  if(res!=='queued')setSavedNoteId(res);
  if(createItems){
   void clearQuickNoteDraft(accountKey);
   setCreatedBatchCount(parsed.length);
   setBatchCreatedForText(trimmed);
   if(res==='queued')onClose();
  }else{
   void clearQuickNoteDraft(accountKey);
   onClose();
  }
 };

 const handleSaveLink=async ()=>{
  if(!editingNote||!linkType||!linkId)return;
  await onLink(editingNote.id,{type:linkType,id:linkId});
  onClose();
 };

 const handleUndo=async ()=>{
  if(!savedNoteId)return;
  await onUndo(savedNoteId);
  setSavedNoteId('');
  setCreatedBatchCount(0);
  setBatchCreatedForText('');
 };

 const existingNote=savedNoteId?(state.quickNotes||[]).find(n=>n.id===savedNoteId):undefined;
 const activeCreatedCount=existingNote?.createdItems?.length||createdBatchCount;
 const alreadyCreatedThisBatch=Boolean(savedNoteId&&activeCreatedCount>0&&batchCreatedForText===text.trim());

 if(isLinkMode&&editingNote){
  return (
   <ResponsiveModal open={open} onOpenChange={v=>{if(!v)onClose();}} title="Link Quick Note">
    <div style={{display:'grid',gap:12}}>
     <div style={{background:'var(--surface-2, #f6efe2)',border:'1px solid var(--border)',borderRadius:8,padding:10}}>
      <small className="muted" style={{display:'block',marginBottom:4}}>
       Saved note by {editingNote.writer}{editingNote.createdAt?` · ${new Date(editingNote.createdAt).toLocaleString('en-PH',{timeZone:'Asia/Manila',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}`:''}
      </small>
      <div style={{whiteSpace:'pre-wrap',fontSize:13}}>{editingNote.text}</div>
     </div>

     <div style={{display:'grid',gap:8}}>
      <label style={{display:'grid',gap:4,fontSize:13}}>
       <span>Record type</span>
       <select aria-label="Link type" value={linkType||'opportunity'} onChange={e=>{setLinkType(e.target.value as QuickNoteLinkType);setLinkId('');}}>
        <option value="opportunity">Deal</option>
        <option value="project">Project</option>
        <option value="contact">Contact</option>
        <option value="meeting">Meeting</option>
       </select>
      </label>
      <label style={{display:'grid',gap:4,fontSize:13}}>
       <span>Choose record</span>
       <select aria-label="Linked record" value={linkId} onChange={e=>setLinkId(e.target.value)}>
        <option value="">Select {linkType||'record'}…</option>
        {linkOptions.map(opt=><option key={opt.id} value={opt.id}>{opt.label}</option>)}
       </select>
      </label>
     </div>

     <div className="actions" style={{justifyContent:'flex-end'}}>
      <button type="button" onClick={onClose}>Cancel</button>
      <button type="button" className="primary" disabled={busy||!linkType||!linkId} onClick={handleSaveLink}>
       <Link2 size={13}/> Save link
      </button>
     </div>
    </div>
   </ResponsiveModal>
  );
 }

 return (
  <ResponsiveModal open={open} onOpenChange={v=>{if(!v)onClose();}} title="Quick Note">
   <div style={{display:'grid',gap:10}}>
    {(!online||queuedCount>0)&&(
     <div className="notice lavender" role="status" style={{margin:0}}>
      {!online
       ? 'Saved on device — waiting to sync. Notes and /todo, /sched, /decision, /wait lines upload automatically when you reconnect.'
       : `${queuedCount} note${queuedCount===1?'':'s'} waiting to sync from this device.`}
     </div>
    )}
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}>
     <small className="muted">
      Line tags: <code>/todo</code>, <code>/sched</code>, <code>/decision</code>, <code>/wait</code> · use <code>@Name</code> to assign.
     </small>
     <button type="button" onClick={toggleVoice} disabled={busy} title={speechSupported?'Start or stop voice dictation':'Voice unavailable in this browser'}>
      {listening?<><MicOff size={14}/> Stop voice</>:<><Mic size={14}/> Voice input</>}
     </button>
    </div>

    {listening&&<div className="pill" style={{background:'var(--pink, #e7b9b0)',color:'#6d1f1a'}}>Listening… speak your notes, then review text before creating items.</div>}
    {voiceError&&<small style={{color:'#9b2c2c'}}>{voiceError}</small>}

    <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
     <Link2 size={14}/>
     <select aria-label="Link type" value={linkType} onChange={e=>{setLinkType(e.target.value as ''|QuickNoteLinkType);setLinkId('');}}>
      <option value="">Unlinked (saves to you · Link within 24h)</option>
      <option value="opportunity">Link to Deal</option>
      <option value="project">Link to Project</option>
      <option value="contact">Link to Contact</option>
      <option value="meeting">Link to Meeting</option>
     </select>
     {linkType&&(
      <select aria-label="Linked record" value={linkId} onChange={e=>setLinkId(e.target.value)}>
       <option value="">Select {linkType}…</option>
       {linkOptions.map(opt=><option key={opt.id} value={opt.id}>{opt.label}</option>)}
      </select>
     )}
    </div>

    <textarea
     rows={6}
     value={text}
     onChange={e=>setText(e.target.value)}
     placeholder={'Client call notes…\n/todo Send revised quote @Maya Fri\n/sched Kickoff review 2pm tomorrow\n/decision Add 2 more sites\n/wait Creative assets @Bea +3d'}
     disabled={busy}
    />

    {autosavedAt&&<small className="muted">Draft autosaved at {autosavedAt}</small>}

    {parsed.length>0&&(
     <div style={{background:'var(--surface-2, #f6efe2)',border:'1px solid var(--border)',borderRadius:8,padding:10}}>
      <strong style={{fontSize:12,display:'inline-flex',alignItems:'center',gap:6}}><Sparkles size={13}/> Review {parsed.length} tagged item{parsed.length===1?'':'s'} before creating:</strong>
      <div style={{display:'grid',gap:6,marginTop:6}}>
       {parsed.map((item,idx)=>(
        <div key={idx} style={{fontSize:12,display:'flex',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
         <span>
          <span className="pill" style={{fontSize:10,marginRight:6}}>/{item.tag}</span>
          <strong>{item.title}</strong>
         </span>
         <span className="muted">
          Owner: {item.owner}
          {item.defaultedOwner&&<span style={{color:'#9b2c2c',marginLeft:6}}><AlertTriangle size={11} style={{display:'inline',verticalAlign:'-1px'}}/> defaulted to writer</span>}
          {item.date?` · ${item.date}`:''}{item.time?` ${item.time}`:''}
         </span>
        </div>
       ))}
      </div>
     </div>
    )}

    {savedNoteId&&activeCreatedCount>0&&(
     <div style={{background:'#e3ecd6',borderRadius:8,padding:10,display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <span style={{fontSize:12}}>Created {activeCreatedCount} item{activeCreatedCount===1?'':'s'} from this note.</span>
      <button type="button" disabled={busy} onClick={handleUndo}><Undo2 size={13}/> Undo created items</button>
     </div>
    )}

    <div className="actions" style={{justifyContent:'flex-end'}}>
     <button type="button" onClick={onClose}>Close</button>
     <button type="button" disabled={busy||!text.trim()||alreadyCreatedThisBatch} onClick={()=>handleSave(false)}>Save note only</button>
     {parsed.length>0&&(
      <button type="button" className="primary" disabled={busy||!text.trim()||alreadyCreatedThisBatch} onClick={()=>handleSave(true)}>
       {alreadyCreatedThisBatch?`Created ${activeCreatedCount} item${activeCreatedCount===1?'':'s'}`:`Save & create ${parsed.length} item${parsed.length===1?'':'s'}`}
      </button>
     )}
    </div>
   </div>
  </ResponsiveModal>
 );
}
