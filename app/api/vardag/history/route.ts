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
    const member = await db.from("family_members").select("id").eq("id",memberId).eq("member_type","child").eq("is_active",true).maybeSingle();
    if(member.error) throw member.error;
    if(!member.data) return NextResponse.json({error:"Barn saknas"},{status:404,headers});
    const account = await db.from("vardag_accounts").select("id").eq("family_member_id",memberId).maybeSingle();
    if(account.error) throw account.error;
    if(!account.data) return NextResponse.json({error:"Konto saknas"},{status:404,headers});
    const id = account.data.id;
    async function read(table:string, columns:string) {
      const rows: Record<string, unknown>[] = [];
      for(let offset=0;offset<20000;offset+=500) {
        const result=await db.from(table).select(columns).eq("account_id",id).order(table === "vardag_earned_medals" ? "earned_at" : "created_at").order("id").range(offset,offset+499);
        if(result.error) throw result.error;
        const page=result.data as unknown as Record<string,unknown>[];
        rows.push(...page);
        if(page.length<500) return rows;
      }
      throw new Error("Historiken överskrider gränsen för denna version");
    }
    const [transactions,completions,redemptions,medals]=await Promise.all([
      read("vardag_transactions","id,transaction_type,points,description,completion_id,redemption_id,created_at"),
      read("vardag_completions","id,task_title,completed_on,week_start,points,status,approved_at,created_at,medal_category_snapshot"),
      read("vardag_redemptions","id,redemption_type,title,points_cost,amount_sek,status,created_at,approved_at,completed_at"),
      read("vardag_earned_medals","id,title_snapshot,emoji_snapshot,earned_at")
    ]);
    return NextResponse.json({transactions,completions,redemptions,medals},{headers});
  } catch(error) { console.error("Vardag history:",error); return NextResponse.json({error:"Historiken kunde inte hämtas."},{status:500,headers}); }
}
