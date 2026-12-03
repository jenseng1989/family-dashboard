import {NextRequest,NextResponse} from 'next/server';
import {hasDashboardSession} from '@/lib/dashboard-session';
import {getResorSupabase} from '@/lib/supabase-resor-server';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:'Ej inloggad'},401);
 try{
 const db=getResorSupabase();
 const {data:members,error:me}=await db.from('family_members').select('id,display_name,emoji').eq('member_type','child').eq('is_active',true);if(me)throw me;
 if(!members?.length)return reply({items:[],count:0});
 const {data:accounts,error:ae}=await db.from('vardag_accounts').select('id,family_member_id').eq('is_enabled',true).in('family_member_id',members.map(m=>m.id));if(ae)throw ae;
 if(!accounts?.length)return reply({items:[],count:0});
 const {data,error,count}=await db.from('vardag_completions').select('id,account_id,task_title,completed_on,created_at,points',{count:'exact'}).in('account_id',accounts.map(a=>a.id)).eq('status','pending').order('created_at',{ascending:true}).order('id').limit(200);if(error)throw error;
 const items=(data??[]).map(c=>{const a=accounts.find(a=>a.id===c.account_id)!;const m=members.find(m=>m.id===a.family_member_id)!;return {id:c.id,memberId:m.id,memberName:m.display_name,emoji:m.emoji,title:c.task_title,date:c.completed_on,createdAt:c.created_at,points:c.points};});
 return reply({items,count:count??items.length});
 }catch(e){console.error(e);return reply({error:'Kunde inte hämta godkännanden'},500);}
}
