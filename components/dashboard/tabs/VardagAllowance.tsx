"use client";
import VardagFormDialog from "./VardagFormDialog";
import { useEffect, useRef, useState } from 'react';
import { Wallet } from 'lucide-react';
type Props={memberId:string;memberName:string;balance:number;rate:number;enabled:boolean;requireApproval:boolean;onPointsChanged:()=>void;refreshRevision:number};
type Entry={id:string;amount_sek:number;points_cost:number;points_per_sek:number;status:string;created_at:string};
const statuses:Record<string,string>={pending:'Väntar',approved:'Godkänd – ej utbetald',completed:'Utbetald',rejected:'Nekad',cancelled:'Avbruten'};
const fmt=(n:number)=>n.toLocaleString('sv-SE');
export default function VardagAllowance({memberId,memberName,balance,rate,enabled,requireApproval,onPointsChanged,refreshRevision}:Props){
 const [amount,setAmount]=useState(1);
 const [purchase,setPurchase]=useState<{amount:number;rate:number;id:string}|null>(null);
 const [entries,setEntries]=useState<Entry[]>([]),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true),[readError,setReadError]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const max=Math.max(0,Math.floor(Math.min(balance,2147483647)/rate));const chosen=Math.min(max,Math.max(1,amount));
 useEffect(()=>{let cancelled=false;fetch(`/api/vardag/allowance?memberId=${encodeURIComponent(memberId)}`,{cache:'no-store',credentials:'same-origin'}).then(async r=>{const b=await r.json();if(!r.ok||!Array.isArray(b.redemptions))throw Error(b.error||'Uttag kunde inte hämtas');if(!cancelled){setEntries(b.redemptions);setReadError('');}}).catch(e=>{if(!cancelled)setReadError(e instanceof Error?e.message:'Uttag kunde inte hämtas');}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};},[memberId,revision,refreshRevision]);
 async function write(body:object){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');setMessage('');
  try{const r=await fetch('/api/vardag/allowance',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({memberId,...body})});const b=await r.json();if(!r.ok||!b.ok)throw Error(b.error||'Åtgärden misslyckades');
   {setPurchase(null);setMessage(b.status==='pending'?'Uttaget väntar på godkännande.':'Uttaget är godkänt men ännu inte utbetalt.');setRevision(n=>n+1);}onPointsChanged();
  }catch(e){setError(e instanceof Error?e.message:'Åtgärden misslyckades');}finally{lock.current=false;setBusy(false);}
 }
 const button='rounded-xl border border-white/10 px-3 py-2 text-sm disabled:opacity-40';
 return <section className="space-y-4 rounded-3xl border border-white/10 bg-[#111d30] p-4 sm:p-6">
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-bold"><Wallet className="text-emerald-300"/> Extra veckopeng</h2></div>

  <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/5 p-3"><p className="text-sm text-slate-400">{memberName} · saldo</p><p className="text-xl font-bold text-amber-300">{fmt(balance)} p</p></div><div className="rounded-xl bg-white/5 p-3"><p className="text-sm text-slate-400">Möjligt uttag</p><p className="text-xl font-bold text-emerald-300">{fmt(enabled?max:0)} kr</p></div></div>
  <p className="text-sm text-slate-400">Växlingskurs: {fmt(rate)} poäng = 1 kr</p>
  {!enabled?<p className="rounded-xl bg-white/5 p-3">Extra veckopeng är inte aktiverad.</p>:max<1?<p>Inte tillräckligt med poäng för 1 kr.</p>:<div className="space-y-3"><label className="block">Belopp (hela kronor)<input type="number" min={1} max={max} step={1} value={chosen} disabled={busy||!!purchase} onChange={e=>setAmount(Math.trunc(Number(e.target.value))||1)} className="mt-1 block w-full rounded-xl border border-white/10 bg-slate-900 p-3"/></label>{max>1&&<input aria-label="Uttagsbelopp" type="range" min={1} max={max} value={chosen} disabled={busy||!!purchase} onChange={e=>setAmount(Number(e.target.value))} className="w-full"/>}<div className="flex flex-wrap gap-2">{[5,10,20].filter(n=>n<=max).map(n=><button type="button" key={n} className={button} disabled={busy||!!purchase} onClick={()=>setAmount(n)}>{n} kr</button>)}<button type="button" className={button} disabled={busy||!!purchase} onClick={()=>setAmount(max)}>Max</button></div><div className="rounded-xl bg-white/5 p-3 text-sm">Kostnad: <strong>{fmt(chosen*rate)} p</strong><br/>Saldo efter godkännande: {fmt(balance-chosen*rate)} p</div><button type="button" className="w-full rounded-xl bg-emerald-700 p-3 font-semibold disabled:opacity-40" disabled={busy||!!purchase} onClick={()=>{setError('');setMessage('');setPurchase({amount:chosen,rate,id:crypto.randomUUID()});}}>Begär uttag</button></div>}
  {purchase&&<VardagFormDialog title={"Bekräfta uttag"} busy={busy} onClose={()=>{setPurchase(null);setError('');}} confirming><p>{fmt(purchase.amount)} kr · {fmt(purchase.amount*purchase.rate)} p</p><p className="text-sm text-slate-400">{requireApproval?'Poängen dras vid godkännande.':'Poängen dras direkt.'} Utbetalning sker manuellt.</p><div className="flex gap-2"><button type="button" disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 disabled:opacity-40" onClick={()=>void write({action:'request',amount:purchase.amount,rate:purchase.rate,requestId:purchase.id})}>Bekräfta</button><button type="button" className={button} disabled={busy} onClick={()=>setPurchase(null)}>Avbryt</button></div>{error&&<p role="alert" className="mt-3 text-rose-300">{error}</p>}</VardagFormDialog>}
  {error&&<p role="alert" className="text-red-300">{error}</p>}{message&&<p role="status" className="text-emerald-300">{message}</p>}
  <h3 className="border-t border-white/10 pt-4 font-bold">Mina pengauttag</h3>{loading?<p>Hämtar uttag…</p>:readError?<div role="alert">{readError} <button type="button" className={button} onClick={()=>setRevision(n=>n+1)}>Försök igen</button></div>:entries.length===0?<p className="text-sm text-slate-400">Inga uttag ännu.</p>:entries.map(e=><article key={e.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white/5 p-3"><div><strong>{fmt(Number(e.amount_sek))} kr</strong><p className="text-sm text-slate-400">{fmt(e.points_cost)} p · {e.points_per_sek} p/kr · {new Date(e.created_at).toLocaleDateString('sv-SE',{timeZone:'Europe/Stockholm'})}</p></div><span className="text-sm text-slate-300">{statuses[e.status]??e.status}</span></article>)}
 </section>;
}
