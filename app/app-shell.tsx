'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {
 Bell,BriefcaseBusiness,CalendarDays,ContactRound,FolderKanban,
 MoreHorizontal,Plus,Search,Undo2,Users,User,Mic,X,WifiOff,RefreshCw
} from 'lucide-react';

type SecondaryItem={id:string;label:string;group:string};

type Props={
 page:string;
 can:(section:string)=>boolean;
 onNavigate:(section:string)=>void;
 onOpenQuickNote:()=>void;
 onOpenSearch:()=>void;
 onOpenUndo:()=>void;
 undoCount:number;
 undoLabel?:string;
 unreadCount:number;
 saveState:'idle'|'saving'|'saved'|'error';
 lastSavedAt:string;
 signed:boolean;
 busy:boolean;
 userName:string;
 isOwner:boolean;
 theme:'terracotta'|'cubist';
 onSelectTheme:(t:'terracotta'|'cubist')=>void;
 online?:boolean;
 offlineQueueCount?:number;
 onSyncOffline?:()=>void;
 children:ReactNode;
};

const SECONDARY_ITEMS:SecondaryItem[]=[
 {id:'Overview',label:'Team & Accountability',group:'Overview'},
 {id:'Notifications',label:'Notifications',group:'Inbox'},
 {id:'Calendar',label:'Calendar',group:'Work'},
 {id:'Studio Board',label:'Studio Board',group:'Work'},
 {id:'Touchpoints',label:'Touchpoints',group:'CRM'},
 {id:'Companies & brands',label:'Companies & brands',group:'CRM'},
 {id:'Waiting on',label:'Waiting on',group:'Delivery'},
 {id:'Approvals',label:'Approvals',group:'Delivery'},
 {id:'Documents',label:'Documents',group:'Delivery'},
 {id:'Suppliers',label:'Suppliers',group:'Delivery'},
 {id:'Reports',label:'Reports',group:'Insights'},
 {id:'People',label:'Team directory',group:'Settings'},
 {id:'Activity',label:'Activity log',group:'Settings'},
 {id:'Task statuses',label:'Task statuses',group:'Settings'},
 {id:'Project templates',label:'Project templates',group:'Settings'},
 {id:'Access design',label:'Settings & Workflow rules',group:'Settings'},
 {id:'Backups & exports',label:'Backups & exports',group:'Settings'}
];

