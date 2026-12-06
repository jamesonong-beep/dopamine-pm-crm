import {effectiveDealValue,type Opportunity,type Project,type State} from './model';
import {mergeWorkflowRules,type WorkflowRules} from './workflow-rules';

export type WinBackPrompt={
 deal:Opportunity;
 companyName:string;
 lostReason:string;
 lostFrom:string;
 retargetDate:string;
 daysUntil:number;
 value:number;
 lastTouchpoint?:{channel:string;summary:string;at:string};
};

export type RenewalPrompt={
 project:Project;
 companyName:string;
 completedAt:string;
 daysSinceComplete:number;
};

function addDaysIso(isoDate:string,days:number):string{
 const [y,m,d]=isoDate.slice(0,10).split('-').map(Number);
 const dt=new Date(Date.UTC(y,m-1,d+days));
 return dt.toISOString().slice(0,10);
}

function diffDays(fromIso:string,toIso:string):number{
 const a=Date.parse(`${fromIso.slice(0,10)}T00:00:00Z`);
 const b=Date.parse(`${toIso.slice(0,10)}T00:00:00Z`);
 if(!Number.isFinite(a)||!Number.isFinite(b))return 0;
 return Math.floor((b-a)/86400000);
}

export function computeWinBackPrompts(
 state:State,
 today:string,
 rulesInput?:Partial<WorkflowRules>
):WinBackPrompt[]{
 const rules=mergeWorkflowRules(rulesInput||state.workflowRules);
 const cutoff=addDaysIso(today,rules.winBackLeadDays);
 const out:WinBackPrompt[]=[];
 for(const deal of state.opportunities){
  if(deal.stage!=='Lost')continue;
  if(deal.closedForGood)continue;
  if(!deal.retargetDate||deal.retargetDate>cutoff)continue;
  const companyName=state.companies.find(c=>c.id===deal.companyId)?.name||'Client';
  const touches=state.touchpoints
   .filter(t=>t.opportunityId===deal.id||(t.companyId===deal.companyId&&!t.opportunityId))
   .sort((a,b)=>(b.createdAt||b.followup||'').localeCompare(a.createdAt||a.followup||''));
  const latest=touches[0];
  out.push({
   deal,
   companyName,
   lostReason:deal.lostReason||'Reason not recorded',
   lostFrom:deal.lostFrom||'New leads',
   retargetDate:deal.retargetDate,
   daysUntil:diffDays(today,deal.retargetDate),
   value:effectiveDealValue(deal),
   lastTouchpoint:latest?{channel:latest.channel,summary:latest.summary,at:(latest.createdAt||latest.followup||'').slice(0,10)}:undefined
  });
 }
 return out.sort((a,b)=>a.retargetDate.localeCompare(b.retargetDate));
}

export function computeRenewalPrompts(
 state:State,
 today:string,
 rulesInput?:Partial<WorkflowRules>
):RenewalPrompt[]{
 const rules=mergeWorkflowRules(rulesInput||state.workflowRules);
 const out:RenewalPrompt[]=[];
 for(const project of state.projects){
  if(project.status!=='Complete'||!project.completedAt)continue;
  if(project.renewalDismissedAt)continue;
  const daysSinceComplete=diffDays(project.completedAt.slice(0,10),today);
  if(daysSinceComplete<rules.renewalPromptDays)continue;
  const companyName=state.companies.find(c=>c.id===project.companyId)?.name||'Client';
  out.push({
   project,
   companyName,
   completedAt:project.completedAt.slice(0,10),
   daysSinceComplete
  });
 }
 return out.sort((a,b)=>b.daysSinceComplete-a.daysSinceComplete);
}
