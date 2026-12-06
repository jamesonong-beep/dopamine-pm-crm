import type {State} from './model';

export type FieldRevisionEntry={
 rev:number;
 actor:string;
 at:string;
};

export type FieldRevisionMap=Record<string,Record<string,FieldRevisionEntry>>;

export type SaveConflictInfo={
 actor:string;
 recordKey:string;
 fields:string[];
 currentRevision:number;
 currentRecord:Record<string,unknown>|null;
};

export const ADDITIVE_ACTIONS=new Set([
 'quickNoteSave','timelineComment','touchpoint','company','brand','contact','opportunity',
 'project','task','waiting','approval','supplier','doc','note','person','savedViewSave',
 'savedViewDelete','reportViewSave','reportViewDelete','notificationRead','reminderRead',
 'priorityPin','nudgeBlocker','calendarTokenGenerate','calendarTokenRevoke','renewalDismiss'
]);

type TargetInfo={
 recordKey:string;
 collection:keyof State;
 id:string;
 touchedFields?:string[]; // explicit fields for single-purpose actions
};

export function resolveActionTarget(action:string,v:Record<string,unknown>):TargetInfo|null{
 const id=typeof v.id==='string'?v.id:'';
 if(!id)return null;
 switch(action){
  case 'dealStage':return {recordKey:`opportunity:${id}`,collection:'opportunities',id,touchedFields:['stage']};
  case 'dealLost':return {recordKey:`opportunity:${id}`,collection:'opportunities',id,touchedFields:['stage','lostReason','retargetDate']};
  case 'dealReopen':return {recordKey:`opportunity:${id}`,collection:'opportunities',id,touchedFields:['stage','nextAction','nextActionDate']};
  case 'dealWinBackAction':return {recordKey:`opportunity:${id}`,collection:'opportunities',id,touchedFields:['retargetDate','closedForGood']};
  case 'dealEdit':return {recordKey:`opportunity:${id}`,collection:'opportunities',id};
  case 'projectStatus':return {recordKey:`project:${id}`,collection:'projects',id,touchedFields:['status']};
  case 'projectEdit':return {recordKey:`project:${id}`,collection:'projects',id};
  case 'taskStatus':return {recordKey:`task:${id}`,collection:'tasks',id,touchedFields:['status']};
  case 'taskEdit':return {recordKey:`task:${id}`,collection:'tasks',id};
  case 'contactEdit':return {recordKey:`contact:${id}`,collection:'contacts',id};
  case 'warmth':return {recordKey:`contact:${id}`,collection:'contacts',id,touchedFields:['warmth']};
  case 'contactTypeAssign':return {recordKey:`contact:${id}`,collection:'contacts',id,touchedFields:['typeId']};
  case 'companyEdit':return {recordKey:`company:${id}`,collection:'companies',id};
  case 'brandEdit':return {recordKey:`brand:${id}`,collection:'brands',id};
  case 'brandWarmth':return {recordKey:`brand:${id}`,collection:'brands',id,touchedFields:['warmth']};
  case 'waitingEdit':return {recordKey:`waiting:${id}`,collection:'waiting',id};
  case 'resolve':
  case 'resolveUndo':return {recordKey:`waiting:${id}`,collection:'waiting',id,touchedFields:['resolved','resolution']};
  case 'followup':return {recordKey:`waiting:${id}`,collection:'waiting',id,touchedFields:['followup']};
  case 'approvalEdit':return {recordKey:`approval:${id}`,collection:'approvals',id};
  case 'decision':
  case 'decisionUndo':
  case 'revision':return {recordKey:`approval:${id}`,collection:'approvals',id,touchedFields:['status','note']};
  case 'touchpointEdit':return {recordKey:`touchpoint:${id}`,collection:'touchpoints',id};
  case 'touchDone':return {recordKey:`touchpoint:${id}`,collection:'touchpoints',id,touchedFields:['done']};
  case 'touchReschedule':return {recordKey:`touchpoint:${id}`,collection:'touchpoints',id,touchedFields:['followup']};
  case 'docEdit':return {recordKey:`doc:${id}`,collection:'documents',id};
  case 'docPin':return {recordKey:`doc:${id}`,collection:'documents',id,touchedFields:['pinned']};
  case 'docStatus':return {recordKey:`doc:${id}`,collection:'documents',id,touchedFields:['status']};
  case 'noteEdit':return {recordKey:`note:${id}`,collection:'notes',id};
  case 'notePin':return {recordKey:`note:${id}`,collection:'notes',id,touchedFields:['pinned']};
  case 'supplierEdit':return {recordKey:`supplier:${id}`,collection:'suppliers',id};
  case 'personEdit':return {recordKey:`person:${id}`,collection:'people',id};
  default:return null;
 }
}

const ZERO_EMPTY_FIELDS=new Set(['mrc','otc','siteCount','budget','cost','value']);
const normFieldVal=(k:string,x:unknown)=>{
 if(ZERO_EMPTY_FIELDS.has(k)&&(x===undefined||x===null||x===''||x===0||x==='0'))return '';
 return x===undefined||x===null?'':typeof x==='object'?JSON.stringify(x):String(x);
};

