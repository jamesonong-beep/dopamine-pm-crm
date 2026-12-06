'use client';
import {useMemo,useState} from 'react';
import {Download,Upload,AlertTriangle,Check} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {ResponsiveModal} from '@/components/ui/responsive-modal';
import type {State} from '../lib/model';
import {analyzeCsvImport,autoMapColumns,CSV_FIELDS,csvEntities,csvTemplate,parseCsv,type CsvEntityKind,type CsvRowAction} from '../lib/csv-import';

type Props={
 open:boolean;
 onClose:()=>void;
 state:State;
 defaultOwner:string;
 busy:boolean;
 initialEntity?:CsvEntityKind;
 onCommit:(entity:CsvEntityKind,rows:Array<{action:CsvRowAction;targetId?:string;data:Record<string,string>}>)=>Promise<boolean>;
};

const ENTITY_LABELS:Record<CsvEntityKind,string>={
 companies:'Companies',
 brands:'Brands',
 contacts:'Contacts',
 deals:'Deals'
};

export default function CsvImportModal({open,onClose,state,defaultOwner,busy,initialEntity='contacts',onCommit}:Props){
 const [entity,setEntity]=useState<CsvEntityKind>(initialEntity);
 const [rawCsv,setRawCsv]=useState('');
 const [fileName,setFileName]=useState('');
 const [mapping,setMapping]=useState<Record<string,string>>({});
 const [rowActions,setRowActions]=useState<Record<number,CsvRowAction>>({});
 const [err,setErr]=useState('');

 const parsed=useMemo(()=>parseCsv(rawCsv),[rawCsv]);

 const handleLoadCsv=(text:string,name:string,nextEntity=entity)=>{
  setErr('');
  const p=parseCsv(text);
  if(!text.trim()||!p.headers.length||!p.rows.length){
   setRawCsv('');
   setFileName(name);
   setMapping({});
   setRowActions({});
   setErr('This CSV file is empty. Upload a CSV with a header row and at least one data row.');
   return;
  }
  setRawCsv(text);
  setFileName(name);
  setMapping(autoMapColumns(nextEntity,p.headers));
  setRowActions({});
 };

 const handleEntityChange=(next:CsvEntityKind)=>{
  setEntity(next);
  if(rawCsv){
   const p=parseCsv(rawCsv);
   setMapping(autoMapColumns(next,p.headers));
   setRowActions({});
  }
 };

 const handleFile=async(file:File|null)=>{
  if(!file)return;
  if(file.size>1000000){setErr('CSV file must be under 1 MB.');return;}
  const text=await file.text();
  handleLoadCsv(text,file.name);
 };

 const downloadTemplate=()=>{
  const blob=new Blob([csvTemplate(entity)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=`dopamine-${entity}-template.csv`;
  a.click();
  URL.revokeObjectURL(url);
 };

 const preview=useMemo(()=>{
  if(!parsed.headers.length||!parsed.rows.length)return null;
  return analyzeCsvImport(state,entity,parsed.headers,parsed.rows,mapping,defaultOwner);
 },[state,entity,parsed,mapping,defaultOwner]);

 const resolvedRows=useMemo(()=>{
  if(!preview)return [];
  return preview.rows.map(r=>({
   ...r,
   chosenAction:r.valid?(rowActions[r.rowIndex]??r.defaultAction):'skip' as CsvRowAction
  }));
 },[preview,rowActions]);

 const counts=useMemo(()=>{
  let create=0,merge=0,skip=0;
  for(const r of resolvedRows){
   if(r.chosenAction==='create')create++;
   else if(r.chosenAction==='merge')merge++;
   else skip++;
  }
  return {create,merge,skip,active:create+merge};
 },[resolvedRows]);

 const submit=async()=>{
  if(!counts.active)return;
  const payload=resolvedRows.map(r=>({
   action:r.chosenAction,
   targetId:r.chosenAction==='merge'?r.duplicate?.id:undefined,
   data:r.data
  }));
  const ok=await onCommit(entity,payload);
  if(ok){
   setRawCsv('');
   setFileName('');
   setRowActions({});
   onClose();
  }
 };

 return (
  <ResponsiveModal open={open} onOpenChange={v=>{if(!v)onClose();}} title="Import from CSV (with preview)">
   <div className="csv-import-body">
    <div className="notice lavender">
     Nothing is saved until you confirm. Imported records automatically receive an owner (default: <strong>{defaultOwner}</strong>) and a timeline entry <code>imported from CSV</code>, with one grouped Undo.
    </div>

    <div className="csv-import-top">
     <label className="csv-field">
      <span>Record type</span>
      <select value={entity} onChange={e=>handleEntityChange(e.target.value as CsvEntityKind)}>
       {csvEntities.map(k=><option key={k} value={k}>{ENTITY_LABELS[k]}</option>)}
      </select>
     </label>
     <div className="csv-top-actions">
      <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
       <Download size={14}/> Download template
      </Button>
      <label className="csv-upload-btn">
       <Upload size={14}/> {fileName?`Replace (${fileName})`:'Upload CSV'}
       <input type="file" accept=".csv,text/csv" onChange={e=>handleFile(e.target.files?.[0]||null)}/>
      </label>
     </div>
    </div>

    {err&&<div className="notice red">{err}</div>}

    {parsed.headers.length>0&&(
     <div className="csv-mapping">
      <div className="ledger-sec">Column mapping</div>
      <div className="csv-map-grid">
       {CSV_FIELDS[entity].map(spec=>(
        <label key={spec.key} className="csv-field">
         <span>{spec.label}{spec.required?' *':''}</span>
         <select
          value={mapping[spec.key]||''}
          onChange={e=>setMapping(prev=>({...prev,[spec.key]:e.target.value}))}
         >
          <option value="">— Not mapped —</option>
          {parsed.headers.map(h=><option key={h} value={h}>{h}</option>)}
         </select>
        </label>
       ))}
      </div>
     </div>
    )}

    {preview&&(
     <div className="csv-preview">
      <div className="csv-summary-strip">
       <span><strong>{preview.summary.total}</strong> rows</span>
       <span><strong>{counts.create}</strong> create</span>
       <span><strong>{counts.merge}</strong> merge</span>
       <span><strong>{counts.skip}</strong> skip</span>
       {preview.summary.duplicates>0&&<span className="csv-flag warn"><AlertTriangle size={12}/> {preview.summary.duplicates} duplicate{preview.summary.duplicates===1?'':'s'}</span>}
       {preview.summary.blankOwners>0&&<span className="csv-flag">{preview.summary.blankOwners} blank owner{preview.summary.blankOwners===1?'':'s'} → {defaultOwner}</span>}
      </div>

      <div className="csv-table-wrap">
       <table className="csv-table">
        <thead>
         <tr>
          <th>#</th>
          <th>Record</th>
          <th>Owner</th>
          <th>Flags</th>
          <th>Action</th>
         </tr>
        </thead>
        <tbody>
         {resolvedRows.slice(0,100).map(r=>(
          <tr key={r.rowIndex} className={!r.valid?'csv-row-invalid':r.duplicate?'csv-row-dup':''}>
           <td>{r.rowIndex}</td>
           <td>
            <strong>{r.data.name||'(blank)'}</strong>
            {r.data.company&&<small> · {r.data.company}</small>}
            {r.data.email&&<div className="csv-sub">{r.data.email}</div>}
           </td>
           <td>
            {r.effectiveOwner?(
             <span>{r.effectiveOwner}{r.blankOwner&&<small> (default)</small>}</span>
            ):'—'}
           </td>
           <td>
            {!r.valid&&<span className="csv-flag err">{r.error}</span>}
            {r.valid&&r.duplicate&&<span className="csv-flag warn">Matches {r.duplicate.name} ({r.duplicate.reasons.join(', ')})</span>}
            {r.valid&&!r.duplicate&&<span className="csv-flag ok">Ready</span>}
           </td>
           <td>
            <select
             aria-label={`Row ${r.rowIndex} action`}
             disabled={!r.valid}
             value={r.chosenAction}
             onChange={e=>setRowActions(prev=>({...prev,[r.rowIndex]:e.target.value as CsvRowAction}))}
            >
             <option value="create">Create</option>
             {r.duplicate&&<option value="merge">Merge</option>}
             <option value="skip">Skip</option>
            </select>
           </td>
          </tr>
         ))}
        </tbody>
       </table>
       {resolvedRows.length>100&&<div className="csv-sub">Showing first 100 of {resolvedRows.length} rows.</div>}
      </div>
     </div>
    )}

    <div className="modal-actions">
     <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
     <Button type="button" disabled={busy||!counts.active} onClick={submit}>
      <Check size={14}/> Confirm import ({counts.active})
     </Button>
    </div>
   </div>
  </ResponsiveModal>
 );
}
