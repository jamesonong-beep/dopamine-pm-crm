export type SavedViewSection='CRM Pipeline'|'Contacts'|'Projects';

export type SavedFilterView={
 id:string;
 section:SavedViewSection;
 name:string;
 pinned?:boolean;
 filters:{
  search?:string;
  owner?:string;
  stage?:string;
  warmth?:string;
  missingNext?:boolean;
  closingThisMonth?:boolean;
  staleOnly?:boolean;
  companyId?:string;
  status?:string;
 };
 createdAt:string;
};

export function builtInSavedViews(section:SavedViewSection, currentPerson:string):SavedFilterView[]{
 if(section==='CRM Pipeline'){
  return [
   {id:'builtin:crm:all',section,name:'All deals',pinned:true,filters:{},createdAt:''},
   {id:'builtin:crm:mine',section,name:'My deals',pinned:true,filters:{owner:currentPerson},createdAt:''},
   {id:'builtin:crm:missing',section,name:'Missing next step',pinned:true,filters:{missingNext:true},createdAt:''},
   {id:'builtin:crm:stale',section,name:'Stale deals',pinned:true,filters:{staleOnly:true},createdAt:''},
   {id:'builtin:crm:closing',section,name:'Closing this month',pinned:true,filters:{closingThisMonth:true},createdAt:''}
  ];
 }
 if(section==='Contacts'){
  return [
   {id:'builtin:contacts:all',section,name:'All contacts',pinned:true,filters:{},createdAt:''},
   {id:'builtin:contacts:hot',section,name:'My hot leads',pinned:true,filters:{owner:currentPerson,warmth:'Hot'},createdAt:''},
   {id:'builtin:contacts:mine',section,name:'My contacts',pinned:true,filters:{owner:currentPerson},createdAt:''}
  ];
 }
 return [
  {id:'builtin:proj:all',section,name:'All projects',pinned:true,filters:{},createdAt:''},
  {id:'builtin:proj:mine',section,name:'My projects',pinned:true,filters:{owner:currentPerson},createdAt:''},
  {id:'builtin:proj:active',section,name:'In progress',pinned:true,filters:{status:'In progress'},createdAt:''}
 ];
}
