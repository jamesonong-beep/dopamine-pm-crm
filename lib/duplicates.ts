import type {Company,Contact,Opportunity,State} from './model';
import {appendTimeline} from './timeline';

export type DuplicateKind='company'|'contact'|'opportunity';

export type DuplicateMatch={
 id:string;
 name:string;
 reasons:string[];
 detail?:string;
};

export function normalizeName(v?:string):string{
 return (v||'').toLowerCase().replace(/[.,\-_&/()]+/g,' ').replace(/\s+/g,' ').trim();
}

export function normalizeEmail(v?:string):string{
 return (v||'').trim().toLowerCase();
}

export function normalizePhone(v?:string):string{
 const digits=(v||'').replace(/\D/g,'');
 return digits.length>=7?digits:'';
}

export function findCompanyDuplicates(state:State,input:{name?:string;excludeId?:string}):DuplicateMatch[]{
 const norm=normalizeName(input.name);
 if(!norm)return [];
 const out:DuplicateMatch[]=[];
 for(const c of state.companies){
  if(input.excludeId&&c.id===input.excludeId)continue;
  if(normalizeName(c.name)===norm){
   out.push({id:c.id,name:c.name,reasons:['same name'],detail:c.contact||undefined});
  }
 }
 return out;
}

export function findContactDuplicates(
 state:State,
 input:{name?:string;email?:string;phone?:string;companyId?:string;excludeId?:string}
):DuplicateMatch[]{
 const normName=normalizeName(input.name);
 const normEmail=normalizeEmail(input.email);
 const normPhone=normalizePhone(input.phone);
 if(!normName&&!normEmail&&!normPhone)return [];
 const out:DuplicateMatch[]=[];
 for(const c of state.contacts){
  if(input.excludeId&&c.id===input.excludeId)continue;
  const reasons:string[]=[];
  if(normEmail&&normalizeEmail(c.email)===normEmail)reasons.push('same email');
  if(normPhone&&normalizePhone(c.phone)===normPhone)reasons.push('same phone');
  if(normName&&normalizeName(c.name)===normName)reasons.push('same name');
  if(reasons.length){
   const co=state.companies.find(x=>x.id===c.companyId)?.name;
   out.push({id:c.id,name:c.name,reasons,detail:[co,c.email,c.phone].filter(Boolean).join(' · ')});
  }
 }
 return out;
}

export function findDealDuplicates(
 state:State,
 input:{name?:string;companyId?:string;excludeId?:string}
):DuplicateMatch[]{
 const normName=normalizeName(input.name);
 if(!normName)return [];
 const out:DuplicateMatch[]=[];
 for(const o of state.opportunities){
  if(input.excludeId&&o.id===input.excludeId)continue;
  if(normalizeName(o.name)===normName){
   const reasons=['same name'];
   if(input.companyId&&o.companyId===input.companyId)reasons.push('same company');
   const co=state.companies.find(x=>x.id===o.companyId)?.name;
   out.push({id:o.id,name:o.name,reasons,detail:[co,o.stage,o.owner].filter(Boolean).join(' · ')});
  }
 }
 return out;
}

export function mergeIncomingIntoCompany(
 s:State,
 target:Company,
 incoming:{name?:string;contact?:string},
 actor:string,
 now:string
):{changed:string[]}{
 const changed:string[]=[];
 if(incoming.contact?.trim()&&!target.contact.trim()){
  target.contact=incoming.contact.trim();
  changed.push('contact');
 }else if(incoming.contact?.trim()&&target.contact.trim()&&incoming.contact.trim()!==target.contact.trim()){
  target.contact=`${target.contact.trim()} / ${incoming.contact.trim()}`;
  changed.push('contact');
 }
 target.updatedBy=actor;
 target.updatedAt=now;
 return {changed};
}

export function mergeIncomingIntoContact(
 s:State,
 target:Contact,
 incoming:{name?:string;title?:string;email?:string;phone?:string;brandId?:string;typeId?:string;owner?:string;warmth?:string},
 actor:string,
 now:string
):{changed:string[]}{
 const changed:string[]=[];
 const fill=(key:'title'|'email'|'phone'|'brandId'|'typeId'|'owner'|'warmth',val?:string)=>{
  const trimmed=(val||'').trim();
  if(!trimmed)return;
  if(!(target[key]||'').trim()){
   target[key]=trimmed;
   changed.push(key);
  }
 };
 fill('title',incoming.title);
 fill('email',incoming.email);
 fill('phone',incoming.phone);
 if(incoming.brandId&&!target.brandId&&s.brands.some(b=>b.id===incoming.brandId&&b.companyId===target.companyId)){
  target.brandId=incoming.brandId;
  changed.push('brand');
 }
 if(incoming.typeId&&!target.typeId&&s.contactTypes?.some(t=>t.id===incoming.typeId)){
  target.typeId=incoming.typeId;
  changed.push('type');
 }
 fill('owner',incoming.owner);
 if(incoming.warmth&&(!target.warmth||target.warmth==='Unrated')){
  target.warmth=incoming.warmth;
  changed.push('warmth');
 }
 target.updatedBy=actor;
 target.updatedAt=now;
 const extraDetails=[
  incoming.name&&normalizeName(incoming.name)!==normalizeName(target.name)?`alias "${incoming.name}"`:'',
  incoming.email&&normalizeEmail(incoming.email)!==normalizeEmail(target.email)?`alt email ${incoming.email}`:'',
  incoming.phone&&normalizePhone(incoming.phone)!==normalizePhone(target.phone)?`alt phone ${incoming.phone}`:''
 ].filter(Boolean);
 appendTimeline(s,{
  targetType:'contact',
  targetId:target.id,
  kind:'change',
  text:`Merged duplicate contact entry${changed.length?` (filled ${changed.join(', ')})`:''}${extraDetails.length?` · ${extraDetails.join('; ')}`:''}`,
  actor,
  at:now
 });
 return {changed};
}

