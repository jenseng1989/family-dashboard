import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import {NextRequest,NextResponse} from 'next/server';
import {hasDashboardSession} from '@/lib/dashboard-session';
import {getResorSupabase} from '@/lib/supabase-resor-server';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store'};
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function account(memberId:string){
 const db=getResorSupabase();
 const {data:m,error:me}=await db.from('family_members').select('id').eq('id',memberId).eq('member_type','child').eq('is_active',true).maybeSingle();if(me)throw me;if(!m)return null;
 const {data:a,error:ae}=await db.from('vardag_accounts').select('id,is_enabled').eq('family_member_id',memberId).maybeSingle();if(ae)throw ae;return a;
}
export async function GET(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 const member=r.nextUrl.searchParams.get('memberId');if(!member||!uuid(member))return reply({error:'Ogiltigt barn'},400);
 try{const a=await account(member);if(!a)return reply({error:'Konto saknas'},404);const {data,error}=await getResorSupabase().from('vardag_assignments').select('id,task_id,points_override,frequency_override,is_active').eq('account_id',a.id).order('sort_order');if(error)throw error;return reply({assignments:data??[]});}catch(e){console.error(e);return reply({error:'Kunde inte hämta uppdrag'},500);}
}
export async function POST(r:NextRequest){
 if(!await hasVardagParent(r))return parentDenied();
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{const b=await r.json();if(!uuid(b.memberId)||!uuid(b.taskId)||typeof b.active!=='boolean'||!Number.isInteger(b.points)||b.points<1||b.points>100000||!['daily','weekly','bonus'].includes(b.frequency))return reply({error:'Ogiltiga uppgifter'},400);
 const a=await account(b.memberId);if(!a?.is_enabled)return reply({error:'Aktivt konto saknas'},403);
 const db=getResorSupabase();const {data:t,error:te}=await db.from('vardag_tasks').select('id').eq('id',b.taskId).eq('is_active',true).maybeSingle();if(te)throw te;if(!t)return reply({error:'Aktivitet saknas'},404);
 const {error}=await db.from('vardag_assignments').upsert({account_id:a.id,task_id:b.taskId,points_override:b.points,frequency_override:b.frequency,is_active:b.active,updated_at:new Date().toISOString()},{onConflict:'account_id,task_id'});if(error)throw error;return reply({ok:true});
 }catch(e){console.error(e);return reply({error:'Kunde inte spara tilldelning'},500);}
}