export default function AppShell({
 page,
 can,
 onNavigate,
 onOpenQuickNote,
 onOpenSearch,
 onOpenUndo,
 undoCount,
 undoLabel,
 unreadCount,
 saveState,
 lastSavedAt,
 signed,
 busy,
 userName,
 isOwner,
 theme,
 onSelectTheme,
 online=true,
 offlineQueueCount=0,
 onSyncOffline,
 children
}:Props){
 const [moreOpen,setMoreOpen]=useState(false);
 const moreRef=useRef<HTMLDivElement|null>(null);

 useEffect(()=>{
  if(!moreOpen)return;
  const onDown=(e:MouseEvent)=>{
   const target=e.target as HTMLElement|null;
   if(target?.closest?.('[data-more-trigger="true"]'))return;
   if(moreRef.current&&!moreRef.current.contains(target))setMoreOpen(false);
  };
  const onKey=(e:KeyboardEvent)=>{
   if(e.key==='Escape')setMoreOpen(false);
  };
  document.addEventListener('mousedown',onDown);
  window.addEventListener('keydown',onKey);
  return ()=>{
   document.removeEventListener('mousedown',onDown);
   window.removeEventListener('keydown',onKey);
  };
 },[moreOpen]);

 const isRailActive=(id:'My Day'|'CRM Pipeline'|'Projects'|'Contacts'|'Overview')=>{
  if(id==='My Day')return page==='My Day';
  if(id==='CRM Pipeline')return ['CRM Pipeline','Touchpoints','Companies & brands'].includes(page);
  if(id==='Projects')return ['Projects','Waiting on','Approvals','Documents'].includes(page);
  if(id==='Contacts')return ['Contacts','People','Suppliers'].includes(page);
  if(id==='Overview')return ['Overview','Reports'].includes(page);
  return false;
 };

 const railItems=[
  {id:'My Day' as const,label:'My Day',Icon:CalendarDays},
  {id:'CRM Pipeline' as const,label:'CRM',Icon:BriefcaseBusiness},
  {id:'Projects' as const,label:'Projects',Icon:FolderKanban},
  {id:'Contacts' as const,label:'People',Icon:ContactRound},
  {id:'Overview' as const,label:'Team',Icon:Users}
 ].filter(item=>can(item.id));

 const visibleSecondary=SECONDARY_ITEMS.filter(item=>can(item.id));
 const firstName=(userName||'Me').trim().split(/\s+/)[0]||'Me';

 const go=(section:string)=>{
  setMoreOpen(false);
  onNavigate(section);
 };

 return (
  <div className="v2-shell">
   <aside className="v2-rail" aria-label="Primary navigation">
    <button
     type="button"
     className="v2-rail-logo"
     onClick={()=>go(can('My Day')?'My Day':'Overview')}
     aria-label="Dopamine home"
     title="Dopamine · My Day"
    >
     d
    </button>

    <nav className="v2-rail-nav">
     {railItems.map(({id,label,Icon})=>(
      <button
       key={id}
       type="button"
       className={`v2-rail-item${isRailActive(id)?' on':''}`}
       aria-current={isRailActive(id)?'page':undefined}
       onClick={()=>go(id)}
      >
       <Icon size={17} aria-hidden="true"/>
       <span>{label}</span>
      </button>
     ))}
    </nav>

    <div className="v2-rail-spacer"/>

    <div className="v2-rail-footer">
     <button
      type="button"
      data-more-trigger="true"
      className={`v2-rail-item${moreOpen?' on':''}`}
      aria-expanded={moreOpen}
      aria-label="More sections and settings"
      title="More"
      onClick={()=>setMoreOpen(x=>!x)}
     >
      <MoreHorizontal size={17} aria-hidden="true"/>
      <span>More</span>
     </button>
    </div>
   </aside>

   <div className="v2-col">
    <header className="v2-topbar">
     <button
      type="button"
      className="v2-search-trigger"
      aria-label="Search workspace (Cmd+K)"
      onClick={onOpenSearch}
     >
      <Search size={15} aria-hidden="true"/>
      <span className="v2-search-placeholder">Search deals, people, tasks…</span>
      <kbd className="v2-kbd">⌘K</kbd>
     </button>

     <div className="v2-topbar-right">
      {undoCount>0&&(
       <button
        type="button"
        className="mini-btn v2-undo-btn"
        disabled={busy}
        title={undoLabel?`Undo: ${undoLabel} (⌘Z)`:'Undo (⌘Z)'}
        onClick={onOpenUndo}
       >
        <Undo2 size={14}/> <span>Undo</span>
       </button>
      )}
      {(!online||offlineQueueCount>0)&&(
       <button
        type="button"
        className={`mini-btn offline-pill${!online?' is-offline':''}`}
        disabled={busy||!online}
        title={!online?'Offline — notes save on device until back online':'Click to sync queued notes now'}
        onClick={()=>onSyncOffline?.()}
       >
        {!online?<WifiOff size={13}/>:<RefreshCw size={13}/>}
        <span>{!online?(offlineQueueCount>0?`Offline · ${offlineQueueCount} queued`:'Offline'):`${offlineQueueCount} waiting to sync`}</span>
       </button>
      )}
      {signed&&(
       <span className={`save-indicator v2-save-indicator ${saveState}`} role="status" aria-live="polite">
        {saveState==='saving'?'Saving…':saveState==='error'?'Save failed':saveState==='saved'&&lastSavedAt?`Saved · ${lastSavedAt}`:'Up to date'}
       </span>
      )}
      <button
       type="button"
       className="mini-btn v2-topbar-note"
       aria-label="Open Quick Note"
       title="Quick Note"
       onClick={onOpenQuickNote}
      >
       <Plus size={14}/> <span className="v2-topbar-note-label">Quick Note</span>
      </button>
      {can('Notifications')&&(
       <button
        type="button"
        className={`v2-bell-btn${page==='Notifications'?' on':''}`}
        aria-label={`Notifications${unreadCount?` (${unreadCount} unread)`:''}`}
        onClick={()=>go('Notifications')}
       >
        <Bell size={16}/>
        {unreadCount>0&&<b>{unreadCount}</b>}
       </button>
      )}
      <button
       type="button"
       className="v2-user-btn"
       aria-label={`${userName}${isOwner?' — Settings & Workflow rules':''}`}
       onClick={()=>{if(isOwner&&can('Access design'))go('Access design');else setMoreOpen(x=>!x);}}
      >
       <span>{firstName}</span>
      </button>
     </div>
    </header>

    <main className="v2-stage">
     <div key={page} className="v2-page-fade">
      {children}
     </div>
    </main>
   </div>

   <button
    type="button"
    className="v2-mobile-fab"
    aria-label="Open Quick Note"
    onClick={onOpenQuickNote}
   >
    <Mic size={14} aria-hidden="true"/> Note
   </button>

   <nav className="v2-mobile-dock" aria-label="Mobile navigation">
    {can('My Day')&&(
     <button type="button" className={isRailActive('My Day')?'on':''} onClick={()=>go('My Day')}>
      <CalendarDays size={17} aria-hidden="true"/><span>My Day</span>
     </button>
    )}
    {can('CRM Pipeline')&&(
     <button type="button" className={isRailActive('CRM Pipeline')?'on':''} onClick={()=>go('CRM Pipeline')}>
      <BriefcaseBusiness size={17} aria-hidden="true"/><span>CRM</span>
     </button>
    )}
    {can('Projects')&&(
     <button type="button" className={isRailActive('Projects')?'on':''} onClick={()=>go('Projects')}>
      <FolderKanban size={17} aria-hidden="true"/><span>Projects</span>
     </button>
    )}
    {can('Contacts')&&(
     <button type="button" className={isRailActive('Contacts')?'on':''} onClick={()=>go('Contacts')}>
      <ContactRound size={17} aria-hidden="true"/><span>People</span>
     </button>
    )}
    <button type="button" data-more-trigger="true" aria-expanded={moreOpen} className={moreOpen||page==='Overview'||page==='Access design'?'on':''} onClick={()=>setMoreOpen(x=>!x)}>
     <User size={17} aria-hidden="true"/><span>Me</span>
    </button>
   </nav>

   {moreOpen&&(
    <>
     <div className="v2-more-backdrop" aria-hidden="true" onClick={()=>setMoreOpen(false)}/>
     <div ref={moreRef} className="v2-more-popover" role="dialog" aria-label="More views and settings">
      <div className="v2-more-head">
       <strong>More views &amp; settings</strong>
       <button type="button" className="mini-btn" onClick={()=>setMoreOpen(false)} aria-label="Close menu"><X size={13}/></button>
      </div>
      <div className="v2-more-list" role="menu">
       {isOwner&&(
        <a href="/review" role="menuitem">
         <span>Sheet review queue</span>
         <small>Co-owners</small>
        </a>
       )}
       <a href="/first-time-guide.html" role="menuitem">
        <span>First-time user guide</span>
        <small>Help</small>
       </a>
       {visibleSecondary.map(item=>(
        <button
         key={item.id}
         type="button"
         role="menuitem"
         className={page===item.id?'active':''}
         onClick={()=>go(item.id)}
        >
         <span>{item.label}</span>
         <small>{item.group}</small>
        </button>
       ))}
      </div>
      <div className="v2-more-theme">
       <span>Theme</span>
       <div className="v2-more-theme-btns">
        <button type="button" className={theme==='terracotta'?'active':''} onClick={()=>onSelectTheme('terracotta')}>Cream</button>
        <button type="button" className={theme==='cubist'?'active':''} onClick={()=>onSelectTheme('cubist')}>Cubist</button>
       </div>
      </div>
     </div>
    </>
   )}
  </div>
 );
}
