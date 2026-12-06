import {env} from 'cloudflare:workers';
import {context} from '../../../lib/access';
import {HttpError,rateLimit,securityLog} from '../../../lib/security-storage';
import {
 DOPAMINE_REVIEW_STAGES,
 parseSheetReviewDataset,
 sheetReviewRowId,
 type SheetReviewDataset,
} from '../../../lib/sheet-review-data';

export const dynamic='force-dynamic';

const VALID_DECISIONS=new Set(['','keep','existing','info','skip']);
const CONTACT_EDIT_FIELDS=new Set(['Company','Contact name','Phone / Viber','Role / title','Email']);
const PIPELINE_EDIT_FIELDS=new Set(['Opportunity','Location / company candidate','Dopamine stage (review needed)','Owner','Est. value (PHP)','Next step','Next action date']);

export type SheetReviewDecisionEntry={
 decision:string;
 fields:Record<string,string>;
 updatedBy:string;
 updatedAt:string;
};

const reply=(data:unknown,status=200)=>Response.json(data,{
 status,
 headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},
});

const failure=(e:unknown)=>reply(
 {error:e instanceof HttpError?e.message:e instanceof Error?e.message:'Invalid review request'},
 e instanceof HttpError?e.status:400,
);

async function requireCoOwner(req:Request){
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid)throw new HttpError('Sign in required',401);
 await rateLimit(uid,'sheet-review-access',120);
 const c=await context(req);
 if(!c.isOwner){
  await securityLog(c.row.owner,c.user.id,'denied-sheet-review');
  throw new HttpError('Only workspace owners and co-owners can access the sheet review queue',403);
 }
 return c;
}

async function ensureReviewTables(){
 await env.DB!.batch([
  env.DB!.prepare(
   'CREATE TABLE IF NOT EXISTS sheet_review_datasets (workspace_owner TEXT PRIMARY KEY, contacts_json TEXT NOT NULL, pipeline_json TEXT NOT NULL, updated_by TEXT NOT NULL, updated_at TEXT NOT NULL)',
  ),
  env.DB!.prepare(
   'CREATE TABLE IF NOT EXISTS sheet_review_decisions (workspace_owner TEXT NOT NULL, row_id TEXT NOT NULL, decision TEXT NOT NULL, fields_json TEXT NOT NULL, updated_by TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (workspace_owner, row_id))',
  ),
 ]);
}

async function loadDataset(workspaceOwner:string):Promise<SheetReviewDataset>{
 const row=await env.DB!.prepare(
  'SELECT contacts_json, pipeline_json FROM sheet_review_datasets WHERE workspace_owner = ?',
 ).bind(workspaceOwner).first<{contacts_json:string;pipeline_json:string}>();
 if(row){
  return parseSheetReviewDataset({
   contacts:JSON.parse(row.contacts_json),
   pipeline:JSON.parse(row.pipeline_json),
  });
 }
 const rawEnv=(env as unknown as {SHEET_REVIEW_DATA?:string}).SHEET_REVIEW_DATA;
 if(rawEnv){
  try{
   return parseSheetReviewDataset(JSON.parse(rawEnv));
  }catch{}
 }
 return {contacts:[],pipeline:[]};
}

export async function GET(req:Request){
 try{
  const c=await requireCoOwner(req);
  await ensureReviewTables();
  const dataset=await loadDataset(c.row.owner);

  const rows=await env.DB!.prepare(
   'SELECT row_id, decision, fields_json, updated_by, updated_at FROM sheet_review_decisions WHERE workspace_owner = ?',
  ).bind(c.row.owner).all<{
   row_id:string;
   decision:string;
   fields_json:string;
   updated_by:string;
   updated_at:string;
  }>();

  const entries:Record<string,SheetReviewDecisionEntry>={};
  for(const row of rows.results){
   let fields:Record<string,string>={};
   try{
    const parsed=JSON.parse(row.fields_json);
    if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){
     fields=Object.fromEntries(
      Object.entries(parsed).map(([k,v])=>[k,String(v??'')]),
     );
    }
   }catch{}
   entries[row.row_id]={
    decision:row.decision||'',
    fields,
    updatedBy:row.updated_by||'',
    updatedAt:row.updated_at||'',
   };
  }

  return reply({
   contacts:dataset.contacts,
   pipeline:dataset.pipeline,
   entries,
   user:{name:c.user.name,email:c.user.email},
  });
 }catch(e){
  return failure(e);
 }
}

