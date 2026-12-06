export interface SheetReviewContact{
 'Review reason':string;
 'Source tab':string;
 'Source row':string;
 'Source status':string;
 'Industry':string;
 'Company':string;
 'Suggested company (verify)':string;
 'Contact name':string;
 'Phone / Viber':string;
 'Role / title':string;
 'Email':string;
 'Instructions':string;
 'Notes':string;
}

export interface SheetReviewPipeline{
 'Source row':string;
 'Opportunity':string;
 'Location / company candidate':string;
 'Contact / source (not imported)':string;
 'Requirement':string;
 'Size':string;
 'Est. value (PHP)':string;
 'Source stage':string;
 'Dopamine stage (review needed)':string;
 'Next step':string;
 'Owner':string;
 'Last update':string;
 'Notes':string;
 'Review flag':string;
}

export interface SheetReviewDataset{
 contacts:SheetReviewContact[];
 pipeline:SheetReviewPipeline[];
}

export const DOPAMINE_REVIEW_STAGES=[
 'New leads',
 'First Pitch and Data Gathering',
 'Discovery',
 'Proposal Sent',
 'Negotiations',
 'Verbal Commit',
 'Contract Signed',
] as const;

export function sheetReviewRowId(kind:'contacts'|'pipeline',row:SheetReviewContact|SheetReviewPipeline):string{
 if(kind==='contacts'){
  const c=row as SheetReviewContact;
  return `c:${c['Source tab']}:${c['Source row']}`;
 }
 const p=row as SheetReviewPipeline;
 return `p:${p['Source row']}`;
}

function asStringMap(raw:unknown,keys:string[]):Record<string,string>{
 const src=raw&&typeof raw==='object'&&!Array.isArray(raw)?(raw as Record<string,unknown>):{};
 const out:Record<string,string>={};
 for(const k of keys)out[k]=String(src[k]??'').slice(0,2000);
 return out;
}

const CONTACT_KEYS:(keyof SheetReviewContact)[]=[
 'Review reason','Source tab','Source row','Source status','Industry',
 'Company','Suggested company (verify)','Contact name','Phone / Viber',
 'Role / title','Email','Instructions','Notes',
];

const PIPELINE_KEYS:(keyof SheetReviewPipeline)[]=[
 'Source row','Opportunity','Location / company candidate',
 'Contact / source (not imported)','Requirement','Size','Est. value (PHP)',
 'Source stage','Dopamine stage (review needed)','Next step','Owner',
 'Last update','Notes','Review flag',
];

export function parseSheetReviewDataset(raw:unknown):SheetReviewDataset{
 const obj=raw&&typeof raw==='object'&&!Array.isArray(raw)?(raw as Record<string,unknown>):{};
 const rawContacts=Array.isArray(obj.contacts)?obj.contacts:[];
 const rawPipeline=Array.isArray(obj.pipeline)?obj.pipeline:[];
 return {
  contacts:rawContacts.slice(0,2000).map(item=>asStringMap(item,CONTACT_KEYS as string[]) as unknown as SheetReviewContact),
  pipeline:rawPipeline.slice(0,1000).map(item=>asStringMap(item,PIPELINE_KEYS as string[]) as unknown as SheetReviewPipeline),
 };
}
