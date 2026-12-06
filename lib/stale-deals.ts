import type {Opportunity,State} from './model';
import {mergeWorkflowRules,type WorkflowRules} from './workflow-rules';
import {emitNotification} from './notifications';

export type DealStalenessLevel='fresh'|'warn'|'stale';

export type DealStaleness={
 deal:Opportunity;
 daysSince:number;
 lastActivityDate:string;
 level:DealStalenessLevel;
};

function isoDatePart(v?:string):string{
 if(!v)return '';
 const m=v.match(/^(\d{4}-\d{2}-\d{2})/);
 return m?m[1]:'';
}

function diffDays(fromIso:string,toIso:string):number{
 if(!fromIso||!toIso)return 0;
 const a=Date.parse(`${fromIso.slice(0,10)}T00:00:00Z`);
 const b=Date.parse(`${toIso.slice(0,10)}T00:00:00Z`);
 if(!Number.isFinite(a)||!Number.isFinite(b))return 0;
 return Math.max(0,Math.floor((b-a)/86400000));
}

export function computeDealStaleness(
 state:State,
 deal:Opportunity,
 today:string,
 rulesInput?:Partial<WorkflowRules>
):DealStaleness{
 const rules=mergeWorkflowRules(rulesInput||state.workflowRules);
 // Never flag Lost or Contract Signed deals
 if(deal.stage==='Lost'||deal.stage==='Contract Signed'){
  return {deal,daysSince:0,lastActivityDate:'',level:'fresh'};
 }
 const dates:string[]=[];
 const push=(v?:string)=>{const d=isoDatePart(v);if(d)dates.push(d);};

 push(deal.createdAt);
 for(const h of deal.stageHistory||[])push(h.at);
 for(const tp of state.touchpoints){
  if(tp.opportunityId===deal.id){
   push(tp.createdAt);
   push(tp.updatedAt);
   if(tp.done)push(tp.followup);
  }
 }
 for(const e of state.timelineEntries||[]){
  if(e.targetType==='opportunity'&&e.targetId===deal.id){
   push(e.at);
  }
 }
 dates.sort();
 const lastActivityDate=dates[dates.length-1]||today;
 const daysSince=diffDays(lastActivityDate,today);
 const level:DealStalenessLevel=daysSince>=rules.staleFlagDays?'stale':daysSince>=rules.staleWarnDays?'warn':'fresh';
 return {deal,daysSince,lastActivityDate,level};
}

export function staleDealsSummary(
 state:State,
 today:string,
 rulesInput?:Partial<WorkflowRules>
):{
 all:DealStaleness[];
 stale:DealStaleness[];
 warning:DealStaleness[];
 byOwner:Array<{owner:string;stale:number;warning:number;deals:DealStaleness[]}>;
}{
 const rules=mergeWorkflowRules(rulesInput||state.workflowRules);
 const all=state.opportunities
  .map(o=>computeDealStaleness(state,o,today,rules))
  .filter(x=>x.level!=='fresh')
  .sort((a,b)=>b.daysSince-a.daysSince);
 const stale=all.filter(x=>x.level==='stale');
 const warning=all.filter(x=>x.level==='warn');
 const ownerMap=new Map<string,{owner:string;stale:number;warning:number;deals:DealStaleness[]}>();
 for(const item of all){
  const owner=item.deal.owner||'Unassigned';
  const cur=ownerMap.get(owner)||{owner,stale:0,warning:0,deals:[]};
  if(item.level==='stale')cur.stale++;
  else cur.warning++;
  cur.deals.push(item);
  ownerMap.set(owner,cur);
 }
 return {
  all,
  stale,
  warning,
  byOwner:[...ownerMap.values()].sort((a,b)=>(b.stale-a.stale)||(b.warning-a.warning)||a.owner.localeCompare(b.owner))
 };
}

export function syncStaleDealNotifications(state:State,today:string,now:string):number{
 state.staleNotifiedDealIds ||= [];
 const notified=new Set(state.staleNotifiedDealIds);
 const {stale}=staleDealsSummary(state,today);
 let sent=0;
 for(const item of stale){
  if(notified.has(item.deal.id))continue;
  if(!item.deal.owner)continue;
  emitNotification(state,{
   eventType:'overdue',
   recipient:item.deal.owner,
   actor:'Workflow rules',
   title:`Stale deal (${item.daysSince}d quiet): ${item.deal.name}`,
   body:`No touchpoint or stage change since ${item.lastActivityDate}. Log a check-in, snooze, or mark lost.`,
   targetType:'opportunity',
   targetId:item.deal.id,
   section:'CRM Pipeline',
   opportunityId:item.deal.id,
   createdAt:now
  });
  notified.add(item.deal.id);
  sent++;
 }
 state.staleNotifiedDealIds=[...notified].slice(-500);
 return sent;
}

export function clearStaleNotified(state:State,dealId:string){
 if(!state.staleNotifiedDealIds?.length)return;
 state.staleNotifiedDealIds=state.staleNotifiedDealIds.filter(id=>id!==dealId);
}
