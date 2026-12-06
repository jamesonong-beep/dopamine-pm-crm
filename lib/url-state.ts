export type LedgerTab='mine'|'waiting_on_me'|'waiting_on_others'|'team';

export const LEDGER_TABS:readonly LedgerTab[]=['mine','waiting_on_me','waiting_on_others','team'];

export type UrlRecordRef={
 type:'account'|'task'|'deal'|'opportunity'|'project'|'handoff'|'waiting'|'approval'|'touchpoint'|'contact'|'quickNote';
 id:string;
};

export type WorkspaceUrlState={
 view?:string;
 tab?:LedgerTab;
 record?:UrlRecordRef|null;
};

const VALID_RECORD_TYPES=new Set<UrlRecordRef['type']>([
 'account','task','deal','opportunity','project','handoff','waiting','approval','touchpoint','contact','quickNote'
]);

export function parseWorkspaceUrl(search:string, validViews?:readonly string[]):WorkspaceUrlState{
 const params=new URLSearchParams(search.startsWith('?')?search.slice(1):search);
 const rawView=params.get('view')?.trim()||'';
 const view=rawView&&(!validViews||validViews.includes(rawView))?rawView:undefined;
 const rawTab=params.get('tab')?.trim() as LedgerTab|undefined;
 const tab=rawTab&&LEDGER_TABS.includes(rawTab)?rawTab:undefined;
 const rawRecord=params.get('record')?.trim()||'';
 let record:UrlRecordRef|null|undefined=undefined;
 if(rawRecord){
  const idx=rawRecord.indexOf(':');
  if(idx>0){
   const type=rawRecord.slice(0,idx) as UrlRecordRef['type'];
   const id=rawRecord.slice(idx+1).trim();
   if(VALID_RECORD_TYPES.has(type)&&id){
    record={type,id};
   }
  }
 }
 return {view,tab,record};
}

export function buildWorkspaceUrl(pathname:string, next:{view:string;tab?:LedgerTab;record?:UrlRecordRef|null}):string{
 const params=new URLSearchParams();
 if(next.view)params.set('view',next.view);
 if(next.view==='My Day'&&next.tab&&next.tab!=='mine')params.set('tab',next.tab);
 if(next.record?.type&&next.record?.id)params.set('record',`${next.record.type}:${next.record.id}`);
 const qs=params.toString();
 return qs?`${pathname}?${qs}`:pathname;
}
