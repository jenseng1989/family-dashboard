import { NextRequest, NextResponse } from "next/server";
import { hasDashboardSession } from "@/lib/dashboard-session";
import { getResorSupabase } from "@/lib/supabase-resor-server";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
export async function GET(request: NextRequest) {
  if (!hasDashboardSession(request)) return NextResponse.json({error:"Ej inloggad"},{status:401,headers});
  const memberId = request.nextUrl.searchParams.get("memberId") ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(memberId)) return NextResponse.json({error:"Ogiltigt barn"},{status:400,headers});
  try {
    const db = getResorSupabase();
    const {data:member,error:me} = await db.from("family_members").select("id").eq("id",memberId).eq("member_type","child").eq("is_active",true).maybeSingle();
    if(me) throw me;
    if(!member) return NextResponse.json({error:"Barn saknas"},{status:404,headers});
    const {data:account,error:ae} = await db.from("vardag_accounts").select("id").eq("family_member_id",memberId).maybeSingle();
    if(ae) throw ae;
    if(!account) return NextResponse.json({error:"Konto saknas"},{status:404,headers});
    const [bank,earned] = await Promise.all([
      db.from("vardag_medals").select("id,title,emoji,description,category,rule_type,is_active,sort_order").order("sort_order").order("id"),
      db.from("vardag_earned_medals").select("medal_id,earned_at,title_snapshot,emoji_snapshot").eq("account_id",account.id)
    ]);
    if(bank.error) throw bank.error;
    if(earned.error) throw earned.error;
    const awards = new Map((earned.data ?? []).map(e=>[e.medal_id,e]));
    const medals = (bank.data ?? []).filter(m=>m.is_active || awards.has(m.id)).map(m=>{
      const e=awards.get(m.id);
      return {id:m.id,title:e?.title_snapshot ?? m.title,emoji:e?.emoji_snapshot ?? m.emoji,description:m.description,category:m.category,earnedAt:e?.earned_at ?? null,available:m.is_active && m.rule_type!=="perfect_week",active:m.is_active};
    });
    return NextResponse.json({medals},{headers});
  } catch(error) {
    console.error("Vardag medals:",error);
    return NextResponse.json({error:"Medaljer kunde inte hämtas."},{status:500,headers});
  }
}
