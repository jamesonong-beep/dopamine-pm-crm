'use client';
import DeliveryTable from './delivery-table';
import RecoveryPanel from './recovery-panel';
import NotesTodosPanel from './notes-todos-panel';
import NotificationsPanel from './notifications-panel';
import {DealDetailsPanel,DealHandoffModal} from './deal-details-panel';
import CompanyBrandOverview from './company-brand-overview';
import DocumentsPanel from './documents-panel';
import CommandSearch from './command-search';
import CalendarPanel from './calendar-panel';
import ReportsPanel from './reports-panel';
import ClientStatusReport from './client-status-report';
import {CubistSidebarArtwork} from './cubist-art';
import HoverPreview from './hover-preview';
import StudioBoard,{StudioBoardOverviewStrip} from './studio-board';
import {defaultStudioPins,normalizeStudioPinSlots,type StudioPin} from '../lib/studio-pins';
import {JourneyReviewPanel} from './journey-review';
import LinkedRecordsPicker from './linked-records-picker';
import SideDrawer from './side-drawer';
import RecordTimeline from './record-timeline';
import QuickNoteModal from './quick-note-modal';
import WorkflowRulesPanel from './workflow-rules-panel';
import AccountabilityPanel from './accountability-panel';
import AppShell from './app-shell';
import LedgerView from './ledger-view';
import UnifiedRecordPanel from './unified-record-panel';
import AccountThreadView from './account-thread-view';
import SavedViewsBar from './saved-views-bar';
import {MobileCollapsibleFilters,Stage2ApprovalsList,Stage2CompaniesList,Stage2ContactsList,Stage2ProjectsRows,Stage2WaitingList} from './stage2-lists';
import {Stage3PeopleList,Stage3SuppliersList,Stage3TouchpointsList} from './stage3-views';
import BulkActionBar from './bulk-action-bar';
import CsvImportModal from './csv-import-modal';
import DuplicateWarningBanner from './duplicate-warning';
import ConflictModal from './conflict-modal';
import CalendarSubscribePanel from './calendar-subscribe-panel';
import WinBackAndStaleSection from './win-back-section';
import {computeDealStaleness} from '../lib/stale-deals';
import {clearAccountOfflineData,enqueueQuickNote,listQueuedQuickNotes,removeQueuedQuickNote,updateQueuedQuickNote} from '../lib/offline-queue';
import type {SaveConflictInfo} from '../lib/merge-saves';
import {findCompanyDuplicates,findContactDuplicates,findDealDuplicates} from '../lib/duplicates';
import type {CsvEntityKind} from '../lib/csv-import';
import type {BulkEntity} from '../lib/stage3-actions';
import type {SavedFilterView} from '../lib/saved-views';
import {initMotionGuard} from '../lib/motion';
import {buildWorkspaceUrl,parseWorkspaceUrl,type LedgerTab,type UrlRecordRef} from '../lib/url-state';
import {buildDelivery,deliveryTemplates,existingDelivery} from '../lib/delivery-handoff';
import {computedEscalations,type WorkflowNotification} from '../lib/notifications';
import type {TimelineTargetType} from '../lib/timeline';
import type {QuickNote,QuickNoteLink} from '../lib/quick-note';
import type {AccountabilityLink} from '../lib/accountability';
import {myDayActions, type DayAction} from '../lib/my-day';
import RecordSortSelect from './record-sort-select';
import {compareRecordDates,compareRecordNames,compareRecords,orderRecords,type RecordSort} from '../lib/record-order';
import packageJson from '../package.json';
import {useEffect,useState,useRef} from 'react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import PipelineFilters, {type PipelineSort} from './pipeline-filters';
import {Popover,PopoverContent,PopoverTrigger} from '@/components/ui/popover';
import {ResponsiveModal} from '@/components/ui/responsive-modal';
import {CreatableSelect} from '@/components/ui/creatable-select';
import {BorderBeam} from '@/components/magicui/border-beam';
import {LayoutDashboard,FolderKanban,Building2,Clock3,CheckCheck,Truck,Plus,Search,ChevronRight,ChevronDown,ArrowUpRight,Check,LockKeyhole,LayoutGrid,List,CalendarDays,X,Layers3,Activity,BriefcaseBusiness,Users,ContactRound,MessagesSquare,Settings2,Bell,GripVertical,Pin,RefreshCw,FileText,FileBarChart2,Printer,PanelLeftClose,PanelLeftOpen,Sparkles,Video,ListPlus,ExternalLink,Undo2,HelpCircle,SlidersHorizontal,Zap} from 'lucide-react';
import {sample,blank,day,visibleState,normalize,category,dealMissingNextAction,docStatuses,docTypes,effectiveDealValue,pipelineStages,hats,reminders,type State,type Project,type ViewRole,type RecordLink,type Note,type Task,type DocumentRecord,type DocStatus,type ReportKey} from '../lib/model';
import {addDays,brandRecencyWarmth,computeDealAging,computeRecencyWarmth,dedupeDocLinks,dedupeLinks,defaultSampleMeetings,defaultWarmthThresholds,formatWaitingAge,linkName,linkTypeLabel,primarySectionForTask,taskLinks,type DocLink,type Meeting,type RetrospectiveEntry,type WarmthLevel,type WarmthThresholds} from '../lib/workspace-links';
const nav=[['My Day',CalendarDays],['Calendar',CalendarDays],['Studio Board',Sparkles],['Notifications',Bell],['Overview',LayoutDashboard],['Reports',FileBarChart2],['Projects',FolderKanban],['CRM Pipeline',BriefcaseBusiness],['Contacts',ContactRound],['Touchpoints',MessagesSquare],['Companies & brands',Building2],['Documents',FileText],['Waiting on',Clock3],['Approvals',CheckCheck],['Suppliers',Truck],['Activity',Activity],['People',Users],['Task statuses',Settings2],['Project templates',Layers3],['Access design',LockKeyhole],['Backups & exports',Layers3]] as const;
const titleCase=(v:string)=>v.replace(/\b[a-z]/g,c=>c.toUpperCase());
const money=(v:number)=>new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:0}).format(v);
const date=(s:string)=>s?new Date(s+'T00:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric'}):'—';
const statuses=['Planning','Bidding','In progress','Complete','On hold'];
const tone=(s:string)=>s==='Done'||s==='Approved'||s==='Complete'||s==='Completed'?'green':s==='Changes requested'||s==='Overdue'||s==='Canceled'?'red':s==='In progress'||s==='Scheduled'?'blue':'purple';
const defaultNavOrder:string[]=nav.map(x=>x[0]);
const primaryNav=[
 {id:'focus',label:'My Day',pages:['My Day','Overview'],icon:CalendarDays},
 {id:'calendar',label:'Calendar',pages:['Calendar'],icon:CalendarDays},
 {id:'crm',label:'CRM Pipeline',pages:['CRM Pipeline'],icon:BriefcaseBusiness},
 {id:'projects',label:'Projects',pages:['Projects','Waiting on','Approvals','Documents','Reports'],icon:FolderKanban},
 {id:'contacts',label:'Contacts',pages:['Contacts','Companies & brands','Touchpoints','Suppliers'],icon:ContactRound},
 {id:'studio',label:'Studio Board',pages:['Studio Board'],icon:Sparkles},
 {id:'settings',label:'Settings',pages:['People','Task statuses','Project templates','Access design','Backups & exports','Activity'],icon:Settings2}
] as const;
const displaySectionLabel=(sec:string)=>sec==='Companies & brands'?'Companies':sec==='Access design'?'Members & access':sec==='Projects'?'All Projects':sec;
const pageSubtitles:Record<string,string>={
 'My Day':'Assigned work, follow-ups, and approvals, ordered by urgency.',
 'Calendar':'Monthly meetings and to-do schedule across projects.',
 'Studio Board':'Shared 3×N bulletin, announcements, and post-its.',
 'Notifications':'Due and overdue reminders across your assigned work.',
 'Overview':'Portfolio health, pending approvals, and recent activity.',
 'Reports':'Pipeline, delivery, workload, and retrospective reports.',
 'Projects':'Active jobs, timelines, and task delivery.',
 'Waiting on':'External and internal blockers with chasing owners.',
 'Approvals':'Deliverable reviews, versions, and recorded decisions.',
 'Documents':'External file links with version and review tracking.',
 'CRM Pipeline':'Opportunities, deal owners, follow-ups, and handoffs.',
 'Contacts':'Client contacts, warmth status, and relationship owners.',
 'Companies & brands':'Client accounts, brands, and linked records.',
 'Touchpoints':'Calls, meetings, and dated CRM follow-ups.',
 'Suppliers':'Delivery partners and their assigned tasks.',
 'People':'Workspace directory for owner assignments.',
 'Task statuses':'Customize workflow labels and completion rules.',
 'Project templates':'Reusable task sequences for new projects.',
 'Access design':'Member permissions, dropdown lists, and workspace controls.',
 'Backups & exports':'Download JSON/CSV backups or restore snapshots.',
 'Activity':'Chronological log of workspace changes.'
};
const pageTips:Record<string,string>={
 'My Day':'Pin priorities to keep them at the top. Work-role filters apply across meetings, tasks, waiting items, and follow-ups.',
 'Calendar':'Hover any item to preview, click to edit, or drag tasks onto another day to reschedule.',
 'Studio Board':'Drag cards between slots to arrange the board. Pin key announcements so they appear on Overview.',
 'CRM Pipeline':'Click any deal card to open notes, pre-sales to-dos, and timeline. Drag cards between stages or use Quick ▾ to set follow-ups.',
 'Projects':'Click any project row or card to open its delivery drawer, task table, blockers, and notes.',
 'Contacts':'Click any contact row to expand relationship warmth, recent touchpoints, and notes.'
};
const navGroups=[
 {id:'focus',label:'Daily Focus',items:['My Day','Calendar','Studio Board','Notifications','Overview']},
 {id:'crm',label:'CRM & Accounts',items:['CRM Pipeline','Companies & brands','Contacts','Touchpoints']},
 {id:'delivery',label:'Delivery & Files',items:['Projects','Waiting on','Approvals','Documents','Suppliers','Reports']},
 {id:'admin',label:'Team & Settings',items:['People','Activity','Task statuses','Project templates','Access design','Backups & exports']}
] as const;
const defaultWorkspaceCard={title:'Our workspace',subtitle:'Quick shortcuts',shortcuts:['My Day','Studio Board','CRM Pipeline','Projects','Calendar','Reports']};
type ContactSort=RecordSort|'company'|'last-contact';
type SortableSection='Projects'|'CRM Pipeline'|'Touchpoints'|'Waiting on'|'Approvals'|'Suppliers';
type SectionSort=RecordSort|'due';
const sectionsWithDueDate=new Set<SortableSection>(['Projects','Waiting on','Approvals','Touchpoints','CRM Pipeline']);
const contactPageSize=50;
type UndoEntry={id:string;label:string;undo:()=>void|Promise<void>};
export default function Workspace(){
 const [session,setSession]=useState({id:'',name:'Workspace member',email:'',person:'',isOwner:true,canEdit:true,financials:true,scopeMode:'all' as 'all'|'selected',sections:nav.map(x=>x[0]) as string[]});
 const [navOrder,setNavOrder]=useState<string[]>(()=>[...defaultNavOrder]);
 const [workspaceCard,setWorkspaceCard]=useState(defaultWorkspaceCard);
 const [editingWorkspaceCard,setEditingWorkspaceCard]=useState(false);
 const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
 const [quickNoteOpen,setQuickNoteOpen]=useState(false);
 const [quickNoteMode,setQuickNoteMode]=useState<'compose'|'link'>('compose');
 const [editingQuickNote,setEditingQuickNote]=useState<QuickNote|null>(null);
 const [timelineModal,setTimelineModal]=useState<{targetType:TimelineTargetType;targetId:string;title:string}|null>(null);
 const [ledgerTab,setLedgerTab]=useState<LedgerTab>('mine');
 const [activeRecord,setActiveRecord]=useState<UrlRecordRef|null>(null);
 const [activeAccountId,setActiveAccountId]=useState<string>('');
 const [savedViewIds,setSavedViewIds]=useState<Record<string,string>>({'CRM Pipeline':'builtin:crm:all','Contacts':'builtin:contacts:all','Projects':'builtin:proj:all'});
 const [closingThisMonthOnly,setClosingThisMonthOnly]=useState(false);
 const [staleOnly,setStaleOnly]=useState(false);
 const [online,setOnline]=useState(true);
 const [offlineQueueCount,setOfflineQueueCount]=useState(0);
 const [freshCalToken,setFreshCalToken]=useState('');
 const [saveConflict,setSaveConflict]=useState<{conflict:SaveConflictInfo;action:string;values:Record<string,unknown>;successMessage?:string;expectedRevision:number;baseValues?:Record<string,unknown>}|null>(null);
 const editBaseValuesRef=useRef<Record<string,unknown>|undefined>(undefined);
 const [projectStatusFilter,setProjectStatusFilter]=useState('');
 const suppressUrlPushRef=useRef(false);
 const [collapsedGroups,setCollapsedGroups]=useState<Record<string,boolean>>({admin:true});
 const [theme,setTheme]=useState<'terracotta'|'cubist'>('cubist');
 const [warmthThresholds,setWarmthThresholds]=useState<WarmthThresholds>(defaultWarmthThresholds);
 const [editingWarmthRules,setEditingWarmthRules]=useState(false);
 const [warmthOverrides,setWarmthOverrides]=useState<Record<string,WarmthLevel>>({});
 const [editingWarmthId,setEditingWarmthId]=useState('');
 const [previewPins,setPreviewPins]=useState<StudioPin[]>([]);
 const [studioLastSeen,setStudioLastSeen]=useState('');
 const [previewMeetings,setPreviewMeetings]=useState<Meeting[]>([]);
 const [previewRetros,setPreviewRetros]=useState<RetrospectiveEntry[]>([]);
 const [undoStack,setUndoStack]=useState<UndoEntry[]>([]);
 const undoStackRef=useRef<UndoEntry[]>([]);undoStackRef.current=undoStack;
 const undoingRef=useRef(false);
 const workspaceMenuRef=useRef<HTMLDivElement|null>(null);
 const navDragRef=useRef<{label:string;y:number;active:boolean}|null>(null);const navDropRef=useRef<{label:string;position:'before'|'after'}|null>(null);const suppressNavClickRef=useRef(false);const [draggingNav,setDraggingNav]=useState('');const [navDropTarget,setNavDropTarget]=useState<{label:string;position:'before'|'after'}|null>(null);
 const dragRef=useRef<{id:string;x:number;y:number;active:boolean}|null>(null);const [dragPoint,setDragPoint]=useState<{x:number;y:number}|null>(null);const [dropStage,setDropStage]=useState('');const [statusFilter,setStatusFilter]=useState('');
 const [contactCompany,setContactCompany]=useState('');const [contactBrand,setContactBrand]=useState('');const [contactType,setContactType]=useState('');const [brandWarmth,setBrandWarmth]=useState('');const [companyView,setCompanyView]=useState<'Table'|'Cards'>('Table');const [companySort,setCompanySort]=useState<RecordSort|'projects'|'coldest'>('name');
 const [contactSort,setContactSort]=useState<ContactSort>('name');
 const [pipelineSort,setPipelineSort]=useState<PipelineSort>('name');
 const [sectionSorts,setSectionSorts]=useState<Record<SortableSection,SectionSort>>({
  Projects:'name','CRM Pipeline':'name',Touchpoints:'newest','Waiting on':'due',Approvals:'due',Suppliers:'name'
 });
 const [contactPagination,setContactPagination]=useState({filters:'',page:0,openId:''});
 const [memberScope,setMemberScope]=useState('selected');const [memberCoOwner,setMemberCoOwner]=useState(false);const [memberCompanies,setMemberCompanies]=useState<string[]>([]);const [memberBrands,setMemberBrands]=useState<string[]>([]);const [memberProjects,setMemberProjects]=useState<string[]>([]);
 const [modalLinks,setModalLinks]=useState<RecordLink[]>([]);const [modalDocLinks,setModalDocLinks]=useState<DocLink[]>([]);const [notePinned,setNotePinned]=useState(false);const [noteConfidential,setNoteConfidential]=useState(false);const [noteLocked,setNoteLocked]=useState(false);const [notePasscode,setNotePasscode]=useState('');const [unlockedNotes,setUnlockedNotes]=useState<Record<string,{text:string;edits?:Note['edits'];passcode:string}>>({});const previewLockedRef=useRef<Record<string,{passcode:string;text:string;edits:NonNullable<Note['edits']>}>>({});const [docPinned,setDocPinned]=useState(false);const [createFollowupTask,setCreateFollowupTask]=useState(false);const [searchOpen,setSearchOpen]=useState(false);const [clientReportProjectId,setClientReportProjectId]=useState('');const [clientReportDealId,setClientReportDealId]=useState('');const [csvImportOpen,setCsvImportOpen]=useState(false);const [csvImportEntity,setCsvImportEntity]=useState<CsvEntityKind>('contacts');const [bulkSel,setBulkSel]=useState<Record<BulkEntity,string[]>>({task:[],contact:[],opportunity:[],project:[]});const toggleBulk=(ent:BulkEntity,id:string)=>setBulkSel(prev=>({...prev,[ent]:prev[ent].includes(id)?prev[ent].filter(x=>x!==id):[...prev[ent],id]}));const clearBulk=(ent:BulkEntity)=>setBulkSel(prev=>({...prev,[ent]:[]}));const [reportTab,setReportTab]=useState<ReportKey>('delivery');const [reportInitCompany,setReportInitCompany]=useState('');
 const [workspaceMenu,setWorkspaceMenu]=useState(false);const [personFilter,setPersonFilter]=useState('');const [hatFilter,setHatFilter]=useState('');const [actorFilter,setActorFilter]=useState('');const [warmthFilter,setWarmthFilter]=useState('');const [touchFilter,setTouchFilter]=useState('');const [memberSections,setMemberSections]=useState<string[]>([]);const [memberEdit,setMemberEdit]=useState(false);const [memberFinancial,setMemberFinancial]=useState(false);
 const [data,setData]=useState<State>(blank());const [revision,setRevision]=useState(0);const [ready,setReady]=useState(false);const [signed,setSigned]=useState(true);const [busy,setBusy]=useState(false);const [saveState,setSaveState]=useState<'idle'|'saving'|'saved'|'error'>('idle');const [lastSavedAt,setLastSavedAt]=useState('');const [staleConflict,setStaleConflict]=useState(false);const [error,setError]=useState('');
 const [page,setPage]=useState('My Day');const [dayOwner,setDayOwner]=useState('');const [sourceRecord,setSourceRecord]=useState('');const [dayDate,setDayDate]=useState(day());const [upcomingDays,setUpcomingDays]=useState(7);const [contactFilter,setContactFilter]=useState('');const [selected,setSelected]=useState('');const [selectedDeal,setSelectedDeal]=useState('');const [handoffDealId,setHandoffDealId]=useState('');const [missingNextActionOnly,setMissingNextActionOnly]=useState(false);const [dealSupplierFilter,setDealSupplierFilter]=useState('');const [dealReferrerFilter,setDealReferrerFilter]=useState('');const [dealTableStage,setDealTableStage]=useState('');const [helpOpen,setHelpOpen]=useState(false);const [quickLogOpen,setQuickLogOpen]=useState(false);const [quickLogTab,setQuickLogTab]=useState<'touchpoint'|'followup'|'todo'>('touchpoint');const [quickLogForm,setQuickLogForm]=useState<Record<string,string>>({});const [overviewCompanyId,setOverviewCompanyId]=useState('');const [overviewBrandId,setOverviewBrandId]=useState('');const [search,setSearch]=useState('');const [company,setCompany]=useState('');const [board,setBoard]=useState('Table');const [pipelineView,setPipelineView]=useState('Board');const [dragging,setDragging]=useState('');const [party,setParty]=useState('All');const [role,setRole]=useState<ViewRole>('Owner');const [scope,setScope]=useState('');const [modal,setModal]=useState('');const [target,setTarget]=useState('');const [form,setForm]=useState<Record<string,string>>({});
 async function reloadWorkspace(){setBusy(true);try{const r=await fetch('/api/workspace');if(r.status===401){setSigned(false);setData(sample());return}const j=await r.json() as {error?:string;state:State;revision:number;session?:typeof session;createdId?:string};if(!r.ok)throw Error(j.error||'Could not refresh workspace');setData(normalize(j.state));setRevision(j.revision);if(j.session)setSession(j.session);setError('');setStaleConflict(false);setSaveState('idle');toast.success('Workspace refreshed')}catch(e){const msg=(e as Error).message;setError(msg);toast.error(msg)}finally{setBusy(false)}}
 useEffect(()=>{fetch('/api/workspace').then(async r=>{if(r.status===401){setSigned(false);setData(sample());return}const j=await r.json() as {error?:string;state:State;revision:number;session?:typeof session};if(!r.ok){setSession(x=>({...x,isOwner:false,canEdit:false,financials:false,sections:[]}));throw Error(j.error||'Could not load workspace')}setData(normalize(j.state));setRevision(j.revision);if(j.session)setSession(j.session)}).catch(e=>setError(e.message)).finally(()=>setReady(true))},[]);
 useEffect(()=>{if(ready&&!session.sections.includes(page))setPage(session.sections[0]||'No access')},[ready,session.sections,page]);
 useEffect(()=>{if(!ready||!signed||busy||modal)return;let cancelled=false;const refresh=async()=>{try{const r=await fetch('/api/workspace');if(!r.ok)return;const j=await r.json() as {state:State;revision:number;session?:typeof session};if(!cancelled){setData(normalize(j.state));setRevision(j.revision);if(j.session)setSession(j.session)}}catch{}};const onVis=()=>{if(document.visibilityState==='visible')void refresh();};const interval=setInterval(refresh,60000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',onVis);return()=>{cancelled=true;clearInterval(interval);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',onVis)}},[ready,signed,busy,modal]);
 const s=visibleState(data,role,scope);
 const workRoles=s.workRoles?.length?s.workRoles:[...hats];
 const docTypeList=s.docTypes?.length?s.docTypes:[...docTypes];
 const touchpointChannelList=s.touchpointChannels?.length?s.touchpointChannels:['Email','Viber','SMS','Phone','Meeting','Visit','Other'];
 const projectStatusList=s.projectStatuses?.length?s.projectStatuses:statuses;
 const studioPins=signed?s.studioPins??[]:previewPins;
 const meetings=signed?s.meetings??[]:previewMeetings;
 const retroEntries=signed?s.retrospectives??[]:previewRetros;
 const retrospectives=Object.fromEntries(retroEntries.map(entry=>[entry.id,entry]));const ownerOptions=s.people.map(p=>({value:p.name,label:p.name}));const editable=signed&&role==='Owner'&&session.canEdit;const can=(section:string)=>session.sections.includes(section);const matches=(r:{owner?:string;hat?:string})=>(!personFilter||r.owner===personFilter)&&(!hatFilter||r.hat===hatFilter);const mine=reminders(s).filter(r=>r.owner===session.person);const readIds=s.readReminders?.[session.id]||[];const unread=mine.filter(r=>!readIds.includes(r.id));const today=day();const doneStatusName=s.taskStatuses.find(st=>st.category==='done')?.name||'Done';
 const project=s.projects.find(p=>p.id===selected);const name=(id:string)=>s.projects.find(p=>p.id===id)?.name||'Project';const cname=(id:string)=>s.companies.find(c=>c.id===id)?.name||'—';const bname=(id:string)=>s.brands.find(b=>b.id===id)?.name||'Company-wide';const supplier=(id:string)=>s.suppliers.find(x=>x.id===id)?.name||'Internal';
 const orderedCompanies=orderRecords(s.companies,'name',c=>c.name);
 const orderedBrands=orderRecords(s.brands,'name',b=>b.name);
 const sortControl=(section:SortableSection)=><RecordSortSelect<'due'> label={`Sort ${section}`}
  value={sectionSorts[section]} onChange={value=>setSectionSorts(previous=>({...previous,[section]:value}))}
  extra={sectionsWithDueDate.has(section)?[{value:'due',label:section==='CRM Pipeline'||section==='Touchpoints'?'Next follow-up':'Due soonest'}]:[]}/>;
 const sortSection=<T extends {createdAt?:string},>(section:SortableSection,rows:readonly T[],label:(value:T)=>string,due?:(value:T)=>string|undefined)=>{
  const sort=sectionSorts[section];
  if(sort!=='due')return orderRecords(rows,sort,label);
  return [...rows].sort((a,b)=>compareRecordDates(due?.(a),due?.(b),false)||compareRecordNames(label(a),label(b)));
 };
 const openWaiting=s.waiting.filter(w=>!w.resolved);const late=openWaiting.filter(w=>w.due<today);const pending=s.approvals.filter(a=>a.status==='Pending');const matchingProjects=s.projects.filter(p=>matches(p)&&(!company||p.companyId===company)&&`${p.name} ${cname(p.companyId)} ${bname(p.brandId)} ${p.owner}`.toLowerCase().includes(search.toLowerCase()));const projects=page==='Projects'?sortSection('Projects',matchingProjects,p=>p.name,p=>p.due):matchingProjects;
 const touchesByContact=new Map<string,State['touchpoints']>();
 if(page==='Contacts')for(const touch of s.touchpoints){
  if(!touch.contactId)continue;
  const group=touchesByContact.get(touch.contactId);
  if(group)group.push(touch);else touchesByContact.set(touch.contactId,[touch]);
 }
 const getContactWarmth=(contactId:string)=>computeRecencyWarmth(touchesByContact.get(contactId)??[],today,warmthThresholds,warmthOverrides[`contact:${contactId}`]);
 const contactOrder=contactSort==='last-contact'&&!can('Touchpoints')?'name':contactSort;
 const latestContactTouch=(id:string)=>touchesByContact.get(id)?.reduce<string|undefined>((latest,touch)=>
  compareRecordDates(touch.createdAt,latest,true)<0?touch.createdAt:latest,undefined);
 const contactQuery=search.trim().toLowerCase();
 const getBrandWarmth=(brandId:string)=>brandRecencyWarmth(s,brandId,today,warmthThresholds,warmthOverrides[`brand:${brandId}`]);
 const filteredContacts=page==='Contacts'?s.contacts.filter(c=>{
  if(!matches(c)||contactCompany&&c.companyId!==contactCompany)return false;
  if(contactBrand&&(contactBrand==='__none__'?Boolean(c.brandId):c.brandId!==contactBrand))return false;
  if(contactType&&(contactType==='__none__'?Boolean(c.typeId):c.typeId!==contactType))return false;
  if(warmthFilter&&getContactWarmth(c.id).level!==warmthFilter)return false;
  if(contactQuery&&!`${c.name} ${cname(c.companyId)} ${bname(c.brandId)} ${c.title} ${c.email} ${c.phone}`.toLowerCase().includes(contactQuery))return false;
  if(!touchFilter||!can('Touchpoints'))return true;
  const touches=touchesByContact.get(c.id)??[];
  if(touchFilter==='Has touchpoints')return touches.length>0;
  if(touchFilter==='No touchpoints')return touches.length===0;
  return touches.some(t=>!t.done&&t.followup&&t.followup<today);
 }).sort((a,b)=>{
  if(contactOrder==='company')return compareRecordNames(cname(a.companyId),cname(b.companyId))||compareRecordNames(a.name,b.name);
  if(contactOrder==='last-contact')return compareRecordDates(latestContactTouch(a.id),latestContactTouch(b.id),true)||compareRecordNames(a.name,b.name);
  return compareRecords(a,b,contactOrder,c=>c.name);
 }):[];
 const contactFilterKey=JSON.stringify([contactQuery,contactOrder,contactCompany,contactBrand,contactType,warmthFilter,touchFilter,personFilter,hatFilter,role,scope]);
 const contactPageCount=Math.max(1,Math.ceil(filteredContacts.length/contactPageSize));
 const contactPage=contactPagination.filters===contactFilterKey?Math.min(contactPagination.page,contactPageCount-1):0;
 const contactStart=contactPage*contactPageSize;
 const openContactId=contactPagination.filters===contactFilterKey&&contactPagination.page===contactPage?contactPagination.openId:'';
 const displayedContacts=filteredContacts.slice(contactStart,contactStart+contactPageSize);
 function showContactPage(pageIndex:number){
  setContactPagination({filters:contactFilterKey,page:pageIndex,openId:''});
  document.getElementById('contact-results')?.scrollIntoView({block:'start'});
 }
 function contactPageControls(label:string){
  return contactPageCount>1&&<nav className="actions" aria-label={label}>
   <button type="button" className="mini-btn" disabled={contactPage===0} onClick={()=>showContactPage(contactPage-1)}>Previous</button>
   <span>Page {contactPage+1} of {contactPageCount}</span>
   <button type="button" className="mini-btn" disabled={contactPage+1>=contactPageCount} onClick={()=>showContactPage(contactPage+1)}>Next</button>
  </nav>;
 }

 const dealStages=pipelineStages;const supNameById=(id?:string)=>id?s.suppliers.find(x=>x.id===id)?.name||'':'';const referrers=[...new Set(s.opportunities.map(o=>o.referredBy?.trim()).filter((name):name is string=>Boolean(name)))].sort((a,b)=>a.localeCompare(b));const allFilteredDeals=s.opportunities.filter(o=>matches(o)&&(!company||o.companyId===company)&&(!dealSupplierFilter||o.supplierId===dealSupplierFilter)&&(!dealReferrerFilter||o.referredBy?.trim()===dealReferrerFilter)&&`${o.name} ${o.owner} ${cname(o.companyId)} ${supNameById(o.supplierId)} ${o.referredBy||''}`.toLowerCase().includes(search.toLowerCase()));const dealsMissingNextActionCount=allFilteredDeals.filter(o=>dealMissingNextAction(s,o).needsAttention).length;const matchingDeals=allFilteredDeals.filter(o=>(!missingNextActionOnly||dealMissingNextAction(s,o).needsAttention)&&(!closingThisMonthOnly||Boolean((o.nextActionDate||o.deliveryDue||'').startsWith(today.slice(0,7))))&&(!staleOnly||computeDealStaleness(s,o,today).level!=='fresh'));const deals=page==='CRM Pipeline'?sortedPipelineDeals():matchingDeals;function sortedPipelineDeals(){
  if(pipelineSort==='value'&&session.financials)return [...matchingDeals].sort((a,b)=>(b.value||0)-(a.value||0)||compareRecordNames(a.name,b.name));
  if(pipelineSort==='due')return [...matchingDeals].sort((a,b)=>compareRecordDates(a.nextActionDate,b.nextActionDate,false)||compareRecordNames(a.name,b.name));
  return orderRecords(matchingDeals,pipelineSort==='value'?'name':pipelineSort,o=>o.name);
 }
 const activeDeal=s.opportunities.find(o=>o.id===selectedDeal);const handoffDeal=s.opportunities.find(o=>o.id===handoffDealId)||null;
 const sessionPerson=session.person||s.people[0]?.name||'';
 const currentPerson=page==='My Day'?(dayOwner==='__team__'?'':dayOwner||sessionPerson):personFilter||sessionPerson;
 const pinnedIds=s.pinnedPriorities?.[session.id]||[];
 const dayActions=myDayActions(s,{owner:currentPerson,hat:hatFilter,day:dayDate,through:addDays(dayDate,upcomingDays),pinned:pinnedIds});
 useEffect(()=>{
  if(!sourceRecord)return;
  const frame=requestAnimationFrame(()=>{const record=document.getElementById(sourceRecord);record?.focus({preventScroll:true});record?.scrollIntoView({block:'nearest'});});
  return ()=>cancelAnimationFrame(frame);
 },[sourceRecord,page,selected,selectedDeal]);
 const openFollowupCount=s.touchpoints.filter(t=>!t.done).length;
 const dayMeetings=meetings.filter(m=>m.date===dayDate&&m.status!=='Canceled'&&(!hatFilter||m.hat===hatFilter)&&(!currentPerson||m.owner===currentPerson||m.attendees.some(a=>a.toLowerCase()===currentPerson.toLowerCase()))).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
 const done=(p:Project)=>s.tasks.filter(t=>t.projectId===p.id&&category(s,t.status)==='done').length;const total=(p:Project)=>s.tasks.filter(t=>t.projectId===p.id).length;

 // Site-wide Undo manager (topbar button, Cmd+Z / Ctrl+Z, and toast Undo action)
 const performUndo=async(entryId?:string)=>{
  if(undoingRef.current||busy)return;
  const stack=undoStackRef.current;
  if(!stack.length)return;
  const idx=entryId?stack.findIndex(x=>x.id===entryId):0;
  if(idx===-1)return;
  const entry=stack[idx];
  setUndoStack(prev=>prev.filter(x=>x.id!==entry.id));
  undoingRef.current=true;
  try{
   await entry.undo();
   toast.success(`Undid: ${entry.label}`);
  }catch(e){
   toast.error((e as Error).message||'Could not undo action');
  }finally{
   undoingRef.current=false;
  }
 };
 const performUndoRef=useRef(performUndo);performUndoRef.current=performUndo;
 const recordUndo=(label:string,undo:()=>void|Promise<void>,toastMsg?:string,toastKind:'success'|'info'='success')=>{
  const id=`undo-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;
  const entry:UndoEntry={id,label,undo};
  setUndoStack(prev=>[entry,...prev].slice(0,25));
  const msg=toastMsg||label;
  const opts={duration:6000,action:{label:'Undo',onClick:()=>{performUndoRef.current(id);}}};
  if(toastKind==='info')toast.info(msg,opts);
  else toast.success(msg,opts);
 };
 useEffect(()=>{
  const onKey=(e:KeyboardEvent)=>{
   if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){
    const el=e.target as HTMLElement|null;
    if(el&&(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement||el.isContentEditable))return;
    if(!undoStackRef.current.length)return;
    e.preventDefault();
    performUndoRef.current();
   }
  };
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[]);

 useEffect(()=>{window.scrollTo(0,0);setHelpOpen(false);},[page,statusFilter]);
 function go(p:string){if(!can(p))return;if(window.matchMedia('(max-width: 760px)').matches)setSidebarCollapsed(true);setSourceRecord('');window.scrollTo(0,0);setHelpOpen(false);setStatusFilter('');setWorkspaceMenu(false);setPage(p);setSelected('');setSelectedDeal('');setOverviewCompanyId('');setOverviewBrandId('');setSearch('');if(p!=='Touchpoints')setContactFilter('')}
 function setFormSelection(field:string,value:string){
  setForm(previous=>({...previous,[field]:value,
   ...(field==='companyId'?{brandId:'',contactId:'',opportunityId:'',...(['touchpoint','touchpointEdit','meeting','meetingEdit'].includes(modal)?{projectId:''}:{})}:{}),
   ...(field==='projectId'?{taskId:'',dependsOn:'',documentId:''}:{})}));
  if(field==='projectId'&&['task','taskEdit','noteToTask'].includes(modal)){
   setModalLinks(previous=>dedupeLinks([...previous.filter(link=>link.type!=='project'),...(value?[{type:'project' as const,id:value}]:[])]));
  }
 }
 function toggleModalLink(link:RecordLink,checked:boolean){setModalLinks(prev=>checked?dedupeLinks([...prev,link]):prev.filter(x=>!(x.type===link.type&&x.id===link.id)))}
 function toggleModalDocLink(link:DocLink,checked:boolean){setModalDocLinks(prev=>checked?dedupeDocLinks([...prev,link]):prev.filter(x=>!(x.type===link.type&&x.id===link.id)))}
 function clearTransientErrors(){setError('');setStaleConflict(false);setSaveState(prev=>prev==='error'?'idle':prev);toast.dismiss();}
 function closeModal(){clearTransientErrors();editBaseValuesRef.current=undefined;setModal('');}
 function openDocModal(initialLinks:DocLink[]){clearTransientErrors();setTarget('');setModalDocLinks(dedupeDocLinks(initialLinks));setDocPinned(false);setForm({title:'',url:'',docType:docTypeList[0]||docTypes[0],owner:session.person||s.people[0]?.name||'',hat:'General',status:'Draft',description:'',tags:'',audience:'internal'});setModal('doc')}
 function openDocEditModal(d:DocumentRecord){clearTransientErrors();setTarget(d.id);setModalDocLinks(dedupeDocLinks(d.links));setDocPinned(d.pinned);setForm({title:d.title,url:d.url,docType:d.docType,owner:d.owner,hat:d.hat||'General',status:d.status,description:d.description||'',tags:(d.tags||[]).join(', '),audience:d.audience||'internal'});setModal('docEdit')}
 function openNoteModal(initialLinks:RecordLink[]){clearTransientErrors();setTarget('');setModalLinks(dedupeLinks(initialLinks));setNotePinned(false);setNoteConfidential(false);setNoteLocked(false);setNotePasscode('');setForm({title:'',text:''});setModal('note')}
 function openNoteEditModal(n:Note){clearTransientErrors();setTarget(n.id);setModalLinks(dedupeLinks(n.links));setNotePinned(n.pinned);setNoteConfidential(Boolean(n.confidential));setNoteLocked(Boolean(n.locked));setNotePasscode('');setForm({title:n.title||'',text:unlockedNotes[n.id]?.text??n.text});setModal('noteEdit')}
 function openNoteToTaskModal(n:Note){clearTransientErrors();setTarget(n.id);const firstProject=n.links.find(l=>l.type==='project')?.id||'';setModalLinks(dedupeLinks(n.links));setForm({noteId:n.id,projectId:firstProject,name:n.title||n.text.slice(0,80),owner:session.person||s.people[0]?.name||'',hat:'General',supplierId:'',due:day(3),dependsOn:''});setModal('noteToTask')}
 function openLinkedTaskModal(initialLinks:RecordLink[]){clearTransientErrors();setTarget('');const firstProject=initialLinks.find(l=>l.type==='project')?.id||'';setModalLinks(dedupeLinks(initialLinks));setForm({projectId:firstProject,name:'',owner:session.person||s.people[0]?.name||'',hat:'General',supplierId:'',due:day(7),dependsOn:''});setModal('task')}
 function openMeetingModal(initialDate?:string){if(!canManageShared||busy){toast.info('Only workspace owners can edit meetings.');return;}clearTransientErrors();setTarget('');setForm({title:'',date:initialDate||dayDate||today,startTime:'10:00',endTime:'11:00',owner:currentPerson||session.person||s.people[0]?.name||'',hat:'Sales',attendees:'',locationOrLink:'',companyId:company||'',brandId:'',opportunityId:'',projectId:'',agenda:''});setModal('meeting')}
 function openMeetingEditModal(m:Meeting){if(!canManageShared||busy){toast.info('Only workspace owners can edit meetings.');return;}clearTransientErrors();setTarget(m.id);setForm({title:m.title,date:m.date,startTime:m.startTime,endTime:m.endTime,owner:m.owner||currentPerson||session.person||s.people[0]?.name||'',hat:m.hat||'Sales',status:m.status||'Scheduled',attendees:(m.attendees||[]).join(', '),locationOrLink:m.locationOrLink||'',companyId:m.companyId||'',brandId:m.brandId||'',opportunityId:m.opportunityId||'',projectId:m.projectId||'',agenda:m.agenda||''});setModal('meetingEdit')}
 function openQuickTodoModal(initialDate?:string){const defaultProj=page==='Projects'?selected:'';clearTransientErrors();setTarget('');setModalLinks(defaultProj?[{type:'project',id:defaultProj}]:[]);setForm({projectId:defaultProj,name:'',owner:currentPerson||session.person||s.people[0]?.name||'',hat:'General',supplierId:'',due:initialDate||dayDate||today,dependsOn:''});setModal('task')}
 function open(kind:string,id=''){clearTransientErrors();setTarget(id);setModalLinks([]);setNotePinned(false);setNoteConfidential(false);setNoteLocked(false);setNotePasscode('');setForm({hat:kind==='opportunity'||kind==='touchpoint'?'Sales':kind==='project'||kind==='waiting'?'Project lead':kind==='contact'?'Account management':'General',companyId:company||s.companies[0]?.id||'',brandId:'',typeId:'',warmth:'Unrated',projectId:kind==='task'?(selected||''):(selected||s.projects[0]?.id||''),supplierId:'',taskId:'',dependsOn:'',start:today,due:day(14),type:s.projectTemplates?.find(t=>!t.archived)?.id||'',party:'Client',budget:'0',cost:'0',value:'',mrc:'',otc:'',siteCount:'',referredBy:'',status:'Approved',owner:sessionPerson,oldName:'',category:'active',channel:'Email',contactId:'',opportunityId:'',followup:today,nextAction:'',nextActionDate:'',retargetDate:'',recurrence:''});if(kind==='task'&&selected)setModalLinks([{type:'project',id:selected}]);if(kind==='contactTypeSave'){const t=s.contactTypes?.find(t=>t.id===id);setForm({name:t?.name||''})}if(kind==='templateSave'){const t=s.projectTemplates?.find(t=>t.id===id);setForm({name:t?.name||'',steps:t?.steps.join('\n')||'',initialStatus:t?.initialStatus||'Planning'})}if(kind==='member'){const m=s.members?.find(m=>m.personId===id);setMemberSections(m?.sections||['My Day','Notifications','Projects','Companies & brands']);setMemberEdit(m?.canEdit??true);setMemberFinancial(m?.financials??false);setMemberScope(m?.scopeMode||'selected');setMemberCoOwner(m?.coOwner===true);setMemberCompanies(m?.companyIds||[]);setMemberBrands(m?.brandIds||[]);setMemberProjects(m?.projectIds||[]);setForm({personId:id})}if(kind==='projectEdit'){const p=s.projects.find(p=>p.id===id);if(p)setForm({companyId:p.companyId,brandId:p.brandId||'',name:p.name,engagement:p.engagement,owner:p.owner,hat:p.hat||'Project lead',start:p.start,due:p.due,budget:String(p.budget||0),cost:String(p.cost||0)})}if(kind==='dealEdit'){const o=s.opportunities.find(x=>x.id===id);if(o)setForm({companyId:o.companyId,brandId:o.brandId||'',supplierId:o.supplierId||'',referredBy:o.referredBy||'',siteCount:o.siteCount?String(o.siteCount):'',mrc:o.mrc?String(o.mrc):'',otc:o.otc?String(o.otc):'',name:o.name,owner:o.owner,hat:o.hat||'Sales',value:o.value?String(o.value):'',nextAction:o.nextAction||'',nextActionDate:o.nextActionDate||'',retargetDate:o.retargetDate||'',deliveryScope:o.deliveryScope||'',deliveryStart:o.deliveryStart||'',deliveryDue:o.deliveryDue||''})}if(kind==='dealReopen'){const o=s.opportunities.find(x=>x.id===id);if(o){const defaultStage=(o.lostFrom&&(pipelineStages as readonly string[]).includes(o.lostFrom))?o.lostFrom:'Discovery';setForm({stage:defaultStage,nextAction:o.nextAction||'',nextActionDate:o.nextActionDate||''})}}if(kind==='dealLost'){setForm({reason:'',retargetDate:''})}if(kind==='statusSave'&&id){const st=s.taskStatuses.find(x=>x.name===id);if(st)setForm({oldName:st.name,name:st.name,category:st.category})}if(kind==='touchReschedule'){const t=s.touchpoints.find(x=>x.id===id);if(t)setForm({followup:t.followup})}if(kind==='taskEdit'){const t=s.tasks.find(t=>t.id===id);if(t){setForm({projectId:t.projectId||'',name:t.name,owner:t.owner,hat:t.hat||'General',supplierId:t.supplierId,due:t.due,dependsOn:t.dependsOn||'',recurrence:t.recurrence||''});setModalLinks(taskLinks(t))}}if(kind==='contactEdit'){const c=s.contacts.find(x=>x.id===id);if(c)setForm({companyId:c.companyId,brandId:c.brandId||'',name:c.name,typeId:c.typeId||'',title:c.title||'',email:c.email||'',phone:c.phone||'',owner:c.owner,hat:c.hat||'Account management'})}if(kind==='companyEdit'){const c=s.companies.find(x=>x.id===id);if(c)setForm({name:c.name,contact:c.contact||''})}if(kind==='brandEdit'){const b=s.brands.find(x=>x.id===id);if(b)setForm({name:b.name})}if(kind==='supplierEdit'){const sup=s.suppliers.find(x=>x.id===id);if(sup)setForm({name:sup.name,service:sup.service||'',contact:sup.contact||''})}if(kind==='personEdit'){const p=s.people.find(x=>x.id===id);if(p)setForm({name:p.name,email:p.email||'',hats:(p.hats||[]).join(', ')})}if(kind==='touchpointEdit'){const t=s.touchpoints.find(x=>x.id===id);if(t)setForm({companyId:t.companyId,contactId:t.contactId||'',opportunityId:t.opportunityId||'',projectId:t.projectId||'',channel:t.channel,owner:t.owner,hat:t.hat||'Sales',summary:t.summary,nextAction:t.nextAction,followup:t.followup,recurrence:t.recurrence||''})}if(kind==='waitingEdit'){const w=s.waiting.find(x=>x.id===id);if(w)setForm({projectId:w.projectId,taskId:w.taskId||'',name:w.name,party:w.party,person:w.person,owner:w.owner,hat:w.hat||'Project lead',due:w.due,followup:w.followup,impact:w.impact,resolution:w.resolution||''})}if(kind==='approvalEdit'){const a=s.approvals.find(x=>x.id===id);if(a)setForm({projectId:a.projectId,decisionStatus:a.status,taskId:a.taskId||'',documentId:a.documentId||'',name:a.name,owner:a.owner||s.projects.find(p=>p.id===a.projectId)?.owner||sessionPerson,reviewer:a.reviewer,due:a.due,note:a.note||''})}if(kind==='confidentialNoteEdit'){const n=s.confidentialNotes?.find(x=>x.id===id);if(n)setForm({projectId:n.projectId,text:n.text})}if(kind==='listItemSave'){const [listKey,oldValue='']=id.split('::');setForm({list:listKey,oldValue,value:oldValue})}editBaseValuesRef.current=kind.endsWith('Edit')?(kind==='dealEdit'?s.opportunities.find(x=>x.id===id):kind==='projectEdit'?s.projects.find(x=>x.id===id):kind==='taskEdit'?s.tasks.find(x=>x.id===id):kind==='contactEdit'?s.contacts.find(x=>x.id===id):kind==='companyEdit'?s.companies.find(x=>x.id===id):kind==='brandEdit'?s.brands.find(x=>x.id===id):kind==='supplierEdit'?s.suppliers.find(x=>x.id===id):kind==='touchpointEdit'?s.touchpoints.find(x=>x.id===id):kind==='waitingEdit'?s.waiting.find(x=>x.id===id):kind==='approvalEdit'?s.approvals.find(x=>x.id===id):undefined) as Record<string,unknown>|undefined:undefined;setModal(kind)}
 const previewInteractive=editable||(!signed&&role==='Owner');
 const canManageShared=previewInteractive&&(!signed||session.isOwner);
 const canCreateDirectory=previewInteractive&&(!signed||session.isOwner||(session.scopeMode==='all'&&can('Companies & brands')));
 const canCreateSupplier=previewInteractive&&(!signed||session.isOwner||(session.scopeMode==='all'&&can('Suppliers')));
 const canCreateContact=previewInteractive&&can('Contacts')&&Boolean(form.companyId);
 async function quickCreate(action:string,values:Record<string,unknown>,label:string):Promise<string|void>{
  if(!previewInteractive||busy)return;
  if(!signed){
   const now=new Date().toISOString();
   if(action==='company'){const n=String(values.name||'').trim();if(!n)return;const id=`preview-co-${Date.now()}`;setData(prev=>normalize({...prev,companies:[...prev.companies,{id,name:n,contact:''}]}));toast.info(`Added ${label} "${n}" (training mode)`);return id;}
   if(action==='brand'){const n=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!n||!companyId)return;const id=`preview-br-${Date.now()}`;setData(prev=>normalize({...prev,brands:[...prev.brands,{id,companyId,name:n}]}));toast.info(`Added ${label} "${n}" (training mode)`);return id;}
   if(action==='supplier'){const n=String(values.name||'').trim();if(!n)return;const id=`preview-sup-${Date.now()}`;setData(prev=>normalize({...prev,suppliers:[...prev.suppliers,{id,name:n,service:'',contact:''}]}));toast.info(`Added ${label} "${n}" (training mode)`);return id;}
   if(action==='contact'){const n=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!n||!companyId)return;const id=`preview-ct-${Date.now()}`;setData(prev=>normalize({...prev,contacts:[...prev.contacts,{id,companyId,brandId:String(values.brandId||''),name:n,title:'',email:'',phone:'',warmth:'Unrated',owner:session.person||s.people[0]?.name||'',hat:'Account management',createdBy:'Training',createdAt:now}]}));toast.info(`Added ${label} "${n}" (training mode)`);return id;}
   if(action==='contactTypeSave'){const n=String(values.name||'').trim();if(!n)return;const id=`preview-ctype-${Date.now()}`;setData(prev=>normalize({...prev,contactTypes:[...(prev.contactTypes||[]),{id,name:n}]}));toast.info(`Added ${label} "${n}" (training mode)`);return id;}
   if(action==='listItemSave'){const list=String(values.list||'');const val=String(values.value||'').trim();if(!list||!val)return;setData(prev=>normalize({...prev,...(list==='workRoles'?{workRoles:[...(prev.workRoles||workRoles),val]}:list==='docTypes'?{docTypes:[...(prev.docTypes||docTypeList),val]}:list==='touchpointChannels'?{touchpointChannels:[...(prev.touchpointChannels||touchpointChannelList),val]}:list==='projectStatuses'?{projectStatuses:[...(prev.projectStatuses||projectStatusList),val]}:{})}));toast.info(`Added ${label} "${val}" (training mode)`);return val;}
   return;
  }
  setBusy(true);setError('');
  try{
   const r=await fetch('/api/workspace',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,values,revision})});
   const j=await r.json() as {state?:State;revision?:number;session?:typeof session;error?:string;createdId?:string;createdValue?:string};
   if(!r.ok){const msg=j.error||`Could not add ${label}.`;setError(msg);toast.error(msg);return;}
   if(j.state)setData(normalize(j.state));
   if(typeof j.revision==='number')setRevision(j.revision);
   if(j.session)setSession(j.session);
   toast.success(`Added ${label} "${String(values.name||values.value||'')}"`);
   return j.createdId||j.createdValue;
  }finally{setBusy(false);}
 }
 function applyPreviewMutation(action:string,values:Record<string,unknown>,skipUndo?:boolean){
  const prevData=data;
  const prevLocked={...previewLockedRef.current};
  const restorePreview=()=>{previewLockedRef.current=prevLocked;setData(prevData);};
  const emitPreview=(label:string,msg:string)=>{if(skipUndo)toast.info(msg);else recordUndo(label,restorePreview,msg,'info');};
  const now=new Date().toISOString();const todoStatus=s.taskStatuses.find(st=>st.category==='todo')?.name||s.taskStatuses[0]?.name||'To do';
  if(action==='note'){const text=String(values.text||'').trim();const links=dedupeLinks((values.links as RecordLink[])||[]);const locked=Boolean(values.locked);const passcode=String(values.passcode||'').trim();if(!text){setError('Write note details before saving.');return}if(!links.length){setError('Select at least one linked record.');return}if(locked&&passcode.length<4){setError('Passcode must be at least 4 characters.');return}const noteId=`preview-note-${Date.now()}`;if(locked)previewLockedRef.current[noteId]={passcode,text,edits:[]};const next:Note={id:noteId,title:String(values.title||'').trim()||undefined,text:locked?'':text,pinned:Boolean(values.pinned),confidential:Boolean(values.confidential),locked,links,edits:[],createdBy:'Preview',createdAt:now,updatedBy:'Preview',updatedAt:now};setData(prev=>normalize({...prev,notes:[next,...(prev.notes||[])]}));setModal('');setError('');emitPreview('Add note',locked?'Preview: passcode-locked note added (sign in to save)':'Preview: note added (sign in to save)');return}
  if(action==='noteEdit'){const id=String(values.id||'');const text=String(values.text||'').trim();const links=dedupeLinks((values.links as RecordLink[])||[]);const locked=values.locked!==undefined?Boolean(values.locked):undefined;const passcode=String(values.passcode||'').trim();if(!text){setError('Write note details before saving.');return}if(!links.length){setError('Select at least one linked record.');return}const existingLock=previewLockedRef.current[id];const willBeLocked=locked!==undefined?locked:Boolean(existingLock);const nextPasscode=passcode||existingLock?.passcode||'';if(willBeLocked&&nextPasscode.length<4){setError('Passcode must be at least 4 characters.');return}const prevText=existingLock?.text??(data.notes||[]).find(x=>x.id===id)?.text??'';const prevEdits=existingLock?.edits??(data.notes||[]).find(x=>x.id===id)?.edits??[];const nextEdits=prevText!==text?[{title:(data.notes||[]).find(x=>x.id===id)?.title,text:prevText,editedBy:'Preview',editedAt:now},...prevEdits]:prevEdits;if(willBeLocked){previewLockedRef.current[id]={passcode:nextPasscode,text,edits:nextEdits};setUnlockedNotes(prev=>({...prev,[id]:{text,edits:nextEdits,passcode:nextPasscode}}));}else{delete previewLockedRef.current[id];setUnlockedNotes(prev=>{const copy={...prev};delete copy[id];return copy;});}setData(prev=>normalize({...prev,notes:(prev.notes||[]).map(n=>n.id===id?{...n,title:String(values.title||'').trim()||undefined,text:willBeLocked?'':text,locked:willBeLocked,links,confidential:values.confidential!==undefined?Boolean(values.confidential):n.confidential,edits:willBeLocked?[]:nextEdits,updatedBy:'Preview',updatedAt:now}:n)}));setModal('');setError('');emitPreview('Edit note','Preview: note updated (sign in to save)');return}
  if(action==='notePin'){const id=String(values.id||'');const pinned=Boolean(values.pinned);setData(prev=>normalize({...prev,notes:(prev.notes||[]).map(n=>n.id===id?{...n,pinned}:n)}));emitPreview(pinned?'Pin note':'Unpin note',`Preview: note ${pinned?'pinned':'unpinned'} (sign in to save)`);return}
  if(action==='task'||action==='noteToTask'){const taskName=String(values.name||'').trim();const due=String(values.due||today);const projectId=String(values.projectId||'');const rawLinks=dedupeLinks([...((values.links as RecordLink[])||[]),...(projectId?[{type:'project' as const,id:projectId}]:[])]);if(!taskName){setError('Enter a to-do / task name.');return}if(action==='noteToTask'&&!projectId&&!rawLinks.length){setError('Link this to-do to a project or at least one record.');return}const next:Task={id:`preview-task-${Date.now()}`,projectId,name:taskName,owner:String(values.owner||s.people[0]?.name||'Account lead'),hat:String(values.hat||'General'),supplierId:String(values.supplierId||''),due,originalDue:due,reschedules:[],status:todoStatus,dependsOn:String(values.dependsOn||''),links:rawLinks,sourceNoteId:action==='noteToTask'?String(values.noteId||''):undefined,createdBy:'Preview',createdAt:now};setData(prev=>normalize({...prev,tasks:[next,...prev.tasks]}));closeModal();emitPreview(`Add "${taskName}"`,'Preview: to-do added (sign in to save)');return}
  if(action==='taskEdit'){const id=String(values.id||'');const due=String(values.due||'');const links=Array.isArray(values.links)?dedupeLinks(values.links as RecordLink[]):undefined;setData(prev=>normalize({...prev,tasks:prev.tasks.map(t=>{if(t.id!==id)return t;const dueChanged=Boolean(due&&due!==t.due);return {...t,name:values.name?String(values.name).trim():t.name,owner:String(values.owner||t.owner),hat:String(values.hat||t.hat||'General'),supplierId:values.supplierId!==undefined?String(values.supplierId):t.supplierId,due:due||t.due,dependsOn:values.dependsOn!==undefined?String(values.dependsOn):t.dependsOn,originalDue:dueChanged?(t.originalDue||t.due):t.originalDue,reschedules:dueChanged?[...(t.reschedules||[]),{from:t.due,to:due,at:now,by:'Preview'}]:t.reschedules,links:links&&links.length?links:t.links};})}));setModal('');setError('');emitPreview('Update to-do','Preview: to-do updated (sign in to save)');return}
  if(action==='taskStatus'){const id=String(values.id||'');const status=String(values.status||'');if(category(s,status)==='done'&&(s.approvals.some(a=>a.taskId===id&&a.status!=='Approved')||s.waiting.some(w=>w.taskId===id&&!w.resolved))){toast.error('Resolve linked blockers first');return;}setData(prev=>normalize({...prev,tasks:prev.tasks.map(t=>t.id===id?{...t,status,completedAt:category(prev,status)==='done'?now:t.completedAt,reopenedAt:category(prev,t.status)==='done'&&category(prev,status)!=='done'?now:t.reopenedAt}:t)}));emitPreview(`Mark to-do ${status}`,`Preview: to-do marked ${status} (sign in to save)`);return}
  if(action==='doc'){const title=String(values.title||'').trim();const url=String(values.url||'').trim();if(!title){setError('Enter a document title.');return}if(!/^https?:\/\//i.test(url)){setError('Enter a valid http:// or https:// file URL.');return}const status=(docStatuses.includes(values.status as DocStatus)?values.status:'Draft') as DocStatus;const tags=String(values.tags||'').split(',').map(x=>x.trim()).filter(Boolean);const links=dedupeDocLinks((values.links as DocLink[])||[]);const next:DocumentRecord={id:`preview-doc-${Date.now()}`,title,url,docType:String(values.docType||docTypes[0]),owner:String(values.owner||s.people[0]?.name||'Account lead'),hat:String(values.hat||'General'),status,description:String(values.description||'').trim(),tags,audience:values.audience==='client-sharing'?'client-sharing':'internal',pinned:Boolean(values.pinned),version:1,...(status==='Approved'?{approvedVersion:1,approvedUrl:url,approvedAt:now,approvedBy:'Preview'}:{}),links,createdBy:'Preview',createdAt:now,updatedBy:'Preview',updatedAt:now};setData(prev=>normalize({...prev,documents:[next,...(prev.documents||[])]}));setModal('');setError('');emitPreview(`Add "${title}"`,'Preview: document link added (sign in to save)');return}
  if(action==='docEdit'){const id=String(values.id||'');const title=String(values.title||'').trim();const url=String(values.url||'').trim();if(!title){setError('Enter a document title.');return}if(!/^https?:\/\//i.test(url)){setError('Enter a valid http:// or https:// file URL.');return}const tags=String(values.tags||'').split(',').map(x=>x.trim()).filter(Boolean);const links=dedupeDocLinks((values.links as DocLink[])||[]);setData(prev=>normalize({...prev,documents:(prev.documents||[]).map(d=>{if(d.id!==id)return d;const urlChanged=url!==d.url;const nextVersion=urlChanged?d.version+1:d.version;const nextStatus:DocStatus=urlChanged&&d.status==='Approved'?'For Review':d.status;return {...d,title,url,docType:String(values.docType||d.docType),owner:String(values.owner||d.owner),hat:String(values.hat||d.hat||'General'),audience:values.audience==='client-sharing'?'client-sharing':'internal',description:String(values.description||'').trim(),tags,links,version:nextVersion,status:nextStatus,updatedBy:'Preview',updatedAt:now};})}));setModal('');setError('');emitPreview('Edit document','Preview: document link updated (sign in to save)');return}
  if(action==='docPin'){const id=String(values.id||'');const pinned=Boolean(values.pinned);setData(prev=>normalize({...prev,documents:(prev.documents||[]).map(d=>d.id===id?{...d,pinned}:d)}));emitPreview(pinned?'Pin document':'Unpin document',`Preview: document ${pinned?'pinned':'unpinned'} (sign in to save)`);return}
  if(action==='docStatus'){const id=String(values.id||'');const status=values.status as DocStatus;setData(prev=>normalize({...prev,documents:(prev.documents||[]).map(d=>d.id===id?{...d,status,...(status==='Approved'?{approvedVersion:d.version,approvedUrl:d.url,approvedAt:now,approvedBy:'Preview'}:{}),updatedBy:'Preview',updatedAt:now}:d)}));emitPreview(`Document ${status}`,`Preview: document marked ${status} (sign in to save)`);return}
  if(action==='projectStatus'){const id=String(values.id||'');const status=String(values.status||'');setData(prev=>normalize({...prev,projects:prev.projects.map(p=>p.id===id?{...p,status,completedAt:status==='Complete'?now:undefined}:p)}));emitPreview(`Project ${status}`,`Preview: project status set to ${status} (sign in to save)`);return}
  if(action==='projectEdit'){const id=String(values.id||'');setData(prev=>normalize({...prev,projects:prev.projects.map(p=>p.id===id?{...p,name:values.name?String(values.name).trim():p.name,engagement:values.engagement?String(values.engagement).trim():p.engagement,brandId:values.brandId!==undefined?String(values.brandId):p.brandId,owner:String(values.owner||p.owner),hat:String(values.hat||p.hat||'Project lead'),start:String(values.start||p.start),due:String(values.due||p.due),budget:values.budget!==undefined?Number(values.budget):p.budget,cost:values.cost!==undefined?Number(values.cost):p.cost}:p)}));setModal('');emitPreview('Update project','Preview: project updated (sign in to save)');return}
  if(action==='brandWarmth'){const id=String(values.id||'');const warmth=String(values.warmth||'Unrated');setData(prev=>normalize({...prev,brands:prev.brands.map(b=>b.id===id?{...b,warmth}:b)}));emitPreview(`Brand warmth ${warmth}`,`Preview: brand warmth set to ${warmth} (sign in to save)`);return}
  if(action==='warmth'){const id=String(values.id||'');const warmth=String(values.warmth||'Unrated');setData(prev=>normalize({...prev,contacts:prev.contacts.map(c=>c.id===id?{...c,warmth}:c)}));emitPreview(`Contact warmth ${warmth}`,`Preview: contact warmth set to ${warmth} (sign in to save)`);return}
  if(action==='contactTypeAssign'){const id=String(values.id||'');const typeId=String(values.typeId||'');setData(prev=>normalize({...prev,contacts:prev.contacts.map(c=>c.id===id?{...c,typeId}:c)}));emitPreview('Update contact type','Preview: contact type updated (sign in to save)');return}
  if(action==='dealReopen'){const id=String(values.id||'');const stage=String(values.stage||'Discovery');setData(prev=>normalize({...prev,opportunities:prev.opportunities.map(o=>o.id===id?{...o,stage,nextAction:values.nextAction!==undefined?String(values.nextAction):o.nextAction,nextActionDate:values.nextActionDate!==undefined?String(values.nextActionDate)||undefined:o.nextActionDate}:o)}));setModal('');emitPreview(`Reopen deal at ${titleCase(stage)}`,`Preview: reopened deal at ${titleCase(stage)} (sign in to save)`);return}
  if(action==='dealEdit'){const id=String(values.id||'');setData(prev=>normalize({...prev,opportunities:prev.opportunities.map(o=>{if(o.id!==id)return o;const mrc=values.mrc!==undefined?Number(values.mrc||0):o.mrc;const otc=values.otc!==undefined?Number(values.otc||0):o.otc;const siteCount=values.siteCount!==undefined?Number(values.siteCount||0):o.siteCount;const val=values.value!==undefined?Number(values.value||0):o.value;const computed=val>0?val:effectiveDealValue({value:0,mrc,otc,siteCount});return {...o,deliveryScope:String(values.deliveryScope??o.deliveryScope??''),deliveryStart:String(values.deliveryStart??o.deliveryStart??''),deliveryDue:String(values.deliveryDue??o.deliveryDue??''),name:values.name?String(values.name).trim():o.name,brandId:values.brandId!==undefined?String(values.brandId):o.brandId,supplierId:values.supplierId!==undefined?(String(values.supplierId)||undefined):o.supplierId,referredBy:values.referredBy!==undefined?(String(values.referredBy).trim()||undefined):o.referredBy,siteCount:siteCount&&siteCount>0?siteCount:undefined,mrc:mrc&&mrc>0?mrc:undefined,otc:otc&&otc>0?otc:undefined,owner:String(values.owner||o.owner),hat:String(values.hat||o.hat||'Sales'),value:computed,nextAction:values.nextAction!==undefined?String(values.nextAction):o.nextAction,nextActionDate:values.nextActionDate!==undefined?String(values.nextActionDate)||undefined:o.nextActionDate,retargetDate:values.retargetDate!==undefined?String(values.retargetDate)||undefined:o.retargetDate};})}));setModal('');emitPreview('Edit opportunity','Preview: opportunity updated (sign in to save)');return}
  if(action==='dealLost'){const id=String(values.id||'');setData(prev=>normalize({...prev,opportunities:prev.opportunities.map(o=>o.id===id?{...o,lostFrom:o.stage,lostAt:now,lostReason:String(values.reason||'Preview move'),retargetDate:String(values.retargetDate||'')||undefined,stage:'Lost'}:o)}));setModal('');emitPreview('Mark opportunity lost','Preview: opportunity marked lost (sign in to save)');return}
  if(action==='dealStage'){const id=String(values.id||'');const stage=String(values.stage||'');setData(prev=>normalize({...prev,opportunities:prev.opportunities.map(o=>o.id===id?{...o,stage}:o)}));emitPreview(`Move deal to ${titleCase(stage)}`,`Preview: moved deal to ${titleCase(stage)} (sign in to save)`);return}
  if(action==='touchpoint'){const summary=String(values.summary||'').trim();const nextAction=String(values.nextAction||'').trim();if(!summary||!nextAction){setError('Fill in what happened and next action.');return}const next={id:`preview-touch-${Date.now()}`,companyId:String(values.companyId||s.companies[0]?.id||''),contactId:String(values.contactId||''),opportunityId:String(values.opportunityId||''),projectId:String(values.projectId||''),channel:String(values.channel||'Meeting'),owner:String(values.owner||s.people[0]?.name||'Account lead'),hat:String(values.hat||'Sales'),summary,nextAction,followup:String(values.followup||today),done:false,createdBy:'Preview',createdAt:now};setData(prev=>normalize({...prev,touchpoints:[next,...prev.touchpoints]}));setModal('');setError('');emitPreview('Log touchpoint','Preview: touchpoint logged (sign in to save)');return}
  if(action==='touchpointEdit'){const id=String(values.id||'');const summary=String(values.summary||'').trim();const nextAction=String(values.nextAction||'').trim();if(!summary||!nextAction){setError('Fill in what happened and next action.');return}setData(prev=>normalize({...prev,touchpoints:prev.touchpoints.map(t=>t.id===id?{...t,companyId:String(values.companyId||t.companyId),contactId:String(values.contactId||''),opportunityId:String(values.opportunityId||''),projectId:String(values.projectId||''),channel:String(values.channel||t.channel),owner:String(values.owner||t.owner),hat:String(values.hat||t.hat||'Sales'),summary,nextAction,followup:String(values.followup||t.followup)}:t)}));setModal('');setError('');emitPreview('Edit touchpoint','Preview: touchpoint updated (sign in to save)');return}
  if(action==='company'){const name=String(values.name||'').trim();if(!name){setError('Enter a company name.');return}const next={id:`preview-co-${Date.now()}`,name,contact:String(values.contact||'').trim(),createdBy:'Training',createdAt:now};setData(prev=>normalize({...prev,companies:[...prev.companies,next]}));setModal('');setError('');emitPreview(`Add company "${name}"`,`Added company "${name}" (training mode)`);return}
  if(action==='companyEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();if(!name){setError('Enter a company name.');return}setData(prev=>normalize({...prev,companies:prev.companies.map(c=>c.id===id?{...c,name,contact:String(values.contact||'').trim()}:c)}));setModal('');setError('');emitPreview(`Edit company "${name}"`,`Updated company "${name}" (training mode)`);return}
  if(action==='brand'){const name=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!name||!companyId){setError('Choose a company and enter a brand name.');return}const next={id:`preview-br-${Date.now()}`,companyId,name,warmth:'Unrated'};setData(prev=>normalize({...prev,brands:[...prev.brands,next]}));setModal('');setError('');emitPreview(`Add brand "${name}"`,`Added brand "${name}" (training mode)`);return}
  if(action==='brandEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();if(!name){setError('Enter a brand name.');return}setData(prev=>normalize({...prev,brands:prev.brands.map(b=>b.id===id?{...b,name}:b)}));setModal('');setError('');emitPreview(`Edit brand "${name}"`,`Updated brand "${name}" (training mode)`);return}
  if(action==='contact'){const name=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!name||!companyId){setError('Enter a contact name and company.');return}const next={id:`preview-ct-${Date.now()}`,companyId,brandId:String(values.brandId||''),name,title:String(values.title||'').trim(),email:String(values.email||'').trim(),phone:String(values.phone||'').trim(),typeId:String(values.typeId||'')||undefined,warmth:'Unrated',owner:String(values.owner??''),hat:String(values.hat||'Account management'),createdBy:'Training',createdAt:now};setData(prev=>normalize({...prev,contacts:[...prev.contacts,next]}));setModal('');setError('');emitPreview(`Add contact "${name}"`,`Added contact "${name}" (training mode)`);return}
  if(action==='contactEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!name||!companyId){setError('Enter a contact name and company.');return}setData(prev=>normalize({...prev,contacts:prev.contacts.map(c=>c.id===id?{...c,companyId,brandId:String(values.brandId||''),name,title:String(values.title||'').trim(),email:String(values.email||'').trim(),phone:String(values.phone||'').trim(),typeId:String(values.typeId||''),owner:String(values.owner??''),hat:String(values.hat||c.hat||'Account management')}:c)}));setModal('');setError('');emitPreview(`Edit contact "${name}"`,`Updated contact "${name}" (training mode)`);return}
  if(action==='contactTypeSave'){const name=String(values.name||'').trim();if(!name){setError('Enter a contact type name.');return}const id=String(values.id||'');setData(prev=>normalize({...prev,contactTypes:id?(prev.contactTypes||[]).map(t=>t.id===id?{...t,name}:t):[...(prev.contactTypes||[]),{id:`preview-ctype-${Date.now()}`,name}]}));setModal('');setError('');emitPreview(`Save contact type "${name}"`,`Saved contact type "${name}" (training mode)`);return}
  if(action==='supplier'){const name=String(values.name||'').trim();if(!name){setError('Enter a supplier name.');return}const next={id:`preview-sup-${Date.now()}`,name,service:String(values.service||'').trim(),contact:String(values.contact||'').trim()};setData(prev=>normalize({...prev,suppliers:[...prev.suppliers,next]}));setModal('');setError('');emitPreview(`Add supplier "${name}"`,`Added supplier "${name}" (training mode)`);return}
  if(action==='supplierEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();if(!name){setError('Enter a supplier name.');return}setData(prev=>normalize({...prev,suppliers:prev.suppliers.map(sup=>sup.id===id?{...sup,name,service:String(values.service||'').trim(),contact:String(values.contact||'').trim()}:sup)}));setModal('');setError('');emitPreview(`Edit supplier "${name}"`,`Updated supplier "${name}" (training mode)`);return}
  if(action==='person'){const name=String(values.name||'').trim();if(!name){setError('Enter a full name.');return}const hatsArr=String(values.hats||'').split(',').map(x=>x.trim()).filter(Boolean);const next={id:`preview-p-${Date.now()}`,name,email:String(values.email||'').trim(),hats:hatsArr};setData(prev=>normalize({...prev,people:[...prev.people,next]}));setModal('');setError('');emitPreview(`Add person "${name}"`,`Added "${name}" to directory (training mode)`);return}
  if(action==='personEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();if(!name){setError('Enter a full name.');return}const hatsArr=String(values.hats||'').split(',').map(x=>x.trim()).filter(Boolean);const prevName=data.people.find(p=>p.id===id)?.name;setData(prev=>normalize({...prev,people:prev.people.map(p=>p.id===id?{...p,name,email:String(values.email||'').trim(),hats:hatsArr}:p),...(prevName&&prevName!==name?{projects:prev.projects.map(r=>r.owner===prevName?{...r,owner:name}:r),tasks:prev.tasks.map(r=>r.owner===prevName?{...r,owner:name}:r),waiting:prev.waiting.map(r=>r.owner===prevName?{...r,owner:name}:r),opportunities:prev.opportunities.map(r=>r.owner===prevName?{...r,owner:name}:r),contacts:prev.contacts.map(r=>r.owner===prevName?{...r,owner:name}:r),touchpoints:prev.touchpoints.map(r=>r.owner===prevName?{...r,owner:name}:r),documents:(prev.documents||[]).map(r=>r.owner===prevName?{...r,owner:name}:r)}:{})}));setModal('');setError('');emitPreview(`Edit person "${name}"`,`Updated "${name}" (training mode)`);return}
  if(action==='opportunity'){const name=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!name||!companyId){setError('Enter an opportunity name and company.');return}const mrc=Number(values.mrc||0);const otc=Number(values.otc||0);const siteCount=Number(values.siteCount||0);const val=Number(values.value||0);const computedVal=val>0?val:effectiveDealValue({value:0,mrc,otc,siteCount});const next={id:`preview-opp-${Date.now()}`,companyId,deliveryScope:String(values.deliveryScope||''),deliveryStart:String(values.deliveryStart||''),deliveryDue:String(values.deliveryDue||''),brandId:String(values.brandId||''),...(values.supplierId?{supplierId:String(values.supplierId)}:{}),...(String(values.referredBy||'').trim()?{referredBy:String(values.referredBy).trim()}:{}),...(siteCount>0?{siteCount}:{}),...(mrc>0?{mrc}:{}),...(otc>0?{otc}:{}),name,owner:String(values.owner||s.people[0]?.name||'Maya Santos'),hat:String(values.hat||'Sales'),value:computedVal,stage:'New leads',nextAction:String(values.nextAction||'').trim(),nextActionDate:String(values.nextActionDate||'')||undefined,createdBy:'Training',createdAt:now,stageHistory:[{from:'New leads',to:'New leads',at:now,by:'Training'}]};setData(prev=>normalize({...prev,opportunities:[next,...prev.opportunities]}));setModal('');setError('');emitPreview(`Add deal "${name}"`,`Added opportunity "${name}" (training mode)`);return}
  if(action==='project'){const name=String(values.name||'').trim();const companyId=String(values.companyId||'');if(!name||!companyId){setError('Enter a project name and company.');return}const tpl=(s.projectTemplates||[]).find(t=>t.id===values.type||t.name===values.type);const projId=`preview-proj-${Date.now()}`;const nextProj={id:projId,companyId,brandId:String(values.brandId||''),name,engagement:String(values.engagement||name),type:tpl?.name||String(values.type||'Custom'),owner:String(values.owner||s.people[0]?.name||'Maya Santos'),hat:String(values.hat||'Project lead'),start:String(values.start||today),due:String(values.due||day(14)),status:tpl?.initialStatus||'Planning',budget:Number(values.budget||0),cost:Number(values.cost||0),opportunityId:String(values.opportunityId||'')||undefined,createdBy:'Training',createdAt:now};let prevTid='';const newTasks=(tpl?.steps||[]).map((step,i)=>{const tid=`${projId}-t${i+1}`;const t={id:tid,projectId:projId,name:step,owner:nextProj.owner,hat:nextProj.hat,supplierId:'',due:nextProj.due,originalDue:nextProj.due,reschedules:[],status:todoStatus,dependsOn:prevTid,links:[{type:'project' as const,id:projId}],createdBy:'Training',createdAt:now};prevTid=tid;return t;});setData(prev=>normalize({...prev,projects:[nextProj,...prev.projects],tasks:[...newTasks,...prev.tasks]}));setModal('');setError('');emitPreview(`Create project "${name}"`,`Created project "${name}" with ${newTasks.length} template tasks (training mode)`);return}
  if(action==='startDelivery'){
   const deal=s.opportunities.find(o=>o.id===values.opportunityId);
   const lead=s.people.find(person=>person.id===values.leadId);
   const template=deliveryTemplates(s).find(item=>item.id===values.templateId);
   if(!deal||deal.stage!=='Contract Signed'||!lead||!template){setError('Choose a delivery lead and kickoff checklist.');return;}
   const existing=existingDelivery(s,deal);
   if(existing){closeModal();go('Projects');setSelected(existing.id);return;}
   const delivery=buildDelivery(s,deal,lead,template,session.financials);
   setData(prev=>normalize({...prev,projects:[...prev.projects,delivery.project],tasks:[...prev.tasks,...delivery.tasks]}));
   closeModal();go('Projects');setSelected(delivery.project.id);
   emitPreview('Start delivery','Delivery project created (training mode)');
   return;
  }
  if(action==='acceptDelivery'){
   setData(prev=>normalize({...prev,projects:prev.projects.map(p=>p.id===values.id&&p.deliveryHandoff?{...p,deliveryHandoff:{...p.deliveryHandoff,acceptedAt:now}}:p)}));
   emitPreview('Accept delivery','Delivery accepted (training mode)');
   return;
  }
  if(action==='dealHandoff'){const oppId=String(values.opportunityId||'');const opp=s.opportunities.find(o=>o.id===oppId);const list=Array.isArray(values.projects)?(values.projects as Record<string,unknown>[]):[];if(!opp||!list.length)return;const createdProjs:Project[]=[];const createdTasks:Task[]=[];const createdNotes:Note[]=[];list.forEach((p,idx)=>{const tpl=(s.projectTemplates||[]).find(t=>t.id===p.type||t.name===p.type);const pid=`preview-ho-${Date.now()}-${idx}`;const itemSites=p.siteCount!==undefined?Number(p.siteCount||0):(opp.siteCount||0);const itemSupplier=p.supplierId!==undefined?String(p.supplierId||''):(opp.supplierId||'');const np:Project={id:pid,companyId:opp.companyId,brandId:String(p.brandId||''),name:String(p.name||opp.name),engagement:String(p.engagement||opp.name),type:tpl?.name||String(p.type||'Custom'),owner:String(p.owner||opp.owner),hat:String(p.hat||'Project lead'),start:String(p.start||today),due:String(p.due||day(14)),status:tpl?.initialStatus||'Planning',budget:Number(p.budget||0),cost:Number(p.cost||0),...(itemSites>0?{siteCount:itemSites}:{}),...(itemSupplier?{supplierId:itemSupplier}:{}),opportunityId:opp.id,createdBy:'Training',createdAt:now};createdProjs.push(np);let prevTid='';(tpl?.steps||[]).forEach((step,i)=>{const tid=`${pid}-t${i+1}`;createdTasks.push({id:tid,projectId:pid,name:step,owner:np.owner,hat:np.hat,supplierId:itemSupplier,due:np.due,originalDue:np.due,reschedules:[],status:todoStatus,dependsOn:prevTid,links:[{type:'project' as const,id:pid}],createdBy:'Training',createdAt:now});prevTid=tid;});if(typeof p.notes==='string'&&p.notes.trim()){createdNotes.push({id:`preview-ho-note-${Date.now()}-${idx}`,title:`Deal handoff notes — ${opp.name}`,text:p.notes.trim(),pinned:true,confidential:false,locked:false,links:dedupeLinks([{type:'project',id:pid},{type:'company',id:opp.companyId},...(np.brandId?[{type:'brand' as const,id:np.brandId}]:[])]),edits:[],createdBy:'Training',createdAt:now,updatedBy:'Training',updatedAt:now});}});setData(prev=>normalize({...prev,projects:[...createdProjs,...prev.projects],tasks:[...createdTasks,...prev.tasks],notes:[...createdNotes,...(prev.notes||[])]}));setHandoffDealId('');emitPreview(`Hand off "${opp.name}"`,`Created ${createdProjs.length} project(s) from signed deal (training mode)`);return}
  if(action==='waiting'){const name=String(values.name||'').trim();if(!name){setError('Describe what you are waiting for.');return}const next={id:`preview-wait-${Date.now()}`,projectId:String(values.projectId||s.projects[0]?.id||''),taskId:String(values.taskId||''),name,party:String(values.party||'Client'),person:String(values.person||'').trim(),owner:String(values.owner||s.people[0]?.name||'Maya Santos'),hat:String(values.hat||'Project lead'),requested:today,due:String(values.due||day(3)),followup:String(values.followup||today),impact:String(values.impact||'').trim(),resolved:false,resolution:'',createdBy:'Training',createdAt:now};setData(prev=>normalize({...prev,waiting:[next,...prev.waiting]}));setModal('');setError('');emitPreview(`Add waiting item "${name}"`,`Added waiting item (training mode)`);return}
  if(action==='waitingEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();if(!name){setError('Describe what you are waiting for.');return}setData(prev=>normalize({...prev,waiting:prev.waiting.map(w=>w.id===id?{...w,taskId:String(values.taskId||''),name,party:String(values.party||w.party),person:String(values.person||'').trim(),owner:String(values.owner||w.owner),hat:String(values.hat||w.hat||'Project lead'),due:String(values.due||w.due),followup:String(values.followup||w.followup),impact:String(values.impact||'').trim(),...(values.resolution!==undefined?{resolution:String(values.resolution).trim()}:{})}:w)}));setModal('');setError('');emitPreview(`Edit waiting item "${name}"`,`Updated waiting item (training mode)`);return}
  if(action==='confidentialNoteEdit'){const id=String(values.id||'');const text=String(values.text||'').trim();if(!text){setError('Enter confidential note text.');return}setData(prev=>normalize({...prev,confidentialNotes:(prev.confidentialNotes||[]).map(n=>n.id===id?{...n,text}:n)}));setModal('');setError('');emitPreview('Edit confidential note','Updated confidential note (training mode)');return}
  if(action==='listItemSave'){const list=String(values.list||'');const oldVal=String(values.oldValue||'').trim();const val=String(values.value||'').trim();if(!val){setError('Enter an option name.');return}setData(prev=>{const next={...prev};if(list==='workRoles'){const arr=[...(prev.workRoles||workRoles)];if(oldVal){const idx=arr.indexOf(oldVal);if(idx>=0)arr[idx]=val;next.people=prev.people.map(p=>({...p,hats:(p.hats||[]).map(h=>h===oldVal?val:h)}));next.projects=prev.projects.map(r=>r.hat===oldVal?{...r,hat:val}:r);next.tasks=prev.tasks.map(r=>r.hat===oldVal?{...r,hat:val}:r);next.waiting=prev.waiting.map(r=>r.hat===oldVal?{...r,hat:val}:r);next.opportunities=prev.opportunities.map(r=>r.hat===oldVal?{...r,hat:val}:r);next.contacts=prev.contacts.map(r=>r.hat===oldVal?{...r,hat:val}:r);next.touchpoints=prev.touchpoints.map(r=>r.hat===oldVal?{...r,hat:val}:r);next.documents=(prev.documents||[]).map(r=>r.hat===oldVal?{...r,hat:val}:r);next.meetings=(prev.meetings||[]).map(r=>r.hat===oldVal?{...r,hat:val}:r);}else if(!arr.includes(val)){arr.push(val);}next.workRoles=arr;}if(list==='docTypes'){const arr=[...(prev.docTypes||docTypeList)];if(oldVal){const idx=arr.indexOf(oldVal);if(idx>=0)arr[idx]=val;next.documents=(prev.documents||[]).map(d=>d.docType===oldVal?{...d,docType:val}:d);}else if(!arr.includes(val)){arr.push(val);}next.docTypes=arr;}if(list==='touchpointChannels'){const arr=[...(prev.touchpointChannels||touchpointChannelList)];if(oldVal){const idx=arr.indexOf(oldVal);if(idx>=0)arr[idx]=val;next.touchpoints=prev.touchpoints.map(t=>t.channel===oldVal?{...t,channel:val}:t);}else if(!arr.includes(val)){arr.push(val);}next.touchpointChannels=arr;}if(list==='projectStatuses'){const arr=[...(prev.projectStatuses||projectStatusList)];if(oldVal){const idx=arr.indexOf(oldVal);if(idx>=0)arr[idx]=val;next.projects=prev.projects.map(p=>p.status===oldVal?{...p,status:val}:p);next.projectTemplates=(prev.projectTemplates||[]).map(t=>t.initialStatus===oldVal?{...t,initialStatus:val}:t);}else if(!arr.includes(val)){arr.push(val);}next.projectStatuses=arr;}return normalize(next);});setModal('');setError('');emitPreview(`Save option "${val}"`,`Saved "${val}" (training mode)`);return}
  if(action==='listItemRemove'){const list=String(values.list||'');const val=String(values.value||'').trim();if(list==='projectStatuses'&&val==='Complete'){toast.error('Complete cannot be removed.');return}setData(prev=>{const next={...prev};if(list==='contactTypes'){next.contactTypes=(prev.contactTypes||[]).filter(t=>t.id!==val);next.contacts=prev.contacts.map(c=>c.typeId===val?{...c,typeId:undefined}:c);}if(list==='workRoles'){const arr=(prev.workRoles||workRoles).filter(x=>x!==val);if(arr.length)next.workRoles=arr;}if(list==='docTypes'){const arr=(prev.docTypes||docTypeList).filter(x=>x!==val);if(arr.length)next.docTypes=arr;}if(list==='touchpointChannels'){const arr=(prev.touchpointChannels||touchpointChannelList).filter(x=>x!==val);if(arr.length)next.touchpointChannels=arr;}if(list==='projectStatuses'){const arr=(prev.projectStatuses||projectStatusList).filter(x=>x!==val);if(arr.length)next.projectStatuses=arr;}return normalize(next);});emitPreview(`Remove option`,`Removed list option (training mode)`);return}
  if(action==='resolve'){const id=String(values.id||'');const resolution=String(values.resolution||'').trim();if(!resolution){setError('Enter resolution details.');return}setData(prev=>normalize({...prev,waiting:prev.waiting.map(w=>w.id===id?{...w,resolved:true,resolution,resolvedAt:now}:w)}));setModal('');setError('');emitPreview('Resolve waiting item','Waiting item marked resolved (training mode)');return}
  if(action==='followup'){const id=String(values.id||'');const followup=String(values.followup||today);setData(prev=>normalize({...prev,waiting:prev.waiting.map(w=>w.id===id?{...w,followup}:w)}));setModal('');emitPreview('Schedule follow-up',`Next chase moved to ${followup} (training mode)`);return}
  if(action==='approval'){const name=String(values.name||'').trim();if(!name){setError('Enter an approval title.');return}const doc=values.documentId?(s.documents||[]).find(d=>d.id===values.documentId):undefined;const next={id:`preview-appr-${Date.now()}`,projectId:String(values.projectId||''),taskId:String(values.taskId||''),name,version:1,reviewer:String(values.reviewer||'Client reviewer').trim(),due:String(values.due||day(3)),status:'Pending',note:String(values.note||'').trim(),decidedAt:'',documentId:doc?.id,documentVersion:doc?.version,documentUrl:doc?.url};setData(prev=>normalize({...prev,approvals:[next,...prev.approvals]}));setModal('');setError('');emitPreview(`Request approval "${name}"`,`Approval request logged (training mode)`);return}
  if(action==='approvalEdit'){const id=String(values.id||'');const name=String(values.name||'').trim();if(!name){setError('Enter an approval title.');return}const doc=values.documentId?(s.documents||[]).find(d=>d.id===values.documentId):undefined;setData(prev=>normalize({...prev,approvals:prev.approvals.map(a=>a.id===id?{...a,name,taskId:String(values.taskId||a.taskId||''),reviewer:String(values.reviewer||a.reviewer).trim(),due:String(values.due||a.due),note:String(values.note||'').trim(),...(values.documentId!==undefined?(doc?{documentId:doc.id,documentVersion:doc.version,documentUrl:doc.url}:{documentId:undefined,documentVersion:undefined,documentUrl:undefined}):{})}:a)}));setModal('');setError('');emitPreview(`Edit approval "${name}"`,`Updated approval (training mode)`);return}
  if(action==='decision'){const id=String(values.id||'');const status=String(values.status||'Approved');const note=String(values.note||'').trim();setData(prev=>normalize({...prev,approvals:prev.approvals.map(a=>a.id===id?{...a,status,note:note||a.note,decidedAt:now}:a)}));setModal('');emitPreview(`Record decision: ${status}`,`Decision recorded as ${status} (training mode)`);return}
  if(action==='revision'){const id=String(values.id||'');const note=String(values.note||'').trim();setData(prev=>normalize({...prev,approvals:prev.approvals.map(a=>a.id===id?{...a,version:a.version+1,status:'Pending',note:note||a.note,decidedAt:''}:a)}));setModal('');emitPreview('Submit new version','New version submitted for approval (training mode)');return}
  if(action==='touchDone'){const id=String(values.id||'');setData(prev=>normalize({...prev,touchpoints:prev.touchpoints.map(t=>t.id===id?{...t,done:true}:t)}));emitPreview('Complete CRM follow-up','CRM follow-up marked done (training mode)');return}
  if(action==='touchReschedule'){const id=String(values.id||'');const followup=String(values.followup||today);setData(prev=>normalize({...prev,touchpoints:prev.touchpoints.map(t=>t.id===id?{...t,followup}:t)}));setModal('');emitPreview('Reschedule CRM follow-up',`Follow-up rescheduled to ${followup} (training mode)`);return}
  if(action==='priorityPin'){const taskId=String(values.taskId||'');const pinned=Boolean(values.pinned);setData(prev=>{const cur=prev.pinnedPriorities?.[session.id]||[];const nextList=pinned?[...new Set([...cur,taskId])]:cur.filter(x=>x!==taskId);return normalize({...prev,pinnedPriorities:{...(prev.pinnedPriorities||{}),[session.id]:nextList}});});emitPreview(pinned?'Pin daily priority':'Unpin daily priority',pinned?'Pinned to My Day priorities (training mode)':'Removed from My Day priorities (training mode)');return}
  if(action==='reminderRead'){const id=String(values.id||'');setData(prev=>{const cur=prev.readReminders?.[session.id]||[];return normalize({...prev,readReminders:{...(prev.readReminders||{}),[session.id]:[...new Set([...cur,id])]}});});emitPreview('Mark reminder read','Reminder marked read (training mode)');return}
  if(action==='reminderPrefsSave'){setData(prev=>normalize({...prev,reminderPrefs:{...(prev.reminderPrefs||{}),[session.id]:values as unknown as NonNullable<State['reminderPrefs']>[string]}}));toast.info('Reminder preferences updated (training mode)');return}
  if(action==='reminderTestEmail'){toast.info('Training mode: email provider is not connected yet');return}
  if(action==='reportViewSave'){const name=String(values.name||'').trim()||'Saved View';const next={id:`preview-rv-${Date.now()}`,name,report:values.report as ReportKey,filters:(values.filters||{}) as Record<string,string>,createdAt:now};setData(prev=>{const cur=prev.savedReportViews?.[session.id]||[];return normalize({...prev,savedReportViews:{...(prev.savedReportViews||{}),[session.id]:[next,...cur]}});});emitPreview(`Save view "${name}"`,`Report view "${name}" saved (training mode)`);return}
  if(action==='reportViewDelete'){const id=String(values.id||'');setData(prev=>{const cur=prev.savedReportViews?.[session.id]||[];return normalize({...prev,savedReportViews:{...(prev.savedReportViews||{}),[session.id]:cur.filter(x=>x.id!==id)}});});emitPreview('Delete saved report view','Saved report view deleted (training mode)');return}
  if(action==='statusSave'){const name=String(values.name||'').trim();const oldName=String(values.oldName||'');const cat=(values.category==='done'||'active'===values.category?values.category:'todo') as 'todo'|'active'|'done';if(!name){setError('Enter a status label.');return}setData(prev=>normalize({...prev,taskStatuses:oldName?prev.taskStatuses.map(st=>st.name===oldName?{name,category:cat}:st):[...prev.taskStatuses,{name,category:cat}],tasks:oldName?prev.tasks.map(t=>t.status===oldName?{...t,status:name}:t):prev.tasks}));setModal('');setError('');emitPreview(`Save status "${name}"`,`Task status "${name}" saved (training mode)`);return}
  if(action==='templateSave'){const name=String(values.name||'').trim();const steps=String(values.steps||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!name||!steps.length){setError('Enter a template name and at least one task step.');return}const id=String(values.id||'');const initialStatus=values.initialStatus==='Bidding'?'Bidding':'Planning';setData(prev=>normalize({...prev,projectTemplates:id?(prev.projectTemplates||[]).map(t=>t.id===id?{...t,name,steps,initialStatus}:t):[...(prev.projectTemplates||[]),{id:`preview-tpl-${Date.now()}`,name,steps,initialStatus,archived:false}]}));setModal('');setError('');emitPreview(`Save template "${name}"`,`Project template "${name}" saved (training mode)`);return}
  if(action==='templateOrder'){const ids=Array.isArray(values.ids)?(values.ids as string[]):[];setData(prev=>normalize({...prev,projectTemplates:ids.map(id=>(prev.projectTemplates||[]).find(t=>t.id===id)).filter((x):x is NonNullable<typeof x>=>Boolean(x))}));emitPreview('Reorder project templates','Template order updated (training mode)');return}
  if(action==='templateArchive'){const id=String(values.id||'');const archived=Boolean(values.archived);setData(prev=>normalize({...prev,projectTemplates:(prev.projectTemplates||[]).map(t=>t.id===id?{...t,archived}:t)}));emitPreview(archived?'Archive template':'Restore template',archived?'Template archived (training mode)':'Template restored (training mode)');return}
  if(action==='confidentialNote'){const text=String(values.text||'').trim();if(!text){setError('Enter a confidential note.');return}const next={id:`preview-cn-${Date.now()}`,projectId:String(values.projectId||s.projects[0]?.id||''),text,createdBy:'Training',createdAt:now};setData(prev=>normalize({...prev,confidentialNotes:[next,...(prev.confidentialNotes||[])]}));setModal('');setError('');emitPreview('Add confidential note','Owner-only confidential note added (training mode)');return}
  if(action==='sample'){setData(sample());toast.success('Sample workspace reloaded');return}
  toast.info('Sign in to save this action to your workspace');
 }
 type SaveOptions={skipUndo?:boolean;expectedRevision?:number;baseValues?:Record<string,unknown>;forceOverwrite?:boolean;onSaved?:(revision:number,createdId?:string,undoPayload?:unknown,calendarToken?:string)=>void};
 const mutateRef=useRef<(action:string,values:Record<string,unknown>,successMessage?:string,opts?:SaveOptions)=>Promise<void>>(async()=>{});
 function buildServerUndo(action:string,values:Record<string,unknown>):{label:string;undo:()=>Promise<void>}|null{
  if(action==='taskStatus'){const prev=s.tasks.find(t=>t.id===values.id);if(!prev)return null;return {label:`Task "${prev.name}" → ${values.status}`,undo:()=>mutateRef.current('taskStatus',{id:prev.id,status:prev.status},undefined,{skipUndo:true})};}
  if(action==='taskEdit'){const prev=s.tasks.find(t=>t.id===values.id);if(!prev)return null;return {label:`Update "${prev.name}"`,undo:()=>mutateRef.current('taskEdit',{id:prev.id,name:prev.name,owner:prev.owner,supplierId:prev.supplierId,due:prev.due,hat:prev.hat,dependsOn:prev.dependsOn||'',links:taskLinks(prev)},undefined,{skipUndo:true})};}
  if(action==='dealStage'){const prev=s.opportunities.find(o=>o.id===values.id);if(!prev)return null;return {label:`Move "${prev.name}" to ${titleCase(String(values.stage||''))}`,undo:()=>mutateRef.current('dealStage',{id:prev.id,stage:prev.stage},undefined,{skipUndo:true})};}
  if(action==='dealLost'){const prev=s.opportunities.find(o=>o.id===values.id);if(!prev)return null;return {label:`Mark "${prev.name}" lost`,undo:()=>mutateRef.current('dealReopen',{id:prev.id,stage:prev.stage,nextAction:prev.nextAction||'',nextActionDate:prev.nextActionDate||''},undefined,{skipUndo:true})};}
  if(action==='dealReopen'){const prev=s.opportunities.find(o=>o.id===values.id);if(!prev)return null;return {label:`Reopen "${prev.name}"`,undo:()=>mutateRef.current('dealLost',{id:prev.id,reason:prev.lostReason||'Restored lost status',retargetDate:prev.retargetDate||''},undefined,{skipUndo:true})};}
  if(action==='dealEdit'){const prev=s.opportunities.find(o=>o.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('dealEdit',{id:prev.id,name:prev.name,brandId:prev.brandId||'',supplierId:prev.supplierId||'',referredBy:prev.referredBy||'',siteCount:prev.siteCount||0,mrc:prev.mrc||0,otc:prev.otc||0,owner:prev.owner,hat:prev.hat||'Sales',...(session.financials?{value:prev.value}:{}),nextAction:prev.nextAction||'',nextActionDate:prev.nextActionDate||'',retargetDate:prev.retargetDate||'',deliveryScope:prev.deliveryScope||'',deliveryStart:prev.deliveryStart||'',deliveryDue:prev.deliveryDue||''},undefined,{skipUndo:true})};}
  if(action==='projectStatus'){const prev=s.projects.find(p=>p.id===values.id);if(!prev)return null;return {label:`Project "${prev.name}" → ${values.status}`,undo:()=>mutateRef.current('projectStatus',{id:prev.id,status:prev.status},undefined,{skipUndo:true})};}
  if(action==='projectEdit'){const prev=s.projects.find(p=>p.id===values.id);if(!prev)return null;return {label:`Update "${prev.name}"`,undo:()=>mutateRef.current('projectEdit',{id:prev.id,name:prev.name,engagement:prev.engagement,brandId:prev.brandId||'',owner:prev.owner,hat:prev.hat||'Project lead',start:prev.start,due:prev.due,...(session.financials?{budget:prev.budget||0,cost:prev.cost||0}:{})},undefined,{skipUndo:true})};}
  if(action==='contactEdit'){const prev=s.contacts.find(c=>c.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('contactEdit',{id:prev.id,companyId:prev.companyId,brandId:prev.brandId||'',name:prev.name,title:prev.title||'',email:prev.email||'',phone:prev.phone||'',typeId:prev.typeId||'',owner:prev.owner,hat:prev.hat||'Account management'},undefined,{skipUndo:true})};}
  if(action==='companyEdit'){const prev=s.companies.find(c=>c.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('companyEdit',{id:prev.id,name:prev.name,contact:prev.contact||''},undefined,{skipUndo:true})};}
  if(action==='brandEdit'){const prev=s.brands.find(b=>b.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('brandEdit',{id:prev.id,name:prev.name},undefined,{skipUndo:true})};}
  if(action==='supplierEdit'){const prev=s.suppliers.find(sup=>sup.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('supplierEdit',{id:prev.id,name:prev.name,service:prev.service||'',contact:prev.contact||''},undefined,{skipUndo:true})};}
  if(action==='decision'){const prev=s.approvals.find(a=>a.id===values.id);if(!prev)return null;return {label:`Approve "${prev.name}"`,undo:()=>mutateRef.current('decisionUndo',{id:prev.id,previousNote:prev.note||''},'Approval undone — blocker restored',{skipUndo:true})};}
  if(action==='followup'){const prev=s.waiting.find(w=>w.id===values.id);if(!prev)return null;return {label:`Snooze "${prev.name}"`,undo:()=>mutateRef.current('followup',{id:prev.id,followup:prev.followup},'Follow-up date restored',{skipUndo:true})};}
  if(action==='resolve'){const prev=s.waiting.find(w=>w.id===values.id);if(!prev)return null;return {label:`Resolve "${prev.name}"`,undo:()=>mutateRef.current('resolveUndo',{id:prev.id},'Waiting item reopened',{skipUndo:true})};}
  if(action==='personEdit'){const prev=s.people.find(p=>p.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('personEdit',{id:prev.id,name:prev.name,email:prev.email||'',hats:(prev.hats||[]).join(', ')},undefined,{skipUndo:true})};}
  if(action==='touchpointEdit'){const prev=s.touchpoints.find(t=>t.id===values.id);if(!prev)return null;return {label:'Edit touchpoint',undo:()=>mutateRef.current('touchpointEdit',{id:prev.id,companyId:prev.companyId,contactId:prev.contactId||'',opportunityId:prev.opportunityId||'',projectId:prev.projectId||'',channel:prev.channel,owner:prev.owner,hat:prev.hat||'Sales',summary:prev.summary,nextAction:prev.nextAction,followup:prev.followup},undefined,{skipUndo:true})};}
  if(action==='waitingEdit'){const prev=s.waiting.find(w=>w.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('waitingEdit',{id:prev.id,taskId:prev.taskId||'',name:prev.name,party:prev.party,person:prev.person,owner:prev.owner,hat:prev.hat||'Project lead',due:prev.due,followup:prev.followup,impact:prev.impact,resolution:prev.resolution||''},undefined,{skipUndo:true})};}
  if(action==='confidentialNoteEdit'){const prev=s.confidentialNotes?.find(n=>n.id===values.id);if(!prev)return null;return {label:'Edit confidential note',undo:()=>mutateRef.current('confidentialNoteEdit',{id:prev.id,text:prev.text},undefined,{skipUndo:true})};}
  if(action==='approvalEdit'){const prev=s.approvals.find(a=>a.id===values.id);if(!prev)return null;return {label:`Edit "${prev.name}"`,undo:()=>mutateRef.current('approvalEdit',{id:prev.id,name:prev.name,reviewer:prev.reviewer,due:prev.due,note:prev.note||'',...(prev.taskId?{taskId:prev.taskId}:{}),...(can('Documents')?{documentId:prev.documentId||''}:{})},undefined,{skipUndo:true})};}
  if(action==='docPin'){const prev=(s.documents||[]).find(d=>d.id===values.id);if(!prev)return null;return {label:values.pinned?`Pin "${prev.title}"`:`Unpin "${prev.title}"`,undo:()=>mutateRef.current('docPin',{id:prev.id,pinned:prev.pinned},undefined,{skipUndo:true})};}
  if(action==='docStatus'){const prev=(s.documents||[]).find(d=>d.id===values.id);if(!prev)return null;return {label:`Document "${prev.title}" → ${values.status}`,undo:()=>mutateRef.current('docStatus',{id:prev.id,status:prev.status},undefined,{skipUndo:true})};}
  if(action==='notePin'){const prev=(s.notes||[]).find(n=>n.id===values.id);if(!prev)return null;return {label:values.pinned?'Pin note':'Unpin note',undo:()=>mutateRef.current('notePin',{id:prev.id,pinned:prev.pinned},undefined,{skipUndo:true})};}
  if(action==='priorityPin'){const prev=s.tasks.find(t=>t.id===values.taskId);return {label:values.pinned?`Pin "${prev?.name||'priority'}"`:`Unpin "${prev?.name||'priority'}"`,undo:()=>mutateRef.current('priorityPin',{taskId:values.taskId,pinned:!values.pinned},undefined,{skipUndo:true})};}
  if(action==='touchReschedule'){const prev=s.touchpoints.find(t=>t.id===values.id);if(!prev)return null;return {label:'Reschedule follow-up',undo:()=>mutateRef.current('touchReschedule',{id:prev.id,followup:prev.followup},undefined,{skipUndo:true})};}
  if(action==='warmth'){const prev=s.contacts.find(c=>c.id===values.id);if(!prev)return null;return {label:`Contact warmth → ${values.warmth}`,undo:()=>mutateRef.current('warmth',{id:prev.id,warmth:prev.warmth||'Unrated'},undefined,{skipUndo:true})};}
  if(action==='brandWarmth'){const prev=s.brands.find(b=>b.id===values.id);if(!prev)return null;return {label:`Brand warmth → ${values.warmth}`,undo:()=>mutateRef.current('brandWarmth',{id:prev.id,warmth:prev.warmth||'Unrated'},undefined,{skipUndo:true})};}
  if(action==='contactTypeAssign'){const prev=s.contacts.find(c=>c.id===values.id);if(!prev)return null;return {label:`Update ${prev.name} type`,undo:()=>mutateRef.current('contactTypeAssign',{id:prev.id,typeId:prev.typeId||''},undefined,{skipUndo:true})};}
  return null;
 }
 async function mutate(action:string,values:Record<string,unknown>,successMessage?:string,opts?:SaveOptions){const personal=['reminderRead','reminderPrefsSave','reminderTestEmail','priorityPin','reportViewSave','reportViewDelete','calendarTokenGenerate','calendarTokenRevoke'].includes(action);if(!signed&&role==='Owner'){applyPreviewMutation(action,values,opts?.skipUndo);return}if(!editable&&!personal)return;if(personal&&(!signed||role!=='Owner'))return;const undoSpec=opts?.skipUndo?null:buildServerUndo(action,values);setBusy(true);setSaveState('saving');setError('');setStaleConflict(false);try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,values,revision:opts?.expectedRevision??revision,...(opts?.baseValues?{baseValues:opts.baseValues}:{}),...(opts?.forceOverwrite?{forceOverwrite:true}:{})})});const j=await r.json().catch(()=>({})) as {error?:string;conflict?:SaveConflictInfo;state:State;revision:number;session?:typeof session;createdId?:string;undoPayload?:unknown;calendarToken?:string};if(!r.ok){if(r.status===409&&j.conflict){setSaveConflict({conflict:j.conflict,action,values,successMessage,expectedRevision:opts?.expectedRevision??revision,baseValues:opts?.baseValues});setSaveState('idle');return;}if(r.status===409)setStaleConflict(true);throw Error(j.error||(r.status===409?'Workspace changed in another tab. Refresh before saving.':r.status===429?'Too many requests. Wait a moment and try again.':'Unable to save changes'))}setData(normalize(j.state));setRevision(j.revision);if(j.session)setSession(j.session);if(j.calendarToken)setFreshCalToken(j.calendarToken);if(action==='calendarTokenRevoke')setFreshCalToken('');setModal('');setHandoffDealId('');setSaveState('saved');setLastSavedAt(new Date().toLocaleTimeString('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'}));const toastText=successMessage||(action==='priorityPin'?(values.pinned?'Pinned to My Day priorities':'Removed from My Day priorities'):action==='reminderPrefsSave'?'Reminder preferences saved':action==='reminderTestEmail'?'Email delivery failure logged (provider not connected)':action==='reportViewSave'?'Report view saved':action==='reportViewDelete'?'Saved report view deleted':action==='dealHandoff'?'Signed deal handed off to projects':action==='dealReopen'?'Lost deal reopened':action==='taskStatus'?'Task status updated':action==='taskEdit'?'Task updated':action==='touchpoint'?'Touchpoint logged':'Saved to your workspace');if(undoSpec)recordUndo(undoSpec.label,undoSpec.undo,toastText,'success');else if(!opts?.skipUndo)toast.success(toastText);opts?.onSaved?.(j.revision,j.createdId,j.undoPayload,j.calendarToken);if(action==='startDelivery'&&j.createdId){go('Projects');setSelected(j.createdId)}}catch(e){setSaveState('error');const msg=(e as Error).message||'Network error while saving. Check your connection and try again.';setError(msg);toast.error(msg)}finally{setBusy(false)}}
 mutateRef.current=mutate;
 const handleBulkCommit=async(payload:{entity:BulkEntity;ids:string[];operation:'owner'|'reschedule'|'status';owner?:string;dateMode?:'+1d'|'+3d'|'nextWeek'|'custom';customDate?:string;status?:string})=>{
  const label=`Bulk update ${payload.ids.length} ${payload.entity}${payload.ids.length===1?'':'s'}`;
  await mutate('bulkUpdate',payload,label,{
   skipUndo:true,
   onSaved:(_rev,_cid,undoPayload)=>{
    clearBulk(payload.entity);
    if(undoPayload){
     recordUndo(label,()=>mutateRef.current('bulkUndo',undoPayload as Record<string,unknown>,'Bulk update undone',{skipUndo:true}),label,'success');
    }else{
     toast.success(label);
    }
   }
  });
 };
 const handleCsvCommit=async(entity:CsvEntityKind,rows:Array<{action:'create'|'merge'|'skip';targetId?:string;data:Record<string,string>}>):Promise<boolean>=>{
  let ok=false;
  const activeCount=rows.filter(r=>r.action!=='skip').length;
  const label=`CSV import (${activeCount} ${entity})`;
  await mutate('csvImportCommit',{entity,rows},label,{
   skipUndo:true,
   onSaved:(_rev,_cid,undoPayload)=>{
    ok=true;
    if(undoPayload){
     recordUndo(label,()=>mutateRef.current('csvImportUndo',undoPayload as Record<string,unknown>,'CSV import undone',{skipUndo:true}),label,'success');
    }else{
     toast.success(label);
    }
   }
  });
  return ok;
 };
 const badge=(value:string)=><span className={'badge '+tone(value)}>{value}</span>;
 const add=(kind:string,label:string)=><button className="primary" disabled={!previewInteractive||busy} onClick={()=>open(kind)}><Plus size={17}/>{label}</button>;
 const taskContextLabel=(t:Task)=>{const links=taskLinks(t);if(!links.length)return 'Unlinked';return links.map(l=>`${linkTypeLabel[l.type]}: ${linkName(s,l)}`).join(' · ')};
 const openTaskContext=(task:Task)=>{if(task.projectId&&can('Projects')){go('Projects');setSelected(task.projectId);setSourceRecord(`task:${task.id}`);return;}const section=primarySectionForTask(task);go(can(section)?section:'My Day');};
 function openDaySource(row:DayAction){
  if(row.kind==='quickNote'){
   const qn=(s.quickNotes||[]).find(n=>n.id===row.id)||null;
   if(!qn)return;
   setEditingQuickNote(qn);
   setQuickNoteMode('link');
   setQuickNoteOpen(true);
   return;
  }
  const section={task:'Projects',handoff:'Projects',deal:'CRM Pipeline',touchpoint:'Touchpoints',waiting:'Waiting on',approval:'Approvals'}[row.kind];
  if(row.kind==='task'&&!row.projectId){setSourceRecord(`task:${row.id}`);return;}
  if(!can(section))return;
  go(section);
  if(row.kind==='task')setSelected(row.projectId||'');
  if(row.kind==='handoff')setSelected(row.id);
  if(row.kind==='deal')setSelectedDeal(row.id);
  if(row.kind==='waiting')setParty('All');
  if(row.kind==='touchpoint')setContactFilter('');
  setSourceRecord(`${row.kind}:${row.id}`);
 }
 const activePersonName=session.person||session.name;
 const workflowNotifications=(()=>{
  const persisted=(s.notifications||[]).filter(n=>!activePersonName||n.recipient.toLowerCase()===activePersonName.toLowerCase());
  const escalations=computedEscalations(s).filter(n=>!activePersonName||n.recipient.toLowerCase()===activePersonName.toLowerCase());
  return Array.from(new Map([...persisted,...escalations].map(n=>[n.id,n])).values()).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
 })();
 useEffect(()=>initMotionGuard(),[]);
 useEffect(()=>{
  const applyFromUrl=()=>{
   const parsed=parseWorkspaceUrl(window.location.search);
   suppressUrlPushRef.current=true;
   if(parsed.view)setPage(parsed.view);
   if(parsed.tab)setLedgerTab(parsed.tab);
   if(parsed.record){
    if(parsed.record.type==='account'){
     setActiveAccountId(parsed.record.id);
     setSelected('');
     setSelectedDeal('');
     setActiveRecord(null);
    }else if(parsed.view==='Projects'&&parsed.record.type==='project'){
     setActiveAccountId('');
     setSelected(parsed.record.id);
     setSelectedDeal('');
     setActiveRecord(null);
    }else if(parsed.view==='CRM Pipeline'&&(parsed.record.type==='deal'||parsed.record.type==='opportunity')){
     setActiveAccountId('');
     setSelectedDeal(parsed.record.id);
     setSelected('');
     setActiveRecord(null);
    }else{
     setActiveAccountId('');
     setSelected('');
     setSelectedDeal('');
     setActiveRecord(parsed.record);
    }
   }else{
    setActiveAccountId('');
    setSelected('');
    setSelectedDeal('');
    setActiveRecord(null);
   }
   window.setTimeout(()=>{suppressUrlPushRef.current=false;},0);
  };
  applyFromUrl();
  window.addEventListener('popstate',applyFromUrl);
  return ()=>window.removeEventListener('popstate',applyFromUrl);
 },[]);
 useEffect(()=>{
  if(suppressUrlPushRef.current||typeof window==='undefined')return;
  const urlRecord:UrlRecordRef|null=activeRecord
   ||(activeAccountId?{type:'account',id:activeAccountId}:null)
   ||(page==='CRM Pipeline'&&selectedDeal?{type:'deal',id:selectedDeal}:null)
   ||(page==='Projects'&&selected?{type:'project',id:selected}:null);
  const nextUrl=buildWorkspaceUrl(window.location.pathname,{view:page,tab:ledgerTab,record:urlRecord});
  const curUrl=window.location.pathname+window.location.search;
  if(nextUrl!==curUrl){
   try{window.history.pushState({view:page,tab:ledgerTab,record:urlRecord},'',nextUrl);}catch{}
  }
 },[page,ledgerTab,activeRecord,activeAccountId,selected,selectedDeal]);
 const openAccountThread=(companyId:string)=>{
  setActiveRecord(null);
  setSelected('');
  setSelectedDeal('');
  setActiveAccountId(companyId);
 };
 const applySavedView=(view:SavedFilterView)=>{
  setSavedViewIds(prev=>({...prev,[view.section]:view.id}));
  const f=view.filters||{};
  setSearch(f.search||'');
  setPersonFilter(f.owner||'');
  if(view.section==='CRM Pipeline'){
   setCompany(f.companyId||'');
   setMissingNextActionOnly(Boolean(f.missingNext));
   setClosingThisMonthOnly(Boolean(f.closingThisMonth));
   setStaleOnly(Boolean(f.staleOnly));
  }else if(view.section==='Contacts'){
   setContactCompany(f.companyId||'');
   setWarmthFilter(f.warmth||'');
  }else if(view.section==='Projects'){
   setCompany(f.companyId||'');
   setProjectStatusFilter(f.status||'');
  }
 };
 const userSavedViews=s.savedFilterViews?.[session.id]||[];
 const plus3Days=(base?:string)=>{
  const ref=(base&&/^\d{4}-\d{2}-\d{2}$/.test(base))?base:today;
  const d=new Date(`${ref}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate()+3);
  return d.toISOString().slice(0,10);
 };
 const runSafeMutate=async (action:string,values:Record<string,unknown>,msg:string):Promise<boolean>=>{
  try{
   await mutate(action,values,msg);
   return true;
  }catch{return false;}
 };
 const handleLedgerRowAction=async (row:DayAction, action:'done'|'approve'|'acceptHandoff'|'snooze3d'|'linkNote'|'startDelivery'):Promise<boolean>=>{
  if(action==='linkNote'){
   const qn=(s.quickNotes||[]).find(n=>n.id===row.id)||null;
   if(qn){setEditingQuickNote(qn);setQuickNoteMode('link');setQuickNoteOpen(true);}
   return true;
  }
  if(action==='startDelivery'){open('startDelivery',row.id);return true;}
  if(action==='acceptHandoff'){return runSafeMutate('acceptDelivery',{id:row.id},'Delivery handoff accepted');}
  if(action==='approve'){return runSafeMutate('decision',{id:row.id,status:'Approved',note:'Approved from My Day'},'Approval recorded');}
  if(action==='done'){
   if(row.kind==='task'){
    const doneName=s.taskStatuses.find(st=>st.category==='done')?.name||'Done';
    return runSafeMutate('taskStatus',{id:row.id,status:doneName},'Task completed');
   }
   if(row.kind==='touchpoint'){
    return runSafeMutate('touchDone',{id:row.id},'Follow-up marked done');
   }
  }
  if(action==='snooze3d'){
   if(row.kind==='task'){
    const t=s.tasks.find(x=>x.id===row.id);
    if(t)return runSafeMutate('taskEdit',{id:t.id,owner:t.owner,supplierId:t.supplierId,due:plus3Days(t.due),hat:t.hat},'Snoozed +3 days');
   }
   if(row.kind==='deal'){
    const o=s.opportunities.find(x=>x.id===row.id);
    if(o)return runSafeMutate('dealEdit',{id:o.id,owner:o.owner,hat:o.hat,nextAction:o.nextAction,nextActionDate:plus3Days(o.nextActionDate)},'Snoozed +3 days');
   }
   if(row.kind==='touchpoint'){
    const tp=s.touchpoints.find(x=>x.id===row.id);
    if(tp)return runSafeMutate('touchReschedule',{id:tp.id,followup:plus3Days(tp.followup)},'Snoozed +3 days');
   }
   if(row.kind==='waiting'){
    const w=s.waiting.find(x=>x.id===row.id);
    if(w)return runSafeMutate('followup',{id:w.id,followup:plus3Days(w.followup)},'Snoozed +3 days');
   }
  }
  return false;
 };
 const handleUnifiedPanelAction=async (action:'done'|'approve'|'changes'|'acceptHandoff'|'snooze3d'|'edit'|'openFull', rec:UrlRecordRef)=>{
  if(action==='openFull'){
   if(rec.type==='project'||rec.type==='handoff'){if(can('Projects')){go('Projects');setSelected(rec.id);setActiveRecord(null);}}
   else if(rec.type==='deal'||rec.type==='opportunity'){if(can('CRM Pipeline')){go('CRM Pipeline');setSelectedDeal(rec.id);setActiveRecord(null);}}
   else if(rec.type==='task'){const t=s.tasks.find(x=>x.id===rec.id);if(t?.projectId&&can('Projects')){go('Projects');setSelected(t.projectId);setSourceRecord(`task:${t.id}`);setActiveRecord(null);}}
   else if(rec.type==='waiting'){if(can('Waiting on')){go('Waiting on');setSourceRecord(`waiting:${rec.id}`);setActiveRecord(null);}}
   else if(rec.type==='approval'){if(can('Approvals')){go('Approvals');setSourceRecord(`approval:${rec.id}`);setActiveRecord(null);}}
   else if(rec.type==='touchpoint'){if(can('Touchpoints')){go('Touchpoints');setSourceRecord(`touchpoint:${rec.id}`);setActiveRecord(null);}}
   else if(rec.type==='contact'){if(can('Contacts')){go('Contacts');setActiveRecord(null);}}
   return;
  }
  if(action==='edit'){
   const map:Record<string,string>={task:'taskEdit',deal:'dealEdit',opportunity:'dealEdit',project:'projectEdit',handoff:'projectEdit',waiting:'waitingEdit',approval:'approvalEdit',touchpoint:'touchpointEdit',contact:'contactEdit'};
   if(map[rec.type])open(map[rec.type],rec.id);
   return;
  }
  if(action==='changes'){open('decision',rec.id);return;}
  const rowKind=(rec.type==='opportunity'?'deal':rec.type==='project'?'handoff':rec.type) as DayAction['kind'];
  await handleLedgerRowAction({kind:rowKind,id:rec.id,title:'',next:'',owner:'',date:''},action);
 };
 const openRecordLink=(link:{section:string;targetType:string;targetId:string;projectId?:string;opportunityId?:string})=>{
  if(link.targetType==='quickNote'){
   const qn=(s.quickNotes||[]).find(n=>n.id===link.targetId)||null;
   if(!qn)return;
   setEditingQuickNote(qn);
   setQuickNoteMode('link');
   setQuickNoteOpen(true);
   return;
  }
  const targetSec=can(link.section)?link.section:'My Day';
  go(targetSec);
  if(link.projectId&&can('Projects'))setSelected(link.projectId);
  if(link.opportunityId&&can('CRM Pipeline'))setSelectedDeal(link.opportunityId);
  if(link.targetType==='project'&&can('Projects'))setSelected(link.targetId);
  if(link.targetType==='opportunity'&&can('CRM Pipeline'))setSelectedDeal(link.targetId);
  setActiveRecord({type:link.targetType as UrlRecordRef['type'],id:link.targetId});
  setSourceRecord(`${link.targetType}:${link.targetId}`);
 };
 const syncOfflineQueue=async ()=>{
  if(typeof navigator!=='undefined'&&!navigator.onLine)return;
  if(!signed||!session.id)return;
  const accountKey=session.id;
  const items=await listQueuedQuickNotes(accountKey);
  setOfflineQueueCount(items.length);
  if(!items.length)return;
  let syncedCount=0;
  let rev=revision;
  for(const item of items){
   try{
    let r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'quickNoteSave',values:{clientId:item.clientId,text:item.text,link:item.link,createItems:item.createItems},revision:rev})});
    let j=await r.json().catch(()=>({})) as {error?:string;state?:State;revision?:number;createdId?:string};
    if(r.status===409){
     const fresh=await fetch('/api/workspace').then(x=>x.json()).catch(()=>null) as {revision?:number}|null;
     if(typeof fresh?.revision==='number'){
      rev=fresh.revision;
      r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'quickNoteSave',values:{clientId:item.clientId,text:item.text,link:item.link,createItems:item.createItems},revision:rev})});
      j=await r.json().catch(()=>({})) as {error?:string;state?:State;revision?:number;createdId?:string};
     }
    }
    let unlinkedFallback=false;
    if(!r.ok&&item.link&&(r.status===403||r.status===400||/not found|access/i.test(j.error||''))){
     r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'quickNoteSave',values:{clientId:item.clientId,text:item.text,createItems:item.createItems},revision:rev})});
     j=await r.json().catch(()=>({})) as {error?:string;state?:State;revision?:number;createdId?:string};
     unlinkedFallback=r.ok;
    }
    if(r.ok&&j.state&&typeof j.revision==='number'){
     rev=j.revision;
     setData(normalize(j.state));
     setRevision(j.revision);
     await removeQueuedQuickNote(item.clientId,accountKey);
     syncedCount++;
     if(unlinkedFallback){
      toast.info('Synced note unlinked because its original record was removed or is no longer accessible.');
     }
    }else{
     await updateQueuedQuickNote(item.clientId,{status:'failed',lastError:j.error||'Sync failed'},accountKey);
    }
   }catch{
    await updateQueuedQuickNote(item.clientId,{status:'failed',lastError:'Offline'},accountKey);
    break;
   }
  }
  const remaining=await listQueuedQuickNotes(accountKey);
  setOfflineQueueCount(remaining.length);
  if(syncedCount>0)toast.success(`Synced ${syncedCount} offline Quick Note${syncedCount===1?'':'s'}`);
 };
 useEffect(()=>{
  if(typeof window==='undefined')return;
  setOnline(navigator.onLine);
  const accountKey=session.id||'anon';
  void listQueuedQuickNotes(accountKey).then(list=>setOfflineQueueCount(list.length));
  const onOnline=()=>{setOnline(true);void syncOfflineQueue();};
  const onOffline=()=>setOnline(false);
  window.addEventListener('online',onOnline);
  window.addEventListener('offline',onOffline);
  return ()=>{window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);};
 },[signed,session.id]);
 useEffect(()=>{if(ready&&signed&&online)void syncOfflineQueue();},[ready,signed,online]);
 const saveQuickNote=async (payload:{id?:string;clientId?:string;text:string;link?:QuickNoteLink;createItems:boolean}):Promise<string|void>=>{
  let newId=payload.id||'';
  if(!signed&&role==='Owner'){
   const nid=payload.id||`qn-${Date.now()}`;
   const nowIso=new Date().toISOString();
   setData(prev=>({...prev,quickNotes:[{id:nid,text:payload.text,writer:activePersonName,link:payload.link,createdAt:nowIso,updatedAt:nowIso},...(prev.quickNotes||[]).filter(x=>x.id!==nid)]}));
   toast.success('Preview: Quick Note saved (sign in to persist)');
   return nid;
  }
  const accountKey=session.id||'anon';
  const clientId=payload.clientId||crypto.randomUUID();
  if(typeof navigator!=='undefined'&&!navigator.onLine){
   await enqueueQuickNote({clientId,accountKey,text:payload.text,link:payload.link,createItems:payload.createItems,createdAt:new Date().toISOString(),status:'queued'});
   const list=await listQueuedQuickNotes(accountKey);
   setOfflineQueueCount(list.length);
   toast.info('Saved on device — waiting to sync');
   return 'queued';
  }
  try{
   let revToUse=revision;
   let r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'quickNoteSave',values:{...payload,clientId},revision:revToUse})});
   let j=await r.json().catch(()=>({})) as {error?:string;state?:State;revision?:number;session?:typeof session;createdId?:string};
   for(let attempt=0;attempt<2&&r.status===409;attempt++){
    const fresh=await fetch('/api/workspace').then(x=>x.json()).catch(()=>null) as {revision?:number}|null;
    if(typeof fresh?.revision!=='number')break;
    revToUse=fresh.revision;
    r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'quickNoteSave',values:{...payload,clientId},revision:revToUse})});
    j=await r.json().catch(()=>({})) as {error?:string;state?:State;revision?:number;session?:typeof session;createdId?:string};
   }
   if(!r.ok)throw Error(j.error||'Unable to save Quick Note');
   if(j.state&&typeof j.revision==='number'){
    setData(normalize(j.state));
    setRevision(j.revision);
    if(j.session)setSession(j.session);
   }
   if(j.createdId)newId=j.createdId;
   toast.success(payload.createItems?'Quick Note saved and items created':'Quick Note saved');
   return newId;
  }catch(e){
   const msg=(e as Error).message||'';
   if(/fetch|network|offline|failed to fetch/i.test(msg)||(typeof navigator!=='undefined'&&!navigator.onLine)){
    await enqueueQuickNote({clientId,accountKey,text:payload.text,link:payload.link,createItems:payload.createItems,createdAt:new Date().toISOString(),status:'queued',lastError:msg});
    const list=await listQueuedQuickNotes(accountKey);
    setOfflineQueueCount(list.length);
    toast.info('Saved on device — waiting to sync');
    return 'queued';
   }
   toast.error(msg||'Unable to save Quick Note');
   return undefined;
  }
 };
 const linkQuickNote=async (noteId:string, link:QuickNoteLink):Promise<void>=>{
  await mutate('quickNoteLink',{id:noteId,link},'Quick Note linked',{skipUndo:true});
 };
 function approvalEvidence(a:State['approvals'][number]){
  const task=s.tasks.find(t=>t.id===a.taskId);
  const linkedDoc=s.documents?.find(d=>d.id===a.documentId);
  return <><small>{a.reviewer} · Due {date(a.due)}{task?` · Blocks ${task.name}`:can('Projects')&&!a.taskId?' · Task link missing':''}{a.decidedAt?` · Recorded ${new Date(a.decidedAt).toLocaleDateString('en-PH')}`:''}</small>
   {a.note&&<p className="approval-evidence">{a.note}</p>}
   {a.documentUrl&&<small><a href={a.documentUrl} target="_blank" rel="noopener noreferrer">Reviewed document v{a.documentVersion}</a>{linkedDoc&&linkedDoc.version!==a.documentVersion&&` · Current document v${linkedDoc.version}`}</small>}</>;
 }
 function approvalCard(a:State['approvals'][number],register=false){
  return <article className="approval-card" key={a.id} id={register?`approval:${a.id}`:undefined} tabIndex={-1}>
   <div className="row"><span className="small-icon"><CheckCheck size={20}/></span><div className="grow"><strong>{a.name} · v{a.version}</strong><small>{name(a.projectId)}</small></div>{badge(a.status)}</div>
   {approvalEvidence(a)}
   {previewInteractive&&can('Approvals')&&<div className="actions">
    {(a.status==='Pending'||!a.taskId)&&<button className="mini-btn" disabled={busy} onClick={()=>open('approvalEdit',a.id)}>Edit</button>}
    {a.status==='Pending'&&<button className="mini-btn" disabled={busy} onClick={()=>open('decision',a.id)}>Record decision</button>}
    <button className="mini-btn" disabled={busy} onClick={()=>open('revision',a.id)}>New version</button>
    <button className="mini-btn" onClick={()=>setTimelineModal({targetType:'approval',targetId:a.id,title:`${a.name} · v${a.version}`})}>Timeline</button>
   </div>}
  </article>;
 }
 function projectList(list:Project[],allowBulk=false){return <div className="table-wrap"><table><thead><tr>{allowBulk&&previewInteractive&&<th style={{width:34}} aria-label="Select"/>}<th>Project / brand</th><th>Status</th><th>Owner</th><th>Timeline</th><th>Progress</th><th>Waiting</th></tr></thead><tbody>{list.map(p=>{const pWait=openWaiting.filter(w=>w.projectId===p.id);const checked=bulkSel.project.includes(p.id);return <tr key={p.id} className={checked?'bulk-checked':''} onClick={e=>{if((e.target as HTMLElement).closest('input,button'))return;setSelected(p.id);setPage('Projects')}} tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'){setSelected(p.id);setPage('Projects')}}}>{allowBulk&&previewInteractive&&<td><input type="checkbox" className="bulk-check" checked={checked} aria-label={`Select ${p.name}`} onChange={()=>toggleBulk('project',p.id)}/></td>}<td><strong>{p.name}</strong><small>{cname(p.companyId)} <span> / </span> {bname(p.brandId)}</small></td><td>{badge(p.status)}</td><td><span className="avatar tiny">{p.owner.split(' ').map(x=>x[0]).slice(0,2).join('')}</span>{p.owner}</td><td>{date(p.start)} – {date(p.due)}</td><td><div className="progress"><i style={{width:`${total(p)?done(p)/total(p)*100:0}%`}}/></div><small>{done(p)} / {total(p)} tasks</small></td><td><HoverPreview disabled={pWait.length===0} content={<div className="hp-body"><div className="hp-head"><strong>Waiting on ({pWait.length})</strong><span className="badge red">{p.name}</span></div>{pWait.slice(0,4).map(w=><div key={w.id} className="hp-note"><strong>{w.name}</strong> · {w.person} ({w.party}) · Due {date(w.due)}</div>)}</div>}><span className="wait-count">{pWait.length}</span></HoverPreview></td></tr>})}</tbody></table>{!list.length&&<div className="empty">No projects yet. Create one to start coordinating delivery.</div>}</div>}
 function waitingCards(items= openWaiting){return <div className="waiting-list">{items.filter(w=>sourceRecord===`waiting:${w.id}`||matches(w)).map(w=>{const isOverdue=!w.resolved&&w.due<today;const ageLabel=formatWaitingAge(w.requested,today);return <article className="waiting-card" key={w.id} id={`waiting:${w.id}`} tabIndex={-1}><div className={'wait-icon '+(isOverdue?'urgent':'')}><Clock3 size={20}/></div><div className="grow"><div className="row"><strong>{w.name}</strong><div className="actions">{!w.resolved&&<span className="origin-pill">{ageLabel}</span>}{badge(w.resolved?'Done':isOverdue?'Overdue':w.party)}</div></div><p><span className="muted">Project:</span> {name(w.projectId)}</p><small>{w.impact}</small><div className="waiting-facts"><span><strong>Owed by:</strong> {w.person} ({w.party})</span><span><strong>Chasing owner:</strong> {w.owner}</span><span><strong>Expected:</strong> {date(w.due)}</span><span><strong>Next chase:</strong> {date(w.followup)}</span><span><strong>Requested:</strong> {date(w.requested)}</span></div>{w.resolved&&<p className="resolution">Resolution: {w.resolution}{w.resolvedAt&&` · Resolved ${new Date(w.resolvedAt).toLocaleDateString('en-PH')}`}</p>}</div>{previewInteractive&&<div className="stack">{!w.resolved&&<button onClick={()=>open('resolve',w.id)}>Resolve</button>}<button className="text-button" onClick={()=>open('waitingEdit',w.id)}>Edit</button>{!w.resolved&&<button className="text-button" onClick={()=>open('followup',w.id)}>Schedule follow-up</button>}<button className="text-button" onClick={()=>setTimelineModal({targetType:'waiting',targetId:w.id,title:w.name})}>Timeline</button></div>}</article>})}{!items.length&&<div className="empty">Nothing waiting here. Keep the next action clear.</div>}</div>}
 function logDeal(o:State['opportunities'][number],contactId=''){open('touchpoint');setForm(f=>({...f,companyId:o.companyId,contactId,opportunityId:o.id,projectId:'',owner:o.owner}))}
 function taskOwner(t:State['tasks'][number]) {return <select className="owner-select" aria-label={`Owner: ${t.name}`} disabled={!previewInteractive||busy} value={t.owner} onChange={e=>mutate('taskEdit',{id:t.id,owner:e.target.value,supplierId:t.supplierId,due:t.due,hat:t.hat})}>{ownerOptions.map(p=><option key={p.value} value={p.value}>{p.label}</option>)}</select>}
 function dueInput(t:State['tasks'][number]){return previewInteractive?<input key={`${t.id}-${t.due}`} className="inline-date" aria-label={`Due date: ${t.name}`} type="date" defaultValue={t.due} disabled={busy} onBlur={e=>{if(e.target.value&&e.target.value!==t.due)mutate('taskEdit',{id:t.id,owner:t.owner,supplierId:t.supplierId,due:e.target.value,hat:t.hat})}}/>:date(t.due)}
 const [pendingDealStage,setPendingDealStage]=useState<{id:string;stage:string}|null>(null);
 const displayedDealStage=(deal:State['opportunities'][number])=>pendingDealStage?.id===deal.id?pendingDealStage.stage:deal.stage==='Lost'?'':deal.stage;
 const canDragDeal=previewInteractive;
 const dealDropRef=useRef<(dealId:string,stage:string)=>void>(()=>{});
 dealDropRef.current=(dealId:string,stage:string)=>{
  if(!canDragDeal||busy)return;
  const o=s.opportunities.find(x=>x.id===dealId);if(!o||o.stage===stage)return;
  if(!signed){
   const prevData=data;
   const now=new Date().toISOString();
   setData(prev=>({...prev,opportunities:prev.opportunities.map(x=>x.id===o.id?{...x,stage,stageHistory:[...(x.stageHistory||[]),{from:o.stage,to:stage,at:now,by:'Preview'}],...(stage==='Lost'?{lostFrom:o.stage,lostAt:now,lostReason:'Interactive preview move'}:{})}:x)}));
   recordUndo(`Move "${o.name}" to ${titleCase(stage)}`,()=>setData(prevData),`Preview: moved ${o.name} to ${titleCase(stage)} (sign in to save)`,'info');
   return;
  }
  if(stage==='Lost'){open('dealLost',o.id);return;}
  setPendingDealStage({id:o.id,stage});
  const reopening=o.stage==='Lost';
  void mutate(reopening?'dealReopen':'dealStage',{id:o.id,stage},`${reopening?'Reopened':'Moved'} ${o.name} ${reopening?'at':'to'} ${titleCase(stage)}`)
   .finally(()=>setPendingDealStage(null));
 };
 function startDealPointer(e:React.PointerEvent<HTMLElement>,o:State['opportunities'][number]){
  if(!canDragDeal||busy||e.button!==0||(e.target as HTMLElement).closest('select,input,textarea,summary,button,a,label,details[open]'))return;
  e.preventDefault();
  dragRef.current={id:o.id,x:e.clientX,y:e.clientY,active:false};
 }
 useEffect(()=>{
  const cancel=()=>{dragRef.current=null;setDragging('');setDropStage('');setDragPoint(null)};
  const onMove=(e:PointerEvent)=>{
   const d=dragRef.current;if(!d)return;
   if(e.buttons===0){cancel();return;}
   if(!d.active){
    if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;
    d.active=true;setDragging(d.id);
   }
   const px=Math.max(8,Math.min(e.clientX+16,window.innerWidth-256));
   const py=Math.max(8,Math.min(e.clientY+16,window.innerHeight-110));
   setDragPoint({x:px,y:py});
   const lane=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-drop-stage]');
   setDropStage(lane?.dataset.dropStage||'');
  };
  const onUp=(e:PointerEvent)=>{
   const d=dragRef.current;if(!d)return;
   const stage=d.active?document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-drop-stage]')?.dataset.dropStage:'';
   cancel();
   if(d.active&&stage)dealDropRef.current(d.id,stage);
  };
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')cancel()};
  window.addEventListener('pointermove',onMove);
  window.addEventListener('pointerup',onUp);
  window.addEventListener('pointercancel',cancel);
  window.addEventListener('blur',cancel);
  window.addEventListener('keydown',onKey);
  return()=>{window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp);window.removeEventListener('pointercancel',cancel);window.removeEventListener('blur',cancel);window.removeEventListener('keydown',onKey)};
 },[]);
 const navStorageKey=`dopamine:nav-order:${session.id||'preview'}`;
 const cardStorageKey=`dopamine:workspace-card:${session.id||'preview'}`;
 const sidebarStorageKey=`dopamine:sidebar-collapsed:${session.id||'preview'}`;
 const navGroupsStorageKey=`dopamine:nav-groups:${session.id||'preview'}`;
 const themeStorageKey=`dopamine:theme-v2:${session.id||'preview'}`;
 const warmthRulesStorageKey=`dopamine:warmth-rules:${session.id||'preview'}`;
 const warmthOverridesStorageKey=`dopamine:warmth-overrides:${session.id||'preview'}`;
 useEffect(()=>{
  try{
   const raw=window.localStorage.getItem(navStorageKey);
   if(!raw){setNavOrder([...defaultNavOrder]);return;}
   const parsed=JSON.parse(raw);
   if(!Array.isArray(parsed)){setNavOrder([...defaultNavOrder]);return;}
   const valid=parsed.filter((x):x is string=>typeof x==='string'&&defaultNavOrder.includes(x));
   const merged=[...new Set([...valid,...defaultNavOrder])];
   setNavOrder(merged);
  }catch{setNavOrder([...defaultNavOrder]);}
 },[navStorageKey]);
 useEffect(()=>{
  try{
   const raw=window.localStorage.getItem(cardStorageKey);
   if(!raw){setWorkspaceCard(defaultWorkspaceCard);return;}
   const parsed=JSON.parse(raw) as Partial<typeof defaultWorkspaceCard>;
   const validShortcuts=Array.isArray(parsed.shortcuts)?parsed.shortcuts.filter((x):x is string=>typeof x==='string'&&defaultNavOrder.includes(x)):defaultWorkspaceCard.shortcuts;
   setWorkspaceCard({title:typeof parsed.title==='string'&&parsed.title.trim()?parsed.title:defaultWorkspaceCard.title,subtitle:typeof parsed.subtitle==='string'&&parsed.subtitle.trim()?parsed.subtitle:defaultWorkspaceCard.subtitle,shortcuts:validShortcuts.length?validShortcuts:defaultWorkspaceCard.shortcuts});
  }catch{setWorkspaceCard(defaultWorkspaceCard);}
 },[cardStorageKey]);
 useEffect(()=>{
  const mobile=window.matchMedia('(max-width: 760px)');
  const sync=()=>{
   if(mobile.matches){setSidebarCollapsed(true);return;}
   try{setSidebarCollapsed(window.localStorage.getItem(sidebarStorageKey)==='1');}catch{setSidebarCollapsed(false);}
  };
  sync();
  mobile.addEventListener('change',sync);
  return()=>mobile.removeEventListener('change',sync);
 },[sidebarStorageKey]);
 const toggleSidebar=()=>{setSidebarCollapsed(prev=>{const next=!prev;if(!window.matchMedia('(max-width: 760px)').matches){try{window.localStorage.setItem(sidebarStorageKey,next?'1':'0');}catch{}}return next;});};
 useEffect(()=>{
  try{const raw=window.localStorage.getItem(navGroupsStorageKey);setCollapsedGroups(raw?JSON.parse(raw):{admin:true});}catch{setCollapsedGroups({admin:true});}
 },[navGroupsStorageKey]);
 const toggleNavGroup=(id:string)=>{setCollapsedGroups(prev=>{const next={...prev,[id]:!prev[id]};try{window.localStorage.setItem(navGroupsStorageKey,JSON.stringify(next));}catch{}return next;});};
 useEffect(()=>{
  const g=navGroups.find(grp=>(grp.items as readonly string[]).includes(page));
  if(g&&collapsedGroups[g.id])setCollapsedGroups(prev=>({...prev,[g.id]:false}));
 },[page]);
 useEffect(()=>{
  try{const raw=window.localStorage.getItem(themeStorageKey);setTheme(raw==='terracotta'?'terracotta':'cubist');}catch{setTheme('cubist');}
 },[themeStorageKey]);
 useEffect(()=>{
  document.documentElement.dataset.theme=theme;
 },[theme]);
 const selectTheme=(next:'terracotta'|'cubist')=>{setTheme(next);try{window.localStorage.setItem(themeStorageKey,next);}catch{}toast.info(next==='cubist'?'Switched to Cubist Prism theme':'Switched to Warm Terracotta theme');};
 useEffect(()=>{
  try{const raw=window.localStorage.getItem(warmthRulesStorageKey);if(raw){const p=JSON.parse(raw) as Partial<WarmthThresholds>;const hotMax=Math.max(1,Number(p.hotMax)||7);const warmMax=Math.max(hotMax+1,Number(p.warmMax)||21);setWarmthThresholds({hotMax,warmMax});}}catch{}
 },[warmthRulesStorageKey]);
 useEffect(()=>{
  try{const raw=window.localStorage.getItem(warmthOverridesStorageKey);setWarmthOverrides(raw?JSON.parse(raw):{});}catch{setWarmthOverrides({});}
 },[warmthOverridesStorageKey]);
 const saveWarmthThresholds=(next:WarmthThresholds)=>{const hotMax=Math.max(1,Math.min(90,Math.round(next.hotMax||7)));const warmMax=Math.max(hotMax+1,Math.min(365,Math.round(next.warmMax||21)));const clean={hotMax,warmMax};setWarmthThresholds(clean);try{window.localStorage.setItem(warmthRulesStorageKey,JSON.stringify(clean));}catch{}};
 const setManualWarmth=(kind:'contact'|'brand',id:string,choice:WarmthLevel|'Auto')=>{const prevOverrides={...warmthOverrides};const key=`${kind}:${id}`;setWarmthOverrides(prev=>{const next={...prev};if(choice==='Auto')delete next[key];else next[key]=choice;try{window.localStorage.setItem(warmthOverridesStorageKey,JSON.stringify(next));}catch{}return next;});setEditingWarmthId('');const prevRec=kind==='contact'?s.contacts.find(c=>c.id===id)?.warmth:s.brands.find(b=>b.id===id)?.warmth;mutate(kind==='contact'?'warmth':'brandWarmth',{id,warmth:choice==='Auto'?'Unrated':choice},undefined,{skipUndo:true});recordUndo(`Set ${kind} warmth to ${choice}`,()=>{setWarmthOverrides(prevOverrides);try{window.localStorage.setItem(warmthOverridesStorageKey,JSON.stringify(prevOverrides));}catch{}mutateRef.current(kind==='contact'?'warmth':'brandWarmth',{id,warmth:prevRec||'Unrated'},undefined,{skipUndo:true});},choice==='Auto'?'Warmth returned to automatic recency':`Warmth set to ${choice}`);};
 const isSampleWorkspace=ready&&(!signed||data.sampleWorkspace===true);
 const studioLastSeenKey=`dopamine:studio-last-seen:${session.id||'preview'}`;
 useEffect(()=>{
  if(ready&&!signed){
   setPreviewPins(normalizeStudioPinSlots(defaultStudioPins(day())));
   setPreviewMeetings(defaultSampleMeetings(day()));
  }
 },[ready,signed]);
 useEffect(()=>{
  try{setStudioLastSeen(window.localStorage.getItem(studioLastSeenKey)||'');}catch{setStudioLastSeen('');}
 },[studioLastSeenKey]);
 useEffect(()=>{
  if(page==='Studio Board'){
   const latestPinAt=studioPins.reduce((max,p)=>p.createdAt>max?p.createdAt:max,'');
   const now=new Date().toISOString();
   const seenAt=latestPinAt>now?latestPinAt:now;
   setStudioLastSeen(seenAt);
   try{window.localStorage.setItem(studioLastSeenKey,seenAt);}catch{}
  }
 },[page,studioLastSeenKey]);

 function saveShared<T extends {id:string}>(collection:'studioPins'|'meetings'|'retrospectives',before:T[],after:T[],setPreview:(items:T[])=>void,message:string){
  if(!canManageShared||busy)return;
  if(!signed){
   setPreview(after);
   recordUndo(message,()=>setPreview(before),message);
   return;
  }
  const prior=new Map(before.map(item=>[item.id,item]));
  const next=new Map(after.map(item=>[item.id,item]));
  const upserts=after.filter(item=>JSON.stringify(item)!==JSON.stringify(prior.get(item.id)));
  const removeIds=before.filter(item=>!next.has(item.id)).map(item=>item.id);
  if(!upserts.length&&!removeIds.length)return;
  const touched=new Set([...upserts.map(item=>item.id),...removeIds]);
  void mutate('sharedWork',{collection,upserts,removeIds},undefined,{skipUndo:true,onSaved:savedRevision=>{
   recordUndo(message,()=>mutateRef.current('sharedWork',{
    collection,upserts:before.filter(item=>touched.has(item.id)),
    removeIds:upserts.filter(item=>!prior.has(item.id)).map(item=>item.id)
   },undefined,{skipUndo:true,expectedRevision:savedRevision}),message);
  }});
 }
 const editPins=(after:StudioPin[],message:string)=>saveShared('studioPins',studioPins,normalizeStudioPinSlots(after),setPreviewPins,message);
 const addStudioPin=(pin:Omit<StudioPin,'id'|'createdAt'>)=>editPins([...studioPins,{...pin,id:crypto.randomUUID(),createdAt:new Date().toISOString()}],'Studio card added');
 const updateStudioPin=(id:string,patch:Partial<Omit<StudioPin,'id'|'createdAt'>>)=>editPins(studioPins.map(pin=>pin.id===id?{...pin,...patch}:pin),'Studio card updated');
 const toggleStudioPinTop=(id:string)=>editPins(studioPins.map(pin=>pin.id===id?{...pin,pinned:!pin.pinned}:pin),'Studio card pin updated');
 const deleteStudioPin=(id:string)=>{
  if(studioPins.find(pin=>pin.id===id)?.pinned){toast.info('Unpin this card first before deleting it');return;}
  editPins(studioPins.filter(pin=>pin.id!==id),'Studio card removed');
 };
 const moveStudioPinToSlot=(id:string,slot:number)=>{
  const pin=studioPins.find(item=>item.id===id);
  if(!pin||pin.pinned||pin.slot===slot)return;
  const occupant=studioPins.find(item=>item.slot===slot);
  if(occupant?.pinned){toast.info('Unpin the card in that slot before moving this one.');return;}
  editPins(studioPins.map(item=>item.id===id?{...item,slot}:item.id===occupant?.id?{...item,slot:pin.slot}:item),'Studio card moved');
 };
 const editMeetings=(after:Meeting[],message:string)=>saveShared('meetings',meetings,after,setPreviewMeetings,message);
 const updateMeeting=(id:string,patch:Partial<Meeting>,message?:string)=>editMeetings(meetings.map(meeting=>meeting.id===id?{...meeting,...patch}:meeting),message||'Meeting updated');
 const deleteMeeting=(id:string)=>editMeetings(meetings.filter(meeting=>meeting.id!==id),'Meeting removed');
 const logMeetingTouchpoint=(m:Meeting)=>{open('touchpoint');setForm(f=>({...f,companyId:m.companyId||s.companies[0]?.id||'',opportunityId:m.opportunityId||'',projectId:m.projectId||'',channel:'Meeting',owner:m.owner||currentPerson,hat:m.hat||'Sales',summary:`Meeting: ${m.title}${m.agenda?` — ${m.agenda}`:''}`,nextAction:'',followup:addDays(m.date||today,2)}));};
 const createTodoFromMeeting=(m:Meeting)=>{const links:RecordLink[]=[];if(m.projectId)links.push({type:'project',id:m.projectId});if(m.companyId)links.push({type:'company',id:m.companyId});if(m.brandId)links.push({type:'brand',id:m.brandId});setError('');setTarget('');setModalLinks(dedupeLinks(links));setForm({projectId:m.projectId||'',name:`Follow up: ${m.title}`,owner:m.owner||currentPerson,hat:m.hat||'General',supplierId:'',due:addDays(m.date||today,2),dependsOn:''});setModal('task');};
 const saveRetrospective=(entry:RetrospectiveEntry)=>saveShared('retrospectives',retroEntries,[...retroEntries.filter(item=>item.id!==entry.id),entry],setPreviewRetros,'Self-review saved');

 // Smart sidebar action & new-item counts (only on actionable or new-post sections)
 const todayMeetingsCount=meetings.filter(m=>m.date===today&&m.status==='Scheduled').length;
 const myTodayMeetingsCount=meetings.filter(m=>m.date===today&&m.status==='Scheduled'&&(!currentPerson||m.owner===currentPerson||m.attendees.some(a=>a.toLowerCase()===currentPerson.toLowerCase()))).length;
 const myDayActionCount=dayActions.filter(row=>row.blocking||row.date&&row.date<=today).length+myTodayMeetingsCount;
 const calTodayCount=todayMeetingsCount+s.tasks.filter(t=>category(s,t.status)!=='done'&&t.due===today).length;
 const newStudioPinsCount=page==='Studio Board'?0:studioPins.filter(p=>!studioLastSeen||p.createdAt>studioLastSeen).length;
 const crmActionCount=s.opportunities.filter(o=>dealMissingNextAction(s,o).needsAttention||computeDealAging(o,today).stale||(o.stage==='Contract Signed'&&!s.projects.some(p=>p.opportunityId===o.id))).length;
 const touchDueCount=s.touchpoints.filter(t=>!t.done&&t.followup<=today).length;
 const projAttentionCount=s.projects.filter(p=>p.status!=='Complete'&&(s.tasks.some(t=>t.projectId===p.id&&category(s,t.status)!=='done'&&t.due<today)||openWaiting.some(w=>w.projectId===p.id&&w.due<today))).length;
 const docsReviewCount=(s.documents||[]).filter(d=>d.status==='For Review').length;
 const sidebarBadges:Record<string,{count:number;title:string;isNew?:boolean}>={
  'My Day':{count:myDayActionCount,title:'Urgent actions and today’s meetings'},
  'Calendar':{count:calTodayCount,title:'Meetings and tasks scheduled for today'},
  'Studio Board':{count:newStudioPinsCount,title:'New pins posted since your last visit',isNew:true},
  'Notifications':{count:unread.length,title:'Unread reminders'},
  'CRM Pipeline':{count:crmActionCount,title:'Deals missing next action, stale ≥14d, or ready for handoff'},
  'Touchpoints':{count:touchDueCount,title:'CRM follow-ups due today or overdue'},
  'Projects':{count:projAttentionCount,title:'Active projects with overdue tasks or overdue blockers'},
  'Waiting on':{count:openWaiting.length,title:'Open dependencies waiting on others'},
  'Approvals':{count:pending.length,title:'Pending approval decisions'},
  'Documents':{count:docsReviewCount,title:'Documents waiting for review'}
 };

 useEffect(()=>{
  const onKey=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='b'&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)){e.preventDefault();toggleSidebar();}};
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[sidebarStorageKey]);
 useEffect(()=>{
  if(!workspaceMenu)return;
  const onPointerDown=(e:PointerEvent)=>{if(workspaceMenuRef.current&&!workspaceMenuRef.current.contains(e.target as Node)){setWorkspaceMenu(false);setEditingWorkspaceCard(false);}};
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){setWorkspaceMenu(false);setEditingWorkspaceCard(false);}};
  window.addEventListener('pointerdown',onPointerDown);
  window.addEventListener('keydown',onKey);
  return()=>{window.removeEventListener('pointerdown',onPointerDown);window.removeEventListener('keydown',onKey);};
 },[workspaceMenu]);
 const saveWorkspaceCard=(next:typeof defaultWorkspaceCard)=>{setWorkspaceCard(next);try{window.localStorage.setItem(cardStorageKey,JSON.stringify(next));}catch{}};
 const saveNavOrderRef=useRef<(next:string[])=>void>(()=>{});
 saveNavOrderRef.current=(next:string[])=>{
  setNavOrder(next);
  try{window.localStorage.setItem(navStorageKey,JSON.stringify(next));}catch{}
 };
 const navOrderRef=useRef(navOrder);navOrderRef.current=navOrder;
 const recordUndoRef=useRef(recordUndo);recordUndoRef.current=recordUndo;
 useEffect(()=>{
  const clearNavDrag=()=>{navDragRef.current=null;navDropRef.current=null;setDraggingNav('');setNavDropTarget(null)};
  const onMove=(e:PointerEvent)=>{
   const d=navDragRef.current;if(!d)return;
   if(e.buttons===0){clearNavDrag();return;}
   if(!d.active){
    if(Math.abs(e.clientY-d.y)<5)return;
    d.active=true;suppressNavClickRef.current=true;setDraggingNav(d.label);
   }
   const el=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-nav-item]');
   const targetLabel=el?.dataset.navItem||'';
   if(!targetLabel||targetLabel===d.label){navDropRef.current=null;setNavDropTarget(null);return;}
   const rect=el!.getBoundingClientRect();
   const position:'before'|'after'=e.clientY<rect.top+rect.height/2?'before':'after';
   const nextTarget={label:targetLabel,position};
   navDropRef.current=nextTarget;setNavDropTarget(nextTarget);
  };
  const onUp=()=>{
   const d=navDragRef.current;if(!d)return;
   const target=navDropRef.current;
   const wasActive=d.active;
   clearNavDrag();
   if(wasActive){
    if(target&&target.label!==d.label){
     const prevOrder=[...navOrderRef.current];
     const cur=[...prevOrder];
     const fromIdx=cur.indexOf(d.label);
     if(fromIdx!==-1){
      cur.splice(fromIdx,1);
      let toIdx=cur.indexOf(target.label);
      if(toIdx!==-1){
       if(target.position==='after')toIdx+=1;
       cur.splice(toIdx,0,d.label);
       saveNavOrderRef.current(cur);
       recordUndoRef.current('Reorder sidebar',()=>saveNavOrderRef.current(prevOrder),'Sidebar order updated','info');
      }
     }
    }
    window.setTimeout(()=>{suppressNavClickRef.current=false;},120);
   }
  };
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')clearNavDrag()};
  window.addEventListener('pointermove',onMove);
  window.addEventListener('pointerup',onUp);
  window.addEventListener('pointercancel',clearNavDrag);
  window.addEventListener('blur',clearNavDrag);
  window.addEventListener('keydown',onKey);
  return()=>{window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp);window.removeEventListener('pointercancel',clearNavDrag);window.removeEventListener('blur',clearNavDrag);window.removeEventListener('keydown',onKey)};
 },[]);
 const isCustomNavOrder=navOrder.some((label,i)=>label!==defaultNavOrder[i]);
 const orderedNav=navOrder.map(label=>nav.find(([l])=>l===label)).filter((x):x is (typeof nav)[number]=>x!==undefined&&can(x[0]));
 function quickSetDealFollowup(o:State['opportunities'][number],nextDate:string){
  if(!canDragDeal||busy||!nextDate)return;
  if(!signed){applyPreviewMutation('dealEdit',{id:o.id,name:o.name,brandId:o.brandId||'',supplierId:o.supplierId||'',referredBy:o.referredBy||'',siteCount:o.siteCount||0,mrc:o.mrc||0,otc:o.otc||0,owner:o.owner,hat:o.hat||'Sales',value:o.value,nextAction:o.nextAction||'Follow up',nextActionDate:nextDate,retargetDate:o.retargetDate||''});return;}
  mutate('dealEdit',{id:o.id,name:o.name,brandId:o.brandId||'',supplierId:o.supplierId||'',referredBy:o.referredBy||'',siteCount:o.siteCount||0,mrc:o.mrc||0,otc:o.otc||0,owner:o.owner,hat:o.hat||'Sales',...(session.financials?{value:o.value}:{}),nextAction:o.nextAction||'Follow up',nextActionDate:nextDate,retargetDate:o.retargetDate||''},`Follow-up set for ${date(nextDate)}`);
 }
 function quickHandoffDeal(deal:State['opportunities'][number]){
  const existing=existingDelivery(s,deal);
  if(existing){go('Projects');setSelected(existing.id);return;}
  if(!previewInteractive||busy||!can('Projects')||deal.stage!=='Contract Signed')return;
  const templates=deliveryTemplates(s);
  const isConnectivity=deal.supplierId&&!/happy\s*wifi|wi-fi ad/i.test(deal.name);
  const template=isConnectivity?templates.find(item=>/internet|connectivity/i.test(item.name)):templates[0];
  open('startDelivery',deal.id);
  setForm({leadId:'',templateId:template?.id||templates[0].id});
 }
 function openQuickLog(tab:'touchpoint'|'followup'|'todo'='touchpoint'){
  clearTransientErrors();
  setQuickLogTab(tab);
  const firstOpp=s.opportunities.find(o=>o.stage!=='Lost');
  setQuickLogForm({companyId:company||s.companies[0]?.id||'',opportunityId:firstOpp?.id||'',projectId:selected||'',channel:touchpointChannelList[0]||'Email',owner:currentPerson||session.person||s.people[0]?.name||'',summary:'',nextAction:'',date:addDays(today,3),todoName:'',hat:'Sales'});
  setQuickLogOpen(true);
 }
 function dealCard(o:State['opportunities'][number]){const gap=dealMissingNextAction(s,o);const linkedCount=s.projects.filter(p=>p.opportunityId===o.id).length;const age=computeDealAging(o,today);const dealTouches=s.touchpoints.filter(t=>t.opportunityId===o.id);const latestTouch=dealTouches[dealTouches.length-1];const effVal=effectiveDealValue(o);const supLabel=supNameById(o.supplierId);const hoverBody=<div className="hp-body"><div className="hp-head"><strong>{o.name}</strong><span className={'badge '+tone(o.stage)}>{titleCase(o.stage)}</span></div><div className="hp-sub">{cname(o.companyId)} · {bname(o.brandId)}</div><div className="hp-grid"><div><span>Owner</span><strong>{o.owner}</strong></div>{session.financials&&<div><span>Value</span><strong>{effVal>0?money(effVal):'TBD'}</strong></div>}<div><span>In stage</span><strong>{age.stageLabel}</strong></div><div><span>Overall</span><strong>{age.totalLabel}</strong></div>{o.siteCount?<div><span>Sites / Seats</span><strong>{o.siteCount}</strong></div>:null}{supLabel?<div><span>Supplier</span><strong>{supLabel}</strong></div>:null}</div><div className="hp-note"><strong>Next action:</strong> {o.nextAction||'Not set'}{o.nextActionDate?` (Due ${date(o.nextActionDate)})`:''}</div>{latestTouch&&<div className="hp-note"><strong>Last touch ({latestTouch.channel}):</strong> {latestTouch.summary}</div>}{linkedCount>0&&<div className="hp-note">{linkedCount} handed-off project{linkedCount===1?'':'s'}</div>}<div className="hp-hint">Click card to open details · Drag to move stage</div></div>;return <HoverPreview key={o.id} content={hoverBody} disabled={Boolean(dragging)}><article className={'deal-card clickable-card'+(dragging===o.id?' dragging':'')} draggable={false} onDragStart={e=>e.preventDefault()} onPointerDown={e=>startDealPointer(e,o)} onClick={e=>{if(dragging||(e.target as HTMLElement).closest('details,summary,button,select,input,textarea,a,label'))return;setSelectedDeal(o.id);}}><div className="compact-card-head">{previewInteractive&&<input type="checkbox" className="bulk-check" checked={bulkSel.opportunity.includes(o.id)} aria-label={`Select ${o.name}`} onClick={e=>e.stopPropagation()} onChange={()=>toggleBulk('opportunity',o.id)}/>}<button type="button" className="deal-title-btn" onClick={()=>setSelectedDeal(o.id)}>{o.name}</button>{canDragDeal&&<span className="drag-handle" aria-hidden="true"><GripVertical size={15}/></span>}</div><small className="card-company">{cname(o.companyId)}{o.brandId?` · ${bname(o.brandId)}`:''}</small><div className="deal-meta-line"><span>{age.stageLabel}</span><span>·</span><span>{age.totalLabel}</span>{o.siteCount?<><span>·</span><span>{o.siteCount} {o.siteCount===1?'site':'sites'}</span></>:null}{supLabel?<><span>·</span><span>{supLabel}</span></>:null}{o.referredBy?<><span>·</span><span>Ref: {o.referredBy}</span></>:null}</div>{gap.needsAttention&&<div className="deal-missing-note">{gap.missingAction?'No next action set':'No follow-up set'}</div>}{(()=>{const st=computeDealStaleness(s,o,today);return st.level!=='fresh'?<div className={st.level==='stale'?'deal-stale-pill is-stale':'deal-stale-pill'}>{st.level==='stale'?'Stale':'Quiet'} · {st.daysSince}d since contact</div>:null;})()}{linkedCount>0&&<div style={{margin:'0.2rem 0'}}><span className="origin-pill">{linkedCount} project{linkedCount===1?'':'s'}</span></div>}<div className="compact-card-foot"><span>{o.owner}</span>{session.financials&&(effVal>0?<strong>{money(effVal)}</strong>:<strong className="deal-value-tbd">TBD</strong>)}</div><div className="deal-card-actions-bar"><button type="button" className="mini-btn" onClick={e=>{e.stopPropagation();openAccountThread(o.companyId);}} title="Open account thread">Thread &rarr;</button><details className="deal-quick-menu"><summary>Quick</summary><div className="deal-quick-body"><p>{o.nextAction||'No next action set'}{o.nextActionDate?` · Due ${date(o.nextActionDate)}`:''}</p>{canDragDeal&&o.stage!=='Lost'&&<div className="deal-quick-followups"><span>Set follow-up</span><div className="deal-quick-followup-row"><button type="button" className="mini-btn" disabled={busy} onClick={()=>quickSetDealFollowup(o,addDays(today,3))}>+3d</button><button type="button" className="mini-btn" disabled={busy} onClick={()=>quickSetDealFollowup(o,addDays(today,7))}>Next week</button><input type="date" aria-label={`Follow-up date: ${o.name}`} disabled={busy} value={o.nextActionDate||''} onChange={e=>{if(e.target.value)quickSetDealFollowup(o,e.target.value)}}/></div></div>}{o.stage==='Lost'&&<p>Lost from {titleCase(o.lostFrom||'Earlier release')} · {o.lostReason||'Reason not recorded'}{o.retargetDate&&` · Retarget ${date(o.retargetDate)}`}</p>}<label>{o.stage==='Lost'?'Reopen At':'Move stage'}<select aria-label={`Stage: ${o.name}`} disabled={!canDragDeal||busy} value={displayedDealStage(o)} onChange={e=>dealDropRef.current(o.id,e.target.value)}>{o.stage==='Lost'&&<option value="" disabled>Choose a stage…</option>}{dealStages.map(x=><option key={x} value={x}>{titleCase(x)}</option>)}</select></label>{o.stage==='Lost'&&previewInteractive&&<button type="button" onClick={()=>open('dealReopen',o.id)}>Reopen Deal</button>}{o.stage!=='Lost'&&<button disabled={!canDragDeal||busy} className="danger-button" onClick={()=>signed?open('dealLost',o.id):dealDropRef.current(o.id,'Lost')}>Mark Lost</button>}{o.stage==='Contract Signed'&&can('Projects')&&<><button type="button" className="primary" disabled={!previewInteractive||busy} onClick={()=>quickHandoffDeal(o)}>{linkedCount?'Open delivery project':'Start Delivery'}</button><button type="button" onClick={()=>setHandoffDealId(o.id)}>{linkedCount?'Add Brand Project':'Customize Handoff…'}</button></>}{can('Touchpoints')&&<button type="button" disabled={!previewInteractive} onClick={()=>logDeal(o)}>Log Touchpoint</button>}</div></details></div></article></HoverPreview>}
 async function unlockNote(n:Note,passcode:string):Promise<string|null>{
  if(!signed){
   const rec=previewLockedRef.current[n.id];
   if(!rec||rec.passcode!==passcode)return 'Incorrect passcode';
   setUnlockedNotes(prev=>({...prev,[n.id]:{text:rec.text,edits:rec.edits,passcode}}));
   toast.info('Preview: note unlocked');
   return null;
  }
  try{
   const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'noteUnlock',values:{id:n.id,passcode},revision})});
   const j=await r.json().catch(()=>({})) as {error?:string;unlocked?:boolean;text?:string;edits?:Note['edits']};
   if(!r.ok||!j.unlocked)return j.error||'Incorrect passcode';
   setUnlockedNotes(prev=>({...prev,[n.id]:{text:j.text||'',edits:j.edits||[],passcode}}));
   toast.success('Note unlocked for this session');
   return null;
  }catch{return 'Could not verify passcode';}
 }
 function lockNote(noteId:string){setUnlockedNotes(prev=>{const copy={...prev};delete copy[noteId];return copy;});toast.info('Note locked');}
 const notesPanelHandlers={
  editable:previewInteractive,
  busy,
  matchesTask:matches,
  unlockedNotes,
  onUnlockNote:unlockNote,
  onLockNote:lockNote,
  onAddNote:openNoteModal,
  onEditNote:openNoteEditModal,
  onTogglePin:(n:Note)=>mutate('notePin',{id:n.id,pinned:!n.pinned}),
  onCreateTaskFromNote:openNoteToTaskModal,
  onAddTask:openLinkedTaskModal,
  onEditTask:(t:Task)=>open('taskEdit',t.id),
  onTaskStatus:(taskId:string,status:string)=>mutate('taskStatus',{id:taskId,status}),
  onTaskOwner:(t:Task,owner:string)=>mutate('taskEdit',{id:t.id,owner,supplierId:t.supplierId,due:t.due,hat:t.hat}),
  onTaskDue:(t:Task,due:string)=>mutate('taskEdit',{id:t.id,owner:t.owner,supplierId:t.supplierId,due,hat:t.hat})
 };
 const contactOwnerOptions=[{value:'',label:'Unassigned'},...ownerOptions,...(form.owner&&!ownerOptions.some(o=>o.value===form.owner)?[{value:form.owner,label:form.owner}]:[])];
 const onCreateCompany=canCreateDirectory?(name:string)=>quickCreate('company',{name},'company'):undefined;
 const onCreateBrand=canCreateDirectory&&form.companyId?(name:string)=>quickCreate('brand',{companyId:form.companyId,name},'brand'):undefined;
 const onCreateSupplier=canCreateSupplier?(name:string)=>quickCreate('supplier',{name},'supplier'):undefined;
 const onCreateContact=canCreateContact?(name:string)=>quickCreate('contact',{companyId:form.companyId,name,owner:session.person||''},'contact'):undefined;
 const onCreateContactType=canManageShared?(name:string)=>quickCreate('contactTypeSave',{name},'contact type'):undefined;
 const onCreateWorkRole=canManageShared?(value:string)=>quickCreate('listItemSave',{list:'workRoles',value},'work role'):undefined;
 const onCreateDocType=canManageShared?(value:string)=>quickCreate('listItemSave',{list:'docTypes',value},'document type'):undefined;
 const onCreateChannel=canManageShared?(value:string)=>quickCreate('listItemSave',{list:'touchpointChannels',value},'channel'):undefined;
 const workRoleOpts=workRoles.map(h=>({value:h,label:h}));
 const docTypeOpts=docTypeList.map(t=>({value:t,label:t}));
 const channelOpts=touchpointChannelList.map(x=>({value:x,label:x}));
 const companyOpts=s.companies.map(c=>({value:c.id,label:c.name}));
 const scopedBrandOpts=s.brands.filter(b=>b.companyId===form.companyId).map(b=>({value:b.id,label:b.name}));
 const supplierOpts=s.suppliers.map(x=>({value:x.id,label:x.name}));
 const fields:Record<string,{name:string;label:string;type?:string;options?:{value:string;label:string}[];optional?:boolean;searchable?:boolean;emptyLabel?:string;createLabel?:string;onCreate?:(name:string)=>Promise<string|void>}[]>={
 meeting:[{name:'title',label:'Meeting title'},{name:'date',label:'Date',type:'date'},{name:'startTime',label:'Start time',type:'time'},{name:'endTime',label:'End time',type:'time'},{name:'owner',label:'Host / Owner',options:ownerOptions},{name:'hat',label:"Host’s work role",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'attendees',label:'Attendees (comma separated)',optional:true},{name:'locationOrLink',label:'Location or meeting link (https://…)',optional:true},{name:'companyId',label:'Company',optional:true,searchable:true,emptyLabel:'Not linked',createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Not linked',createLabel:'brand',onCreate:onCreateBrand,options:s.brands.filter(b=>!form.companyId||b.companyId===form.companyId).map(b=>({value:b.id,label:b.name}))},{name:'opportunityId',label:'Deal / Opportunity',optional:true,options:[{value:'',label:'Not linked'},...s.opportunities.filter(o=>!form.companyId||o.companyId===form.companyId).map(o=>({value:o.id,label:o.name}))]},{name:'projectId',label:'Project',optional:true,options:[{value:'',label:'Not linked'},...s.projects.filter(p=>!form.companyId||p.companyId===form.companyId).map(p=>({value:p.id,label:p.name}))]},{name:'agenda',label:'Agenda / Notes',type:'textarea',optional:true}],
 meetingEdit:[{name:'title',label:'Meeting title'},{name:'date',label:'Date',type:'date'},{name:'startTime',label:'Start time',type:'time'},{name:'endTime',label:'End time',type:'time'},{name:'status',label:'Status',options:['Scheduled','Completed','Canceled'].map(x=>({value:x,label:x}))},{name:'owner',label:'Host / Owner',options:ownerOptions},{name:'hat',label:"Host’s work role",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'attendees',label:'Attendees (comma separated)',optional:true},{name:'locationOrLink',label:'Location or meeting link (https://…)',optional:true},{name:'companyId',label:'Company',optional:true,searchable:true,emptyLabel:'Not linked',createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Not linked',createLabel:'brand',onCreate:onCreateBrand,options:s.brands.filter(b=>!form.companyId||b.companyId===form.companyId).map(b=>({value:b.id,label:b.name}))},{name:'opportunityId',label:'Deal / Opportunity',optional:true,options:[{value:'',label:'Not linked'},...s.opportunities.filter(o=>!form.companyId||o.companyId===form.companyId).map(o=>({value:o.id,label:o.name}))]},{name:'projectId',label:'Project',optional:true,options:[{value:'',label:'Not linked'},...s.projects.filter(p=>!form.companyId||p.companyId===form.companyId).map(p=>({value:p.id,label:p.name}))]},{name:'agenda',label:'Agenda / Notes',type:'textarea',optional:true}],
 contactTypeSave:[{name:'name',label:'Contact type name'}],
 listItemSave:[{name:'value',label:'Option label'}],
 templateSave:[{name:'name',label:'Template name'},{name:'initialStatus',label:'Starting project status',options:projectStatusList.filter(st=>st!=='Complete').map(st=>({value:st,label:st}))},{name:'steps',label:'Task sequence — one task per line',type:'textarea'}],
 confidentialNote:[{name:'projectId',label:'Project',options:s.projects.map(p=>({value:p.id,label:p.name}))},{name:'text',label:'Confidential note — owner only',type:'textarea'}],
 confidentialNoteEdit:[{name:'text',label:'Confidential note — owner only',type:'textarea'}],
 note:[{name:'title',label:'Note heading',optional:true},{name:'text',label:'Note details',type:'textarea'}],
 noteEdit:[{name:'title',label:'Note heading',optional:true},{name:'text',label:'Note details',type:'textarea'}],
 noteToTask:[{name:'name',label:'To-do / task name'},{name:'owner',label:'Owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'due',label:'Due date',type:'date'},{name:'projectId',label:'Primary project',optional:true,options:[{value:'',label:'No project (linked records only)'},...s.projects.map(p=>({value:p.id,label:p.name}))]},{name:'supplierId',label:'Assigned supplier',optional:true,options:[{value:'',label:'Internal'},...s.suppliers.map(x=>({value:x.id,label:x.name}))]},{name:'dependsOn',label:'Depends on',optional:true,options:[{value:'',label:'No dependency'},...s.tasks.filter(t=>form.projectId&&t.projectId===form.projectId).map(t=>({value:t.id,label:t.name}))]}],
 member:[{name:'personId',label:'Team member',options:s.people.filter(p=>p.email).map(p=>({value:p.id,label:`${p.name} · ${p.email}`}))}],
 startDelivery:[{name:'leadId',label:'Delivery lead',options:s.people.map(p=>({value:p.id,label:p.name}))},{name:'templateId',label:'Kickoff checklist',options:deliveryTemplates(s).map(t=>({value:t.id,label:t.name}))}],
 dealLost:[{name:'reason',label:'Why was this opportunity lost?',type:'textarea'},{name:'retargetDate',label:'Retargeting date',type:'date',optional:true}],
 dealEdit:[{name:'deliveryScope',label:'Delivery scope',type:'textarea',optional:true},{name:'deliveryStart',label:'Delivery start',type:'date',optional:true},{name:'deliveryDue',label:'Delivery due',type:'date',optional:true},{name:'name',label:'Opportunity name'},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Multiple brands / company-wide',createLabel:'brand',onCreate:onCreateBrand,options:scopedBrandOpts},{name:'supplierId',label:'Supplier / vendor',optional:true,searchable:true,emptyLabel:'Direct / no supplier',createLabel:'supplier',onCreate:onCreateSupplier,options:supplierOpts},{name:'referredBy',label:'Referred by / introducer',optional:true},{name:'owner',label:'Account owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'siteCount',label:'Sites / seats',type:'number',optional:true},{name:'mrc',label:'Monthly recurring (MRC, PHP)',type:'number',optional:true},{name:'otc',label:'One-time charge (OTC, PHP)',type:'number',optional:true},{name:'value',label:'Total deal value (PHP, or 0 for TBD)',type:'number',optional:true},{name:'nextAction',label:'Next action',optional:true},{name:'nextActionDate',label:'Next action follow-up date',type:'date',optional:true},{name:'retargetDate',label:'Retargeting date (lost deals)',type:'date',optional:true}],
 dealReopen:[{name:'stage',label:'Reopen at stage',options:dealStages.map(x=>({value:x,label:titleCase(x)}))},{name:'nextAction',label:'Next action',optional:true},{name:'nextActionDate',label:'Next action follow-up date',type:'date',optional:true}],
 person:[{name:'name',label:'Full name'},{name:'email',label:'Email',type:'email',optional:true},{name:'hats',label:'Work roles (comma separated)',optional:true}],
 personEdit:[{name:'name',label:'Full name'},{name:'email',label:'Email',type:'email',optional:true},{name:'hats',label:'Work roles (comma separated)',optional:true}],
 projectEdit:[{name:'name',label:'Project name'},{name:'engagement',label:'Engagement / contract name',optional:Boolean(project?.deliveryHandoff)},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Company-wide',createLabel:'brand',onCreate:onCreateBrand,options:scopedBrandOpts},{name:'owner',label:'Project owner — person responsible',options:project?.deliveryHandoff?ownerOptions.filter(o=>o.value===project.owner):ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'start',label:'Start date',type:'date',optional:Boolean(project?.deliveryHandoff)},{name:'due',label:'Completion date',type:'date',optional:Boolean(project?.deliveryHandoff)},{name:'budget',label:'Client price (PHP)',type:'number'},{name:'cost',label:'Planned supplier cost (PHP)',type:'number'}],
 statusSave:[{name:'name',label:'Status label'},{name:'category',label:'Completion meaning',options:[{value:'todo',label:'Not started'},{value:'active',label:'In progress / waiting'},{value:'done',label:'Completed'}]}],
 contact:[{name:'companyId',label:'Company',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Company-wide',createLabel:'brand',onCreate:onCreateBrand,options:scopedBrandOpts},{name:'name',label:'Contact name'},{name:'typeId',label:'Contact type',optional:true,searchable:true,emptyLabel:'Unspecified',createLabel:'contact type',onCreate:onCreateContactType,options:(s.contactTypes||[]).map(t=>({value:t.id,label:t.name}))},{name:'title',label:'Job title',optional:true},{name:'email',label:'Email',type:'email',optional:true},{name:'phone',label:'Phone / Viber',optional:true},{name:'owner',label:'Relationship owner',optional:true,options:contactOwnerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole}],
 contactEdit:[{name:'companyId',label:'Company',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Company-wide',createLabel:'brand',onCreate:onCreateBrand,options:scopedBrandOpts},{name:'name',label:'Contact name'},{name:'typeId',label:'Contact type',optional:true,searchable:true,emptyLabel:'Unspecified',createLabel:'contact type',onCreate:onCreateContactType,options:(s.contactTypes||[]).map(t=>({value:t.id,label:t.name}))},{name:'title',label:'Job title',optional:true},{name:'email',label:'Email',type:'email',optional:true},{name:'phone',label:'Phone / Viber',optional:true},{name:'owner',label:'Relationship owner',optional:true,options:contactOwnerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole}],
 touchpoint:[{name:'companyId',label:'Company',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'contactId',label:'Contact',optional:true,searchable:true,emptyLabel:'No specific contact',createLabel:'contact',onCreate:onCreateContact,options:s.contacts.filter(c=>c.companyId===form.companyId).map(c=>({value:c.id,label:c.name}))},{name:'opportunityId',label:'Opportunity',optional:true,options:[{value:'',label:'Not linked'},...s.opportunities.filter(o=>o.companyId===form.companyId).map(o=>({value:o.id,label:o.name}))]},{name:'projectId',label:'Project',optional:true,options:[{value:'',label:'Not linked'},...s.projects.filter(p=>p.companyId===form.companyId).map(p=>({value:p.id,label:p.name}))]},{name:'channel',label:'Channel',searchable:true,createLabel:'channel',onCreate:onCreateChannel,options:channelOpts},{name:'owner',label:'Follow-up owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'summary',label:'What happened?',type:'textarea'},{name:'nextAction',label:'Next action'},{name:'followup',label:'Follow-up date',type:'date'},{name:'recurrence',label:'Repeat',optional:true,options:[{value:'',label:'Does not repeat'},{value:'daily',label:'Daily'},{value:'weekly',label:'Weekly'},{value:'monthly',label:'Monthly'}]}],
 touchpointEdit:[{name:'companyId',label:'Company',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'contactId',label:'Contact',optional:true,searchable:true,emptyLabel:'No specific contact',createLabel:'contact',onCreate:onCreateContact,options:s.contacts.filter(c=>c.companyId===form.companyId).map(c=>({value:c.id,label:c.name}))},{name:'opportunityId',label:'Opportunity',optional:true,options:[{value:'',label:'Not linked'},...s.opportunities.filter(o=>o.companyId===form.companyId).map(o=>({value:o.id,label:o.name}))]},{name:'projectId',label:'Project',optional:true,options:[{value:'',label:'Not linked'},...s.projects.filter(p=>p.companyId===form.companyId).map(p=>({value:p.id,label:p.name}))]},{name:'channel',label:'Channel',searchable:true,createLabel:'channel',onCreate:onCreateChannel,options:channelOpts},{name:'owner',label:'Follow-up owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'summary',label:'What happened?',type:'textarea'},{name:'nextAction',label:'Next action'},{name:'followup',label:'Follow-up date',type:'date'},{name:'recurrence',label:'Repeat',optional:true,options:[{value:'',label:'Does not repeat'},{value:'daily',label:'Daily'},{value:'weekly',label:'Weekly'},{value:'monthly',label:'Monthly'}]}],
 touchReschedule:[{name:'followup',label:'Follow-up date',type:'date'}],
 opportunity:[{name:'deliveryScope',label:'Delivery scope',type:'textarea',optional:true},{name:'deliveryStart',label:'Delivery start',type:'date',optional:true},{name:'deliveryDue',label:'Delivery due',type:'date',optional:true},{name:'companyId',label:'Client account',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Multiple brands / company-wide',createLabel:'brand',onCreate:onCreateBrand,options:scopedBrandOpts},{name:'supplierId',label:'Supplier / vendor',optional:true,searchable:true,emptyLabel:'Direct / no supplier',createLabel:'supplier',onCreate:onCreateSupplier,options:supplierOpts},{name:'referredBy',label:'Referred by / introducer',optional:true},{name:'name',label:'Opportunity name'},{name:'owner',label:'Account owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'siteCount',label:'Sites / seats',type:'number',optional:true},{name:'mrc',label:'Monthly recurring (MRC, PHP)',type:'number',optional:true},{name:'otc',label:'One-time charge (OTC, PHP)',type:'number',optional:true},{name:'value',label:'Total deal value (PHP, or 0 for TBD)',type:'number',optional:true},{name:'nextAction',label:'Next action',optional:true},{name:'nextActionDate',label:'Next action follow-up date',type:'date',optional:true}],
 company:[{name:'name',label:'Company name'},{name:'contact',label:'Main contact',optional:true}],
 companyEdit:[{name:'name',label:'Company name'},{name:'contact',label:'Main contact',optional:true}],
 brand:[{name:'companyId',label:'Client account',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'name',label:'Brand name'}],
 brandEdit:[{name:'name',label:'Brand name'}],
 supplier:[{name:'name',label:'Supplier name'},{name:'service',label:'Service / specialty',optional:true},{name:'contact',label:'Contact person',optional:true}],
 supplierEdit:[{name:'name',label:'Supplier name'},{name:'service',label:'Service / specialty',optional:true},{name:'contact',label:'Contact person',optional:true}],
 project:[{name:'name',label:'Project name'},{name:'companyId',label:'Client account',searchable:true,createLabel:'company',onCreate:onCreateCompany,options:companyOpts},{name:'brandId',label:'Brand',optional:true,searchable:true,emptyLabel:'Company-wide',createLabel:'brand',onCreate:onCreateBrand,options:scopedBrandOpts},{name:'engagement',label:'Engagement / contract name'},{name:'type',label:'Project template',options:(s.projectTemplates||[]).filter(t=>!t.archived).map(t=>({value:t.id,label:t.name}))},{name:'owner',label:'Project owner — person responsible',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'start',label:'Start date',type:'date'},{name:'due',label:'Target completion',type:'date'},{name:'budget',label:'Client price (PHP)',type:'number'},{name:'cost',label:'Planned supplier cost (PHP)',type:'number'}],
 taskEdit:[{name:'name',label:'Task / deliverable'},{name:'owner',label:'Owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'supplierId',label:'Supplier',optional:true,options:[{value:'',label:'Internal'},...s.suppliers.map(x=>({value:x.id,label:x.name}))]},{name:'due',label:'Due date',type:'date',optional:!s.tasks.find(t=>t.id===target)?.due},{name:'recurrence',label:'Repeat',optional:true,options:[{value:'',label:'Does not repeat'},{value:'daily',label:'Daily'},{value:'weekly',label:'Weekly'},{value:'monthly',label:'Monthly'}]},{name:'dependsOn',label:'Depends on',optional:true,options:[{value:'',label:'No dependency'},...s.tasks.filter(t=>form.projectId&&t.projectId===form.projectId&&t.id!==target).map(t=>({value:t.id,label:t.name}))]}],
 task:[{name:'projectId',label:'Project',optional:true,options:[{value:'',label:'No project — standalone My Day to-do'},...s.projects.map(p=>({value:p.id,label:p.name}))]},{name:'name',label:'Task / deliverable'},{name:'owner',label:'Owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'supplierId',label:'Assigned supplier',optional:true,options:[{value:'',label:'Internal'},...s.suppliers.map(x=>({value:x.id,label:x.name}))]},{name:'due',label:'Due date',type:'date'},{name:'recurrence',label:'Repeat',optional:true,options:[{value:'',label:'Does not repeat'},{value:'daily',label:'Daily'},{value:'weekly',label:'Weekly'},{value:'monthly',label:'Monthly'}]},{name:'dependsOn',label:'Depends on',optional:true,options:[{value:'',label:'No dependency'},...s.tasks.filter(t=>form.projectId&&t.projectId===form.projectId).map(t=>({value:t.id,label:t.name}))]}],
 waiting:[{name:'projectId',label:'Project',options:s.projects.map(p=>({value:p.id,label:p.name}))},{name:'name',label:'What are we waiting for?'},{name:'party',label:'Waiting on',options:['Client','Supplier','Internal'].map(x=>({value:x,label:x}))},{name:'person',label:'Named person / organization'},{name:'owner',label:'Follow-up owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'due',label:'Needed by',type:'date'},{name:'followup',label:'Next follow-up',type:'date'},{name:'taskId',label:'Blocked task',optional:true,options:[{value:'',label:'Project-level dependency'},...s.tasks.filter(t=>t.projectId===form.projectId).map(t=>({value:t.id,label:t.name}))]},{name:'impact',label:'What does this hold up?',type:'textarea'}],
 waitingEdit:[{name:'name',label:'What are we waiting for?'},{name:'party',label:'Waiting on',options:['Client','Supplier','Internal'].map(x=>({value:x,label:x}))},{name:'person',label:'Named person / organization'},{name:'owner',label:'Follow-up owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'due',label:'Needed by',type:'date'},{name:'followup',label:'Next follow-up',type:'date'},{name:'taskId',label:'Blocked task',optional:true,options:[{value:'',label:'Project-level dependency'},...s.tasks.filter(t=>t.projectId===form.projectId).map(t=>({value:t.id,label:t.name}))]},{name:'impact',label:'What does this hold up?',type:'textarea'},...(s.waiting.find(w=>w.id===target)?.resolved?[{name:'resolution',label:'Resolution details',type:'textarea',optional:true}]:[])],
 approval:[{name:'projectId',label:'Project',options:s.projects.map(p=>({value:p.id,label:p.name}))},{name:'taskId',label:'Task this approval blocks',options:s.tasks.filter(t=>t.projectId===form.projectId).map(t=>({value:t.id,label:t.name}))},{name:'owner',label:'Accountable owner',options:ownerOptions},{name:'documentId',label:'Linked document version',optional:true,options:[{value:'',label:'No linked document'},...(s.documents||[]).filter(d=>!form.projectId||d.links.some(l=>l.type==='project'&&l.id===form.projectId)).map(d=>({value:d.id,label:`${d.title} (v${d.version} · ${d.status})`}))]},{name:'name',label:'Deliverable / approval title'},{name:'reviewer',label:'Named approver'},{name:'due',label:'Decision needed by',type:'date'},{name:'note',label:'Version details / document reference',type:'textarea',optional:true}],
 approvalEdit:[{name:'taskId',label:'Task this approval blocks',options:s.tasks.filter(t=>t.projectId===form.projectId).map(t=>({value:t.id,label:t.name}))},{name:'name',label:'Deliverable / approval title'},{name:'reviewer',label:'Named approver'},{name:'due',label:'Decision needed by',type:'date'},...(can('Documents')?[{name:'documentId',label:'Linked document version',optional:true,options:[{value:'',label:'No linked document'},...(s.documents||[]).filter(d=>!form.projectId||d.links.some(l=>l.type==='project'&&l.id===form.projectId)).map(d=>({value:d.id,label:`${d.title} (v${d.version} · ${d.status})`}))]}]:[]),{name:'note',label:'Version details / document reference',type:'textarea',optional:true}],
 doc:[{name:'title',label:'Document title'},{name:'url',label:'External file URL (https://…)',type:'url'},{name:'docType',label:'Document type',searchable:true,createLabel:'document type',onCreate:onCreateDocType,options:docTypeOpts},{name:'owner',label:'Document owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'status',label:'Status',options:docStatuses.map(st=>({value:st,label:st}))},{name:'audience',label:'Audience label',options:[{value:'internal',label:'Internal only'},{value:'client-sharing',label:'Intended for client sharing'}]},{name:'tags',label:'Tags (comma separated)',optional:true},{name:'description',label:'Description',type:'textarea',optional:true}],
 docEdit:[{name:'title',label:'Document title'},{name:'url',label:'External file URL (changing URL increments version & clears approval)',type:'url'},{name:'docType',label:'Document type',searchable:true,createLabel:'document type',onCreate:onCreateDocType,options:docTypeOpts},{name:'owner',label:'Document owner',options:ownerOptions},{name:'hat',label:"Owner’s role on this assignment",options:workRoleOpts,optional:true,searchable:true,createLabel:'work role',onCreate:onCreateWorkRole},{name:'audience',label:'Audience label',options:[{value:'internal',label:'Internal only'},{value:'client-sharing',label:'Intended for client sharing'}]},{name:'tags',label:'Tags (comma separated)',optional:true},{name:'description',label:'Description',type:'textarea',optional:true}],
 resolve:[{name:'resolution',label:'What was received or agreed? Include an evidence reference.',type:'textarea'}],followup:[{name:'followup',label:'Next follow-up',type:'date'}],
 decision:[{name:'status',label:'Decision received',options:['Approved','Changes requested'].map(x=>({value:x,label:x}))},{name:'note',label:'Decision evidence / comments',type:'textarea'}],revision:[{name:'note',label:'What changed in this version?',type:'textarea'}],clear:[{name:'confirm',label:'Type CLEAR SAMPLE to reset business records and unlinked directory entries'}]
 };
 const titles:Record<string,string>={startDelivery:'Start Delivery',meeting:'Schedule Meeting',meetingEdit:'Edit Meeting',contactTypeSave:'Add / Rename Contact Type',listItemSave:form.oldValue?'Rename List Option':'Add List Option',templateSave:'Create / Edit Project Template',confidentialNote:'Owner-only confidential note',confidentialNoteEdit:'Edit Confidential Note',note:'Add Workspace Note',noteEdit:'Edit Workspace Note',noteToTask:'Create To-do From Note',doc:'Add Document Link',docEdit:'Edit Document Link',member:'Member access',dealLost:'Mark opportunity lost',dealEdit:'Edit opportunity',dealReopen:'Reopen lost opportunity',person:'Add person',personEdit:'Edit person',projectEdit:'Edit project',statusSave:'Add / edit task status',contact:'Add CRM contact',contactEdit:'Edit CRM contact',touchpoint:'Log CRM touchpoint',touchpointEdit:'Edit CRM touchpoint',touchReschedule:'Reschedule CRM follow-up',opportunity:'Add opportunity',taskEdit:'Edit task',company:'Add company',companyEdit:'Edit company',brand:'Add brand',brandEdit:'Edit brand',supplier:'Add supplier',supplierEdit:'Edit supplier',project:'Create project',task:'Add task',waiting:'Add waiting item',waitingEdit:'Edit waiting item',approval:'Request approval',approvalEdit:'Edit approval',resolve:'Resolve waiting item',followup:'Schedule follow-up',decision:'Record received decision',revision:'Submit a new version',clear:'Clear workspace'};
 const docHandlers={
  onAddDoc:openDocModal,
  onEditDoc:openDocEditModal,
  onToggleDocPin:(d:DocumentRecord)=>mutate('docPin',{id:d.id,pinned:!d.pinned},d.pinned?'Document unpinned':'Document pinned'),
  onChangeDocStatus:(docId:string,status:DocStatus)=>mutate('docStatus',{id:docId,status},`Document marked ${status}`)
 };
 const docLinkPickerGroups=[
  {type:'company' as const,label:'Companies',items:s.companies.map(c=>({id:c.id,name:c.name}))},
  {type:'brand' as const,label:'Brands',items:s.brands.map(b=>({id:b.id,name:`${b.name} (${cname(b.companyId)})`}))},
  {type:'opportunity' as const,label:'Opportunities / Deals',items:s.opportunities.map(o=>({id:o.id,name:`${o.name} (${cname(o.companyId)})`}))},
  {type:'project' as const,label:'Projects',items:s.projects.map(p=>({id:p.id,name:p.name}))}
 ].filter(g=>g.items.length>0);
 const linkPickerGroups=[
  {type:'company' as const,label:'Companies',items:s.companies.map(c=>({id:c.id,name:c.name}))},
  {type:'brand' as const,label:'Brands',items:s.brands.map(b=>({id:b.id,name:`${b.name} (${cname(b.companyId)})`}))},
  {type:'project' as const,label:'Projects',items:s.projects.map(p=>({id:p.id,name:p.name}))},
  {type:'contact' as const,label:'Contacts',items:s.contacts.map(c=>({id:c.id,name:`${c.name} (${cname(c.companyId)})`}))}
 ].filter(g=>g.items.length>0);
 const activeNavGroup=primaryNav.find(g=>(g.pages as readonly string[]).includes(page));
 const subtabPages=(activeNavGroup?.pages||[]).filter(can);
 return <div className={(page==='CRM Pipeline'?'crm-workspace ':'')+(dragging||draggingNav?'is-dragging':'')}>{dragPoint&&dragging&&<div className="deal-pointer-preview" aria-live="polite" style={{transform:`translate3d(${dragPoint.x}px,${dragPoint.y}px,0)`}}><strong>{s.opportunities.find(o=>o.id===dragging)?.name}</strong><small>{cname(s.opportunities.find(o=>o.id===dragging)?.companyId||'')}</small><span>Move To {dropStage?titleCase(dropStage):'A Stage'}</span></div>}
 <AppShell
  page={page}
  can={can}
  onNavigate={p=>{setActiveRecord(null);setActiveAccountId('');go(p);}}
  onOpenQuickNote={()=>{setEditingQuickNote(null);setQuickNoteMode('compose');setQuickNoteOpen(true);}}
  onOpenSearch={()=>setSearchOpen(true)}
  onOpenUndo={()=>performUndo()}
  undoCount={undoStack.length}
  undoLabel={undoStack[0]?.label}
  unreadCount={unread.length+workflowNotifications.filter(n=>!(n.readBy||[]).includes(session.id)).length}
  saveState={saveState}
  lastSavedAt={lastSavedAt}
  signed={signed}
  busy={busy}
  userName={session.name}
  isOwner={session.isOwner}
  theme={theme}
  onSelectTheme={selectTheme}
  online={online}
  offlineQueueCount={offlineQueueCount}
  onSyncOffline={syncOfflineQueue}
 >
 <div className={page==='My Day'?'':'content'}>
 {activeAccountId?<AccountThreadView state={s} companyId={activeAccountId} today={today} financials={session.financials} editable={previewInteractive} busy={busy} onBack={()=>setActiveAccountId('')} onOpenRecord={rec=>setActiveRecord(rec)} onNudge={(kind,id)=>mutate('nudgeBlocker',{kind,id},'Nudge logged')}/>:<>
 {!signed&&<div className="notice lavender">You’re exploring illustrative data. <a href="/signin-with-chatgpt?return_to=%2F" target="_top">Sign in to create and save your workspace</a></div>}
 {editable&&session.isOwner&&ready&&!data.companies.length&&!data.projects.length&&!data.suppliers.length&&<div className="notice lavender">Start with your own company, or explore the examples. <button onClick={()=>mutate('sample',{})} disabled={busy}>Load sample workspace</button></div>}
 {isSampleWorkspace&&<div className="sample-label">Training sample workspace · Solana Consumer Group, Lumina Retail Corp., Verve Wellness PH, and team members are illustrative training data.</div>}
 {error&&<div className="error" role="alert"><div className="grow"><strong>Action could not be saved:</strong> {error}</div><div className="actions">{staleConflict&&<button type="button" className="mini-btn" disabled={busy} onClick={reloadWorkspace}><RefreshCw size={13}/>Refresh workspace</button>}<button onClick={()=>{setError('');setStaleConflict(false)}} aria-label="Dismiss error"><X size={16}/></button></div></div>}
 {role!=='Owner'&&<div className="notice lavender"><span><strong>{role} access preview</strong> · Read-only simulation for the owner; not an invitation or a real user role.</span><button onClick={()=>{setRole('Owner');setScope('')}}>Exit preview</button></div>}
 {page!=='My Day'&&<div className={page==='CRM Pipeline'?'page-heading crm-heading':'page-heading'}><div className="page-heading-copy"><div className="page-title-row"><h1>{page==='Overview'?'Portfolio Overview':page==='Task statuses'&&statusFilter?`${titleCase(statusFilter)} Tasks`:displaySectionLabel(page)}</h1>{page!=='CRM Pipeline'&&<div className="help-wrap"><button type="button" className="help-btn" aria-expanded={helpOpen} aria-label={`About ${displaySectionLabel(page)}`} onClick={()=>setHelpOpen(x=>!x)}><HelpCircle size={15}/></button>{helpOpen&&<div className="help-popover" role="note"><strong>{displaySectionLabel(page)}</strong><p>{pageTips[page]||pageSubtitles[page]||''}</p></div>}</div>}</div>{page!=='CRM Pipeline'&&<p>{pageSubtitles[page]||''}</p>}</div><div className="actions">{page==='Project templates'?add('templateSave','Create Template'):page==='Calendar'?<><button disabled={!canManageShared||busy} onClick={()=>openMeetingModal(today)}><Video size={16}/>Add meeting</button><button className="primary" disabled={!previewInteractive||busy} onClick={()=>openQuickTodoModal(today)}><Plus size={17}/>Add to-do</button></>:page==='Overview'||page==='Projects'?add('project','New project'):page==='Documents'?<button className="primary" disabled={!previewInteractive||busy} onClick={()=>openDocModal([])}><Plus size={17}/>Add document link</button>:page==='Waiting on'?add('waiting','Add waiting item'):page==='Companies & brands'?<>{canCreateDirectory&&<button type="button" disabled={busy} onClick={()=>{setCsvImportEntity('companies');setCsvImportOpen(true);}}>Import CSV</button>}{add('brand','Add brand')}{add('company','Add company')}</>:page==='Contacts'?<>{canCreateDirectory&&<button type="button" disabled={busy} onClick={()=>{setCsvImportEntity('contacts');setCsvImportOpen(true);}}>Import CSV</button>}{add('contact','Add contact')}</>:page==='Touchpoints'?add('touchpoint','Log touchpoint'):page==='People'?add('person','Add person'):page==='Task statuses'?(statusFilter?add('task','Add Task'):session.isOwner?add('statusSave','Add Status'):null):page==='CRM Pipeline'?<>{canCreateDirectory&&<button type="button" disabled={busy} onClick={()=>{setCsvImportEntity('deals');setCsvImportOpen(true);}}>Import CSV</button>}{add('opportunity','Add opportunity')}</>:page==='Backups & exports'?<button type="button" className="primary" disabled={!previewInteractive||busy} onClick={()=>{setCsvImportEntity('contacts');setCsvImportOpen(true);}}>Import from CSV</button>:page==='Suppliers'?add('supplier','Add supplier'):page==='Approvals'?add('approval','Request approval'):null}</div></div>}
 {subtabPages.length>1&&<nav className="section-subtabs" aria-label="Section views">{subtabPages.map(sp=>{const bInfo=sidebarBadges[sp];return <button key={sp} type="button" className={page===sp?'active':''} onClick={()=>go(sp)}><span>{displaySectionLabel(sp)}</span>{bInfo&&bInfo.count>0&&<b>{bInfo.count}</b>}</button>})}</nav>}
 {!['My Day','CRM Pipeline','Backups & exports','Access design','Project templates','Reports','Studio Board'].includes(page)&&<MobileCollapsibleFilters activeCount={(personFilter?1:0)+(hatFilter?1:0)}><div className="global-filters"><label>Person <select aria-label="Workspace person filter" value={personFilter} onChange={e=>setPersonFilter(e.target.value)}><option value="">Everyone</option>{s.people.map(p=><option key={p.id}>{p.name}</option>)}</select></label><label>Work role <select aria-label="Workspace work role filter" value={hatFilter} onChange={e=>setHatFilter(e.target.value)}><option value="">All roles</option>{workRoles.map(h=><option key={h}>{h}</option>)}</select></label>{(personFilter||hatFilter)&&<button onClick={()=>{setPersonFilter('');setHatFilter('')}}>Clear filters</button>}</div></MobileCollapsibleFilters>}
 {page==='Calendar'&&<><CalendarPanel state={s} today={today} editable={editable} canInteract={previewInteractive} canManageMeetings={canManageShared} busy={busy} matches={matches} meetings={meetings} onAddMeeting={openMeetingModal} onEditMeeting={openMeetingEditModal} onAddTodo={openQuickTodoModal} onUpdateMeeting={updateMeeting} onDeleteMeeting={deleteMeeting} onLogMeetingTouchpoint={logMeetingTouchpoint} onCreateTodoFromMeeting={createTodoFromMeeting} onRescheduleTask={(t,newDue)=>{if(!signed){const prevData=data;setData(prev=>({...prev,tasks:prev.tasks.map(x=>x.id===t.id?{...x,originalDue:x.originalDue||x.due,due:newDue,reschedules:[...(x.reschedules||[]),{from:x.due,to:newDue,at:new Date().toISOString(),by:'Preview'}]}:x)}));recordUndo(`Reschedule "${t.name}"`,()=>setData(prevData),`Preview: rescheduled ${t.name} to ${newDue} (sign in to save)`,'info');return;}mutate('taskEdit',{id:t.id,owner:t.owner,supplierId:t.supplierId,due:newDue,hat:t.hat},`Rescheduled ${t.name} to ${newDue}`);}} onTaskStatus={(taskId,status)=>{if(!signed){const prevData=data;setData(prev=>({...prev,tasks:prev.tasks.map(x=>x.id===taskId?{...x,status}:x)}));recordUndo(`Task status → ${status}`,()=>setData(prevData),`Preview: updated task status to ${status} (sign in to save)`,'info');return;}mutate('taskStatus',{id:taskId,status},'Task status updated');}} onOpenTaskContext={openTaskContext}/><div style={{marginTop:16}}><CalendarSubscribePanel tokenMeta={s.calendarTokens?.[session.id]||null} freshToken={freshCalToken} busy={busy} signed={signed} onGenerate={()=>mutate('calendarTokenGenerate',{},'Private calendar link generated',{skipUndo:true})} onRevoke={()=>mutate('calendarTokenRevoke',{},'Calendar link revoked',{skipUndo:true})}/></div></>}
 {page==='Studio Board'&&<StudioBoard state={s} pins={studioPins} authorName={session.name} canEdit={canManageShared&&!busy} onAddPin={addStudioPin} onUpdatePin={updateStudioPin} onTogglePinTop={toggleStudioPinTop} onDeletePin={deleteStudioPin} onMovePinToSlot={moveStudioPinToSlot} onOpenDocuments={can('Documents')?()=>go('Documents'):undefined}/>}
 {page==='Reports'&&<ReportsPanel key={`${reportTab}-${reportInitCompany}`} state={s} today={today} role={role} scope={scope} signed={previewInteractive} financials={session.financials} busy={busy} initialReport={reportTab} initialFilters={reportInitCompany?{companyId:reportInitCompany}:{}} savedViews={s.savedReportViews?.[session.id]||[]} retrospectives={retrospectives} onSaveView={v=>mutate('reportViewSave',v)} onDeleteView={id=>mutate('reportViewDelete',{id})} onOpenProject={pid=>{if(can('Projects')){go('Projects');setSelected(pid)}}} onOpenDeal={did=>{if(can('CRM Pipeline')){go('CRM Pipeline');setSelectedDeal(did)}}} onOpenClientReport={pid=>setClientReportProjectId(pid)}/>}
 {page==='Documents'&&<section className="panel"><DocumentsPanel state={s} editable={previewInteractive} busy={busy} matchesOwner={matches} onAddDoc={docHandlers.onAddDoc} onEditDoc={docHandlers.onEditDoc} onTogglePin={docHandlers.onToggleDocPin} onChangeStatus={docHandlers.onChangeDocStatus}/></section>}
 {page==='Notifications'&&<NotificationsPanel key={JSON.stringify(s.reminderPrefs?.[session.id]||'')} personName={session.person||session.name} userId={session.id} today={today} reminders={mine.filter(matches)} workflowNotifications={workflowNotifications} workflowRules={s.workflowRules} readIds={readIds} pref={s.reminderPrefs?.[session.id]} failures={s.deliveryFailures||[]} opportunities={s.opportunities} canCreateProject={previewInteractive&&can('Projects')} busy={busy} signed={previewInteractive} onOpenReminder={r=>{const sec=can(r.section)?r.section:'My Day';go(sec);if(r.projectId&&can('Projects')){setSelected(r.projectId);setSelectedDeal('');if(sec!=='Projects')setActiveRecord({type:r.kind==='waiting'?'waiting':'task',id:r.recordId});else setActiveRecord(null);}else if(r.opportunityId&&can('CRM Pipeline')){setSelectedDeal(r.opportunityId);setSelected('');setActiveRecord(null);}else{setActiveRecord({type:r.kind==='handoff'||r.kind==='retarget'?'deal':r.kind,id:r.recordId});}}} onOpenNotification={n=>openRecordLink({section:n.section,targetType:n.targetType,targetId:n.targetId,projectId:n.projectId,opportunityId:n.opportunityId})} onMarkRead={id=>mutate('reminderRead',{id},'Reminder marked read')} onMarkNotificationRead={id=>mutate('notificationRead',{id},'Notification marked read')} onCreateProjectFromDeal={o=>setHandoffDealId(o.id)} onSavePrefs={pref=>mutate('reminderPrefsSave',pref)} onTestEmail={()=>mutate('reminderTestEmail',{})} onOpenMyDay={()=>go('My Day')}/>}
 {page==='My Day'&&<LedgerView
  state={s}
  currentPerson={activePersonName}
  today={dayDate}
  through={addDays(dayDate,upcomingDays)}
  hatFilter={hatFilter}
  pinned={pinnedIds}
  tab={ledgerTab}
  onTabChange={setLedgerTab}
  selectedRecord={activeRecord}
  onSelectRow={row=>{
   if(row.kind==='quickNote'){
    const qn=(s.quickNotes||[]).find(n=>n.id===row.id)||null;
    if(qn){setEditingQuickNote(qn);setQuickNoteMode('link');setQuickNoteOpen(true);}
    return;
   }
   setActiveRecord({type:row.kind,id:row.id});
  }}
  onRowAction={handleLedgerRowAction}
  onNewTodo={()=>openQuickTodoModal(dayDate)}
  editable={previewInteractive}
  busy={busy}
  online={online}
  selectedTaskIds={bulkSel.task}
  onToggleTaskSelect={id=>toggleBulk('task',id)}
  bulkBar={<BulkActionBar entity="task" selectedIds={bulkSel.task} state={s} busy={busy} onClear={()=>clearBulk('task')} onCommit={handleBulkCommit}/>}
  extraSections={<WinBackAndStaleSection state={s} today={dayDate} currentPerson={activePersonName} financials={session.financials} editable={previewInteractive} busy={busy} online={online} onSelectDeal={did=>setActiveRecord({type:'opportunity',id:did})} onSelectProject={pid=>setActiveRecord({type:'project',id:pid})} onLogCheckIn={o=>logDeal(o)} onSnoozeDeal3d={o=>quickSetDealFollowup(o,addDays(today,3))} onMarkLost={o=>open('dealLost',o.id)} onReopenDeal={o=>mutate('dealReopen',{id:o.id,stage:(o.lostFrom&&(pipelineStages as readonly string[]).includes(o.lostFrom))?o.lostFrom:'New leads',nextAction:o.nextAction||'Win-back check-in',nextActionDate:addDays(today,3)},`Re-opened ${o.name}`)} onSnoozeWinBack30d={o=>mutate('dealWinBackAction',{id:o.id,mode:'snooze30'},'Win-back snoozed 30 days')} onCloseForGood={o=>mutate('dealWinBackAction',{id:o.id,mode:'closeForGood'},'Deal closed for good')} onRenewalCheckIn={p=>{open('touchpoint');setForm(f=>({...f,companyId:p.companyId,projectId:p.id,owner:p.owner,summary:`30-day post-completion renewal check-in for ${p.name}`,nextAction:'Follow up on renewal proposal',followup:addDays(today,3)}));}} onRenewalDismiss={p=>mutate('renewalDismiss',{id:p.id},'Renewal prompt dismissed')}/>}
  recordPanel={activeRecord&&<UnifiedRecordPanel state={s} record={activeRecord} variant="inline" currentPerson={activePersonName} today={today} editable={previewInteractive} busy={busy} onClose={()=>setActiveRecord(null)} onQuickAction={handleUnifiedPanelAction} onAddComment={(tt,tid,text)=>mutate('timelineComment',{targetType:tt,targetId:tid,text},'Comment added')} onRespondAssignment={(tt,tid,decision,reason,newOwner)=>mutate('assignmentRespond',{targetType:tt,targetId:tid,decision,reason,newOwner},`Assignment ${decision}ed`)} onSelectRecord={next=>setActiveRecord(next)} onOpenAccountThread={openAccountThread}/>}
  meetingsSection={dayMeetings.length>0?<section className="panel myday-meetings-panel" style={{marginTop:16}}><div className="section-heading"><div><h2>Today’s Meetings</h2><p>{dayMeetings.length} scheduled for {date(dayDate)}</p></div><div className="actions">{canManageShared&&<button type="button" className="mini-btn" onClick={()=>openMeetingModal(dayDate)}><Video size={13}/>Add meeting</button>}{can('Calendar')&&<button type="button" className="mini-btn" onClick={()=>go('Calendar')}>Calendar</button>}</div></div>{dayMeetings.map(m=><div className={'myday-meeting-row'+(m.status==='Completed'?' is-completed':'')} key={m.id}><span className="myday-meeting-time"><Clock3 size={13}/>{m.startTime}–{m.endTime}</span><div className="grow"><strong>{m.title}</strong></div></div>)}</section>:null}
 />}
 {page==='Overview'&&<><div className="metrics">{[{label:'Active projects',value:s.projects.filter(p=>p.status!=='Complete').length,sub:'Across your client portfolio',icon:FolderKanban,to:'Projects'},{label:'Waiting on',value:openWaiting.length,sub:`${late.length} overdue dependencies`,icon:Clock3,to:'Waiting on'},{label:'Pending approvals',value:pending.length,sub:'Client decisions to move forward',icon:CheckCheck,to:'Approvals'},{label:'Brands in motion',value:new Set(s.projects.filter(p=>p.brandId).map(p=>p.brandId)).size,sub:`${s.companies.length} client accounts`,icon:Building2,to:'Companies & brands'}].map(({label,value,sub,icon:Icon,to})=><button className="metric" key={label} onClick={()=>go(to)}><div><span>{label}</span><Icon size={19}/></div><strong>{value.toString().padStart(2,'0')}</strong><small>{sub}</small></button>)}</div><AccountabilityPanel state={s} today={today} onOpenTarget={openRecordLink} onLinkQuickNote={nid=>{const qn=(s.quickNotes||[]).find(n=>n.id===nid)||null;if(!qn)return;setEditingQuickNote(qn);setQuickNoteMode('link');setQuickNoteOpen(true);}}/>{can('Studio Board')&&<StudioBoardOverviewStrip pins={studioPins} onOpenBoard={()=>go('Studio Board')}/>}{can('Reports')&&<section className="panel"><div className="section-heading"><div><h2>Reports Snapshot</h2><p>Jump straight into filtered reports, saved views, and permission-controlled CSV exports.</p></div><button onClick={()=>{setReportInitCompany('');go('Reports')}}>Open Reports <ArrowUpRight size={15}/></button></div><div className="actions" style={{padding:'0 1.4rem 1.25rem'}}>{([['pipeline','Sales Pipeline'],['delivery','Project Delivery'],['workload','Team Workload'],['followups','Client Follow-ups'],['waiting','Waiting On & Blockers']] as const).map(([rk,lbl])=><button key={rk} type="button" onClick={()=>{setReportTab(rk);setReportInitCompany('');go('Reports')}}><FileBarChart2 size={14}/>{lbl}</button>)}</div></section>}<section className="panel"><div className="section-heading"><div><h2>Project portfolio</h2><p>One view, from brief to delivery.</p></div><button onClick={()=>go('Projects')}>View all projects <ArrowUpRight size={15}/></button></div><div className="stage2-desktop-only">{projectList(projects.slice(0,5))}</div><div className="stage2-mobile-only"><Stage2ProjectsRows state={s} projects={projects.slice(0,5)} onSelectProject={pid=>{setSelected(pid);setPage('Projects');}} onOpenThread={openAccountThread}/></div></section><div className="two-column"><section className="panel"><div className="section-heading"><div><h2>Keep things moving</h2><p>Follow-ups and dependencies that need attention.</p></div><span className="badge purple">Waiting on</span></div>{waitingCards([...openWaiting].sort((a,b)=>a.due.localeCompare(b.due)).slice(0,3))}</section><section className="panel"><div className="section-heading"><h2>Next decisions</h2><CheckCheck size={19}/></div>{pending.slice(0,3).map(a=><button className="decision-card" key={a.id} onClick={()=>go('Approvals')}><span className="small-icon"><CheckCheck size={18}/></span><div><strong>{a.name}</strong><small>{a.reviewer}</small><p>Version {a.version} · Due {date(a.due)}</p></div><ChevronRight size={17}/></button>)}{!pending.length&&<div className="empty">No decisions pending.</div>}<div className="brand-note standout-surface"><BorderBeam size={180} duration={12} colorFrom={theme==='cubist'?'#D69828':'#C79D68'} colorTo={theme==='cubist'?'#0E5E72':'#AA3931'} /><span>LESS CHASING. MORE DELIVERING.</span><p>Make the next step<br/>clear for everyone.</p></div></section></div></>}
 {page==='Projects'&&<><SavedViewsBar section="Projects" currentPerson={activePersonName} savedViews={userSavedViews} activeViewId={savedViewIds['Projects']||'builtin:proj:all'} currentFilters={{search,owner:personFilter,companyId:company,status:projectStatusFilter}} signed={previewInteractive} busy={busy} onSelectView={applySavedView} onSaveView={(name,filters)=>mutate('savedViewSave',{section:'Projects',name,pinned:true,filters},`Saved view "${name}"`)} onUpdateView={v=>mutate('savedViewSave',{id:v.id,section:v.section,name:v.name,pinned:v.pinned,filters:v.filters},`Updated view "${v.name}"`)} onDeleteView={id=>mutate('savedViewDelete',{id},'Saved view removed')}/><MobileCollapsibleFilters activeCount={(company?1:0)+(projectStatusFilter?1:0)+(search?1:0)}><div className="toolbar"><div className="search"><Search size={17}/><input aria-label="Search projects" placeholder="Search projects, brands or owners…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select aria-label="Filter company" value={company} onChange={e=>setCompany(e.target.value)}><option value="">All companies</option>{orderedCompanies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><select aria-label="Filter project status" value={projectStatusFilter} onChange={e=>setProjectStatusFilter(e.target.value)}><option value="">All statuses</option>{projectStatusList.map(st=><option key={st} value={st}>{st}</option>)}</select>{sortControl('Projects')}<div className="segmented">{[['Table',List],['Board',LayoutGrid],['Timeline',CalendarDays]].map(([v,I])=>{const Icon=I as typeof List;return <button key={v as string} className={board===v?'selected':''} onClick={()=>setBoard(v as string)}><Icon size={16}/>{v as string}</button>})}</div></div></MobileCollapsibleFilters>{(()=>{const visibleProjects=projects.filter(p=>!projectStatusFilter||p.status===projectStatusFilter);return <>{previewInteractive&&<BulkActionBar entity="project" selectedIds={bulkSel.project} state={s} busy={busy} onClear={()=>clearBulk('project')} onCommit={handleBulkCommit}/>}{board==='Table'?<section className="panel"><div className="stage2-desktop-only">{projectList(visibleProjects,true)}</div><div className="stage2-mobile-only"><Stage2ProjectsRows state={s} projects={visibleProjects} onSelectProject={pid=>setSelected(pid)} onOpenThread={openAccountThread} selectedIds={bulkSel.project} onToggleSelect={previewInteractive?id=>toggleBulk('project',id):undefined}/></div></section>:board==='Board'?<div className="kanban">{projectStatusList.map(status=><section key={status}><h3>{status} <span>{visibleProjects.filter(p=>p.status===status).length}</span></h3>{visibleProjects.filter(p=>p.status===status).map(p=><button className="project-card" key={p.id} onClick={()=>setSelected(p.id)}><span className="badge purple">{bname(p.brandId)}</span><h3>{p.name}</h3><p>{cname(p.companyId)}</p><div className="progress"><i style={{width:`${total(p)?done(p)/total(p)*100:0}%`}}/></div><small>{date(p.due)} · {p.owner}</small></button>)}</section>)}</div>:<section className="panel timeline"><div className="section-heading"><h2>Project timelines</h2><span>Each brand keeps its own dates</span></div>{visibleProjects.map(p=>{const all=visibleProjects.flatMap(p=>[Date.parse(p.start),Date.parse(p.due)]).filter(Number.isFinite);const min=Math.min(...all);const span=Math.max(86400000,Math.max(...all)-min);const pWait=openWaiting.filter(w=>w.projectId===p.id).length;const pPend=pending.filter(a=>a.projectId===p.id).length;return <HoverPreview key={p.id} content={<div className="hp-body"><div className="hp-head"><strong>{p.name}</strong>{badge(p.status)}</div><div className="hp-sub">{cname(p.companyId)} · {bname(p.brandId)}</div><div className="hp-grid"><div><span>Owner</span><strong>{p.owner}</strong></div><div><span>Window</span><strong>{date(p.start)} – {date(p.due)}</strong></div><div><span>Tasks</span><strong>{done(p)} / {total(p)} done</strong></div><div><span>Blockers</span><strong>{pWait} waiting · {pPend} approvals</strong></div></div><div className="hp-hint">Click to open project delivery &amp; self-review</div></div>}><button className="timeline-row" onClick={()=>setSelected(p.id)}><div><strong>{p.name}</strong><small>{bname(p.brandId)} · {date(p.start)} – {date(p.due)}</small></div><div className="timeline-track">{p.start&&p.due?<span style={{marginLeft:`${(Date.parse(p.start)-min)/span*90}%`,width:`${Math.max(3,(Date.parse(p.due)-Date.parse(p.start))/span*90)}%`}}/>:<small>Dates missing</small>}</div></button></HoverPreview>})}</section>}</>;})()}</>}
 <SideDrawer open={Boolean(page==='Projects'&&project)} onClose={()=>setSelected('')} eyebrow="PROJECTS · DELIVERY & REVIEW" title={project?.name||''} subtitle={project?`${cname(project.companyId)} / ${bname(project.brandId)}${project.engagement?` · ${project.engagement}`:''}`:''} lockEscape={Boolean(modal||handoffDeal||clientReportProjectId||searchOpen)} actions={project?<><button type="button" className="mini-btn" onClick={()=>openAccountThread(project.companyId)}>Account thread &rarr;</button>{previewInteractive&&<button type="button" className="mini-btn" disabled={busy} onClick={()=>open('projectEdit',project.id)}>Edit project</button>}<button type="button" className="mini-btn" onClick={()=>setClientReportProjectId(project.id)}><Printer size={14}/>Client status report</button>{can('Reports')&&<button type="button" className="mini-btn" onClick={()=>{setReportTab('delivery');setReportInitCompany(project.companyId);go('Reports')}}><FileBarChart2 size={14}/>Delivery report</button>}{add('task','Add task')}</>:null}>{project&&<>{project.deliveryHandoff&&<section className="panel handoff-summary" id={`handoff:${project.id}`} tabIndex={-1}>
 <div className="row"><strong>Delivery handoff</strong>{badge(project.deliveryHandoff.acceptedAt?'Accepted':'Awaiting acceptance')}</div>
 <p>{project.owner}{project.deliveryHandoff.acceptedAt&&` · Accepted ${new Date(project.deliveryHandoff.acceptedAt).toLocaleDateString('en-PH')}`}</p>
 {previewInteractive&&(signed?session.person===project.owner:sessionPerson===project.owner)&&!project.deliveryHandoff.acceptedAt&&<button type="button" className="mini-btn primary" disabled={busy} onClick={()=>mutate('acceptDelivery',{id:project.id},'Delivery handoff accepted')}>Accept handoff</button>}
 {(!project.brandId||!project.engagement||!project.start||!project.due)&&<p>Missing: {[!project.brandId&&'brand',!project.engagement&&'scope',!project.start&&'start date',!project.due&&'due date'].filter(Boolean).join(', ')}</p>}
 {can('Documents')&&project.opportunityId&&<ul>{(s.documents||[]).filter(d=>d.links.some(l=>l.type==='opportunity'&&l.id===project.opportunityId)).map(d=><li key={d.id}><a href={d.url} target="_blank" rel="noopener noreferrer">{d.title}</a></li>)}</ul>}
 </section>}<div className="record-meta">Created by {project.createdBy||'Not recorded (earlier release)'}{project.createdAt&&` · ${new Date(project.createdAt).toLocaleDateString('en-PH')}`} · Owned by {project.owner}{project.completedAt&&` · Completed ${new Date(project.completedAt).toLocaleDateString('en-PH')}`}{project.opportunityId&&can('CRM Pipeline')&&s.opportunities.some(o=>o.id===project.opportunityId)&&<> · Originating deal: <button type="button" className="text-button" onClick={()=>{setPage('CRM Pipeline');setSelected('');setSelectedDeal(project.opportunityId!)}}>{s.opportunities.find(o=>o.id===project.opportunityId)?.name||'View deal'}</button></>}</div><div className="project-summary"><div><small>DELIVERY STATUS</small>{previewInteractive?<select aria-label="Project status" disabled={busy} value={project.status} onChange={e=>mutate('projectStatus',{id:project.id,status:e.target.value})}>{projectStatusList.map(x=><option key={x}>{x}</option>)}</select>:badge(project.status)}</div><div><small>PROJECT OWNER</small><select className="owner-select" aria-label="Project owner" disabled={!previewInteractive||busy||Boolean(project.deliveryHandoff)} value={project.owner} onChange={e=>mutate('projectEdit',{id:project.id,owner:e.target.value,start:project.start,due:project.due})}>{ownerOptions.map(o=><option key={o.value}>{o.value}</option>)}</select></div>{(()=>{const sites=project.siteCount||(project.opportunityId?s.opportunities.find(o=>o.id===project.opportunityId)?.siteCount:undefined);return sites?<div><small>SITES</small><strong>{sites} {sites===1?'site':'sites'}</strong></div>:null;})()}<div><small>TIMELINE</small><button className="date-pill" disabled={!previewInteractive} onClick={()=>open('projectEdit',project.id)}><CalendarDays size={15}/>{date(project.start)} – {date(project.due)}</button></div>{role==='Owner'&&session.financials&&<><div><small>CLIENT PRICE</small><strong>{money(project.budget||0)}</strong></div><div><small>PLANNED COST</small><strong>{money(project.cost||0)}</strong></div></>}</div><section className="panel"><div className="section-heading"><div><h2>Delivery board</h2><p>Choose an owner or status directly. Change a due date and leave the field to save.</p></div>{add('task','Add task')}</div><DeliveryTable key={session.id} userId={session.id}>{s.tasks.filter(t=>(t.projectId===project.id||taskLinks(t).some(l=>l.type==='project'&&l.id===project.id))&&(sourceRecord===`task:${t.id}`||matches(t))).map(t=>{const extraLinks=taskLinks(t).filter(l=>!(l.type==='project'&&l.id===project.id));const sourceNote=t.sourceNoteId?(s.notes||[]).find(n=>n.id===t.sourceNoteId):undefined;return <tr key={t.id} id={`task:${t.id}`} tabIndex={-1}><td><strong>{t.name}</strong>{previewInteractive&&<button className="edit-pill" onClick={()=>open('taskEdit',t.id)}>Edit</button>}<button className="edit-pill" onClick={()=>setTimelineModal({targetType:'task',targetId:t.id,title:t.name})}>Timeline</button><small>Created by {t.createdBy||'Not recorded (earlier release)'}</small>{extraLinks.length>0&&<div className="origin-pills">{extraLinks.map(l=><span className="origin-pill" key={`${l.type}:${l.id}`}>{linkTypeLabel[l.type]} · {linkName(s,l)}</span>)}</div>}{sourceNote&&<small>From note: {sourceNote.title||sourceNote.text.slice(0,40)}</small>}{openWaiting.some(w=>w.taskId===t.id)&&<small className="danger-text">Waiting on an input</small>}{s.approvals.filter(a=>a.taskId===t.id).map(a=><small key={a.id} className={a.status==='Approved'?'muted':'danger-text'}>{a.name} · v{a.version} · {a.status}</small>)}</td><td><select disabled={!previewInteractive||busy} aria-label={`Status: ${t.name}`} value={t.status} onChange={e=>{if(e.target.value==='__manage__')go('Task statuses');else mutate('taskStatus',{id:t.id,status:e.target.value})}}>{s.taskStatuses.map(x=><option key={x.name}>{x.name}</option>)}{session.isOwner&&<option value="__manage__">＋ Add / edit statuses…</option>}</select></td><td>{taskOwner(t)}<small>{t.hat}</small><small>{supplier(t.supplierId)}</small></td><td>{dueInput(t)}</td><td>{s.tasks.find(x=>x.id===t.dependsOn)?.name||'—'}</td></tr>})}</DeliveryTable></section><JourneyReviewPanel state={s} targetType="project" targetId={project.id} today={today} authorName={session.name} editable={canManageShared&&!busy} existing={retrospectives[`project:${project.id}`]} onSave={saveRetrospective}/><RecordTimeline state={s} targetType="project" targetId={project.id} currentPerson={activePersonName} people={s.people} editable={previewInteractive} busy={busy} onAddComment={(tt,tid,text)=>mutate('timelineComment',{targetType:tt,targetId:tid,text},'Comment added')}/><section className="panel"><div className="section-heading"><div><h2>Project Notes</h2><p>Lasting project context with authorship, pinning, edit history and linked to-dos.</p></div></div><div className="panel-body-pad"><NotesTodosPanel state={s} contextType="project" contextId={project.id} showTodos={false} {...notesPanelHandlers}/></div></section>{can('Documents')&&<details className="panel collapsible-panel" open={(s.documents||[]).some(d=>d.links.some(l=>l.type==='project'&&l.id===project.id))}><summary className="section-heading"><div><h2>Documents ({(s.documents||[]).filter(d=>d.links.some(l=>l.type==='project'&&l.id===project.id)).length})</h2><p>Linked briefs, proposals, contracts, and deliverables.</p></div></summary><DocumentsPanel state={s} contextType="project" contextId={project.id} editable={previewInteractive} busy={busy} onAddDoc={docHandlers.onAddDoc} onEditDoc={docHandlers.onEditDoc} onTogglePin={docHandlers.onToggleDocPin} onChangeStatus={docHandlers.onChangeDocStatus}/></details>}<details className="panel collapsible-panel" open={openWaiting.some(w=>w.projectId===project.id)}><summary className="section-heading"><h2>Waiting on ({openWaiting.filter(w=>w.projectId===project.id).length})</h2><button type="button" className="mini-btn" disabled={!previewInteractive||busy} onClick={e=>{e.preventDefault();open('waiting')}}><Plus size={14}/>Add waiting item</button></summary>{waitingCards(openWaiting.filter(w=>w.projectId===project.id))}</details><details className="panel collapsible-panel" open={s.approvals.some(a=>a.projectId===project.id)}><summary className="section-heading"><h2>Approval register ({s.approvals.filter(a=>a.projectId===project.id).length})</h2><button type="button" className="mini-btn" disabled={!previewInteractive||busy||!can('Approvals')} onClick={e=>{e.preventDefault();open('approval')}}><Plus size={14}/>Request approval</button></summary>{s.approvals.filter(a=>a.projectId===project.id).map(a=>approvalCard(a))}{!s.approvals.some(a=>a.projectId===project.id)&&<div className="empty">No approvals recorded for this project yet.</div>}</details>{session.isOwner&&<details className="panel access collapsible-panel" open={(s.confidentialNotes||[]).some(n=>n.projectId===project.id)}><summary className="section-heading"><div><h2>Confidential Notes ({(s.confidentialNotes||[]).filter(n=>n.projectId===project.id).length})</h2><p>Only the workspace owner can read these notes.</p></div><button type="button" className="mini-btn" onClick={e=>{e.preventDefault();open('confidentialNote')}}>Add Confidential Note</button></summary>{s.confidentialNotes?.filter(n=>n.projectId===project.id).map(n=><div className="confidential-note" key={n.id}><div className="confidential-note-head"><p>{n.text}</p>{previewInteractive&&<button type="button" className="mini-btn" disabled={busy} onClick={()=>open('confidentialNoteEdit',n.id)}>Edit</button>}</div><small>{n.createdBy} · {n.createdAt&&new Date(n.createdAt).toLocaleString()}</small></div>)}</details>}</>}</SideDrawer>
 <SideDrawer open={Boolean(page==='CRM Pipeline'&&activeDeal)} onClose={()=>setSelectedDeal('')} eyebrow="CRM PIPELINE · DEAL DETAILS" title={activeDeal?.name||''} subtitle={activeDeal?`${cname(activeDeal.companyId)} · ${bname(activeDeal.brandId)} · ${titleCase(activeDeal.stage)}`:''} actions={activeDeal?<><button type="button" className="mini-btn" onClick={()=>setClientReportDealId(activeDeal.id)}><Printer size={14}/>Client status report</button><button type="button" className="mini-btn" onClick={()=>openAccountThread(activeDeal.companyId)}>Account thread &rarr;</button></>:null} lockEscape={Boolean(modal||handoffDeal||clientReportProjectId||clientReportDealId||searchOpen)}>{activeDeal&&<><DealDetailsPanel state={s} deal={activeDeal} today={today} editable={canDragDeal} busy={busy} financials={session.financials} canProjects={can('Projects')} canContacts={can('Contacts')} canTouchpoints={can('Touchpoints')} canDocuments={can('Documents')} onBack={()=>setSelectedDeal('')} stageSelection={displayedDealStage(activeDeal)} onChangeStage={(dealId,stage)=>dealDropRef.current(dealId,stage)} onEditDeal={o=>open('dealEdit',o.id)} onMarkLost={o=>signed?open('dealLost',o.id):dealDropRef.current(o.id,'Lost')} onReopenDeal={o=>open('dealReopen',o.id)} onOpenHandoff={o=>setHandoffDealId(o.id)} onQuickHandoff={quickHandoffDeal} onLogTouchpoint={(o,cid)=>logDeal(o,cid)} onRescheduleTouchpoint={tid=>open('touchReschedule',tid)} onDoneTouchpoint={tid=>mutate('touchDone',{id:tid},'CRM follow-up marked done')} onOpenProject={pid=>{setPage('Projects');setSelectedDeal('');setSelected(pid)}} authorName={session.name} retrospective={retrospectives[`deal:${activeDeal.id}`]} onSaveRetrospective={saveRetrospective} canEditRetrospective={canManageShared&&!busy} notesHandlers={notesPanelHandlers} {...docHandlers}/><RecordTimeline state={s} targetType="opportunity" targetId={activeDeal.id} currentPerson={activePersonName} people={s.people} editable={previewInteractive} busy={busy} assignment={activeDeal.assignment} canRespondAssignment={Boolean(activeDeal.assignment&&activeDeal.owner===activePersonName)} onAddComment={(tt,tid,text)=>mutate('timelineComment',{targetType:tt,targetId:tid,text},'Comment added')} onRespondAssignment={(decision,reason,newOwner)=>mutate('assignmentRespond',{targetType:'opportunity',targetId:activeDeal.id,decision,reason,newOwner},`Assignment ${decision}ed`)}/></>}</SideDrawer>
 {page==='CRM Pipeline'&&<>
   <SavedViewsBar section="CRM Pipeline" currentPerson={activePersonName} savedViews={userSavedViews} activeViewId={savedViewIds['CRM Pipeline']||'builtin:crm:all'} currentFilters={{search,owner:personFilter,companyId:company,missingNext:missingNextActionOnly,closingThisMonth:closingThisMonthOnly,staleOnly}} signed={previewInteractive} busy={busy} onSelectView={applySavedView} onSaveView={(name,filters)=>mutate('savedViewSave',{section:'CRM Pipeline',name,pinned:true,filters},`Saved view "${name}"`)} onUpdateView={v=>mutate('savedViewSave',{id:v.id,section:v.section,name:v.name,pinned:v.pinned,filters:v.filters},`Updated view "${v.name}"`)} onDeleteView={id=>mutate('savedViewDelete',{id},'Saved view removed')}/>
   <div className="crm-toolbar" role="group" aria-label="Pipeline controls">
     <label className="crm-search"><Search size={17} aria-hidden="true"/>
       <input aria-label="Search opportunities" placeholder="Search deals…" value={search} onChange={e=>setSearch(e.target.value)}/>
     </label>
     <PipelineFilters value={{owner:personFilter,company,supplier:dealSupplierFilter,referrer:dealReferrerFilter,role:hatFilter,sort:pipelineSort}}
       options={{owner:ownerOptions,company:orderedCompanies.map(c=>({value:c.id,label:c.name})),
         supplier:s.suppliers.map(sup=>({value:sup.id,label:sup.name})),referrer:referrers.map(value=>({value,label:value})),role:workRoles.map(h=>({value:h,label:h}))}}
       financials={session.financials}
       onChange={f=>{setPersonFilter(f.owner);setCompany(f.company);setDealSupplierFilter(f.supplier);setDealReferrerFilter(f.referrer);setHatFilter(f.role);setPipelineSort(f.sort)}}/>

     <button type="button" className="crm-missing" aria-pressed={missingNextActionOnly} onClick={()=>setMissingNextActionOnly(x=>!x)}>
       Missing next step ({dealsMissingNextActionCount})
     </button>
     <div className="crm-view-switch" role="group" aria-label="Pipeline view">
       {['Board','Table'].map(v=><button type="button" key={v} aria-pressed={pipelineView===v} onClick={()=>setPipelineView(v)}>{v}</button>)}
     </div>
   </div>
   <div className="section-heading pipeline-heading"><div className="crm-board-title"><h2>Sales Pipeline</h2>
     <Popover><PopoverTrigger asChild><button type="button" className="crm-help" aria-label="About CRM Pipeline"><HelpCircle size={16}/></button></PopoverTrigger>
       <PopoverContent align="start" collisionPadding={12} aria-label="CRM Pipeline help">{pageTips['CRM Pipeline']}</PopoverContent>
     </Popover>
   </div>{session.financials&&<span className="badge purple">{money(deals.filter(o=>!['Lost','Contract Signed'].includes(o.stage)).reduce((n,o)=>n+effectiveDealValue(o),0))} open pipeline</span>}</div>{previewInteractive&&<BulkActionBar entity="opportunity" selectedIds={bulkSel.opportunity} state={s} busy={busy} onClear={()=>clearBulk('opportunity')} onCommit={handleBulkCommit}/>}{pipelineView==='Board'?<><div className="pipeline-track-wrap"><div className="kanban pipeline-kanban pipeline-track">{dealStages.map((stage,idx)=>{const items=deals.filter(o=>o.stage===stage);const label=stage==='First Pitch and Data Gathering'?'Pitch & Data':titleCase(stage);return <section data-drop-stage={stage} className={(dropStage===stage?'drop-target ':'')+(stage==='Contract Signed'?'won-stage':'')} key={stage}><div className="grid-stage-heading"><span className="pipeline-lane-step">{String(idx+1).padStart(2,'0')}</span><h3 title={titleCase(stage)}>{label}</h3><span className="stage-count" aria-label={`${items.length} opportunities in ${titleCase(stage)}`}>{items.length}</span></div><div className="stage-meta">{session.financials?<span>{money(items.reduce((n,o)=>n+effectiveDealValue(o),0))}</span>:<span>{items.length} deals</span>}</div>{items.map(dealCard)}{!items.length&&<div className="stage-empty">Drop deal here</div>}</section>})}</div></div><section data-drop-stage="Lost" className={'panel pipeline-lost-dock'+(dropStage==='Lost'?' drop-target':'')}><div className="section-heading"><div><h2>Lost · Retarget &amp; Reopen</h2><p>Drag a deal here to mark lost, or drag a lost deal back up into any active stage to reopen it.</p></div><span className="badge red">{deals.filter(o=>o.stage==='Lost').length} lost{session.financials?` · ${money(deals.filter(o=>o.stage==='Lost').reduce((n,o)=>n+effectiveDealValue(o),0))}`:''}</span></div>{deals.some(o=>o.stage==='Lost')?<div className="lost-grid">{deals.filter(o=>o.stage==='Lost').map(dealCard)}</div>:<div className="empty" style={{padding:'20px'}}>No lost deals. Drop any deal card here if it pauses or goes cold.</div>}</section></>:<section className="panel"><div className="pipeline-stage-pills" role="group" aria-label="Filter table by stage"><button type="button" className={!dealTableStage?'selected':''} onClick={()=>setDealTableStage('')}>All open ({deals.filter(o=>o.stage!=='Lost').length})</button>{dealStages.map(st=>{const cnt=deals.filter(o=>o.stage===st).length;const label=st==='First Pitch and Data Gathering'?'Pitch & Data':titleCase(st);return <button key={st} type="button" className={dealTableStage===st?'selected':''} onClick={()=>setDealTableStage(st)}>{label} ({cnt})</button>})}</div><div className="table-wrap"><table><thead><tr>{previewInteractive&&<th style={{width:34}} aria-label="Select"/>}<th>Opportunity</th><th>Stage</th>{session.financials&&<th>Value</th>}<th>Owner / role</th><th>Next action</th><th>Actions</th></tr></thead><tbody>{deals.filter(o=>!dealTableStage?o.stage!=='Lost':o.stage===dealTableStage).map(o=>{const gap=dealMissingNextAction(s,o);const age=computeDealAging(o,today);const effVal=effectiveDealValue(o);const supLabel=supNameById(o.supplierId);const checked=bulkSel.opportunity.includes(o.id);return <tr key={o.id} className={checked?'bulk-checked':''} tabIndex={0} onClick={e=>{if((e.target as HTMLElement).closest('button,select,a,input'))return;setSelectedDeal(o.id);}} onKeyDown={e=>{if(e.key==='Enter')setSelectedDeal(o.id);}}>{previewInteractive&&<td><input type="checkbox" className="bulk-check" checked={checked} aria-label={`Select ${o.name}`} onChange={()=>toggleBulk('opportunity',o.id)}/></td>}<td><strong>{o.name}</strong><small>{cname(o.companyId)} · {bname(o.brandId)}{o.siteCount?` · ${o.siteCount} ${o.siteCount===1?'site':'sites'}`:''}{supLabel?` · ${supLabel}`:''}{o.referredBy?` · Ref: ${o.referredBy}`:''}</small><div className="deal-meta-line"><span>{age.stageLabel}</span><span>·</span><span>{age.totalLabel}</span></div></td><td><select aria-label={`Stage: ${o.name}`} disabled={!canDragDeal||busy} value={displayedDealStage(o)} onChange={e=>dealDropRef.current(o.id,e.target.value)}>{dealStages.map(x=><option key={x} value={x}>{titleCase(x)}</option>)}</select></td>{session.financials&&<td>{effVal>0?money(effVal):<span className="deal-value-tbd">TBD</span>}</td>}<td>{o.owner}<small>{o.hat}</small></td><td>{o.nextAction||'None'}{o.nextActionDate&&<small>Due {date(o.nextActionDate)}</small>}{gap.needsAttention&&<div className="deal-missing-note">{gap.missingAction?'No next action set':'No follow-up set'}</div>}{(()=>{const st=computeDealStaleness(s,o,today);return st.level!=='fresh'?<div className={st.level==='stale'?'deal-stale-pill is-stale':'deal-stale-pill'}>{st.level==='stale'?'Stale':'Quiet'} · {st.daysSince}d since contact</div>:null;})()}</td><td><div className="actions"><button type="button" className="mini-btn" onClick={()=>openAccountThread(o.companyId)}>Thread &rarr;</button>{o.stage==='Contract Signed'&&can('Projects')&&previewInteractive&&<><button type="button" className="mini-btn" disabled={busy} onClick={()=>quickHandoffDeal(o)}>{s.projects.some(p=>p.opportunityId===o.id)?'Open delivery project':'Start Delivery'}</button><button type="button" className="edit-pill" onClick={()=>setHandoffDealId(o.id)}>Customize</button></>}<button disabled={!canDragDeal||busy} onClick={()=>signed?open('dealLost',o.id):dealDropRef.current(o.id,'Lost')}>Mark lost</button></div></td></tr>})}</tbody></table></div></section>}{pipelineView==='Table'&&<section className="panel lost-board"><div className="section-heading"><div><h2>Lost · Retarget & Reopen</h2><p>Keep the relationship and its history. Set retargeting dates and reopen at the stage that fits.</p></div><span>{deals.filter(o=>o.stage==='Lost').length} opportunities</span></div><div className="lost-grid">{deals.filter(o=>o.stage==='Lost').map(dealCard)}</div>{!deals.some(o=>o.stage==='Lost')&&<div className="empty">Lost opportunities will appear here.</div>}</section>}</>}
 {page==='People'&&<section className="panel"><div className="section-heading"><h2>Owner directory</h2><span className="muted">Directory entries do not grant sign-in access.</span></div><div className="stage2-desktop-only"><table><thead><tr><th>Person</th><th>Email / work roles</th><th>Owned tasks</th><th>Waiting items</th><th>Daily work</th></tr></thead><tbody>{s.people.filter(p=>!personFilter||p.name===personFilter).map(p=><tr key={p.id}><td><strong>{p.name}</strong></td><td>{p.email||'Not provided'}<small>{p.hats?.join(' · ')||'Roles are chosen per assignment'}</small></td><td>{s.tasks.filter(t=>t.owner===p.name&&category(s,t.status)!=='done').length}</td><td>{openWaiting.filter(w=>w.owner===p.name).length}</td><td><div className="actions"><button onClick={()=>{setPersonFilter('');setDayOwner(p.name);go('My Day')}}>View My Day</button>{session.isOwner&&previewInteractive&&<button className="edit-pill" disabled={busy} onClick={()=>open('personEdit',p.id)}>Edit</button>}{session.isOwner&&p.email&&<button onClick={()=>open('member',p.id)}>Set access</button>}</div></td></tr>)}</tbody></table></div><div className="stage2-mobile-only"><Stage3PeopleList state={s} people={s.people.filter(p=>!personFilter||p.name===personFilter)} editable={session.isOwner&&previewInteractive} onEdit={p=>open('personEdit',p.id)}/></div>{!s.people.length&&<div className="empty">Add your team’s names to populate owner dropdowns.</div>}</section>}
 {page==='Task statuses'&&(!statusFilter?<section className="panel"><div className="section-heading"><div><h2>Task Statuses</h2><p>Click a status or count to see its tasks. Person and work-role filters apply.</p></div></div><table><thead><tr><th>Status</th><th>Meaning</th><th>Tasks</th><th>Edit</th></tr></thead><tbody>{s.taskStatuses.map(st=><tr key={st.name}><td><button className="status-link" disabled={!can('Projects')&&!s.tasks.length} onClick={()=>setStatusFilter(st.name)} aria-label={`View ${st.name} tasks`}>{badge(st.name)}</button></td><td>{{todo:'Not Started',active:'In Progress / Waiting',done:'Completed'}[st.category]}</td><td><button className="count-link" disabled={!can('Projects')&&!s.tasks.length} onClick={()=>setStatusFilter(st.name)} aria-label={`View tasks with status ${st.name}`}>{s.tasks.filter(t=>t.status===st.name&&matches(t)).length}</button></td><td><button className="edit-pill" disabled={!previewInteractive||!session.isOwner} onClick={()=>open('statusSave',st.name)}>Edit Status</button></td></tr>)}</tbody></table>{!can('Projects')&&!s.tasks.length&&<p className="form-note">Task details require access to Projects or linked records.</p>}</section>:<><button className="date-pill" onClick={()=>setStatusFilter('')}>All Statuses</button><section className="panel status-task-list"><div className="section-heading"><h2>{titleCase(statusFilter)} · {s.tasks.filter(t=>t.status===statusFilter&&matches(t)).length} Tasks</h2></div><div className="table-wrap"><table><thead><tr><th>Task / Linked Records</th><th>Owner / Work Role</th><th>Due Date</th><th>Status</th><th>Open</th></tr></thead><tbody>{s.tasks.filter(t=>t.status===statusFilter&&matches(t)).map(t=><tr key={t.id}><td><strong>{t.name}</strong><small>{taskContextLabel(t)}</small></td><td>{taskOwner(t)}<small>{t.hat}</small></td><td>{dueInput(t)}</td><td><select aria-label={`Task list status: ${t.name}`} disabled={!previewInteractive||busy} value={t.status} onChange={e=>mutate('taskStatus',{id:t.id,status:e.target.value})}>{s.taskStatuses.map(st=><option key={st.name} value={st.name}>{titleCase(st.name)}</option>)}</select></td><td><button onClick={()=>openTaskContext(t)}>{t.projectId?'Project':'Record'}</button></td></tr>)}</tbody></table></div>{!s.tasks.some(t=>t.status===statusFilter&&matches(t))&&<div className="empty">No tasks match this status and your filters.</div>}</section></>)}
 {page==='Contacts'&&<>
  <SavedViewsBar section="Contacts" currentPerson={activePersonName} savedViews={userSavedViews} activeViewId={savedViewIds['Contacts']||'builtin:contacts:all'} currentFilters={{search,owner:personFilter,companyId:contactCompany,warmth:warmthFilter}} signed={previewInteractive} busy={busy} onSelectView={applySavedView} onSaveView={(name,filters)=>mutate('savedViewSave',{section:'Contacts',name,pinned:true,filters},`Saved view "${name}"`)} onUpdateView={v=>mutate('savedViewSave',{id:v.id,section:v.section,name:v.name,pinned:v.pinned,filters:v.filters},`Updated view "${v.name}"`)} onDeleteView={id=>mutate('savedViewDelete',{id},'Saved view removed')}/>
  <MobileCollapsibleFilters activeCount={(contactCompany?1:0)+(contactBrand?1:0)+(contactType?1:0)+(warmthFilter?1:0)+(touchFilter?1:0)}>
  {session.isOwner&&<details className="panel contact-type-manager"><summary>Manage Contact Types</summary><p>Add or rename the choices used by contact forms and filters. Renaming keeps existing assignments.</p><div className="type-chips">{(s.contactTypes||[]).map(t=><button key={t.id} disabled={busy} onClick={()=>open('contactTypeSave',t.id)} aria-label={`Rename contact type ${t.name}`}>{t.name} · Edit</button>)}{add('contactTypeSave','Add Type')}</div></details>}<div className="toolbar contact-filters"><label>Company<select aria-label="Filter contacts by company" value={contactCompany} onChange={e=>{setContactCompany(e.target.value);setContactBrand('')}}><option value="">All Companies</option>{orderedCompanies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Brand<select aria-label="Filter contacts by brand" value={contactBrand} onChange={e=>setContactBrand(e.target.value)}><option value="">All Brands</option><option value="__none__">Company-wide Contacts</option>{orderedBrands.filter(b=>!contactCompany||b.companyId===contactCompany).map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Contact Type<select aria-label="Filter contacts by type" value={contactType} onChange={e=>setContactType(e.target.value)}><option value="">All Types</option><option value="__none__">Unspecified</option>{s.contactTypes?.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label><button onClick={()=>{setContactCompany('');setContactBrand('');setContactType('');setWarmthFilter('');setTouchFilter('');setSearch('');setPersonFilter('');setHatFilter('')}}>Clear Contact Filters</button></div><div className="toolbar"><div className="search"><Search size={17}/><input aria-label="Search contacts" placeholder="Search name, company, title, email or phone…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select aria-label="Filter relationship warmth" value={warmthFilter} onChange={e=>setWarmthFilter(e.target.value)}><option value="">All warmth</option>{['Hot','Warm','Cold','Unrated'].map(w=><option key={w}>{w}</option>)}</select>{can('Touchpoints')&&<select aria-label="Filter touchpoint coverage" value={touchFilter} onChange={e=>setTouchFilter(e.target.value)}><option value="">All touchpoint activity</option><option>Has touchpoints</option><option>No touchpoints</option><option>Follow-up overdue</option></select>}<RecordSortSelect<'company'|'last-contact'> label="Sort contacts" value={contactOrder} onChange={setContactSort}
   extra={can('Touchpoints')?[{value:'company',label:'Company A–Z'},{value:'last-contact',label:'Last touchpoint'}]:[{value:'company',label:'Company A–Z'}]}/>
  <button type="button" className="mini-btn" onClick={()=>setEditingWarmthRules(x=>!x)}>{editingWarmthRules?'Hide warmth rules':'Edit warmth rules'}</button></div></MobileCollapsibleFilters>
  {previewInteractive&&<BulkActionBar entity="contact" selectedIds={bulkSel.contact} state={s} busy={busy} onClear={()=>clearBulk('contact')} onCommit={handleBulkCommit}/>}
  <div className="stage2-mobile-only" style={{marginBottom:12}}><section className="panel"><Stage2ContactsList state={s} contacts={displayedContacts} onSelectRecord={rec=>setActiveRecord(rec)} onOpenThread={openAccountThread} selectedIds={bulkSel.contact} onToggleSelect={previewInteractive?id=>toggleBulk('contact',id):undefined}/></section></div>{editingWarmthRules&&<div className="warmth-rules-bar"><label>Hot (≤ days)<input type="number" min={1} max={90} value={warmthThresholds.hotMax} onChange={e=>saveWarmthThresholds({...warmthThresholds,hotMax:Number(e.target.value)})}/></label><label>Warm (≤ days)<input type="number" min={warmthThresholds.hotMax+1} max={365} value={warmthThresholds.warmMax} onChange={e=>saveWarmthThresholds({...warmthThresholds,warmMax:Number(e.target.value)})}/></label><small>Cold starts at {warmthThresholds.warmMax+1}+ days without a touchpoint.</small><button type="button" className="mini-btn" onClick={()=>saveWarmthThresholds(defaultWarmthThresholds)}>Reset (7d / 21d)</button></div>}
  <div className="contact-list-toolbar" id="contact-results">
   <span role="status">{filteredContacts.length
    ? `Showing ${contactStart+1}–${contactStart+displayedContacts.length} of ${filteredContacts.length} contacts`
    : '0 contacts'}</span>
   {contactPageControls('Contact pages above results')}
  </div>
  {displayedContacts.length>0?<div className="panel contact-directory">
   {displayedContacts.map(c=>{
    const expanded=openContactId===c.id;
    const warmth=getContactWarmth(c.id);
    const typeName=s.contactTypes?.find(t=>t.id===c.typeId)?.name;
    const touchpoints=touchesByContact.get(c.id)??[];
    const lastTouch=expanded?orderRecords(touchpoints,'newest',t=>t.channel)[0]:undefined;
    const warmthKey=`contact:${c.id}`;
    const editingWarmth=editingWarmthId===warmthKey;
    return <article className="contact-directory-row" key={c.id}>
     <div className="contact-directory-row-head">
      {previewInteractive&&<input type="checkbox" className="bulk-check" checked={bulkSel.contact.includes(c.id)} aria-label={`Select ${c.name}`} onChange={()=>toggleBulk('contact',c.id)}/>}
      <button type="button" className="contact-directory-toggle" aria-expanded={expanded} aria-controls={`contact-detail-${c.id}`}
       onClick={()=>{
        setEditingWarmthId('');
        setContactPagination({filters:contactFilterKey,page:contactPage,openId:expanded?'':c.id});
       }}>
       <span className="contact-directory-identity"><strong>{c.name}</strong>{c.title&&<small>{c.title}</small>}</span>
       <span className="contact-directory-account">{cname(c.companyId)}{c.brandId&&<> · {bname(c.brandId)}</>}</span>
       <span className="contact-directory-type">{typeName||'Unspecified'}</span>
       <span className={`warmth-pill warmth-${warmth.level.toLowerCase()}`} title={warmth.label}>{warmth.level}</span>
       <ChevronDown size={15} className="contact-directory-chevron" aria-hidden="true"/>
      </button>
      {c.phone&&c.phone.replace(/[^\d+]/g,'')&&<a className="edit-pill" href={`tel:${c.phone.replace(/[^\d+]/g,'')}`} aria-label={`Call ${c.name}`}>Call</a>}
      {c.email&&<a className="edit-pill" href={`mailto:${c.email}`} aria-label={`Email ${c.name}`}>Email</a>}
      <button type="button" className="edit-pill" onClick={()=>openAccountThread(c.companyId)}>Thread &rarr;</button>
      {previewInteractive&&<button type="button" className="edit-pill contact-quick-edit" disabled={busy} onClick={()=>open('contactEdit',c.id)}>Edit</button>}
      <button type="button" className="edit-pill" onClick={()=>setTimelineModal({targetType:'contact',targetId:c.id,title:c.name})}>Timeline</button>
     </div>
     <div id={`contact-detail-${c.id}`} hidden={!expanded}>
      {expanded&&<div className="contact-directory-detail">
       <div className="contact-details">
        <label htmlFor={`contact-type-${c.id}`}>Contact type</label>
        <select id={`contact-type-${c.id}`} value={c.typeId||''} disabled={!previewInteractive||busy}
         onChange={e=>mutate('contactTypeAssign',{id:c.id,typeId:e.target.value})}>
         <option value="">Unspecified</option>{s.contactTypes?.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <span>Email</span><strong>{c.email||'Not provided'}</strong>
        <span>Phone / Viber</span><strong>{c.phone||'Not provided'}</strong>
        <span>Owner / work role</span><strong>{c.owner||'—'}{c.hat&&` · ${c.hat}`}</strong>
        <span>Created by</span><strong>{c.createdBy||'Not recorded'}{c.createdAt&&` · ${new Date(c.createdAt).toLocaleDateString('en-PH',{timeZone:'Asia/Manila'})}`}</strong>
       </div>
       <div className="contact-directory-activity">
        <div className={`warmth-bar-wrap warmth-${warmth.level.toLowerCase()}`}>
         <div className="warmth-bar-head">
          <span className="warmth-bar-label"><i className="warmth-bar-dot"/>{warmth.label}</span>
          {previewInteractive&&<button type="button" className="warmth-edit-btn" onClick={()=>setEditingWarmthId(editingWarmth?'':warmthKey)}>{editingWarmth?'Done':'Edit warmth'}</button>}
         </div>
         <div className="warmth-bar-track"><span className="warmth-bar-fill" style={{width:`${warmth.fill}%`}}/></div>
         {editingWarmth&&<div className="warmth-override-row">{(['Auto','Hot','Warm','Cold'] as const).map(choice=>{
          const active=choice==='Auto'?!warmth.manual:warmth.manual&&warmth.level===choice;
          return <button key={choice} type="button" className={active?'active':''} aria-pressed={Boolean(active)} onClick={()=>setManualWarmth('contact',c.id,choice)}>{choice}</button>;
         })}</div>}
        </div>
        {can('Touchpoints')&&<>
         <div className="compact-meta"><span>{touchpoints.length} touchpoints</span>
          <span>{touchpoints.filter(t=>!t.done&&t.followup&&t.followup<=today).length} follow-ups due</span>
         </div>
         {lastTouch&&<p>Last: {lastTouch.channel} · {lastTouch.createdAt?new Date(lastTouch.createdAt).toLocaleDateString('en-PH',{timeZone:'Asia/Manila'}):'Date not recorded'}<br/>{lastTouch.summary}</p>}
        </>}
        <div className="actions">
         {previewInteractive&&<button type="button" className="edit-pill" disabled={busy} onClick={()=>open('contactEdit',c.id)}>Edit contact</button>}
         {can('Touchpoints')&&<><button type="button" disabled={!previewInteractive||busy} onClick={()=>{
          open('touchpoint');setForm(f=>({...f,companyId:c.companyId,contactId:c.id,opportunityId:'',projectId:'',owner:c.owner,hat:'Sales'}));
         }}>Log touchpoint</button>
         <button type="button" onClick={()=>{go('Touchpoints');setContactFilter(c.id)}}>View history</button></>}
        </div>
       </div>
       <div className="record-notes-box"><NotesTodosPanel state={s} contextType="contact" contextId={c.id} {...notesPanelHandlers}/></div>
      </div>}
     </div>
    </article>;
   })}
  </div>:<div className="empty">No contacts match these filters. Try another selection or clear the filters.</div>}
  {contactPageCount>1&&<div className="contact-list-toolbar contact-list-footer">{contactPageControls('Contact pages below results')}</div>}
 </>}
 {page==='Touchpoints'&&<><MobileCollapsibleFilters activeCount={contactFilter?1:0}><div className="toolbar"><select aria-label="Filter touchpoint contact" value={contactFilter} onChange={e=>setContactFilter(e.target.value)}><option value="">All contacts</option>{orderRecords(s.contacts,'name',c=>c.name).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>{sortControl('Touchpoints')}<span className="muted">{openFollowupCount} open {openFollowupCount===1?'follow-up':'follow-ups'} · Follow-up dates feed My Day and the reminder inbox.</span></div></MobileCollapsibleFilters><section className="panel"><Stage3TouchpointsList state={s} items={sortSection('Touchpoints',s.touchpoints.filter(t=>sourceRecord===`touchpoint:${t.id}`||matches(t)&&(!contactFilter||t.contactId===contactFilter)),t=>`${cname(t.companyId)} ${t.channel}`,t=>t.done?undefined:t.followup)} today={today} editable={previewInteractive} busy={busy} onMarkDone={tp=>mutate('touchDone',{id:tp.id},'CRM follow-up marked done')} onSnooze3d={tp=>mutate('touchReschedule',{id:tp.id,followup:plus3Days(tp.followup)},'Follow-up snoozed +3 days')} onEdit={tp=>open('touchpointEdit',tp.id)} onOpenThread={openAccountThread}/></section></>}
 <SideDrawer open={Boolean(page==='Companies & brands'&&overviewCompanyId)} onClose={()=>{setOverviewCompanyId('');setOverviewBrandId('')}} eyebrow={overviewBrandId?'COMPANIES & BRANDS · BRAND OVERVIEW':'COMPANIES & BRANDS · COMPANY OVERVIEW'} title={overviewBrandId?(s.brands.find(b=>b.id===overviewBrandId)?.name||cname(overviewCompanyId)):cname(overviewCompanyId)} subtitle={overviewBrandId?cname(overviewCompanyId):undefined} lockEscape={Boolean(modal||handoffDeal||clientReportProjectId||searchOpen)} actions={can('Reports')&&overviewCompanyId?<><button type="button" className="mini-btn" onClick={()=>{setReportTab('delivery');setReportInitCompany(overviewCompanyId);go('Reports')}}><FileBarChart2 size={14}/>Delivery Report</button><button type="button" className="mini-btn" onClick={()=>{setReportTab('pipeline');setReportInitCompany(overviewCompanyId);go('Reports')}}><FileBarChart2 size={14}/>Pipeline Report</button><button type="button" className="mini-btn" onClick={()=>{setReportTab('waiting');setReportInitCompany(overviewCompanyId);go('Reports')}}><FileBarChart2 size={14}/>Waiting &amp; Blockers</button></>:null}>{overviewCompanyId&&<CompanyBrandOverview state={s} companyId={overviewCompanyId} brandId={overviewBrandId||undefined} today={today} editable={previewInteractive} busy={busy} financials={session.financials} can={can} onBack={()=>{setOverviewCompanyId('');setOverviewBrandId('')}} onSelectBrand={bid=>setOverviewBrandId(bid)} onBrandWarmth={(bid,w)=>mutate('brandWarmth',{id:bid,warmth:w})} onEditCompany={cid=>open('companyEdit',cid)} onEditBrand={bid=>open('brandEdit',bid)} onEditContact={cid=>open('contactEdit',cid)} onOpenProject={pid=>{setPage('Projects');setOverviewCompanyId('');setOverviewBrandId('');setSelected(pid)}} onOpenDeal={did=>{setPage('CRM Pipeline');setOverviewCompanyId('');setOverviewBrandId('');setSelectedDeal(did)}} onLogTouchpoint={pre=>{open('touchpoint');setForm(f=>({...f,companyId:pre.companyId,contactId:pre.contactId||'',opportunityId:pre.opportunityId||'',projectId:pre.projectId||'',owner:pre.owner||f.owner}))}} onRescheduleTouchpoint={tid=>open('touchReschedule',tid)} onDoneTouchpoint={tid=>mutate('touchDone',{id:tid},'CRM follow-up marked done')} onOpenWaiting={()=>go('Waiting on')} onOpenApprovals={()=>go('Approvals')} notesHandlers={notesPanelHandlers} {...docHandlers}/>}</SideDrawer>
 {page==='Companies & brands'&&(()=>{const q=search.trim().toLowerCase();const warmthRank:Record<string,number>={Cold:0,Unrated:1,Warm:2,Hot:3};const filteredCompanies=s.companies.filter(c=>{const cBrands=s.brands.filter(b=>b.companyId===c.id);const matchesWarmth=!brandWarmth||cBrands.some(b=>getBrandWarmth(b.id).level===brandWarmth);const matchesSearch=!q||`${c.name} ${c.contact||''} ${cBrands.map(b=>b.name).join(' ')}`.toLowerCase().includes(q);return matchesWarmth&&matchesSearch;}).sort((a,b)=>{if(companySort==='projects'){return s.projects.filter(p=>p.companyId===b.id).length-s.projects.filter(p=>p.companyId===a.id).length||a.name.localeCompare(b.name);}if(companySort==='coldest'){const minRank=(cid:string)=>{const bs=s.brands.filter(x=>x.companyId===cid);return bs.length?Math.min(...bs.map(x=>warmthRank[getBrandWarmth(x.id).level]??1)):1;};return minRank(a.id)-minRank(b.id)||a.name.localeCompare(b.name);}return compareRecords(a,b,companySort,c=>c.name);});const companyBrands=(id:string)=>orderRecords(s.brands.filter(b=>b.companyId===id&&(!brandWarmth||getBrandWarmth(b.id).level===brandWarmth)),companySort==='projects'||companySort==='coldest'?'name':companySort,b=>b.name);return <><MobileCollapsibleFilters activeCount={(brandWarmth?1:0)+(search?1:0)}><div className="toolbar"><div className="search"><Search size={17}/><input aria-label="Search companies or brands" placeholder="Search companies, brands, or main contacts…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select aria-label="Filter brands by warmth" value={brandWarmth} onChange={e=>setBrandWarmth(e.target.value)}><option value="">All warmth</option>{['Hot','Warm','Cold','Unrated'].map(w=><option key={w}>{w}</option>)}</select><RecordSortSelect<'projects'|'coldest'> label="Sort companies and brands" value={companySort} onChange={setCompanySort} extra={[{value:'projects',label:'Most projects'},{value:'coldest',label:'Coldest first'}]}/><button type="button" className="mini-btn" onClick={()=>setEditingWarmthRules(x=>!x)}>{editingWarmthRules?'Hide warmth rules':'Warmth rules'}</button><div className="segmented">{(['Table','Cards'] as const).map(v=><button key={v} type="button" className={companyView===v?'selected':''} onClick={()=>setCompanyView(v)}>{v==='Table'?<List size={15}/>:<LayoutGrid size={15}/>}{v}</button>)}</div></div></MobileCollapsibleFilters>{editingWarmthRules&&<div className="warmth-rules-bar"><label>Hot (≤ days)<input type="number" min={1} max={90} value={warmthThresholds.hotMax} onChange={e=>saveWarmthThresholds({...warmthThresholds,hotMax:Number(e.target.value)})}/></label><label>Warm (≤ days)<input type="number" min={warmthThresholds.hotMax+1} max={365} value={warmthThresholds.warmMax} onChange={e=>saveWarmthThresholds({...warmthThresholds,warmMax:Number(e.target.value)})}/></label><small>Cold starts at {warmthThresholds.warmMax+1}+ days without a touchpoint.</small><button type="button" className="mini-btn" onClick={()=>saveWarmthThresholds(defaultWarmthThresholds)}>Reset (7d / 21d)</button></div>}<div className="company-dir-meta"><small>Showing <strong>{filteredCompanies.length}</strong> of {s.companies.length} {s.companies.length===1?'company':'companies'} · {s.brands.length} {s.brands.length===1?'brand':'brands'} · Click any company or brand pill to open its full overview, notes &amp; to-dos.</small>{(brandWarmth||search)&&<button type="button" className="mini-btn" onClick={()=>{setBrandWarmth('');setSearch('')}}>Clear filters</button>}</div>{companyView==='Table'?<section className="panel"><div className="stage2-desktop-only"><div className="table-wrap"><table><thead><tr><th>Company &amp; Main Contact</th><th>Brands &amp; Warmth</th><th>Active Work</th><th>Contacts</th><th>Open</th></tr></thead><tbody>{filteredCompanies.map(c=>{const pp=s.projects.filter(p=>p.companyId===c.id);const pids=new Set(pp.map(p=>p.id));const cBrands=companyBrands(c.id);const coContacts=s.contacts.filter(x=>x.companyId===c.id).length;const coDeals=s.opportunities.filter(o=>o.companyId===c.id&&o.stage!=='Lost'&&o.stage!=='Contract Signed').length;const coWaiting=openWaiting.filter(w=>pids.has(w.projectId)).length;return <tr key={c.id} tabIndex={0} onClick={()=>{setOverviewCompanyId(c.id);setOverviewBrandId('')}} onKeyDown={e=>{if(e.key==='Enter'){setOverviewCompanyId(c.id);setOverviewBrandId('')}}}><td><strong>{c.name}</strong><small>{c.contact||'Client account'}</small></td><td><div className="brand-pill-list">{cBrands.map(b=>{const bw=getBrandWarmth(b.id);const bProj=pp.filter(p=>p.brandId===b.id).length;const bCt=s.contacts.filter(x=>x.brandId===b.id).length;return <HoverPreview key={b.id} content={<div className="hp-body"><div className="hp-head"><strong>{b.name}</strong><span className={`warmth-pill warmth-${bw.level.toLowerCase()}`}>{bw.level}</span></div><div className="hp-sub">{bw.label}</div><div className="hp-note">{bProj} project{bProj===1?'':'s'} · {bCt} brand contact{bCt===1?'':'s'}</div><div className="hp-hint">Click pill to open brand overview</div></div>}><button type="button" className={`brand-warmth-pill warmth-${bw.level.toLowerCase()}`} onClick={e=>{e.stopPropagation();setOverviewCompanyId(c.id);setOverviewBrandId(b.id)}}><i className="brand-warmth-dot"/>{b.name}</button></HoverPreview>})}{!cBrands.length&&<span className="muted" style={{fontSize:12}}>Company-wide</span>}</div></td><td><div className="compact-meta" style={{margin:0}}><span><strong>{pp.length}</strong> proj</span>{can('CRM Pipeline')&&<span><strong>{coDeals}</strong> deals</span>}{can('Waiting on')&&coWaiting>0&&<span className="danger-text"><strong>{coWaiting}</strong> waiting</span>}</div></td><td>{can('Contacts')?`${coContacts}`:'—'}</td><td><div className="actions">{previewInteractive&&<button type="button" className="edit-pill" disabled={busy} onClick={e=>{e.stopPropagation();open('companyEdit',c.id)}}>Edit</button>}<button type="button" className="edit-pill" onClick={e=>{e.stopPropagation();setOverviewCompanyId(c.id);setOverviewBrandId('')}}>Overview</button></div></td></tr>})}</tbody></table>{!filteredCompanies.length&&<div className="empty">{s.companies.length?'No companies match your search or warmth filter.':'Add a client company, then its brands.'}</div>}</div></div><div className="stage2-mobile-only"><Stage2CompaniesList state={{...s,companies:filteredCompanies}} onSelectCompany={cid=>{setOverviewCompanyId(cid);setOverviewBrandId('');}} onOpenThread={openAccountThread}/></div></section>:<div className="company-grid">{filteredCompanies.map(c=>{const pp=s.projects.filter(p=>p.companyId===c.id);const pids=new Set(pp.map(p=>p.id));const coContacts=s.contacts.filter(x=>x.companyId===c.id).length;const coDeals=s.opportunities.filter(o=>o.companyId===c.id&&o.stage!=='Lost'&&o.stage!=='Contract Signed').length;const coWaiting=openWaiting.filter(w=>pids.has(w.projectId)).length;return <section className="panel company-card" key={c.id}><div className="section-heading"><div className="row"><span className="company-icon"><Building2 size={21}/></span><div><h2>{c.name}</h2><p>{c.contact||'Client account'}</p></div></div><div className="actions">{previewInteractive&&<button type="button" className="edit-pill" disabled={busy} onClick={()=>open('companyEdit',c.id)}>Edit</button>}<span className="badge purple">{pp.length} projects</span></div></div><div className="compact-meta" style={{padding:'10px 20px 4px'}}>{can('Contacts')&&<span>{coContacts} contacts</span>}{can('CRM Pipeline')&&<span>{coDeals} open deals</span>}{can('Waiting on')&&<span>{coWaiting} waiting</span>}</div><div className="company-body">{companyBrands(c.id).map(b=>{const bw=getBrandWarmth(b.id);const wKey=`brand:${b.id}`;const isEditW=editingWarmthId===wKey;return <div className="brand-block" key={b.id}><div className={`warmth-bar-wrap warmth-${bw.level.toLowerCase()}`} title={bw.label}><div className="warmth-bar-head"><span className="warmth-bar-label"><i className="warmth-bar-dot"/>{bw.label}</span>{previewInteractive?<button type="button" className="warmth-edit-btn" onClick={()=>setEditingWarmthId(isEditW?'':wKey)}>{isEditW?'Done':'Edit'}</button>:<small>Touchpoint recency</small>}</div><div className="warmth-bar-track"><span className="warmth-bar-fill" style={{width:`${bw.fill}%`}}/></div>{isEditW&&<div className="warmth-override-row">{(['Auto','Hot','Warm','Cold'] as const).map(opt=>{const active=opt==='Auto'?!bw.manual:(bw.manual&&bw.level===opt);return <button key={opt} type="button" className={active?'active':''} onClick={()=>setManualWarmth('brand',b.id,opt)}>{opt}</button>})}</div>}</div><div className="brand-row"><span className="brand-dot"/><div><strong>{b.name}</strong><small>{pp.filter(p=>p.brandId===b.id).length} projects</small></div><div className="actions">{previewInteractive&&<button type="button" className="edit-pill" disabled={busy} onClick={()=>open('brandEdit',b.id)}>Edit</button>}<button onClick={()=>{setOverviewCompanyId(c.id);setOverviewBrandId(b.id)}}>Overview <ChevronRight size={14}/></button></div></div></div>})}{!s.brands.some(b=>b.companyId===c.id)&&<p className="muted">Company-wide projects; no brands added.</p>}</div><button className="card-footer" onClick={()=>{setOverviewCompanyId(c.id);setOverviewBrandId('')}}>Open company overview <ArrowUpRight size={16}/></button></section>})}{!filteredCompanies.length&&<div className="empty">{s.companies.length?'No companies match your search or warmth filter.':'Add a client company, then its brands.'}</div>}</div>}</>})()}
 {page==='Waiting on'&&<><MobileCollapsibleFilters activeCount={party!=='All'?1:0}><div className="toolbar"><div className="segmented">{['All','Client','Supplier','Internal','Overdue','Resolved'].map(x=><button key={x} className={party===x?'selected':''} onClick={()=>setParty(x)}>{x}</button>)}</div>{sortControl('Waiting on')}<span className="muted">{openWaiting.length+s.approvals.filter(a=>a.taskId&&a.status!=='Approved').length} open dependencies</span></div></MobileCollapsibleFilters><section className="panel"><Stage2WaitingList state={s} items={sortSection('Waiting on',s.waiting.filter(w=>party==='Resolved'?w.resolved:!w.resolved&&(party==='All'||party===w.party||(party==='Overdue'&&w.due<today))),w=>w.name,w=>w.due)} today={today} editable={previewInteractive} busy={busy} onSelectRecord={rec=>setActiveRecord(rec)} onSnooze3d={w=>mutate('followup',{id:w.id,followup:plus3Days(w.followup)},'Follow-up snoozed +3 days')} onResolve={w=>open('resolve',w.id)}/></section></>}
 {page==='Approvals'&&<section className="panel"><div className="section-heading"><h2>Deliverable decisions</h2>{sortControl('Approvals')}</div><Stage2ApprovalsList state={s} approvals={sortSection('Approvals',s.approvals.filter(a=>sourceRecord===`approval:${a.id}`||matches({owner:s.projects.find(p=>p.id===a.projectId)?.owner,hat:s.projects.find(p=>p.id===a.projectId)?.hat})),a=>a.name,a=>a.status==='Pending'?a.due:undefined)} today={today} editable={previewInteractive} busy={busy} onSelectRecord={rec=>setActiveRecord(rec)} onApprove={a=>mutate('decision',{id:a.id,status:'Approved',note:'Approved'},'Approval recorded')} onRequestChanges={a=>open('decision',a.id)}/></section>}
 {page==='Suppliers'&&(()=>{const filteredSuppliers=sortSection('Suppliers',s.suppliers.filter(x=>sourceRecord===`supplier:${x.id}`||(!personFilter&&!hatFilter||s.tasks.some(t=>t.supplierId===x.id&&matches(t)))&&`${x.name} ${x.service} ${x.contact}`.toLowerCase().includes(search.trim().toLowerCase())),x=>x.name);return <><MobileCollapsibleFilters activeCount={search?1:0}><div className="toolbar"><div className="search"><Search size={17}/><input aria-label="Search suppliers" placeholder="Search name, service or contact…" value={search} onChange={e=>{setSourceRecord('');setSearch(e.target.value)}}/></div>{sortControl('Suppliers')}</div></MobileCollapsibleFilters><div className="stage2-desktop-only"><div className="company-grid">{filteredSuppliers.map(x=><section className="panel supplier-card" key={x.id} id={`supplier:${x.id}`} tabIndex={-1}><div className="row"><span className="company-icon"><Truck size={23}/></span><div className="grow"><h2>{x.name}</h2><p>{x.service}</p></div>{previewInteractive&&<button type="button" className="edit-pill" disabled={busy} onClick={()=>open('supplierEdit',x.id)}>Edit</button>}</div><p className="muted">Contact: {x.contact||'Not provided'}</p><h4>Assigned work</h4>{s.tasks.filter(t=>t.supplierId===x.id&&matches(t)).map(t=><button className="supplier-task" key={t.id} onClick={()=>openTaskContext(t)}><div><strong>{t.name}</strong><small>{taskContextLabel(t)} · {date(t.due)}</small></div>{badge(t.status)}</button>)}{!s.tasks.some(t=>t.supplierId===x.id)&&<p className="muted">Assign this supplier to a project task.</p>}</section>)}</div></div><div className="stage2-mobile-only"><section className="panel"><Stage3SuppliersList state={s} suppliers={filteredSuppliers} editable={previewInteractive} onEdit={sup=>open('supplierEdit',sup.id)}/></section></div></>})()}
 {page==='Activity'&&<section className="panel"><div className="section-heading"><h2>Workspace history</h2><select aria-label="Activity performed by" value={actorFilter} onChange={e=>setActorFilter(e.target.value)}><option value="">All actors</option>{Array.from(new Set(s.activity.map(a=>a.actor).filter(Boolean))).map(a=><option key={a}>{a}</option>)}</select><span className="muted">Includes recorded approval decisions and earlier versions.</span></div>{s.activity.filter(a=>(!actorFilter||a.actor===actorFilter)&&matches(a)).map(a=><div className="activity-row" key={a.id}><span className="activity-dot"/><div><p>{a.text}</p><small><strong>{a.actor||'Actor not recorded (earlier release)'}</strong> · {new Date(a.at).toLocaleString('en-PH',{timeZone:'Asia/Manila'})} · Owner: {a.owner||'Not recorded'}</small></div></div>)}{!s.activity.length&&<div className="empty">No activity available in this view.</div>}</section>}
 {page==='Project templates'&&session.isOwner&&<section className="panel template-manager"><div className="section-heading"><div><h2>Project Templates</h2><p>Move templates up or down to set the order in New Project. Archive hides a template from that menu; existing projects keep their tasks.</p></div></div>{(s.projectTemplates||[]).map((t,i)=><article className="template-row" key={t.id}><div className="grow"><h3>{t.name} {t.archived&&<span className="badge">Archived</span>}</h3><small>{t.steps.length} tasks · Starts in {t.initialStatus}</small><details><summary>Preview Task Sequence</summary><ol>{t.steps.map((step,n)=><li key={n}>{step}</li>)}</ol></details></div><div className="actions"><button disabled={busy||i===0} aria-label={`Move ${t.name} up`} onClick={()=>{const ids=s.projectTemplates!.map(x=>x.id);[ids[i-1],ids[i]]=[ids[i],ids[i-1]];mutate('templateOrder',{ids})}}>↑</button><button disabled={busy||i===s.projectTemplates!.length-1} aria-label={`Move ${t.name} down`} onClick={()=>{const ids=s.projectTemplates!.map(x=>x.id);[ids[i+1],ids[i]]=[ids[i],ids[i+1]];mutate('templateOrder',{ids})}}>↓</button><button disabled={busy} onClick={()=>open('templateSave',t.id)}>Edit</button><button disabled={busy} onClick={()=>mutate('templateArchive',{id:t.id,archived:!t.archived})}>{t.archived?'Restore':'Archive'}</button></div></article>)}{!s.projectTemplates?.length&&<div className="empty">Create your first reusable project template.</div>}</section>}
 {page==='Backups & exports'&&session.isOwner&&<RecoveryPanel onRestore={async()=>{const r=await fetch('/api/workspace');const j=await r.json() as {error?:string;state:State;revision:number};if(!r.ok)throw Error(j.error||'Reload failed');setData(normalize(j.state));setRevision(j.revision)}}/>}
 {page==='Access design'&&session.isOwner&&<><section className="panel access"><h2>App information</h2><p>DOPAMINE · Projects &amp; CRM</p><p>App version <strong>v{packageJson.version}</strong></p>{process.env.NEXT_PUBLIC_APP_BUILD&&<p>Build <code>{process.env.NEXT_PUBLIC_APP_BUILD.slice(0,8)}</code></p>}</section><section className="panel access"><h2>People, permissions & sign-in</h2><p>Signed in as {session.name} · {session.email}</p><a href="/signout-with-chatgpt?return_to=%2F" target="_top" onClick={()=>{void clearAccountOfflineData(session.id||'anon');}}>Sign out</a><p>Each member signs in with their own account. Add a person with their sign-in email. Choose Co-owner for full workspace access or Member for section and record permissions. The site owner must also invite that email through site sharing before they can open this private app.</p><p>Work roles belong to assignments. Access permissions apply to the entire person and are checked on the server.</p><button onClick={()=>go('People')}>Manage people</button><button onClick={()=>open('member')}>Configure member access</button><div>{s.members?.map(m=><div className="member-card" key={m.email}><h3>{s.people.find(p=>p.id===m.personId)?.name||m.email}</h3><small>{m.email}</small><p>{m.coOwner?'Co-owner · Full workspace permissions':m.sections.join(' · ')}</p><p>{m.scopeMode==='all'?'All workspace records':`${m.companyIds?.length||0} companies · ${m.brandIds?.length||0} brands · ${m.projectIds?.length||0} projects selected`}</p><small>{m.canEdit?'Can edit permitted sections':'Read only'} · {m.financials?'Financial values visible':'Financial values hidden'}</small><div className="actions">{m.email.toLowerCase()!==session.email.toLowerCase()&&<><button onClick={()=>open('member',m.personId)}>Edit access</button><button onClick={()=>mutate('memberRemove',{personId:m.personId})}>Remove app access</button></>}</div></div>)}</div>{!s.members?.length&&<p>No team memberships configured. Your account remains the only workspace owner.</p>}</section><section className="panel access"><h2>Reminder delivery</h2><p>In-app reminders appear for the assigned person on the due or follow-up date, including overdue work. Read reminders remain visible until the work is completed or rescheduled.</p><p>Email delivery needs a connected sending account. Email is not active yet; the app will not label an email as sent until delivery has been confirmed.</p></section><WorkflowRulesPanel rules={s.workflowRules} isOwner={session.isOwner} busy={busy} onSave={rules=>mutate('workflowRulesSave',rules,'Workflow rules saved')}/><section className="panel access"><h2>Access previews</h2><p>These previews are simulations for checking the design; member permissions above control real access.</p><select aria-label="Preview role" value={role} onChange={e=>{setRole(e.target.value as ViewRole);setScope(e.target.value==='Client'?data.companies[0]?.id||'':data.suppliers[0]?.id||'')}}>{['Owner','Team','Client','Supplier'].map(x=><option key={x}>{x}</option>)}</select><button onClick={()=>go('Overview')}>Explore preview</button></section><section className="panel access"><h2>Lists &amp; dropdowns</h2><p>Customize the dropdown choices used across contacts, deals, projects, documents and touchpoints. Renaming an option updates existing records automatically.</p><div className="list-manager-grid"><div className="list-manager-card"><div className="list-manager-head"><strong>Contact types</strong><button type="button" className="mini-btn" disabled={!previewInteractive||busy} onClick={()=>open('contactTypeSave')}>+ Add</button></div><div className="list-manager-items">{(s.contactTypes||[]).map(t=><div className="list-manager-row" key={t.id}><span>{t.name}</span><div className="list-manager-actions"><button type="button" className="text-button" disabled={!previewInteractive||busy} onClick={()=>open('contactTypeSave',t.id)}>Rename</button>{(s.contactTypes||[]).length>1&&<button type="button" className="text-button" disabled={!previewInteractive||busy} onClick={()=>mutate('listItemRemove',{list:'contactTypes',value:t.id},`Removed "${t.name}"`)}>Remove</button>}</div></div>)}</div></div>{[{key:'workRoles',title:'Work roles (hats)',items:workRoles},{key:'docTypes',title:'Document types',items:docTypeList},{key:'touchpointChannels',title:'Touchpoint channels',items:touchpointChannelList},{key:'projectStatuses',title:'Project statuses',items:projectStatusList}].map(grp=><div className="list-manager-card" key={grp.key}><div className="list-manager-head"><strong>{grp.title}</strong><button type="button" className="mini-btn" disabled={!previewInteractive||busy} onClick={()=>open('listItemSave',`${grp.key}::`)}>+ Add</button></div><div className="list-manager-items">{grp.items.map(item=><div className="list-manager-row" key={item}><span>{item}</span><div className="list-manager-actions">{!(grp.key==='projectStatuses'&&item==='Complete')&&<button type="button" className="text-button" disabled={!previewInteractive||busy} onClick={()=>open('listItemSave',`${grp.key}::${item}`)}>Rename</button>}{grp.items.length>1&&!(grp.key==='projectStatuses'&&item==='Complete')&&<button type="button" className="text-button" disabled={!previewInteractive||busy} onClick={()=>mutate('listItemRemove',{list:grp.key,value:item},`Removed "${item}"`)}>Remove</button>}</div></div>)}</div></div>)}<div className="list-manager-card"><div className="list-manager-head"><strong>Task statuses</strong><button type="button" className="mini-btn" disabled={!previewInteractive||busy} onClick={()=>open('statusSave')}>+ Add</button></div><div className="list-manager-items">{s.taskStatuses.map(st=><div className="list-manager-row" key={st.name}><span>{st.name} <small>({st.category})</small></span><div className="list-manager-actions"><button type="button" className="text-button" disabled={!previewInteractive||busy} onClick={()=>open('statusSave',st.name)}>Rename</button></div></div>)}</div></div></div></section>{editable&&<section className="panel access"><h2>Start fresh</h2><p>Reset all business records, custom task statuses and directory entries that have no member access. Your owner account, configured member access, security log and recovery copies are preserved.</p><button className="danger-button" onClick={()=>open('clear')}>Clear workspace</button></section>}</>}
 </>}
 </div></AppShell>
 <ResponsiveModal open={Boolean(modal)} onOpenChange={(next)=>{if(!next&&!busy)closeModal()}} title={titles[modal]||''} dismissible={!busy}>
  {modal&&<form onSubmit={e=>{e.preventDefault();if(modal==='meeting'||modal==='meetingEdit'){const title=String(form.title||'').trim();if(!title){setError('Enter a meeting title.');return}const startTime=form.startTime||'10:00';const endTime=form.endTime||'11:00';if(endTime<=startTime){setError('End time must be after start time.');return}const attendees=String(form.attendees||'').split(',').map(x=>x.trim()).filter(Boolean);if(modal==='meetingEdit'){updateMeeting(target,{title,date:form.date||today,startTime,endTime,status:(form.status as Meeting['status'])||'Scheduled',owner:form.owner||currentPerson||session.name,hat:form.hat||undefined,attendees,locationOrLink:String(form.locationOrLink||'').trim()||undefined,agenda:String(form.agenda||'').trim()||undefined,companyId:form.companyId||undefined,brandId:form.brandId||undefined,opportunityId:form.opportunityId||undefined,projectId:form.projectId||undefined},'Meeting updated');}else{const nextM:Meeting={id:crypto.randomUUID(),title,date:form.date||today,startTime,endTime,owner:form.owner||currentPerson||session.name,hat:form.hat||undefined,attendees,locationOrLink:String(form.locationOrLink||'').trim()||undefined,agenda:String(form.agenda||'').trim()||undefined,status:'Scheduled',companyId:form.companyId||undefined,brandId:form.brandId||undefined,opportunityId:form.opportunityId||undefined,projectId:form.projectId||undefined,createdBy:session.name,createdAt:new Date().toISOString()};editMeetings([nextM,...meetings],'Meeting scheduled');}if(!signed)closeModal();return}if(modal==='startDelivery'){mutate('startDelivery',{opportunityId:target,leadId:form.leadId,templateId:form.templateId},'Delivery project opened');return}const values:Record<string,unknown>={};for(const f of fields[modal]){if(!session.financials&&['cost','budget','value','mrc','otc'].includes(f.name)){if(modal==='project'||modal==='opportunity')values[f.name]=0;continue;}const value=form[f.name]||'';if(!f.optional&&!value.trim()){setError(`Enter ${f.label.toLowerCase()}.`);return;}values[f.name]=value;}const missingReq=(fields[modal]||[]).find(f=>f.searchable&&!f.optional&&!String(form[f.name]||'').trim());if(missingReq){setError(`Select ${missingReq.label.toLowerCase()}.`);return}if(target&&modal!=='noteToTask'&&modal!=='listItemSave')values.id=target;if(modal==='listItemSave'){values.list=form.list||'';values.oldValue=form.oldValue||'';}if(modal==='noteToTask')values.noteId=form.noteId||target;if(modal==='project'&&form.opportunityId)values.opportunityId=form.opportunityId;if(modal==='touchpoint')values.createFollowupTask=createFollowupTask;if(modal==='doc'){values.pinned=docPinned;values.links=modalDocLinks;}if(modal==='docEdit'){values.links=modalDocLinks;}if(modal==='note'){values.pinned=notePinned;values.confidential=session.isOwner?noteConfidential:false;values.locked=noteLocked;if(noteLocked)values.passcode=notePasscode;values.links=modalLinks;}if(modal==='noteEdit'){values.links=modalLinks;if(session.isOwner)values.confidential=noteConfidential;values.locked=noteLocked;if(notePasscode)values.passcode=notePasscode;if(unlockedNotes[target]?.passcode)values.currentPasscode=unlockedNotes[target].passcode;}if(modal==='task'||modal==='taskEdit'||modal==='noteToTask'){values.links=modalLinks;}if(modal==='member'){values.coOwner=memberCoOwner;values.sections=memberSections;values.canEdit=memberEdit;values.financials=memberFinancial;values.scopeMode=memberScope;values.companyIds=memberCompanies;values.brandIds=memberBrands;values.projectIds=memberProjects;}if(modal==='statusSave')values.oldName=form.oldName||'';mutate(modal,values,undefined,editBaseValuesRef.current?{baseValues:editBaseValuesRef.current}:undefined)}}>{modal==='startDelivery'&&activeDeal&&<div className="handoff-summary"><strong>{cname(activeDeal.companyId)} · {activeDeal.brandId?bname(activeDeal.brandId):'Brand missing'}</strong><p>Scope: {activeDeal.deliveryScope||'Missing'}</p><p>Start: {activeDeal.deliveryStart?date(activeDeal.deliveryStart):'Missing'} · Due: {activeDeal.deliveryDue?date(activeDeal.deliveryDue):'Missing'}</p><p>{(s.documents||[]).filter(d=>d.links.some(l=>l.type==='opportunity'&&l.id===activeDeal.id)).length} linked deal documents</p><p>Use Edit deal to fill in missing details before handoff.</p><ol>{deliveryTemplates(s).find(t=>t.id===form.templateId)?.steps.map(step=><li key={step}>{step}</li>)}</ol></div>}{(modal==='meeting'||modal==='meetingEdit')&&<p className="form-note">Meetings appear separately from to-dos on Calendar and My Day. After a meeting, you can log it as a CRM touchpoint or spin off a follow-up to-do in one click.</p>}{modal==='contactTypeSave'&&<p className="form-note">Choose a clear category such as Client, Agency, Supplier or Partner. Changes update the contact-type choices and filter labels throughout the workspace.</p>}{modal==='templateSave'&&<p className="form-note">Put tasks in the order they should happen. Move lines to reorder the steps. Each task depends on the previous one. Existing projects stay unchanged.</p>}{modal==='project'&&<p className="form-note">Creates a project and a linked task sequence. Review each task’s deadline after creation; template tasks initially use the project due date.</p>}{modal==='project'&&session.isOwner&&<button type="button" className="text-button" onClick={()=>{closeModal();go('Project templates')}}>Manage Project Templates</button>}{['project','projectEdit','task','taskEdit','noteToTask','waiting','waitingEdit','contact','contactEdit','touchpoint','touchpointEdit','opportunity','dealEdit'].includes(modal)&&<p className="form-note">Created by is recorded automatically as {session.name}. Owner is the person responsible; their role describes the hat they wear for this assignment. It does not change their access permissions.</p>}{['note','noteEdit'].includes(modal)&&<p className="form-note">Notes hold lasting context with author/date attribution and edit history. Multi-linked notes only appear to members who have permission for every linked record.</p>}{['doc','docEdit'].includes(modal)&&<p className="form-note">Document links stay subject to both app permissions and the external file provider&apos;s permissions. Changing a document URL increments its version and clears prior approval.</p>}{modal==='noteToTask'&&<p className="form-note">Creates a shared workspace task linked back to this note. Completing or rescheduling it updates My Day, reminders and all linked views.</p>}{modal==='projectEdit'&&<p className="form-note">Changing project dates updates the project window only; task deadlines stay as assigned until rescheduled in the delivery board.</p>}{modal==='statusSave'&&<p className="form-note">Renaming updates existing tasks. The completion meaning controls blockers and progress; labels can be customized freely.</p>}{modal==='person'&&<p className="form-note">Adds a person to owner dropdowns. This does not invite them or grant access.</p>}{modal==='personEdit'&&<p className="form-note">Renaming a person updates their owner name across assigned records. Updating an email also updates their app sign-in email if they already have member access.</p>}{modal==='decision'&&<p className="form-note">Record a decision already received from the named reviewer. This does not act as their approval or send a message.</p>}{modal==='listItemSave'&&<p className="form-note">Changes apply across the workspace immediately. Renaming an option updates existing records automatically.</p>}{modal==='company'&&<DuplicateWarningBanner entityLabel="company" matches={findCompanyDuplicates(s,{name:form.name})} busy={busy} onMerge={targetId=>mutate('mergeRecord',{kind:'company',targetId,incoming:form},'Merged into existing company')}/>}{modal==='contact'&&<DuplicateWarningBanner entityLabel="contact" matches={findContactDuplicates(s,{name:form.name,email:form.email,phone:form.phone})} busy={busy} onMerge={targetId=>mutate('mergeRecord',{kind:'contact',targetId,incoming:form},'Merged into existing contact')}/>}{modal==='opportunity'&&<DuplicateWarningBanner entityLabel="deal" matches={findDealDuplicates(s,{name:form.name,companyId:form.companyId})} busy={busy} onMerge={targetId=>mutate('mergeRecord',{kind:'opportunity',targetId,incoming:form},'Merged into existing deal')}/>}<div className="form-grid">{fields[modal]?.filter(f=>session.financials||!['cost','budget','value','mrc','otc'].includes(f.name)).filter(f=>modal!=='approvalEdit'||form.decisionStatus==='Pending'||!['reviewer','note','documentId'].includes(f.name)).map(f=>f.options&&f.searchable?<div key={f.name} className={f.type==='textarea'?'form-field full':'form-field'}><span className="form-label-head"><span>{f.label}</span>{f.optional&&<small className="optional-tag">Optional</small>}</span><CreatableSelect value={form[f.name]||''} onChange={v=>setFormSelection(f.name,v)} options={f.options} emptyOptionLabel={f.emptyLabel} onCreate={f.onCreate} createLabel={f.createLabel} disabled={busy} ariaLabel={f.label}/></div>:<label key={f.name} className={f.type==='textarea'?'full':''}><span className="form-label-head"><span>{f.label}</span>{f.optional&&<small className="optional-tag">Optional</small>}</span>{f.options?<select required={!f.optional} value={form[f.name]||''} onChange={e=>setFormSelection(f.name,e.target.value)}>{!f.optional&&<option value="" disabled>Select…</option>}{f.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:f.type==='textarea'?<textarea required={!f.optional} maxLength={modal==='templateSave'?20000:modal==='note'||modal==='noteEdit'?10000:1000} value={form[f.name]||''} onChange={e=>setForm({...form,[f.name]:e.target.value})}/>:<input required={!f.optional} maxLength={modal==='doc'||modal==='docEdit'?2000:1000} min={f.type==='number'?0:undefined} type={f.type||'text'} value={form[f.name]||''} onChange={e=>{const v=e.target.value;setForm(prev=>{const next={...prev,[f.name]:v};if((modal==='opportunity'||modal==='dealEdit')&&['mrc','otc','siteCount'].includes(f.name)){const calc=(m:string,o:string,sites:string)=>(Number(m||0)*12+Number(o||0))*Math.max(1,Number(sites||1));const wasAuto=!prev.value||prev.value==='0'||Number(prev.value)===calc(prev.mrc,prev.otc,prev.siteCount);const nextVal=calc(next.mrc,next.otc,next.siteCount);if(wasAuto)next.value=nextVal>0?String(nextVal):'';}return next;});}}/>}</label>)}</div>{modal==='doc'&&<div className="permission-list"><label><input type="checkbox" checked={docPinned} onChange={e=>setDocPinned(e.target.checked)}/>Pin key document (e.g., brief or signed contract)</label></div>}{['doc','docEdit'].includes(modal)&&<LinkedRecordsPicker key={`doc-${modal}-${target}`} title="Related Records" helper="Link to companies, brands, deals, or projects. Project links automatically surface on the company & brand." groups={docLinkPickerGroups} selected={modalDocLinks} onToggle={toggleModalDocLink}/>}{['note','noteEdit'].includes(modal)&&<div className="permission-list">{modal==='note'&&<label><input type="checkbox" checked={notePinned} onChange={e=>setNotePinned(e.target.checked)}/>Pin note to top</label>}{session.isOwner&&<label><input type="checkbox" checked={noteConfidential} onChange={e=>setNoteConfidential(e.target.checked)}/>Owner-only confidential note (hidden from team members even on linked records)</label>}<label><input type="checkbox" checked={noteLocked} onChange={e=>{setNoteLocked(e.target.checked);if(!e.target.checked)setNotePasscode('');}}/>Lock note with a passcode (requires passcode to view)</label>{noteLocked&&<label style={{width:'100%',flexDirection:'column',alignItems:'stretch',gap:'4px'}}><span>{modal==='noteEdit'&&s.notes?.find(n=>n.id===target)?.locked?'New passcode (leave blank to keep current passcode)':'Note passcode (min 4 characters)'}</span><input type="password" minLength={modal==='noteEdit'&&s.notes?.find(n=>n.id===target)?.locked?0:4} required={!(modal==='noteEdit'&&s.notes?.find(n=>n.id===target)?.locked)} placeholder={modal==='noteEdit'&&s.notes?.find(n=>n.id===target)?.locked?'Leave blank to keep existing passcode…':'Enter passcode…'} value={notePasscode} onChange={e=>setNotePasscode(e.target.value)} style={{width:'100%',maxWidth:'320px'}}/></label>}</div>}{['note','noteEdit','task','taskEdit','noteToTask'].includes(modal)&&<LinkedRecordsPicker key={`rec-${modal}-${target}`} title="Linked Records" helper={modal==='note'||modal==='noteEdit'?'Attach this note to a project, contact, brand, or company. Project links already appear under its company & brand.':modal==='noteToTask'?'Attach this to-do to a project, contact, brand, or company. Project links already appear under its company & brand.':'Optional — attach to a project, contact, brand, or company, or leave unlinked as a personal My Day to-do.'} groups={linkPickerGroups} selected={modalLinks} onToggle={toggleModalLink}/>}{modal==='member'&&<><label>Workspace role<select value={memberCoOwner?'co-owner':'member'} onChange={e=>setMemberCoOwner(e.target.value==='co-owner')}><option value="member">Member</option><option value="co-owner">Co-owner</option></select></label>{memberCoOwner?<p className="form-note">Co-owners can manage permissions and access all records, including confidential notes, finances, and backups and restores.</p>:<><h3>Record Access</h3><label>Scope<select value={memberScope} onChange={e=>setMemberScope(e.target.value)}><option value="selected">Only Selected Companies, Brands Or Projects</option><option value="all">All Workspace Records (Including Future Records)</option></select></label>{memberScope==='selected'&&<div className="scope-picker"><p>A company grants all its brands and projects. A brand grants its projects and CRM records. A project grants only its delivery records. No selection means no business records.</p>{[{label:'Companies',items:s.companies,selected:memberCompanies,set:setMemberCompanies},{label:'Brands',items:s.brands,selected:memberBrands,set:setMemberBrands},{label:'Projects',items:s.projects,selected:memberProjects,set:setMemberProjects}].map(group=><fieldset key={group.label}><legend>{group.label}</legend>{group.items.map(item=><label key={item.id}><input type="checkbox" checked={group.selected.includes(item.id)} onChange={e=>group.set(e.target.checked?[...group.selected,item.id]:group.selected.filter(x=>x!==item.id))}/>{item.name}</label>)}</fieldset>)}</div>}<p className="form-note">These settings prepare app membership. They do not send an invitation or change site sharing.</p><div className="permission-list">{nav.filter(([label])=>!['People','Project templates','Access design','Backups & exports'].includes(label)).map(([label])=><label key={label}><input type="checkbox" checked={memberSections.includes(label)} onChange={e=>setMemberSections(e.target.checked?[...memberSections,label]:memberSections.filter(x=>x!==label))}/>{label}</label>)}</div><div className="permission-list"><label><input type="checkbox" checked={memberEdit} onChange={e=>setMemberEdit(e.target.checked)}/>Allow edits in permitted sections</label><label><input type="checkbox" checked={memberFinancial} onChange={e=>setMemberFinancial(e.target.checked)}/>Show financial values and permitted activity details</label></div></>}</>}{modal==='touchpoint'&&<><div className="permission-list"><label><input type="checkbox" checked={createFollowupTask} onChange={e=>setCreateFollowupTask(e.target.checked)}/>Also create a linked follow-up task in My Day (prevents duplicate reminders)</label></div><p className="form-note">This date puts the follow-up in the assigned person&apos;s My Day and notification inbox. Email delivery is pending connection.</p></>}{error&&<p className="error" role="alert">{error}</p>}<div className="modal-actions"><Button type="button" variant="outline" disabled={busy} onClick={closeModal}>Cancel</Button><Button type="submit" disabled={busy}>{busy?'Saving…':modal==='startDelivery'?'Start Delivery':'Save'}</Button></div></form>}
 </ResponsiveModal>
 <ResponsiveModal open={quickLogOpen} onOpenChange={(next)=>{if(!next&&!busy){clearTransientErrors();setQuickLogOpen(false)}}} title="Quick Log" dismissible={!busy}>
  <div className="quick-log-tabs" role="tablist" aria-label="Quick log entry type">{(['touchpoint','followup','todo'] as const).map(tab=><button key={tab} type="button" role="tab" aria-selected={quickLogTab===tab} className={quickLogTab===tab?'selected':''} onClick={()=>{clearTransientErrors();setQuickLogTab(tab)}}>{tab==='touchpoint'?'Touchpoint':tab==='followup'?'Deal Follow-up':'To-do'}</button>)}</div>
  <form onSubmit={async e=>{e.preventDefault();if(!previewInteractive||busy)return;if(quickLogTab==='touchpoint'){const summary=String(quickLogForm.summary||'').trim();if(!summary||!quickLogForm.companyId){setError('Select a client and enter what happened.');return;}await mutate('touchpoint',{companyId:quickLogForm.companyId,contactId:'',opportunityId:quickLogForm.opportunityId||'',projectId:'',channel:quickLogForm.channel||'Email',owner:quickLogForm.owner||currentPerson||session.person||s.people[0]?.name||'',hat:'Sales',summary,nextAction:String(quickLogForm.nextAction||'').trim()||'Follow up',followup:quickLogForm.date||today,createFollowupTask:true},'Touchpoint logged');setQuickLogOpen(false);return;}if(quickLogTab==='followup'){const opp=s.opportunities.find(o=>o.id===quickLogForm.opportunityId);if(!opp){setError('Select a deal.');return;}const nextDate=quickLogForm.date||addDays(today,3);const nextAct=String(quickLogForm.nextAction||'').trim()||opp.nextAction||'Follow up';await mutate('dealEdit',{id:opp.id,name:opp.name,brandId:opp.brandId||'',supplierId:opp.supplierId||'',referredBy:opp.referredBy||'',siteCount:opp.siteCount||0,mrc:opp.mrc||0,otc:opp.otc||0,owner:opp.owner,hat:opp.hat||'Sales',...(session.financials?{value:opp.value}:{}),nextAction:nextAct,nextActionDate:nextDate,retargetDate:opp.retargetDate||''},`Follow-up set for ${date(nextDate)}`);setQuickLogOpen(false);return;}const tName=String(quickLogForm.todoName||'').trim();if(!tName){setError('Enter a to-do name.');return;}const pid=quickLogForm.projectId||'';await mutate('task',{projectId:pid,name:tName,owner:quickLogForm.owner||currentPerson||session.person||s.people[0]?.name||'',hat:quickLogForm.hat||'General',supplierId:'',due:quickLogForm.date||today,dependsOn:'',links:pid?[{type:'project',id:pid}]:[]},'To-do created');setQuickLogOpen(false);}}>
   {modal==='company'&&<DuplicateWarningBanner entityLabel="company" matches={findCompanyDuplicates(s,{name:form.name})} busy={busy} onMerge={targetId=>mutate('mergeRecord',{kind:'company',targetId,incoming:form},'Merged into existing company')}/>}{modal==='contact'&&<DuplicateWarningBanner entityLabel="contact" matches={findContactDuplicates(s,{name:form.name,email:form.email,phone:form.phone})} busy={busy} onMerge={targetId=>mutate('mergeRecord',{kind:'contact',targetId,incoming:form},'Merged into existing contact')}/>}{modal==='opportunity'&&<DuplicateWarningBanner entityLabel="deal" matches={findDealDuplicates(s,{name:form.name,companyId:form.companyId})} busy={busy} onMerge={targetId=>mutate('mergeRecord',{kind:'opportunity',targetId,incoming:form},'Merged into existing deal')}/>}<div className="form-grid">
    {quickLogTab==='touchpoint'&&<>
     <label>Company<select value={quickLogForm.companyId||''} onChange={e=>setQuickLogForm(f=>({...f,companyId:e.target.value,opportunityId:''}))}>{orderedCompanies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
     <label>Deal (optional)<select value={quickLogForm.opportunityId||''} onChange={e=>setQuickLogForm(f=>({...f,opportunityId:e.target.value}))}><option value="">Not linked</option>{s.opportunities.filter(o=>o.companyId===quickLogForm.companyId).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
     <label>Channel<select value={quickLogForm.channel||'Email'} onChange={e=>setQuickLogForm(f=>({...f,channel:e.target.value}))}>{channelOpts.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
     <label>Follow-up date<input type="date" value={quickLogForm.date||today} onChange={e=>setQuickLogForm(f=>({...f,date:e.target.value}))}/></label>
     <label className="full">What happened?<textarea required placeholder="Summary of call, visit, or message…" value={quickLogForm.summary||''} onChange={e=>setQuickLogForm(f=>({...f,summary:e.target.value}))}/></label>
     <label className="full">Next action<input type="text" placeholder="e.g. Send revised proposal" value={quickLogForm.nextAction||''} onChange={e=>setQuickLogForm(f=>({...f,nextAction:e.target.value}))}/></label>
    </>}
    {quickLogTab==='followup'&&<>
     <label className="full">Deal<select required value={quickLogForm.opportunityId||''} onChange={e=>setQuickLogForm(f=>({...f,opportunityId:e.target.value}))}>{s.opportunities.filter(o=>o.stage!=='Lost').map(o=><option key={o.id} value={o.id}>{o.name} ({cname(o.companyId)})</option>)}</select></label>
     <label className="full">Next action<input type="text" placeholder="e.g. Call client for feedback" value={quickLogForm.nextAction||''} onChange={e=>setQuickLogForm(f=>({...f,nextAction:e.target.value}))}/></label>
     <label className="full">Follow-up date<input type="date" required value={quickLogForm.date||today} onChange={e=>setQuickLogForm(f=>({...f,date:e.target.value}))}/></label>
     <div className="full actions"><button type="button" className="mini-btn" onClick={()=>setQuickLogForm(f=>({...f,date:addDays(today,3)}))}>+3 days</button><button type="button" className="mini-btn" onClick={()=>setQuickLogForm(f=>({...f,date:addDays(today,7)}))}>Next week</button></div>
    </>}
    {quickLogTab==='todo'&&<>
     <label className="full">To-do<input type="text" required placeholder="What needs to get done?" value={quickLogForm.todoName||''} onChange={e=>setQuickLogForm(f=>({...f,todoName:e.target.value}))}/></label>
     <label>Project<select value={quickLogForm.projectId||''} onChange={e=>setQuickLogForm(f=>({...f,projectId:e.target.value}))}><option value="">Standalone My Day to-do</option>{s.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
     <label>Due date<input type="date" required value={quickLogForm.date||today} onChange={e=>setQuickLogForm(f=>({...f,date:e.target.value}))}/></label>
     <label>Owner<select value={quickLogForm.owner||''} onChange={e=>setQuickLogForm(f=>({...f,owner:e.target.value}))}>{ownerOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    </>}
   </div>
   {error&&<p className="error" role="alert">{error}</p>}
   <div className="modal-actions"><Button type="button" variant="outline" disabled={busy} onClick={()=>{clearTransientErrors();setQuickLogOpen(false)}}>Cancel</Button><Button type="submit" disabled={!previewInteractive||busy}>{busy?'Saving…':'Save'}</Button></div>
  </form>
 </ResponsiveModal>
 <DealHandoffModal open={Boolean(handoffDeal)} deal={handoffDeal} state={s} today={today} financials={session.financials} busy={busy} onClose={()=>setHandoffDealId('')} onSubmit={payload=>mutate('dealHandoff',payload)}/>
 <QuickNoteModal open={quickNoteOpen} mode={quickNoteMode} onClose={()=>{setQuickNoteOpen(false);setEditingQuickNote(null);setQuickNoteMode('compose');}} state={s} accountKey={session.id||'anon'} currentPerson={activePersonName} today={today} busy={busy} online={online} queuedCount={offlineQueueCount} editingNote={editingQuickNote} onSave={saveQuickNote} onLink={linkQuickNote} onUndo={nid=>mutate('quickNoteUndo',{id:nid},'Undid items created from Quick Note',{skipUndo:true})}/>
 <ConflictModal open={Boolean(saveConflict)} conflict={saveConflict?.conflict||null} busy={busy} onClose={()=>setSaveConflict(null)} onUseTheirs={()=>{setSaveConflict(null);setModal('');void reloadWorkspace();}} onKeepMine={()=>{if(!saveConflict)return;const {action,values,successMessage,expectedRevision,baseValues}=saveConflict;setSaveConflict(null);void mutate(action,values,successMessage,{expectedRevision,baseValues,forceOverwrite:true});}}/>
 <SideDrawer open={Boolean(timelineModal)} onClose={()=>setTimelineModal(null)} eyebrow="RECORD TIMELINE" title={timelineModal?.title||''} subtitle={timelineModal?timelineModal.targetType:''}>{timelineModal&&(()=>{const rec=timelineModal.targetType==='task'?s.tasks.find(x=>x.id===timelineModal.targetId):timelineModal.targetType==='waiting'?s.waiting.find(x=>x.id===timelineModal.targetId):timelineModal.targetType==='approval'?s.approvals.find(x=>x.id===timelineModal.targetId):timelineModal.targetType==='opportunity'?s.opportunities.find(x=>x.id===timelineModal.targetId):undefined;const assignMeta=rec&&'assignment'in rec?rec.assignment:undefined;const recOwner=rec&&'owner'in rec?rec.owner:undefined;const assignable=timelineModal.targetType==='task'||timelineModal.targetType==='waiting'||timelineModal.targetType==='approval'||timelineModal.targetType==='opportunity';return <RecordTimeline state={s} targetType={timelineModal.targetType} targetId={timelineModal.targetId} currentPerson={activePersonName} people={s.people} editable={previewInteractive} busy={busy} assignment={assignMeta} canRespondAssignment={Boolean(assignable&&assignMeta&&recOwner===activePersonName)} onAddComment={(tt,tid,text)=>mutate('timelineComment',{targetType:tt,targetId:tid,text},'Comment added')} onRespondAssignment={assignable?(decision,reason,newOwner)=>mutate('assignmentRespond',{targetType:timelineModal.targetType,targetId:timelineModal.targetId,decision,reason,newOwner},`Assignment ${decision}ed`):undefined}/>;})()}</SideDrawer>
 <ClientStatusReport open={Boolean(clientReportProjectId||clientReportDealId)} onClose={()=>{setClientReportProjectId('');setClientReportDealId('');}} state={s} project={clientReportProjectId?s.projects.find(p=>p.id===clientReportProjectId)||null:null} opportunity={clientReportDealId?s.opportunities.find(o=>o.id===clientReportDealId)||null:null} canFinancials={session.financials} today={today}/>
 <CsvImportModal open={csvImportOpen} onClose={()=>setCsvImportOpen(false)} state={s} defaultOwner={activePersonName} busy={busy} initialEntity={csvImportEntity} onCommit={handleCsvCommit}/>
 {activeRecord&&page!=='My Day'&&<UnifiedRecordPanel state={s} record={activeRecord} variant="overlay" currentPerson={activePersonName} today={today} editable={previewInteractive} busy={busy} onClose={()=>setActiveRecord(null)} onQuickAction={handleUnifiedPanelAction} onAddComment={(tt,tid,text)=>mutate('timelineComment',{targetType:tt,targetId:tid,text},'Comment added')} onRespondAssignment={(tt,tid,decision,reason,newOwner)=>mutate('assignmentRespond',{targetType:tt,targetId:tid,decision,reason,newOwner},`Assignment ${decision}ed`)} onSelectRecord={next=>setActiveRecord(next)} onOpenAccountThread={openAccountThread}/>}
 <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} state={s} signed={signed} role={role} scope={scope} financials={session.financials} onSelect={item=>{if(item.type==='supplier'&&can('Suppliers')){go('Suppliers');setSearch(item.title);setSourceRecord(`supplier:${item.id}`);return}if(item.type==='project'&&can('Projects')){go('Projects');setSelected(item.id);return}if(item.type==='opportunity'&&can('CRM Pipeline')){go('CRM Pipeline');setSelectedDeal(item.id);return}if(item.type==='company'&&can('Companies & brands')){go('Companies & brands');setOverviewCompanyId(item.id);setOverviewBrandId('');return}if(item.type==='brand'&&can('Companies & brands')&&item.companyId){go('Companies & brands');setOverviewCompanyId(item.companyId);setOverviewBrandId(item.id);return}if(item.type==='document'&&can('Documents')){go('Documents');return}if(item.projectId&&can('Projects')&&(item.type==='task'||item.type==='note')){go('Projects');setSelected(item.projectId);return}go(can(item.section)?item.section:'My Day')}}/>
 </div>
}
