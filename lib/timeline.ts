import type {Person,State} from './model';

export const timelineTargetTypes=['opportunity','project','task','waiting','approval','contact','company'] as const;
export type TimelineTargetType=(typeof timelineTargetTypes)[number];

export const timelineEntryKinds=['change','comment','note','decision','assignment','handoff','approval'] as const;
export type TimelineEntryKind=(typeof timelineEntryKinds)[number];

export type TimelineEntry={
 id:string;
 targetType:TimelineTargetType;
 targetId:string;
 kind:TimelineEntryKind;
 text:string;
 actor:string;
 at:string;
 field?:string;
 from?:string;
 to?:string;
 mentions?:string[];
 sourceNoteId?:string;
};

export function extractMentions(text:string, people:Person[]):string[]{
 if(!text||!people.length)return [];
 const lower=text.toLowerCase();
 const found=new Set<string>();
 const sorted=[...people].sort((a,b)=>b.name.length-a.name.length);
 for(const person of sorted){
  const full=person.name.trim();
  if(!full)continue;
  const fullToken=`@${full.toLowerCase()}`;
  const first=full.split(/\s+/)[0]?.toLowerCase()||'';
  const firstToken=first?`@${first}`:'';
  const hasFull=lower.includes(fullToken);
  const hasFirst=Boolean(firstToken&&new RegExp(`(^|[^\\w])${firstToken.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?![\\w])`,'i').test(text));
  if(hasFull||hasFirst)found.add(full);
 }
 return [...found];
}

export function appendTimeline(
 state:State,
 entry:Omit<TimelineEntry,'id'>&{id?:string}
):TimelineEntry{
 state.timelineEntries ||= [];
 const rec:TimelineEntry={
  id:entry.id||crypto.randomUUID(),
  targetType:entry.targetType,
  targetId:entry.targetId,
  kind:entry.kind,
  text:entry.text,
  actor:entry.actor,
  at:entry.at,
  ...(entry.field?{field:entry.field}:{}),
  ...(entry.from!==undefined?{from:entry.from}:{}),
  ...(entry.to!==undefined?{to:entry.to}:{}),
  ...(entry.mentions?.length?{mentions:entry.mentions}:{}),
  ...(entry.sourceNoteId?{sourceNoteId:entry.sourceNoteId}:{})
 };
 state.timelineEntries.unshift(rec);
 if(state.timelineEntries.length>5000)state.timelineEntries=state.timelineEntries.slice(0,5000);
 return rec;
}

export function recordTimeline(state:State, targetType:TimelineTargetType, targetId:string):TimelineEntry[]{
 const direct=(state.timelineEntries||[]).filter(e=>e.targetType===targetType&&e.targetId===targetId);
 const fromNotes:TimelineEntry[]=[];
 if(targetType==='project'||targetType==='contact'){
  for(const note of state.notes||[]){
   if(note.links.some(l=>l.type===targetType&&l.id===targetId)){
    fromNotes.push({
     id:`note:${note.id}`,
     targetType,
     targetId,
     kind:'note',
     text:note.title?`${note.title}: ${note.text}`:note.text,
     actor:note.updatedBy||note.createdBy||'Workspace',
     at:note.updatedAt||note.createdAt||'',
     sourceNoteId:note.id
    });
   }
  }
 }
 const fromQuickNotes:TimelineEntry[]=[];
 if(targetType==='opportunity'||targetType==='project'||targetType==='contact'){
  for(const qn of state.quickNotes||[]){
   if(qn.link?.type===targetType&&qn.link.id===targetId){
    fromQuickNotes.push({
     id:`qnote:${qn.id}`,
     targetType,
     targetId,
     kind:'note',
     text:qn.text,
     actor:qn.writer||qn.createdBy||'Workspace',
     at:qn.updatedAt||qn.createdAt||'',
     sourceNoteId:qn.id
    });
   }
  }
 }
 return [...direct,...fromNotes,...fromQuickNotes].sort((a,b)=>(b.at||'').localeCompare(a.at||''));
}

export function sectionForTimelineTarget(targetType:TimelineTargetType):string{
 switch(targetType){
  case 'opportunity':return 'CRM Pipeline';
  case 'project':return 'Projects';
  case 'task':return 'Projects';
  case 'waiting':return 'Waiting on';
  case 'approval':return 'Approvals';
  case 'contact':return 'Contacts';
  case 'company':return 'Companies & brands';
 }
}
