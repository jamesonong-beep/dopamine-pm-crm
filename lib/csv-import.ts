import {pipelineStages,type State} from './model';
import {findCompanyDuplicates,findContactDuplicates,findDealDuplicates,normalizeName,type DuplicateMatch} from './duplicates';

export const csvEntities=['companies','brands','contacts','deals'] as const;
export type CsvEntityKind=(typeof csvEntities)[number];

export type CsvFieldSpec={
 key:string;
 label:string;
 required?:boolean;
 aliases:string[];
};

export const CSV_FIELDS:Record<CsvEntityKind,CsvFieldSpec[]>={
 companies:[
  {key:'name',label:'Company name',required:true,aliases:['company','company name','name','account','client']},
  {key:'contact',label:'Primary contact',aliases:['contact','primary contact','main contact','notes']}
 ],
 brands:[
  {key:'company',label:'Company name',required:true,aliases:['company','company name','client','account']},
  {key:'name',label:'Brand name',required:true,aliases:['brand','brand name','name']},
  {key:'warmth',label:'Warmth',aliases:['warmth','status','rating']}
 ],
 contacts:[
  {key:'name',label:'Contact name',required:true,aliases:['name','contact','contact name','full name']},
  {key:'company',label:'Company name',required:true,aliases:['company','company name','account','client']},
  {key:'brand',label:'Brand name',aliases:['brand','brand name']},
  {key:'title',label:'Role / title',aliases:['title','role','position','job title']},
  {key:'email',label:'Email',aliases:['email','email address','e-mail']},
  {key:'phone',label:'Phone / Viber',aliases:['phone','mobile','viber','telephone','number']},
  {key:'owner',label:'Owner',aliases:['owner','assignee','account owner','sales owner']},
  {key:'warmth',label:'Warmth',aliases:['warmth','rating']}
 ],
 deals:[
  {key:'name',label:'Deal name',required:true,aliases:['deal','deal name','opportunity','name','title']},
  {key:'company',label:'Company name',required:true,aliases:['company','company name','account','client']},
  {key:'brand',label:'Brand name',aliases:['brand','brand name']},
  {key:'owner',label:'Owner',aliases:['owner','assignee','sales owner','lead']},
  {key:'value',label:'Value (PHP)',aliases:['value','amount','budget','deal value','php']},
  {key:'stage',label:'Stage',aliases:['stage','pipeline stage','status']},
  {key:'nextAction',label:'Next action',aliases:['next action','next step','action']},
  {key:'nextActionDate',label:'Next action date (YYYY-MM-DD)',aliases:['next action date','next date','due','due date','followup']}
 ]
};

export function csvTemplate(entity:CsvEntityKind):string{
 if(entity==='companies'){
  return 'Company name,Primary contact\r\n"Sample Retail Corp","Ana Reyes, Marketing Head"\r\n"Sample Foods Inc","Luis Santos, Brand Lead"\r\n';
 }
 if(entity==='brands'){
  return 'Company name,Brand name,Warmth\r\n"Solana Consumer Group","Solana Cold Brew","Warm"\r\n"Lumina Retail Corp.","Lumina Living","Hot"\r\n';
 }
 if(entity==='contacts'){
  return 'Contact name,Company name,Brand name,Role / title,Email,Phone / Viber,Owner,Warmth\r\n"Camille Reyes","Solana Consumer Group","Kape Solana","Brand Manager","camille@solana.example.test","0917-555-0191","","Warm"\r\n"Paolo Cruz","Lumina Retail Corp.","","Procurement Lead","paolo@lumina.example.test","0918-555-0144","Carlo Mendoza","Hot"\r\n';
 }
 return 'Deal name,Company name,Brand name,Owner,Value (PHP),Stage,Next action,Next action date\r\n"Kape Solana Holiday WiFi Push","Solana Consumer Group","Kape Solana","Maya Santos","250000","Discovery","Send campaign scope","2026-12-20"\r\n"Lumina Q1 Connectivity Expansion","Lumina Retail Corp.","","","420000","New leads","Schedule discovery call","2026-12-22"\r\n';
}

