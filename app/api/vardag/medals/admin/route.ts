import {hasVardagParent,parentDenied} from "@/lib/vardag-parent";
import { NextRequest, NextResponse } from "next/server";
import { hasDashboardSession } from "@/lib/dashboard-session";
import { getResorSupabase } from "@/lib/supabase-resor-server";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store"};
const reply = (data:unknown,status=200)=>NextResponse.json(data,{status,headers});
const categories=["xp","activities","chores","weeks","rewards"];
const rules=["xp","completion_count","category_count","distinct_categories","active_weeks","weekly_xp","week_streak","reward_approved","allowance_completed","balance","reward_completed","perfect_week"];
const chores=["bedroom","kitchen","cleaning","laundry","plants","recycling","shopping","home","play","other"];
export async function GET(request:NextRequest){
 if(!hasDashboardSession(request)) return reply({error:"Ej inloggad"},401);
 try { const {data,error}=await getResorSupabase().from("vardag_medals").select("id,title,emoji,description,category,rule_type,threshold,rule_category,is_active,is_custom").order("sort_order").order("title"); if(error) throw error; return reply({medals:data??[]}); } catch(e){console.error("Medal admin",e);return reply({error:"Medaljbanken kunde inte hämtas."},500);}
}
export async function POST(request:NextRequest){
 if(!await hasVardagParent(request))return parentDenied();
 if(!hasDashboardSession(request)) return reply({error:"Ej inloggad"},401);
 if(request.headers.get("sec-fetch-site")==="cross-site" || !request.headers.get("content-type")?.startsWith("application/json")) return reply({error:"Otillåten begäran"},403);
 try {
 const b=await request.json();
 if(!b || (b.id!==null && (typeof b.id!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.id))) || typeof b.title!=="string" || !b.title.trim() || b.title.length>120 || typeof b.emoji!=="string" || !b.emoji.trim() || b.emoji.length>32 || typeof b.description!=="string" || b.description.length>1000 || !categories.includes(b.category) || !rules.includes(b.rule_type) || !Number.isInteger(b.threshold) || b.threshold<1 || b.threshold>1000000000 || typeof b.is_active!=="boolean" || (b.rule_type==="category_count"?!chores.includes(b.rule_category):b.rule_category!==null)) return reply({error:"Kontrollera medaljens uppgifter."},400);
 const {error}=await getResorSupabase().rpc("vardag_save_medal",{p_id:b.id,p_title:b.title.trim(),p_emoji:b.emoji.trim(),p_description:b.description.trim(),p_category:b.category,p_rule_type:b.rule_type,p_threshold:b.threshold,p_rule_category:b.rule_category,p_active:b.is_active});
 if(error) throw error; return reply({ok:true});
 } catch(e){console.error("Medal save",e);return reply({error:"Medaljen kunde inte sparas."},500);}
}
