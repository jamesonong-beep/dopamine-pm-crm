import {day,type Attribution,type Person} from './model';
import {extractMentions} from './timeline';

export const quickNoteLinkTypes=['opportunity','project','contact','meeting'] as const;
export type QuickNoteLinkType=(typeof quickNoteLinkTypes)[number];

export type QuickNoteLink={type:QuickNoteLinkType;id:string};

export type QuickNoteCreatedItem={
 kind:'task'|'meeting'|'decision'|'waiting'|'touchpoint';
 id:string;
 label:string;
 owner:string;
 defaultedOwner?:boolean;
};

export type QuickNote=Attribution&{
 id:string;
 clientId?:string;
 text:string;
 writer:string;
 writerId?:string;
 link?:QuickNoteLink;
 createdItems?:QuickNoteCreatedItem[];
 linkedAt?:string;
};

export type ParsedQuickNoteLine={
 raw:string;
 tag:'todo'|'sched'|'decision'|'wait';
 title:string;
 owner:string;
 defaultedOwner:boolean;
 date:string;
 time?:string;
 mentions:string[];
};

const WEEKDAYS:Record<string,number>={sun:0,sunday:0,mon:1,monday:1,tue:2,tuesday:2,wed:3,wednesday:3,thu:4,thursday:4,fri:5,friday:5,sat:6,saturday:6};

function addDays(baseIso:string, offset:number):string{
 const d=new Date(`${baseIso}T00:00:00Z`);
 d.setUTCDate(d.getUTCDate()+offset);
 return d.toISOString().slice(0,10);
}

function stripTrailingPrep(text:string):string{
 return text.replace(/\s+\b(?:by|on|at|for|due)\s*$/i,'').trim();
}

function parseDateToken(text:string, today:string):{date:string;cleaned:string}{
 // Explicit YYYY-MM-DD
 const iso=text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
 if(iso)return {date:iso[1],cleaned:stripTrailingPrep(text.replace(iso[0],'').trim())};
 // +Nd offset
 const plus=text.match(/\+(\d{1,2})d\b/i);
 if(plus)return {date:addDays(today,Number(plus[1])),cleaned:stripTrailingPrep(text.replace(plus[0],'').trim())};
 // today / tomorrow
 if(/\btoday\b/i.test(text))return {date:today,cleaned:stripTrailingPrep(text.replace(/\btoday\b/i,'').trim())};
 if(/\btomorrow\b/i.test(text))return {date:addDays(today,1),cleaned:stripTrailingPrep(text.replace(/\btomorrow\b/i,'').trim())};
 // Weekday name (next occurrence)
 const wd=text.match(/\b(mon|monday|tue|tuesday|wed|wednesday|thu|thursday|fri|friday|sat|saturday|sun|sunday)\b/i);
 if(wd){
  const target=WEEKDAYS[wd[1].toLowerCase()];
  const base=new Date(`${today}T00:00:00Z`);
  const diff=((target-base.getUTCDay())+7)%7||7;
  return {date:addDays(today,diff),cleaned:stripTrailingPrep(text.replace(wd[0],'').trim())};
 }
 return {date:today,cleaned:text.trim()};
}

function parseTimeToken(text:string):{time?:string;cleaned:string}{
 const hhmm=text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
 if(hhmm){
  const h=hhmm[1].padStart(2,'0');
  return {time:`${h}:${hhmm[2]}`,cleaned:text.replace(hhmm[0],'').trim()};
 }
 const ampm=text.match(/\b(1[0-2]|0?[1-9])\s*(am|pm)\b/i);
 if(ampm){
  let h=Number(ampm[1]);
  const isPm=ampm[2].toLowerCase()==='pm';
  if(isPm&&h<12)h+=12;
  if(!isPm&&h===12)h=0;
  return {time:`${String(h).padStart(2,'0')}:00`,cleaned:text.replace(ampm[0],'').trim()};
 }
 return {cleaned:text.trim()};
}

export function parseQuickNoteLines(text:string, people:Person[], writer:string, today=day()):ParsedQuickNoteLine[]{
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 const out:ParsedQuickNoteLine[]=[];
 for(const raw of lines){
  const m=raw.match(/^\/(todo|sched|decision|wait)\b\s*(.*)$/i);
  if(!m)continue;
  const tag=m[1].toLowerCase() as ParsedQuickNoteLine['tag'];
  let rest=m[2].trim();
  if(!rest)continue;
  const mentions=extractMentions(rest,people);
  const explicitOwner=mentions[0]||'';
  const owner=explicitOwner||writer;
  const defaultedOwner=!explicitOwner;
  // Strip @mention tokens from title if they matched a known person
  for(const person of people){
   const first=person.name.split(/\s+/)[0]||'';
   rest=rest.replace(new RegExp(`@${person.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}`,'ig'),'');
   if(first)rest=rest.replace(new RegExp(`(^|\\s)@${first.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?![\\w])`,'ig'),'$1');
  }
  const timeRes=tag==='sched'?parseTimeToken(rest):{cleaned:rest,time:undefined};
  const dateRes=parseDateToken(timeRes.cleaned,today);
  const title=dateRes.cleaned.replace(/\s{2,}/g,' ').trim()||m[2].trim();
  out.push({
   raw,
   tag,
   title,
   owner,
   defaultedOwner,
   date:dateRes.date,
   ...(timeRes.time?{time:timeRes.time}:{}),
   mentions
  });
 }
 return out;
}
