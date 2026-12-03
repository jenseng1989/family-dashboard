import { NextRequest, NextResponse } from 'next/server';
import { hasDashboardSession } from '@/lib/dashboard-session';
import { getResorSupabase } from '@/lib/supabase-resor-server';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function GET(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 const member=r.nextUrl.searchParams.get('memberId');if(!uuid(member))return reply({error:'Ogiltig medlem'},400);
 try{const db=getResorSupabase();const {data:m,error:me}=await db.from('family_members').select('id').eq('id',member).eq('member_type','child').eq('is_active',true).maybeSingle();if(me)throw me;if(!m)return reply({error:'Medlem saknas'},404);
 const {data:a,error:ae}=await db.from('vardag_accounts').select('id').eq('family_member_id',member).maybeSingle();if(ae)throw ae;if(!a)return reply({error:'Konto saknas'},404);
 const {data,error}=await db.from('vardag_redemptions').select('id,title,points_cost,status,created_at').eq('account_id',a.id).eq('redemption_type','reward').order('created_at',{ascending:false}).limit(100);if(error)throw error;return reply({redemptions:data??[]});}catch(e){console.error(e);return reply({error:'Köp kunde inte hämtas'},500);}
}
export async function POST(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{const b=await r.json();if(!b||!uuid(b.memberId)||!uuid(b.rewardId)||!uuid(b.requestId)||!Number.isInteger(b.cost)||b.cost<1||b.cost>100000)return reply({error:'Ogiltigt köp'},400);
 const {data,error}=await getResorSupabase().rpc('vardag_request_reward',{p_member_id:b.memberId,p_reward_id:b.rewardId,p_expected_cost:b.cost,p_request_id:b.requestId});
 if(error){if(['Aktivt konto saknas','Belöningen är inte längre tillgänglig','Priset har ändrats','Otillräckligt poängsaldo','Ogiltigt köp-ID'].includes(error.message))return reply({error:error.message},409);throw error;}return reply({ok:true,status:data});}catch(e){console.error(e);return reply({error:'Köpet kunde inte bekräftas. Försök igen.'},500);}
}
