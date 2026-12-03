import "server-only";
import {createHash, createHmac, randomBytes, scryptSync, timingSafeEqual} from "node:crypto";
import {getResorSupabase} from "@/lib/supabase-resor-server";
import {hasDashboardSession} from "@/lib/dashboard-session";
import {NextRequest, NextResponse} from "next/server";
export const parentCookie="vardag-parent";
export const parentSeconds=600;
export const pinValid=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}$/.test(v);
function key(){const k=process.env.DASHBOARD_SESSION_TOKEN;if(!k)throw Error("Sessionsnyckel saknas");return k;}
export function hashPin(pin:string,salt=randomBytes(16).toString("hex")){return salt+":"+scryptSync(createHmac("sha256",key()).update(pin).digest("hex"),salt,32).toString("hex");}
export function matches(pin:string,hash:string){const salt=hash.split(":")[0];const a=Buffer.from(hashPin(pin,salt)),b=Buffer.from(hash);return a.length===b.length&&timingSafeEqual(a,b);}
export async function readLock(){const {data,error}=await getResorSupabase().from("vardag_parent_lock").select("*").eq("id",1).single();if(error||!data)throw Error("PIN-skyddet är inte installerat");return data;}
export async function updateLock(revision:string,patch:Record<string,unknown>){const {data,error}=await getResorSupabase().from("vardag_parent_lock").update({...patch,revision:randomBytes(16).toString("hex")}).eq("id",1).eq("revision",revision).select("id").maybeSingle();if(error)throw error;return !!data;}
export function tokenHash(r:NextRequest,token:string){return createHash("sha256").update(token+":"+(r.cookies.get("family-dashboard-auth")?.value??"")).digest("hex");}
export async function hasVardagParent(r:NextRequest){if(!hasDashboardSession(r))return false;const token=r.cookies.get(parentCookie)?.value;if(!token)return false;try{const row=await readLock();return !!row.token_hash&&row.token_hash===tokenHash(r,token)&&Date.parse(row.expires_at)>Date.now();}catch{return false;}}
export const parentDenied=()=>NextResponse.json({error:"Lås upp Godkännanden eller Inställningar med PIN-kod."},{status:403,headers:{"Cache-Control":"no-store"}});
