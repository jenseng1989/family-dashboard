import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import { NextRequest, NextResponse } from "next/server";
import { hasDashboardSession } from "@/lib/dashboard-session";
import { getResorSupabase } from "@/lib/supabase-resor-server";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!hasDashboardSession(request)) return NextResponse.json({error: "Du måste vara inloggad."}, {status:401, headers});
  try {
    const {data,error} = await getResorSupabase().from("vardag_tasks").select("id,title,emoji,category,default_points,min_age,max_age,frequency,description,is_custom").eq("is_active",true).order("min_age").order("title");
    if(error) throw error;
    return NextResponse.json({tasks:data ?? []},{headers});
  } catch(error) {
    console.error("Vardag tasks:",error);
    return NextResponse.json({error:"Kunde inte hämta sysslobanken."},{status:500,headers});
  }
}

export async function POST(request: NextRequest) {
 if(!await hasVardagParent(request))return parentDenied();
  if (!hasDashboardSession(request)) return NextResponse.json({error:'Ej inloggad'},{status:401,headers});
  if(request.headers.get('sec-fetch-site')==='cross-site' || !request.headers.get('content-type')?.startsWith('application/json')) return NextResponse.json({error:'Ogiltig begäran'},{status:403,headers});
  try {
    const b=await request.json();
    if(b.action==='remove') {
      if(typeof b.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.id)) return NextResponse.json({error:'Ogiltig aktivitet'},{status:400,headers});
      const {error}=await getResorSupabase().from('vardag_tasks').update({is_active:false,updated_at:new Date().toISOString()}).eq('id',b.id).eq('is_active',true).select('id').single();
      if(error) throw error;
      return NextResponse.json({ok:true},{headers});
    }
    const title=typeof b.title==='string'?b.title.trim():'';
    if(!title||title.length>120||typeof b.emoji!=='string'||b.emoji.length>32||typeof b.description!=='string'||b.description.length>1000||!['bedroom','kitchen','cleaning','laundry','plants','recycling','shopping','home','play','other'].includes(b.category)||!['daily','weekly','bonus'].includes(b.frequency)||!Number.isInteger(b.default_points)||b.default_points<1||b.default_points>100000||!Number.isInteger(b.min_age)||b.min_age<0||b.min_age>120||(b.max_age!==null&&(!Number.isInteger(b.max_age)||b.max_age<b.min_age||b.max_age>120))) return NextResponse.json({error:'Kontrollera aktivitetens uppgifter.'},{status:400,headers});
    const db=getResorSupabase();
    const values={title,description:b.description.trim(),emoji:b.emoji.trim()||'⭐',category:b.category,frequency:b.frequency,default_points:b.default_points,min_age:b.min_age,max_age:b.max_age,updated_at:new Date().toISOString()};
    const query=b.id?db.from('vardag_tasks').update(values).eq('id',b.id).eq('is_active',true):db.from('vardag_tasks').insert({...values,is_custom:true});
    const {error}=await query.select('id').single(); if(error)throw error;
    return NextResponse.json({ok:true},{headers});
  }catch(error){console.error('Vardag task write',error);return NextResponse.json({error:'Kunde inte spara aktiviteten.'},{status:500,headers});}
}
