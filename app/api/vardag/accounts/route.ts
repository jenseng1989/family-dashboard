import { NextRequest, NextResponse } from "next/server";
import { hasDashboardSession } from "@/lib/dashboard-session";
import { getResorSupabase } from "@/lib/supabase-resor-server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  if (!hasDashboardSession(request)) {
    return NextResponse.json({ error: "Du måste vara inloggad." }, { status: 401, headers });
  }
  try {
    const db = getResorSupabase();
    const { data: members, error: memberError } = await db.from("family_members").select("id").eq("member_type", "child").eq("is_active", true);
    if (memberError) throw memberError;
    const ids = (members ?? []).map(member => member.id);
    if (!ids.length) return NextResponse.json({ accounts: [] }, { headers });
    const { data, error } = await db.from("vardag_accounts").select("id,family_member_id,is_enabled,points_per_sek,allowance_enabled,require_task_approval,require_reward_approval").in("family_member_id", ids);
    if (error) throw error;
    const accounts = await Promise.all((data ?? []).map(async account => {
      const { data: result, error: balanceError } = await db.rpc("vardag_get_balance", { p_account_id: account.id });
      if (balanceError) throw balanceError;
      const row = Array.isArray(result) ? result[0] : null;
      if (!row) throw new Error("Poängsaldo saknas");
      const values = [row.balance, row.weekly_points, row.lifetime_xp, row.total_spent].map(Number);
      if (!values.every(Number.isSafeInteger)) throw new Error("Ogiltigt poängsaldo");
      return { memberId: account.family_member_id, enabled: account.is_enabled, pointsPerSek: account.points_per_sek, allowanceEnabled: account.allowance_enabled, requireTaskApproval: account.require_task_approval, requireRewardApproval: account.require_reward_approval, balance: values[0], weeklyPoints: values[1], lifetimeXp: values[2], totalSpent: values[3] };
    }));
    return NextResponse.json({ accounts }, { headers });
  } catch (error) {
    console.error("Vardag API:", error);
    return NextResponse.json({ error: "Kunde inte hämta poängkonton." }, { status: 500, headers });
  }
}
