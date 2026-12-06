'use client';
import {useMemo,useState,type ReactNode} from 'react';
import {Plus,Repeat} from 'lucide-react';
import {recurrenceLabel} from '../lib/recurrence';
import type {State} from '../lib/model';
import {myDayActions,type DayAction} from '../lib/my-day';
import type {LedgerTab,UrlRecordRef} from '../lib/url-state';
import {MOTION} from '../lib/motion';

type Props={
 state:State;
 currentPerson:string;
 today:string;
 through:string;
 hatFilter:string;
 pinned:string[];
 tab:LedgerTab;
 onTabChange:(tab:LedgerTab)=>void;
 selectedRecord:UrlRecordRef|null;
 onSelectRow:(row:DayAction)=>void;
 onRowAction:(row:DayAction, action:'done'|'approve'|'acceptHandoff'|'snooze3d'|'linkNote'|'startDelivery')=>Promise<boolean>;
 onNewTodo:()=>void;
 editable:boolean;
 busy:boolean;
 recordPanel?:ReactNode;
 meetingsSection?:ReactNode;
 extraSections?:ReactNode;
 online?:boolean;
 selectedTaskIds?:string[];
 onToggleTaskSelect?:(id:string)=>void;
 bulkBar?:ReactNode;
};

const fmtShort=(s:string)=>s?new Date(`${s.slice(0,10)}T00:00:00`).toLocaleDateString('en-PH',{month:'short',day:'numeric'}):'No date';

function daysLate(due:string, today:string):number{
 if(!due||due>=today)return 0;
 return Math.max(1,Math.floor((Date.parse(`${today}T00:00:00Z`)-Date.parse(`${due.slice(0,10)}T00:00:00Z`))/86400000));
}

