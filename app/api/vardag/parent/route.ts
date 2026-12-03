import {NextRequest,NextResponse} from "next/server";
import {randomBytes} from "node:crypto";
import {hasDashboardSession} from "@/lib/dashboard-session";
import {parentCookie,parentSeconds,pinValid,hashPin,matches,readLock,updateLock,tokenHash,hasVardagParent} from "@/lib/vardag-parent";
export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"no-store"}});
function cookie(r:NextRequest,res:NextResponse,token:string,maxAge:number){res.cookies.set(parentCookie,token,{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production"&&r.nextUrl.protocol==="https:",path:"/api/vardag",maxAge});return res;}
export async function POST(r:NextRequest){
 if(!hasDashboardSession(r))return reply({error:"Ej inloggad"},401);
 if(r.headers.get("sec-fetch-site")==="cross-site"||!r.headers.get("content-type")?.startsWith("application/json"))return reply({error:"Ogiltig begäran"},403);
 try{const b=await r.json();const row=await readLock();
 if(b.action==="lock"){const token=r.cookies.get(parentCookie)?.value;if(token&&row.token_hash===tokenHash(r,token))await updateLock(row.revision,{token_hash:null,expires_at:null});return cookie(r,reply({ok:true}),"",0);}
 if(!["unlock","change"].includes(b.action)||!pinValid(b.pin)||(b.action==="change"&&!pinValid(b.newPin)))return reply({error:"Ange fyra siffror."},400);
 if(b.action==="change"&&!(await hasVardagParent(r)))return reply({error:"Lås upp igen."},403);
 if(row.blocked_until&&Date.parse(row.blocked_until)>Date.now())return reply({error:"För många försök. Vänta fem minuter."},429);
 const initial=process.env.VARDAG_INITIAL_PIN;
 if(!row.pin_hash&&!pinValid(initial))return reply({error:"VARDAG_INITIAL_PIN måste konfigureras på servern."},503);
 const valid=row.pin_hash?matches(b.pin,row.pin_hash):b.pin===initial;
 if(!valid){const failures=row.failures+1;const blocked=failures>=5; if(!await updateLock(row.revision,{failures:blocked?0:failures,blocked_until:blocked?new Date(Date.now()+300000).toISOString():null}))return reply({error:"Försök igen."},409);return reply({error:blocked?"För många försök. Vänta fem minuter.":"Fel PIN-kod."},blocked?429:403);}
 const token=randomBytes(32).toString("hex");const expiresAt=Date.now()+parentSeconds*1000;
 if(!await updateLock(row.revision,{pin_hash:b.action==="change"?hashPin(b.newPin):row.pin_hash??hashPin(b.pin),failures:0,blocked_until:null,token_hash:tokenHash(r,token),expires_at:new Date(expiresAt).toISOString()}))return reply({error:"Försök igen."},409);
 return cookie(r,reply({ok:true,expiresAt}),token,parentSeconds);
 }catch{return reply({error:"PIN-skyddet kunde inte användas. Kontrollera installationen."},500);}
}
