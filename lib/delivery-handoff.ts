import {effectiveDealValue, type Opportunity, type Person, type Project, type ProjectTemplate, type State, type Task} from './model';

export const happyWifiKickoff:ProjectTemplate={
 id:'happy-wifi-kickoff',
 name:'Happy WiFi kickoff',
 steps:['Obtain creative approval','Confirm tracking access','Go live','Send first report'],
 initialStatus:'Planning',
 archived:false,
};

export function deliveryTemplates(state:State){
 return [happyWifiKickoff,...(state.projectTemplates||[]).filter(template=>!template.archived)];
}

export function existingDelivery(state:State,deal:Opportunity){
 const projects=state.projects.filter(project=>project.opportunityId===deal.id);
 return projects.find(project=>project.deliveryHandoff)
  ||projects.find(project=>project.brandId===deal.brandId)||projects[0];
}

export function buildDelivery(state:State,deal:Opportunity,lead:Person,template:ProjectTemplate,financials:boolean){
 const taskStatus=state.taskStatuses.find(item=>item.category==='todo')!.name;
 const statuses=state.projectStatuses||[];
 const value=effectiveDealValue(deal);
 const project:Project={
  id:crypto.randomUUID(),opportunityId:deal.id,companyId:deal.companyId,brandId:deal.brandId,name:deal.name,
  engagement:deal.deliveryScope||'',type:template.name,owner:lead.name,hat:'Project lead',
  start:deal.deliveryStart||'',due:deal.deliveryDue||'',
  status:statuses.includes(template.initialStatus)?template.initialStatus:statuses.find(status=>status!=='Complete')||'Planning',
  ...(deal.supplierId?{supplierId:deal.supplierId}:{}),...(deal.siteCount?{siteCount:deal.siteCount}:{}),
  ...(value&&financials?{budget:value}:{}),deliveryHandoff:{leadId:lead.id}
 };
 let predecessor='';
 const tasks=template.steps.map((name):Task=>{
  const id=crypto.randomUUID();
  const task={id,projectId:project.id,name,owner:lead.name,hat:'Project lead',due:'',status:taskStatus,supplierId:deal.supplierId||'',dependsOn:predecessor};
  predecessor=id;
  return task;
 });
 return {project,tasks};
}
