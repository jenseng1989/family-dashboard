import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import { NextRequest, NextResponse } from 'next/server';
import { hasDashboardSession } from '@/lib/dashboard-session';
import { getResorSupabase } from '@/lib/supabase-resor-server';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
async function account(member:string){
 const db=getResorSupabase();
 const {data:m,error:me}=await db.from('family_members').select('id').eq('id',member).eq('member_type','child').eq('is_active',true).maybeSingle();if(me)throw me;if(!m)return null;
 const {data:a,error:ae}=await db.from('vardag_accounts').select('id,is_enabled').eq('family_member_id',member).maybeSingle();if(ae)throw ae;return a;
}
export async function GET(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 const member=r.nextUrl.searchParams.get('memberId');if(!uuid(member))return reply({error:'Ogiltig medlem'},400);
 try{const a=await account(member);if(!a)return reply({error:'Konto saknas'},404);
 const {data,error}=await getResorSupabase().from('vardag_redemptions').select('id,amount_sek,points_cost,points_per_sek,status,created_at').eq('account_id',a.id).eq('redemption_type','allowance').order('created_at',{ascending:false}).limit(100);if(error)throw error;return reply({redemptions:data??[]});}catch(e){console.error(e);return reply({error:'Uttag kunde inte hämtas'},500);}
}
export async function POST(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{const b=await r.json();if(!b||!uuid(b.memberId))return reply({error:'Ogiltig medlem'},400);
 const db=getResorSupabase();
 if(b.action==='settings'){
 if(!await hasVardagParent(r))return parentDenied();
  if(typeof b.enabled!=='boolean'||typeof b.requireApproval!=='boolean'||!Number.isInteger(b.rate)||b.rate<1||b.rate>100000)return reply({error:'Ogiltiga inställningar'},400);
  const a=await account(b.memberId);if(!a?.is_enabled)return reply({error:'Aktivt konto saknas'},403);
  const {data,error}=await db.from('vardag_accounts').update({allowance_enabled:b.enabled,points_per_sek:b.rate,require_reward_approval:b.requireApproval,updated_at:new Date().toISOString()}).eq('id',a.id).eq('is_enabled',true).select('id').maybeSingle();if(error)throw error;if(!data)return reply({error:'Aktivt konto saknas'},409);return reply({ok:true});
 }
 if(b.action!=='request'||!uuid(b.requestId)||!Number.isInteger(b.amount)||b.amount<1||b.amount>2147483647||!Number.isInteger(b.rate)||b.rate<1||b.rate>2147483647)return reply({error:'Ogiltigt uttag'},400);
 const {data,error}=await db.rpc('vardag_request_allowance',{p_member_id:b.memberId,p_amount:b.amount,p_expected_rate:b.rate,p_request_id:b.requestId});
 if(error){if(['Aktivt konto saknas','Extra veckopeng är avaktiverad','Växlingskursen har ändrats','Otillräckligt poängsaldo','Ogiltigt uttag','Ogiltigt uttags-ID'].includes(error.message))return reply({error:error.message},409);throw error;}return reply({ok:true,status:data});
 }catch(e){console.error(e);return reply({error:'Åtgärden kunde inte sparas. Försök igen.'},500);}
}