export function findRecord(s:State,collection:keyof State,id:string):Record<string,unknown>|null{
 const arr=s[collection];
 if(!Array.isArray(arr))return null;
 return (arr as Array<Record<string,unknown>>).find(r=>r.id===id)||null;
}

export function evaluateConcurrentEdit(params:{
 s:State;
 action:string;
 values:Record<string,unknown>;
 baseValues?:Record<string,unknown>;
 clientRevision:number;
 serverRevision:number;
 forceOverwrite?:boolean;
}):{
 ok:true;
 mergedValues:Record<string,unknown>;
 changedFields:string[];
 target:TargetInfo|null;
}|{
 ok:false;
 error:string;
 conflict?:SaveConflictInfo;
}{
 const {s,action,values,baseValues,clientRevision,serverRevision,forceOverwrite}=params;
 // Invalid or negative revisions always fail with 409 (preserves legacy stale guards).
 if(typeof clientRevision!=='number'||!Number.isInteger(clientRevision)||clientRevision<0||clientRevision>serverRevision){
  return {ok:false,error:'Workspace changed in another tab. Refresh and try again.'};
 }
 const target=resolveActionTarget(action,values);
 if(clientRevision===serverRevision){
  const rec=target?findRecord(s,target.collection,target.id):null;
  const changed=target?.touchedFields||computeChangedFields(rec,values,baseValues);
  return {ok:true,mergedValues:values,changedFields:changed,target};
 }
 // clientRevision < serverRevision: concurrent edit happened!
 if(ADDITIVE_ACTIONS.has(action)){
  return {ok:true,mergedValues:values,changedFields:[],target:null};
 }
 if(!target){
  // Non-additive structural/admin actions require fresh revision unless forceOverwrite.
  if(forceOverwrite)return {ok:true,mergedValues:values,changedFields:[],target:null};
  return {ok:false,error:'Workspace changed in another tab. Refresh and try again.'};
 }
 const currentRec=findRecord(s,target.collection,target.id);
 if(!currentRec){
  return {ok:false,error:'This record was removed by another teammate. Refresh to continue.'};
 }
 const fieldRevs=s.fieldRevisions?.[target.recordKey]||{};
 const recentFields=Object.entries(fieldRevs).filter(([,meta])=>meta.rev>clientRevision);
 const incomingChanged=target.touchedFields||computeChangedFields(currentRec,values,baseValues);

 if(!recentFields.length){
  // Different record was modified since clientRevision — safe replay!
  return {ok:true,mergedValues:values,changedFields:incomingChanged,target};
 }

 // Same record was touched by someone else since clientRevision. Check field overlap!
 const recentMap=new Map(recentFields);
 const colliding=incomingChanged.filter(f=>recentMap.has(f));

 if(colliding.length&&!forceOverwrite){
  const actor=recentMap.get(colliding[0])?.actor||'A teammate';
  return {
   ok:false,
   error:`${actor} changed this just now`,
   conflict:{
    actor,
    recordKey:target.recordKey,
    fields:colliding,
    currentRevision:serverRevision,
    currentRecord:JSON.parse(JSON.stringify(currentRec))
   }
  };
 }

 // Same record, DIFFERENT fields (or user chose Keep mine):
 // Preserve the other user's newer values for fields the incoming user did NOT change!
 const mergedValues:Record<string,unknown>={...values};
 if(!target.touchedFields){
  for(const [field] of recentFields){
   if(!incomingChanged.includes(field)&&field in currentRec){
    mergedValues[field]=currentRec[field];
   }
  }
 }
 return {ok:true,mergedValues,changedFields:incomingChanged,target};
}

function computeChangedFields(
 currentRec:Record<string,unknown>|null,
 values:Record<string,unknown>,
 baseValues?:Record<string,unknown>
):string[]{
 const ref=baseValues||currentRec;
 if(!ref)return Object.keys(values).filter(k=>k!=='id');
 const changed:string[]=[];
 for(const [k,val] of Object.entries(values)){
  if(k==='id')continue;
  if(val===undefined)continue;
  if(normFieldVal(k,val)!==normFieldVal(k,ref[k]))changed.push(k);
 }
 return changed;
}

export function stampFieldRevisions(
 s:State,
 target:TargetInfo|null,
 changedFields:string[],
 nextRevision:number,
 actor:string,
 now:string
){
 if(!target||!changedFields.length)return;
 s.fieldRevisions ||= {};
 const entry=s.fieldRevisions[target.recordKey]||{};
 for(const f of changedFields){
  entry[f]={rev:nextRevision,actor,at:now};
 }
 s.fieldRevisions[target.recordKey]=entry;
 const keys=Object.keys(s.fieldRevisions);
 if(keys.length>500){
  // Prune oldest keys by max rev
  const ranked=keys.map(k=>({k,maxRev:Math.max(0,...Object.values(s.fieldRevisions![k]).map(x=>x.rev))})).sort((a,b)=>b.maxRev-a.maxRev).slice(0,400);
  const next:FieldRevisionMap={};
  for(const r of ranked)next[r.k]=s.fieldRevisions[r.k];
  s.fieldRevisions=next;
 }
}
