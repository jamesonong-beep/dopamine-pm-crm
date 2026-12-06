import type {QuickNoteLink} from './quick-note';

export type QueuedQuickNote={
 clientId:string;
 accountKey:string;
 text:string;
 link?:QuickNoteLink;
 createItems:boolean;
 createdAt:string;
 status:'queued'|'failed';
 lastError?:string;
};

export type QuickNoteDraft={
 accountKey:string;
 text:string;
 link?:QuickNoteLink;
 createItems:boolean;
 updatedAt:string;
};

const DB_NAME='dopamine-offline-v1';
const NOTES_STORE='quickNotes';
const DRAFT_STORE='drafts';
const LS_QUEUE_KEY='dopamine:offline:quickNotes:v1';
const LS_DRAFT_KEY='dopamine:offline:quickNoteDraft:v1';

function openDb():Promise<IDBDatabase|null>{
 if(typeof window==='undefined'||!('indexedDB' in window))return Promise.resolve(null);
 return new Promise(resolve=>{
  try{
   const req=window.indexedDB.open(DB_NAME,1);
   req.onupgradeneeded=()=>{
    const db=req.result;
    if(!db.objectStoreNames.contains(NOTES_STORE))db.createObjectStore(NOTES_STORE,{keyPath:'clientId'});
    if(!db.objectStoreNames.contains(DRAFT_STORE))db.createObjectStore(DRAFT_STORE,{keyPath:'key'});
   };
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>resolve(null);
  }catch{
   resolve(null);
  }
 });
}

function lsQueueKey(accountKey?:string){return `${LS_QUEUE_KEY}:${accountKey||'anon'}`;}
function lsDraftKey(accountKey?:string){return `${LS_DRAFT_KEY}:${accountKey||'anon'}`;}

function readLsQueue(accountKey?:string):QueuedQuickNote[]{
 try{
  const parsed=JSON.parse(window.localStorage.getItem(lsQueueKey(accountKey))||'[]');
  return Array.isArray(parsed)?parsed:[];
 }catch{return [];}
}

function writeLsQueue(items:QueuedQuickNote[],accountKey?:string){
 try{window.localStorage.setItem(lsQueueKey(accountKey),JSON.stringify(items));}catch{}
}

export async function listQueuedQuickNotes(accountKey?:string):Promise<QueuedQuickNote[]>{
 const key=accountKey||'anon';
 const db=await openDb();
 if(!db)return readLsQueue(key).filter(x=>x.accountKey===key);
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(NOTES_STORE,'readonly');
   const req=tx.objectStore(NOTES_STORE).getAll();
   req.onsuccess=()=>{
    const rows=((req.result||[]) as QueuedQuickNote[]).filter(x=>x.accountKey===key);
    rows.sort((a,b)=>(a.createdAt||'').localeCompare(b.createdAt||''));
    resolve(rows);
   };
   req.onerror=()=>resolve(readLsQueue(key).filter(x=>x.accountKey===key));
  }catch{
   resolve(readLsQueue(key).filter(x=>x.accountKey===key));
  }
 });
}

export async function enqueueQuickNote(item:QueuedQuickNote):Promise<void>{
 const key=item.accountKey||'anon';
 const record={...item,accountKey:key};
 const db=await openDb();
 if(!db){
  const cur=readLsQueue(key).filter(x=>x.clientId!==record.clientId);
  cur.push(record);
  writeLsQueue(cur,key);
  return;
 }
 await new Promise<void>(resolve=>{
  try{
   const tx=db.transaction(NOTES_STORE,'readwrite');
   tx.objectStore(NOTES_STORE).put(record);
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>{
    const cur=readLsQueue(key).filter(x=>x.clientId!==record.clientId);
    cur.push(record);
    writeLsQueue(cur,key);
    resolve();
   };
  }catch{
   resolve();
  }
 });
}

export async function updateQueuedQuickNote(clientId:string,patch:Partial<QueuedQuickNote>,accountKey?:string):Promise<void>{
 const all=await listQueuedQuickNotes(accountKey);
 const existing=all.find(x=>x.clientId===clientId);
 if(!existing)return;
 await enqueueQuickNote({...existing,...patch});
}

export async function removeQueuedQuickNote(clientId:string,accountKey?:string):Promise<void>{
 const key=accountKey||'anon';
 const db=await openDb();
 if(!db){
  writeLsQueue(readLsQueue(key).filter(x=>x.clientId!==clientId),key);
  return;
 }
 await new Promise<void>(resolve=>{
  try{
   const tx=db.transaction(NOTES_STORE,'readwrite');
   tx.objectStore(NOTES_STORE).delete(clientId);
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>resolve();
  }catch{
   resolve();
  }
 });
}

export async function saveQuickNoteDraft(draft:{text:string;link?:QuickNoteLink;createItems:boolean},accountKey?:string):Promise<void>{
 const key=accountKey||'anon';
 const rec:QuickNoteDraft={...draft,accountKey:key,updatedAt:new Date().toISOString()};
 const db=await openDb();
 if(!db){
  try{window.localStorage.setItem(lsDraftKey(key),JSON.stringify(rec));}catch{}
  return;
 }
 await new Promise<void>(resolve=>{
  try{
   const tx=db.transaction(DRAFT_STORE,'readwrite');
   tx.objectStore(DRAFT_STORE).put({key:`active:${key}`,...rec});
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>resolve();
  }catch{
   resolve();
  }
 });
}

export async function loadQuickNoteDraft(accountKey?:string):Promise<QuickNoteDraft|null>{
 const key=accountKey||'anon';
 const db=await openDb();
 if(!db){
  try{
   const parsed=JSON.parse(window.localStorage.getItem(lsDraftKey(key))||'null') as QuickNoteDraft|null;
   return parsed&&parsed.accountKey===key?parsed:null;
  }catch{return null;}
 }
 return new Promise(resolve=>{
  try{
   const tx=db.transaction(DRAFT_STORE,'readonly');
   const req=tx.objectStore(DRAFT_STORE).get(`active:${key}`);
   req.onsuccess=()=>{
    const d=req.result as QuickNoteDraft|undefined;
    resolve(d&&d.accountKey===key?d:null);
   };
   req.onerror=()=>resolve(null);
  }catch{
   resolve(null);
  }
 });
}

export async function clearQuickNoteDraft(accountKey?:string):Promise<void>{
 const key=accountKey||'anon';
 const db=await openDb();
 if(!db){
  try{window.localStorage.removeItem(lsDraftKey(key));}catch{}
  return;
 }
 await new Promise<void>(resolve=>{
  try{
   const tx=db.transaction(DRAFT_STORE,'readwrite');
   tx.objectStore(DRAFT_STORE).delete(`active:${key}`);
   tx.oncomplete=()=>resolve();
   tx.onerror=()=>resolve();
  }catch{
   resolve();
  }
 });
}

export async function clearAccountOfflineData(accountKey?:string):Promise<void>{
 const key=accountKey||'anon';
 try{window.localStorage.removeItem(lsQueueKey(key));}catch{}
 try{window.localStorage.removeItem(lsDraftKey(key));}catch{}
 const items=await listQueuedQuickNotes(key);
 for(const item of items)await removeQueuedQuickNote(item.clientId,key);
 await clearQuickNoteDraft(key);
}