export function parseCsv(rawText:string):{headers:string[];rows:string[][]}{
 const text=rawText.replace(/^\uFEFF/,'');
 const rows:string[][]=[];
 let row:string[]=[];
 let cell='';
 let inQuotes=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(inQuotes){
   if(ch==='"'){
    if(text[i+1]==='"'){cell+='"';i++;}
    else inQuotes=false;
   }else{
    cell+=ch;
   }
  }else if(ch==='"'){
   inQuotes=true;
  }else if(ch===','){
   row.push(cell.trim());
   cell='';
  }else if(ch==='\r'||ch==='\n'){
   if(ch==='\r'&&text[i+1]==='\n')i++;
   row.push(cell.trim());
   if(row.some(c=>c.length>0))rows.push(row);
   row=[];
   cell='';
  }else{
   cell+=ch;
  }
 }
 row.push(cell.trim());
 if(row.some(c=>c.length>0))rows.push(row);
 if(!rows.length)return {headers:[],rows:[]};
 const [headers,...dataRows]=rows;
 return {headers,rows:dataRows};
}

export function autoMapColumns(entity:CsvEntityKind,headers:string[]):Record<string,string>{
 const mapping:Record<string,string>={};
 const normHeaders=headers.map(h=>({raw:h,norm:normalizeName(h)}));
 for(const spec of CSV_FIELDS[entity]){
  const match=normHeaders.find(h=>spec.aliases.some(a=>normalizeName(a)===h.norm)||h.norm===normalizeName(spec.label));
  if(match)mapping[spec.key]=match.raw;
 }
 return mapping;
}

export type CsvRowAction='create'|'merge'|'skip';

export type CsvPreviewRow={
 rowIndex:number;
 data:Record<string,string>;
 valid:boolean;
 error?:string;
 blankOwner:boolean;
 effectiveOwner:string;
 duplicate?:DuplicateMatch;
 defaultAction:CsvRowAction;
};

export function analyzeCsvImport(
 state:State,
 entity:CsvEntityKind,
 headers:string[],
 rows:string[][],
 mapping:Record<string,string>,
 defaultOwner:string
):{
 rows:CsvPreviewRow[];
 summary:{total:number;valid:number;invalid:number;duplicates:number;blankOwners:number};
}{
 const headerIdx=new Map(headers.map((h,i)=>[h,i]));
 const specs=CSV_FIELDS[entity];
 const out:CsvPreviewRow[]=[];
 let valid=0,invalid=0,duplicates=0,blankOwners=0;

 for(let i=0;i<rows.length;i++){
  const rawRow=rows[i];
  const data:Record<string,string>={};
  for(const spec of specs){
   const col=mapping[spec.key];
   const idx=col!==undefined?headerIdx.get(col):undefined;
   data[spec.key]=idx!==undefined?(rawRow[idx]||'').trim():'';
  }

  let error='';
  for(const spec of specs){
   if(spec.required&&!data[spec.key]){
    error=`Missing ${spec.label.toLowerCase()}`;
    break;
   }
  }
  if(!error&&entity==='deals'&&data.nextActionDate&&!/^\d{4}-\d{2}-\d{2}$/.test(data.nextActionDate)){
   error='Next action date must be YYYY-MM-DD';
  }
  if(!error&&entity==='deals'&&data.stage&&!(pipelineStages as readonly string[]).includes(data.stage)){
   data.stage='New leads';
  }

  const hasOwnerField=entity==='contacts'||entity==='deals';
  const blankOwner=hasOwnerField&&!data.owner;
  const effectiveOwner=hasOwnerField?(data.owner||defaultOwner):'';
  if(blankOwner)blankOwners++;

  let duplicate:DuplicateMatch|undefined;
  if(!error){
   if(entity==='companies'){
    duplicate=findCompanyDuplicates(state,{name:data.name})[0];
   }else if(entity==='brands'){
    const co=state.companies.find(c=>normalizeName(c.name)===normalizeName(data.company));
    if(co){
     const existing=state.brands.find(b=>b.companyId===co.id&&normalizeName(b.name)===normalizeName(data.name));
     if(existing)duplicate={id:existing.id,name:existing.name,reasons:['same brand in company'],detail:co.name};
    }
   }else if(entity==='contacts'){
    duplicate=findContactDuplicates(state,{name:data.name,email:data.email,phone:data.phone})[0];
   }else if(entity==='deals'){
    const co=state.companies.find(c=>normalizeName(c.name)===normalizeName(data.company));
    duplicate=findDealDuplicates(state,{name:data.name,companyId:co?.id})[0];
   }
  }

  if(duplicate)duplicates++;
  const isValid=!error;
  if(isValid)valid++;else invalid++;

  out.push({
   rowIndex:i+1,
   data,
   valid:isValid,
   error:error||undefined,
   blankOwner,
   effectiveOwner,
   duplicate,
   defaultAction:!isValid?'skip':duplicate?'merge':'create'
  });
 }

 return {
  rows:out,
  summary:{total:rows.length,valid,invalid,duplicates,blankOwners}
 };
}
