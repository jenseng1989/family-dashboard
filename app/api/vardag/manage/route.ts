import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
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
 const fields='id,title,redemption_type,amount_sek,points_cost,status,created_at';
 const [open,history]=await Promise.all([db.from('vardag_redemptions').select(fields).eq('account_id',a.id).in('status',['pending','approved']).order('created_at',{ascending:false}).limit(100),db.from('vardag_redemptions').select(fields).eq('account_id',a.id).in('status',['completed','rejected','cancelled']).order('created_at',{ascending:false}).limit(100)]);
 if(open.error)throw open.error;if(history.error)throw history.error;return reply({entries:[...(open.data??[]),...(history.data??[])]});
 }catch(e){console.error(e);return reply({error:'Uttag kunde inte hämtas'},500);}
}
export async function POST(r:NextRequest){
 if(!await hasVardagParent(r))return parentDenied();
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{const b=await r.json();if(!b||!uuid(b.memberId)||!uuid(b.id)||!['approve','reject','cancel','complete'].includes(b.action)||!['pending','approved'].includes(b.status))return reply({error:'Ogiltig åtgärd'},400);
 const {data,error}=await getResorSupabase().rpc('vardag_manage_redemption',{p_member_id:b.memberId,p_redemption_id:b.id,p_action:b.action,p_expected_status:b.status});
 if(error){if(error.code==='P0001')return reply({error:error.message},409);throw error;}return reply({ok:true,status:data});
 }catch(e){console.error(e);return reply({error:'Åtgärden kunde inte sparas. Uppdatera listan och försök igen.'},500);}
}