export default function LedgerView({
 state,
 currentPerson,
 today,
 through,
 hatFilter,
 pinned,
 tab,
 onTabChange,
 selectedRecord,
 onSelectRow,
 onRowAction,
 onNewTodo,
 editable,
 busy,
 recordPanel,
 meetingsSection,
 extraSections,
 online=true,
 selectedTaskIds=[],
 onToggleTaskSelect,
 bulkBar
}:Props){
 const [optimisticDone,setOptimisticDone]=useState<Record<string,'confirming'|'collapsing'|'hidden'>>({});

 const allTeamRows=useMemo(
  ()=>myDayActions(state,{owner:'',hat:hatFilter,day:today,through,pinned}),
  [state,hatFilter,today,through,pinned]
 );

 const buckets=useMemo(()=>{
  const me=currentPerson.trim().toLowerCase();
  const isMe=(name?:string)=>Boolean(me&&name&&name.trim().toLowerCase()===me);

  const mine=allTeamRows.filter(r=>!me||isMe(r.owner));

  const waitingOnMe=allTeamRows.filter(r=>{
   if(!me)return r.kind==='approval'||r.kind==='handoff'||r.assignmentStatus==='pending';
   if(r.kind==='handoff'&&isMe(r.owner))return true;
   if(r.kind==='approval'){
    const app=state.approvals.find(a=>a.id===r.id);
    return isMe(r.owner)||isMe(app?.reviewer);
   }
   if(r.assignmentStatus==='pending'&&isMe(r.owner))return true;
   return false;
  });

  const waitingOnOthers=allTeamRows.filter(r=>{
   if(r.kind==='waiting'&&(!me||isMe(r.owner)))return true;
   if(r.kind==='approval'){
    const app=state.approvals.find(a=>a.id===r.id);
    if(app&&!isMe(app.reviewer)&&(!me||isMe(r.owner)))return true;
   }
   if(me&&r.assignedBy&&isMe(r.assignedBy)&&!isMe(r.owner))return true;
   return false;
  });

  return {mine,waiting_on_me:waitingOnMe,waiting_on_others:waitingOnOthers,team:allTeamRows};
 },[allTeamRows,currentPerson,state.approvals]);

 const activeRows=buckets[tab].filter(r=>optimisticDone[`${r.kind}:${r.id}`]!=='hidden');

 const lateOrBlocking=activeRows.filter(r=>Boolean((r.date&&r.date<today)||r.blocking));
 const todayRows=activeRows.filter(r=>!((r.date&&r.date<today)||r.blocking)&&(r.date===today||r.kind==='quickNote'||!r.date));
 const upcomingRows=activeRows.filter(r=>!((r.date&&r.date<today)||r.blocking)&&Boolean(r.date&&r.date>today)&&r.kind!=='quickNote');

 const rowTag=(row:DayAction):{label:string;tone:'r'|'g'|''}=>{
  const late=daysLate(row.date,today);
  if(row.blocking&&row.kind==='approval')return {label:'blocks go-live',tone:'r'};
  if(row.blocking&&row.kind==='waiting')return {label:'blocks task',tone:'r'};
  if(late>0)return {label:`${late}d late`,tone:'r'};
  if(row.kind==='handoff')return {label:'handoff',tone:''};
  if(row.kind==='quickNote')return {label:'note',tone:'g'};
  if(row.kind==='deal')return {label:'deal',tone:''};
  if(row.kind==='touchpoint')return {label:'follow-up',tone:''};
  if(row.kind==='approval')return {label:'approval',tone:''};
  if(row.kind==='waiting')return {label:'waiting',tone:''};
  return {label:'task',tone:''};
 };

 const rowPrimaryAction=(row:DayAction):{label:string;primary?:boolean;action:'done'|'approve'|'acceptHandoff'|'snooze3d'|'linkNote'|'startDelivery'}|null=>{
  if(row.kind==='quickNote')return {label:'Link',action:'linkNote'};
  if(row.kind==='handoff')return {label:'Accept',primary:true,action:'acceptHandoff'};
  if(row.kind==='deal'&&row.next==='Start delivery')return {label:'Start',primary:true,action:'startDelivery'};
  if(row.kind==='approval'){
   const app=state.approvals.find(a=>a.id===row.id);
   if(app?.status==='Pending')return {label:'Approve',primary:true,action:'approve'};
   return null;
  }
  if(row.kind==='task'&&row.next!=='Review blockers')return {label:'Done',action:'done'};
  if(row.kind==='touchpoint')return {label:'Done',action:'done'};
  if(row.kind==='deal'||row.kind==='waiting')return {label:'+3d',action:'snooze3d'};
  return null;
 };

 const triggerOptimistic=async (e:React.MouseEvent, row:DayAction, action:'done'|'approve'|'acceptHandoff'|'snooze3d'|'linkNote'|'startDelivery')=>{
  e.stopPropagation();
  if(action==='linkNote'||action==='startDelivery'){
   await onRowAction(row,action);
   return;
  }
  const key=`${row.kind}:${row.id}`;
  // Immediate <120ms optimistic confirmation -> 220ms collapse
  setOptimisticDone(prev=>({...prev,[key]:'confirming'}));
  const collapseTimer=window.setTimeout(()=>{
   setOptimisticDone(prev=>prev[key]==='confirming'?{...prev,[key]:'collapsing'}:prev);
  },MOTION.instantMs);
  const hideTimer=window.setTimeout(()=>{
   setOptimisticDone(prev=>prev[key]==='collapsing'?{...prev,[key]:'hidden'}:prev);
  },MOTION.instantMs+MOTION.rowMs);

  const ok=await onRowAction(row,action);
  if(!ok){
   window.clearTimeout(collapseTimer);
   window.clearTimeout(hideTimer);
   setOptimisticDone(prev=>{const next={...prev};delete next[key];return next;});
  }else{
   // Clear optimistic map entry once server state reflects the change
   window.setTimeout(()=>{
    setOptimisticDone(prev=>{const next={...prev};delete next[key];return next;});
   },MOTION.instantMs+MOTION.rowMs+150);
  }
 };

 const renderSection=(title:string, rows:DayAction[])=>{
  if(!rows.length)return null;
  return (
   <div className="ledger-group">
    <div className="ledger-sec">{title} · {rows.length}</div>
    {rows.map(row=>{
     const key=`${row.kind}:${row.id}`;
     const tag=rowTag(row);
     const act=rowPrimaryAction(row);
     const isSelected=Boolean(selectedRecord&&((selectedRecord.type===row.kind)||(selectedRecord.type==='opportunity'&&row.kind==='deal'))&&selectedRecord.id===row.id);
     const phase=optimisticDone[key];
     const canBulkSelect=editable&&row.kind==='task'&&Boolean(onToggleTaskSelect);
     const isChecked=canBulkSelect&&selectedTaskIds.includes(row.id);
     return (
      <div
       key={key}
       role="button"
       tabIndex={0}
       className={`ledger-row${isSelected?' sel':''}${isChecked?' bulk-checked':''}${phase==='confirming'?' is-confirming':''}${phase==='collapsing'?' is-collapsing':''}`}
       onClick={()=>onSelectRow(row)}
       onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelectRow(row);}}}
      >
       {canBulkSelect&&(
        <input
         type="checkbox"
         className="bulk-check"
         checked={isChecked}
         aria-label={`Select ${row.title}`}
         onClick={e=>e.stopPropagation()}
         onChange={()=>onToggleTaskSelect?.(row.id)}
        />
       )}
       <span className={`ledger-tag${tag.tone?` ${tag.tone}`:''}`}>{tag.label}</span>
       <div className="ledger-row-main">
        <b>
         {row.title}
         {row.recurrence&&<span className="repeat-badge" title={`Repeats ${row.recurrence}`}><Repeat size={10}/> {recurrenceLabel(row.recurrence)}</span>}
        </b>
        <small>
         {row.next} · {row.owner||'Unassigned'}
         {row.assignedBy?` · Assigned by ${row.assignedBy}`:''}
         {row.defaultedOwner?' · Owner defaulted to writer':''}
         {row.date?` · ${fmtShort(row.date)}`:''}
        </small>
       </div>
       {act&&editable&&(
        <button
         type="button"
         className={`ledger-btn${act.primary?' p':''}`}
         disabled={busy||Boolean(phase)||!online}
         title={!online?'Quick actions require a connection':undefined}
         onClick={e=>triggerOptimistic(e,row,act.action)}
        >
         {phase==='confirming'?'✓':act.label}
        </button>
       )}
      </div>
     );
    })}
   </div>
  );
 };

 return (
  <div className="ledger-shell">
   <div className="ledger-tabs-bar">
    <div className="ledger-tabs" role="tablist" aria-label="My Day views">
     {([
      ['mine','Mine',buckets.mine.length],
      ['waiting_on_me','Waiting on me',buckets.waiting_on_me.length],
      ['waiting_on_others',"I'm waiting on",buckets.waiting_on_others.length],
      ['team','Whole team',buckets.team.length]
     ] as const).map(([key,label,count])=>(
      <button
       key={key}
       type="button"
       role="tab"
       aria-selected={tab===key}
       className={`ledger-tab${tab===key?' on':''}`}
       onClick={()=>onTabChange(key)}
      >
       {label} <sup>{count}</sup>
      </button>
     ))}
    </div>
    {editable&&(
     <button type="button" className="ledger-btn p" disabled={busy} onClick={onNewTodo}>
      <Plus size={14}/> To-do
     </button>
    )}
   </div>

   <div className="ledger-split">
    <div className="ledger-list-pane">
     {bulkBar}
     {renderSection('Late or blocking launch',lateOrBlocking)}
     {extraSections}
     {renderSection('Today',todayRows)}
     {renderSection('Upcoming',upcomingRows)}
     {!activeRows.length&&(
      <div className="empty" style={{marginTop:16}}>
       Nothing open in this tab right now.
      </div>
     )}
     {meetingsSection}
    </div>
    {recordPanel}
   </div>
  </div>
 );
}
