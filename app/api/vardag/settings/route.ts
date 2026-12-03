import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import { NextRequest, NextResponse } from 'next/server';
import { hasDashboardSession } from '@/lib/dashboard-session';
import { getResorSupabase } from '@/lib/supabase-resor-server';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function POST(r:NextRequest){
 if(!await hasVardagParent(r))return parentDenied();
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 if(r.headers.get('sec-fetch-site')==='cross-site'||!r.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
 try{
 const b=await r.json();
 if(!b||typeof b.memberId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.memberId)||typeof b.allowanceEnabled!=='boolean'||typeof b.requireTaskApproval!=='boolean'||typeof b.requireRewardApproval!=='boolean'||!Number.isInteger(b.pointsPerSek)||b.pointsPerSek<1||b.pointsPerSek>100000)return reply({error:'Ogiltiga inställningar'},400);
 const db=getResorSupabase();
 const {data:m,error:me}=await db.from('family_members').select('id').eq('id',b.memberId).eq('member_type','child').eq('is_active',true).maybeSingle();if(me)throw me;if(!m)return reply({error:'Barn saknas'},404);
 const {data,error}=await db.from('vardag_accounts').update({allowance_enabled:b.allowanceEnabled,points_per_sek:b.pointsPerSek,require_task_approval:b.requireTaskApproval,require_reward_approval:b.requireRewardApproval,updated_at:new Date().toISOString()}).eq('family_member_id',m.id).select('id').maybeSingle();if(error)throw error;if(!data)return reply({error:'Konto saknas'},404);return reply({ok:true});
 }catch(e){console.error(e);return reply({error:'Inställningarna kunde inte sparas'},500);}
}