export function mergeIncomingIntoDeal(
 s:State,
 target:Opportunity,
 incoming:{name?:string;owner?:string;value?:number;nextAction?:string;nextActionDate?:string;referredBy?:string;deliveryScope?:string;brandId?:string},
 actor:string,
 now:string
):{changed:string[]}{
 const changed:string[]=[];
 if(incoming.brandId&&!target.brandId&&s.brands.some(b=>b.id===incoming.brandId&&b.companyId===target.companyId)){
  target.brandId=incoming.brandId;
  changed.push('brand');
 }
 if(incoming.value&&incoming.value>0&&!target.value){
  target.value=incoming.value;
  changed.push('value');
 }
 if(incoming.nextAction?.trim()&&!target.nextAction.trim()){
  target.nextAction=incoming.nextAction.trim();
  changed.push('nextAction');
 }
 if(incoming.nextActionDate?.trim()&&!target.nextActionDate){
  target.nextActionDate=incoming.nextActionDate.trim();
  changed.push('nextActionDate');
 }
 if(incoming.referredBy?.trim()&&!target.referredBy){
  target.referredBy=incoming.referredBy.trim();
  changed.push('referredBy');
 }
 if(incoming.deliveryScope?.trim()&&!target.deliveryScope){
  target.deliveryScope=incoming.deliveryScope.trim();
  changed.push('deliveryScope');
 }
 target.updatedBy=actor;
 target.updatedAt=now;
 appendTimeline(s,{
  targetType:'opportunity',
  targetId:target.id,
  kind:'change',
  text:`Merged duplicate deal entry${changed.length?` (filled ${changed.join(', ')})`:''}`,
  actor,
  at:now
 });
 return {changed};
}

export function mergeExistingRecords(
 s:State,
 kind:DuplicateKind,
 sourceId:string,
 targetId:string,
 actor:string,
 now:string
){
 if(sourceId===targetId)throw Error('Choose two different records to merge');
 if(kind==='company'){
  const src=s.companies.find(c=>c.id===sourceId);
  const dst=s.companies.find(c=>c.id===targetId);
  if(!src||!dst)throw Error('Company not found');
  mergeIncomingIntoCompany(s,dst,{name:src.name,contact:src.contact},actor,now);
  for(const b of s.brands)if(b.companyId===sourceId)b.companyId=targetId;
  for(const p of s.projects)if(p.companyId===sourceId)p.companyId=targetId;
  for(const o of s.opportunities)if(o.companyId===sourceId)o.companyId=targetId;
  for(const c of s.contacts)if(c.companyId===sourceId)c.companyId=targetId;
  for(const tp of s.touchpoints)if(tp.companyId===sourceId)tp.companyId=targetId;
  for(const n of s.notes||[])n.links=n.links.map(l=>l.type==='company'&&l.id===sourceId?{type:'company',id:targetId}:l);
  for(const d of s.documents||[])d.links=d.links.map(l=>l.type==='company'&&l.id===sourceId?{type:'company',id:targetId}:l);
  for(const t of s.tasks)if(t.links)t.links=t.links.map(l=>l.type==='company'&&l.id===sourceId?{type:'company',id:targetId}:l);
  s.companies=s.companies.filter(c=>c.id!==sourceId);
  return {description:`Merged company ${src.name} into ${dst.name}`};
 }
 if(kind==='contact'){
  const src=s.contacts.find(c=>c.id===sourceId);
  const dst=s.contacts.find(c=>c.id===targetId);
  if(!src||!dst)throw Error('Contact not found');
  mergeIncomingIntoContact(s,dst,src,actor,now);
  for(const tp of s.touchpoints)if(tp.contactId===sourceId){tp.contactId=targetId;tp.companyId=dst.companyId;}
  for(const n of s.notes||[])n.links=n.links.map(l=>l.type==='contact'&&l.id===sourceId?{type:'contact',id:targetId}:l);
  for(const t of s.tasks)if(t.links)t.links=t.links.map(l=>l.type==='contact'&&l.id===sourceId?{type:'contact',id:targetId}:l);
  for(const e of s.timelineEntries||[])if(e.targetType==='contact'&&e.targetId===sourceId)e.targetId=targetId;
  s.contacts=s.contacts.filter(c=>c.id!==sourceId);
  return {description:`Merged contact ${src.name} into ${dst.name}`};
 }
 const src=s.opportunities.find(o=>o.id===sourceId);
 const dst=s.opportunities.find(o=>o.id===targetId);
 if(!src||!dst)throw Error('Opportunity not found');
 mergeIncomingIntoDeal(s,dst,src,actor,now);
 for(const p of s.projects)if(p.opportunityId===sourceId)p.opportunityId=targetId;
 for(const tp of s.touchpoints)if(tp.opportunityId===sourceId){tp.opportunityId=targetId;tp.companyId=dst.companyId;}
 for(const d of s.documents||[])d.links=d.links.map(l=>l.type==='opportunity'&&l.id===sourceId?{type:'opportunity',id:targetId}:l);
 for(const e of s.timelineEntries||[])if(e.targetType==='opportunity'&&e.targetId===sourceId)e.targetId=targetId;
 if(src.stageHistory?.length){dst.stageHistory=[...(dst.stageHistory||[]),...src.stageHistory];}
 s.opportunities=s.opportunities.filter(o=>o.id!==sourceId);
 return {description:`Merged deal ${src.name} into ${dst.name}`};
}
