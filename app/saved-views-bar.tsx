'use client';
import {useMemo,useState} from 'react';
import {BookmarkPlus,Pencil,Pin,PinOff,X} from 'lucide-react';
import {builtInSavedViews,type SavedFilterView,type SavedViewSection} from '../lib/saved-views';

type Props={
 section:SavedViewSection;
 currentPerson:string;
 savedViews:SavedFilterView[];
 activeViewId:string;
 currentFilters:SavedFilterView['filters'];
 signed:boolean;
 busy:boolean;
 onSelectView:(view:SavedFilterView)=>void;
 onSaveView:(name:string, filters:SavedFilterView['filters'])=>void|Promise<void>;
 onUpdateView?:(view:SavedFilterView)=>void|Promise<void>;
 onDeleteView:(id:string)=>void|Promise<void>;
};

export default function SavedViewsBar({
 section,
 currentPerson,
 savedViews,
 activeViewId,
 currentFilters,
 signed,
 busy,
 onSelectView,
 onSaveView,
 onUpdateView,
 onDeleteView
}:Props){
 const [adding,setAdding]=useState(false);
 const [name,setName]=useState('');
 const [renamingId,setRenamingId]=useState('');
 const [renameText,setRenameText]=useState('');
 const [showUnpinned,setShowUnpinned]=useState(false);

 const builtIns=useMemo(()=>builtInSavedViews(section,currentPerson),[section,currentPerson]);
 const custom=useMemo(()=>savedViews.filter(v=>v.section===section),[savedViews,section]);
 const pinnedCustom=custom.filter(v=>v.pinned!==false);
 const unpinnedCustom=custom.filter(v=>v.pinned===false);

 const submit=async (e:React.FormEvent)=>{
  e.preventDefault();
  const trimmed=name.trim();
  if(!trimmed)return;
  await onSaveView(trimmed,currentFilters);
  setName('');
  setAdding(false);
 };

 const submitRename=async (e:React.FormEvent, view:SavedFilterView)=>{
  e.preventDefault();
  const trimmed=renameText.trim();
  if(!trimmed||!onUpdateView)return;
  await onUpdateView({...view,name:trimmed});
  setRenamingId('');
  setRenameText('');
 };

 const renderCustomChip=(v:SavedFilterView)=>{
  const isPinned=v.pinned!==false;
  if(renamingId===v.id){
   return (
    <form key={v.id} onSubmit={e=>submitRename(e,v)} className="saved-view-form">
     <input
      type="text"
      maxLength={60}
      aria-label={`Rename saved view ${v.name}`}
      value={renameText}
      onChange={e=>setRenameText(e.target.value)}
      autoFocus
     />
     <button type="submit" className="ledger-btn p" disabled={busy||!renameText.trim()}>Save</button>
     <button type="button" className="ledger-btn" onClick={()=>{setRenamingId('');setRenameText('');}}>Cancel</button>
    </form>
   );
  }
  return (
   <span key={v.id} className={`saved-view-chip${activeViewId===v.id?' on':''}`}>
    <button
     type="button"
     role="tab"
     aria-selected={activeViewId===v.id}
     onClick={()=>onSelectView(v)}
    >
     {v.name}
    </button>
    {signed&&onUpdateView&&(
     <>
      <button
       type="button"
       className="saved-view-del"
       aria-label={isPinned?`Unpin saved view ${v.name}`:`Pin saved view ${v.name}`}
       title={isPinned?'Unpin view':'Pin view'}
       disabled={busy}
       onClick={()=>onUpdateView({...v,pinned:!isPinned})}
      >
       {isPinned?<PinOff size={11}/>:<Pin size={11}/>}
      </button>
      <button
       type="button"
       className="saved-view-del"
       aria-label={`Rename saved view ${v.name}`}
       title="Rename view"
       disabled={busy}
       onClick={()=>{setRenamingId(v.id);setRenameText(v.name);}}
      >
       <Pencil size={11}/>
      </button>
     </>
    )}
    {signed&&(
     <button
      type="button"
      className="saved-view-del"
      aria-label={`Delete saved view ${v.name}`}
      title="Delete view"
      disabled={busy}
      onClick={()=>onDeleteView(v.id)}
     >
      <X size={11}/>
     </button>
    )}
   </span>
  );
 };

 return (
  <div className="saved-views-bar" role="region" aria-label={`${section} saved views`}>
   <div className="ledger-tabs" role="tablist" aria-label={`${section} views`}>
    {builtIns.map(v=>(
     <button
      key={v.id}
      type="button"
      role="tab"
      aria-selected={activeViewId===v.id}
      className={`ledger-tab${activeViewId===v.id?' on':''}`}
      onClick={()=>onSelectView(v)}
     >
      {v.name}
     </button>
    ))}
    {pinnedCustom.map(renderCustomChip)}
    {unpinnedCustom.length>0&&(
     <button
      type="button"
      className="ledger-tab"
      aria-expanded={showUnpinned}
      onClick={()=>setShowUnpinned(x=>!x)}
     >
      Unpinned ({unpinnedCustom.length})
     </button>
    )}
   </div>

   {showUnpinned&&unpinnedCustom.length>0&&(
    <div className="ledger-tabs" style={{width:'100%',paddingTop:4}}>
     {unpinnedCustom.map(renderCustomChip)}
    </div>
   )}

   {signed&&!adding&&(
    <button type="button" className="mini-btn" disabled={busy} onClick={()=>setAdding(true)}>
     <BookmarkPlus size={13}/> Save view
    </button>
   )}
   {signed&&adding&&(
    <form onSubmit={submit} className="saved-view-form">
     <input
      type="text"
      maxLength={60}
      placeholder="View name (e.g. My hot leads)"
      value={name}
      onChange={e=>setName(e.target.value)}
      autoFocus
     />
     <button type="submit" className="ledger-btn p" disabled={busy||!name.trim()}>Save</button>
     <button type="button" className="ledger-btn" onClick={()=>{setAdding(false);setName('');}}>Cancel</button>
    </form>
   )}
  </div>
 );
}
