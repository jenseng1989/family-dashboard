import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import { NextRequest, NextResponse } from "next/server";
import { hasDashboardSession } from "@/lib/dashboard-session";
import { getResorSupabase } from "@/lib/supabase-resor-server";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!hasDashboardSession(request)) return NextResponse.json({error:"Ej inloggad"},{status:401,headers});
  try {
    const {data,error} = await getResorSupabase().from("vardag_rewards").select("id,title,description,emoji,category,points_cost,min_age,max_age").eq("is_active",true).order("sort_order").order("title");
    if(error) throw error;
    return NextResponse.json({rewards:data ?? []},{headers});
  } catch(error) {
    console.error("Vardag rewards:",error);
    return NextResponse.json({error:"Belöningar kunde inte hämtas."},{status:500,headers});
  }
}

const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers});
export async function POST(request:NextRequest){
 if(!await hasVardagParent(request))return parentDenied();
  if(!hasDashboardSession(request))return reply({error:'Ej inloggad'},401);
  if(request.headers.get('sec-fetch-site')==='cross-site'||!request.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Ogiltig begäran'},403);
  try{
    const b=await request.json();
    if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Ogiltiga uppgifter'},400);
    const db=getResorSupabase();
    if(b.action==='remove'){
      if(!uuid(b.id))return reply({error:'Ogiltig belöning'},400);
      const {data,error}=await db.from('vardag_rewards').update({is_active:false,updated_at:new Date().toISOString()}).eq('id',b.id).eq('is_active',true).select('id').maybeSingle();
      if(error)throw error;if(!data)return reply({error:'Belöningen finns inte längre'},404);return reply({ok:true});
    }
    const title=typeof b.title==='string'?b.title.trim():'';
    if(b.action!=='save'||(b.id!==null&&!uuid(b.id))||!title||title.length>120||typeof b.description!=='string'||b.description.length>1000||typeof b.emoji!=='string'||b.emoji.length>32||!['home','family','outings','things','other'].includes(b.category)||!Number.isInteger(b.points_cost)||b.points_cost<1||b.points_cost>100000||!Number.isInteger(b.min_age)||b.min_age<0||b.min_age>120||(b.max_age!==null&&(!Number.isInteger(b.max_age)||b.max_age<b.min_age||b.max_age>120)))return reply({error:'Kontrollera belöningens uppgifter.'},400);
    const values={title,description:b.description.trim(),emoji:b.emoji.trim()||'🎁',category:b.category,points_cost:b.points_cost,min_age:b.min_age,max_age:b.max_age,updated_at:new Date().toISOString()};
    const q=b.id?db.from('vardag_rewards').update(values).eq('id',b.id).eq('is_active',true):db.from('vardag_rewards').insert({...values,sort_order:1000});
    const {data,error}=await q.select('id').maybeSingle();if(error)throw error;if(!data)return reply({error:'Belöningen finns inte längre'},404);return reply({ok:true});
  }catch(error){console.error('Vardag reward write:',error);return reply({error:'Belöningen kunde inte sparas.'},500);}
}
