import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import {NextRequest,NextResponse} from 'next/server';
import {hasDashboardSession} from '@/lib/dashboard-session';
import {getResorSupabase} from '@/lib/supabase-resor-server';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const iso=(n:number)=>new Date(n).toISOString().slice(0,10);
const validDate=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&iso(Date.parse(v))===v;
const week=(d:string)=>iso(Date.parse(d)-((new Date(d).getUTCDay()+6)%7)*86400000);
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
async function account(member:string){
 const db=getResorSupabase();
 const {data:m,error:me}=await db.from('family_members').select('id').eq('id',member).eq('member_type','child').eq('is_active',true).maybeSingle();if(me)throw me;if(!m)return null;
 const {data:a,error:ae}=await db.from('vardag_accounts').select('id,is_enabled,require_task_approval').eq('family_member_id',member).maybeSingle();if(ae)throw ae;return a;
}
export async function GET(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 const member=r.nextUrl.searchParams.get('memberId'),start=r.nextUrl.searchParams.get('week');
 if(!uuid(member)||!validDate(start)||week(start)!==start)return reply({error:'Ogiltig vecka eller medlem'},400);
 try{const a=await account(member);if(!a)return reply({error:'Konto saknas'},404);
 const {data,error}=await getResorSupabase().from('vardag_completions').select('id,assignment_id,task_title,completed_on,occurrence_key,points,status').eq('account_id',a.id).eq('week_start',start);if(error)throw error;return reply({completions:data??[],today:today()});}catch(e){console.error(e);return reply({error:'Kunde inte hämta genomföranden'},500);}
}
export async function POST(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{const b=await r.json();if(!b||!uuid(b.memberId)||!uuid(b.assignmentId)||!validDate(b.date)||typeof b.checked!=='boolean')return reply({error:'Ogiltiga uppgifter'},400);
 const now=today();if(b.date>now||week(b.date)!==week(now))return reply({error:'Endast aktuell vecka och passerade dagar'},400);
 const a=await account(b.memberId);if(!a?.is_enabled)return reply({error:'Aktivt konto saknas'},403);
 const db=getResorSupabase();
 const {data:assignment,error:ae}=await db.from('vardag_assignments').select('id,task_id,points_override,frequency_override,is_active').eq('id',b.assignmentId).eq('account_id',a.id).maybeSingle();if(ae)throw ae;if(!assignment?.is_active)return reply({error:'Aktivt uppdrag saknas'},404);
 const {data:t,error:te}=await db.from('vardag_tasks').select('title,default_points,frequency').eq('id',assignment.task_id).eq('is_active',true).maybeSingle();if(te)throw te;if(!t)return reply({error:'Aktivitet saknas'},404);
 const freq=assignment.frequency_override??t.frequency;
 const key=freq==='daily'?`daily:${b.date}`:`${freq}:${week(now)}`;
 if(b.checked){const {error}=await db.from('vardag_completions').upsert({assignment_id:assignment.id,account_id:a.id,task_title:t.title,completed_on:freq==='daily'?b.date:now,occurrence_key:key,points:assignment.points_override??t.default_points,status:'pending'},{onConflict:'assignment_id,occurrence_key',ignoreDuplicates:true});if(error)throw error;
 if(!a.require_task_approval){const {data:record,error:re}=await db.from('vardag_completions').select('id,status').eq('account_id',a.id).eq('assignment_id',assignment.id).eq('occurrence_key',key).maybeSingle();if(re)throw re;if(record?.status==='pending'){const {error:approvalError}=await db.rpc('vardag_approve_completion',{p_completion_id:record.id});if(approvalError)throw approvalError;}}}
 else {const {error}=await db.from('vardag_completions').delete().eq('account_id',a.id).eq('assignment_id',assignment.id).eq('occurrence_key',key).eq('status','pending');if(error)throw error;}
 return reply({ok:true});
 }catch(e){console.error(e);return reply({error:'Kunde inte spara genomförandet'},500);}
}

export async function PATCH(r:NextRequest){
 if(!await hasVardagParent(r))return parentDenied();
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{const b=await r.json();if(!b||!uuid(b.memberId)||!uuid(b.completionId)||!['approve','reject'].includes(b.action))return reply({error:'Ogiltiga uppgifter'},400);
 const a=await account(b.memberId);if(!a?.is_enabled)return reply({error:'Aktivt konto saknas'},403);
 const db=getResorSupabase();const {data:c,error:ce}=await db.from('vardag_completions').select('id,status').eq('id',b.completionId).eq('account_id',a.id).maybeSingle();if(ce)throw ce;if(!c)return reply({error:'Genomförande saknas'},404);
 if(b.action==='approve'){if(c.status==='approved')return reply({ok:true});if(c.status!=='pending')return reply({error:'Aktiviteten är inte väntande'},409);const {error}=await db.rpc('vardag_approve_completion',{p_completion_id:c.id});if(error)throw error;}
 else {if(c.status==='rejected')return reply({ok:true});const {data,error}=await db.from('vardag_completions').update({status:'rejected'}).eq('id',c.id).eq('account_id',a.id).eq('status','pending').select('id').maybeSingle();if(error)throw error;if(!data)return reply({error:'Aktiviteten är inte väntande'},409);}
 return reply({ok:true});}catch(e){console.error(e);return reply({error:'Kunde inte behandla genomförandet'},500);}
}
