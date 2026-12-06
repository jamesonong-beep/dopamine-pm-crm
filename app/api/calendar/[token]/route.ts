import {env} from 'cloudflare:workers';
import {normalize,type State} from '../../../../lib/model';
import {allowedState} from '../../../../lib/access';
import {rateLimit,securityLog,HttpError} from '../../../../lib/security-storage';
import {buildPersonalIcsFeed,hashCalendarToken} from '../../../../lib/calendar-feed';

export const dynamic='force-dynamic';

export async function GET(req:Request,ctx:{params:Promise<{token:string}>}){
 try{
  const {token}=await ctx.params;
  const clean=(token||'').trim();
  if(!/^[a-f0-9]{32,128}$/i.test(clean)){
   return new Response('Calendar feed link not found.',{status:404,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  }
  const tokenHash=await hashCalendarToken(clean);
  await rateLimit(`cal:${tokenHash.slice(0,16)}`,'calendar-feed',60);

  const rows=await env.DB!.prepare('SELECT owner,revision,data FROM workspaces').all<{owner:string;revision:number;data:string}>();
  let wasRevoked=false;
  for(const row of rows.results||[]){
   let state:State;
   try{state=normalize(JSON.parse(row.data));}catch{continue;}
   if((state.revokedCalendarTokenHashes||[]).includes(tokenHash)){
    wasRevoked=true;
   }
   const tokens=state.calendarTokens||{};
   for(const [userId,rec] of Object.entries(tokens)){
    if(rec?.tokenHash!==tokenHash)continue;
    // Resolve exact member/owner permissions
    const isPrimaryOwner=userId===row.owner;
    let member=null as NonNullable<State['members']>[number]|null;
    const ownerNameMatches=state.people.filter(p=>p.name.trim().toLowerCase()===rec.personName.trim().toLowerCase());
    let resolvedPersonId:string|undefined=rec.personId||(isPrimaryOwner&&ownerNameMatches.length===1?ownerNameMatches[0].id:undefined);
    if(!isPrimaryOwner){
     const found=(state.members||[]).find(m=>{
      const person=state.people.find(p=>p.id===m.personId);
      return m.personId===userId||(person&&person.name.toLowerCase()===rec.personName.toLowerCase())||`member:${m.email.toLowerCase()}`===userId;
     });
     if(!found){
      // Membership was revoked — deny feed access!
      await securityLog(row.owner,userId,'calendar-feed-denied','revoked-member');
      return new Response('Calendar feed link is invalid or revoked.',{status:410,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
     }
     resolvedPersonId=found.personId;
     member=found.coOwner===true?null:found;
    }
    const visible=allowedState(state,member,userId);
    const origin=new URL(req.url).origin;
    const ics=buildPersonalIcsFeed({state:visible,personId:resolvedPersonId,personName:rec.personName,origin});
    try{await securityLog(row.owner,userId,'calendar-feed-read',`person:${rec.personName}`);}catch{}
    return new Response(ics,{
     status:200,
     headers:{
      'Content-Type':'text/calendar; charset=utf-8',
      'Content-Disposition':'inline; filename="dopamine-calendar.ics"',
      'Cache-Control':'no-store',
      'Referrer-Policy':'no-referrer'
     }
    });
   }
  }
  if(wasRevoked){
   return new Response('Calendar feed link was revoked.',{status:410,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  }
  return new Response('Calendar feed link not found.',{status:404,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 }catch(e){
  if(e instanceof HttpError)return new Response(e.message,{status:e.status,headers:{'Cache-Control':'no-store'}});
  return new Response('Calendar feed unavailable.',{status:500,headers:{'Cache-Control':'no-store'}});
 }
}