export async function POST(req:Request){
 try{
  if(req.headers.get('origin')!==new URL(req.url).origin){
   throw new HttpError('Origin not allowed',403);
  }
  const c=await requireCoOwner(req);
  await ensureReviewTables();

  const raw=await req.text();
  if(raw.length>2000000)throw new HttpError('Review payload too large',413);
  const body=JSON.parse(raw) as {
   action?:unknown;
   contacts?:unknown;
   pipeline?:unknown;
   rowId?:unknown;
   decision?:unknown;
   fields?:unknown;
  };

  const updatedBy=(c.user.name||c.user.email||'Co-owner').slice(0,120);
  const updatedAt=new Date().toISOString();

  if(body.action==='loadDataset'){
   const parsed=parseSheetReviewDataset({contacts:body.contacts,pipeline:body.pipeline});
   if(!parsed.contacts.length&&!parsed.pipeline.length){
    throw new HttpError('Dataset must include at least one contact or pipeline row',400);
   }
   await env.DB!.prepare(
    'INSERT INTO sheet_review_datasets (workspace_owner, contacts_json, pipeline_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(workspace_owner) DO UPDATE SET contacts_json = excluded.contacts_json, pipeline_json = excluded.pipeline_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at',
   ).bind(
    c.row.owner,
    JSON.stringify(parsed.contacts),
    JSON.stringify(parsed.pipeline),
    updatedBy,
    updatedAt,
   ).run();
   return reply({
    loaded:{contacts:parsed.contacts.length,pipeline:parsed.pipeline.length},
    updatedBy,
    updatedAt,
   });
  }

  if(raw.length>32768)throw new HttpError('Review payload too large',413);
  const dataset=await loadDataset(c.row.owner);
  const validIds=new Set<string>([
   ...dataset.contacts.map(r=>sheetReviewRowId('contacts',r)),
   ...dataset.pipeline.map(r=>sheetReviewRowId('pipeline',r)),
  ]);

  const rowId=typeof body.rowId==='string'?body.rowId.trim():'';
  if(!validIds.has(rowId)){
   throw new HttpError('Unknown review row',400);
  }

  const decision=typeof body.decision==='string'?body.decision.trim():'';
  if(!VALID_DECISIONS.has(decision)){
   throw new HttpError('Invalid review decision',400);
  }
  const isContact=rowId.startsWith('c:');
  if(!isContact&&decision==='existing'){
   throw new HttpError('Already exists applies only to contacts',400);
  }

  const allowedKeys=isContact?CONTACT_EDIT_FIELDS:PIPELINE_EDIT_FIELDS;
  const cleanFields:Record<string,string>={};
  if(body.fields&&typeof body.fields==='object'&&!Array.isArray(body.fields)){
   for(const [k,v] of Object.entries(body.fields as Record<string,unknown>)){
    if(!allowedKeys.has(k))continue;
    cleanFields[k]=String(v??'').slice(0,2000);
   }
  }

  if(!isContact&&decision==='keep'){
   const stage=cleanFields['Dopamine stage (review needed)']||'';
   if(!(DOPAMINE_REVIEW_STAGES as readonly string[]).includes(stage)){
    throw new HttpError('Choose a Dopamine stage before keeping this deal',400);
   }
  }

  await env.DB!.prepare(
   'INSERT INTO sheet_review_decisions (workspace_owner, row_id, decision, fields_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(workspace_owner, row_id) DO UPDATE SET decision = excluded.decision, fields_json = excluded.fields_json, updated_by = excluded.updated_by, updated_at = excluded.updated_at',
  ).bind(c.row.owner,rowId,decision,JSON.stringify(cleanFields),updatedBy,updatedAt).run();

  return reply({
   rowId,
   entry:{decision,fields:cleanFields,updatedBy,updatedAt},
  });
 }catch(e){
  return failure(e);
 }
}
