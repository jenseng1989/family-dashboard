"use client";
import { useEffect, useState, useRef } from "react";
import VardagFormDialog from "./VardagFormDialog";
import {ageOf,ageFits} from "./vardagAge";
import { Gift, Wallet } from "lucide-react";

type Reward = { id:string; title:string; description:string|null; emoji:string; category:string; points_cost:number; min_age:number; max_age:number|null };
const categories = [["all","Alla"],["home","Hemma"],["family","Familjetid"],["outings","Utflykter"],["things","Saker"],["other","Övrigt"]];
type Draft={id:string|null;title:string;description:string;emoji:string;category:string;points_cost:string;min_age:string;max_age:string};
const emptyDraft=():Draft=>({id:null,title:'',description:'',emoji:'🎁',category:'other',points_cost:'50',min_age:'0',max_age:''});
const field='w-full min-w-0 rounded-xl border border-white/10 bg-[#0b1525] px-3 py-2 text-slate-100';
export default function VardagRewardShop({memberName,birthday,today,balance,memberId,requireApproval,onPointsChanged,revision,adminOnly=false}:{adminOnly?:boolean;memberName:string;birthday:string;today:string;balance:number;memberId:string;requireApproval:boolean;onPointsChanged:()=>void;revision:number}) {
  const [rewards,setRewards]=useState<Reward[]>([]);
  const [category,setCategory]=useState("all");
  const [ageOnly,setAgeOnly]=useState(!adminOnly);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setError(false);
    void fetch("/api/vardag/rewards",{cache:"no-store",credentials:"same-origin",signal:controller.signal}).then(async r=>{
      if(!r.ok) throw new Error("Belöningar kunde inte hämtas");
      const payload=await r.json();if(!Array.isArray(payload.rewards)) throw new Error("Ogiltigt svar");
      if(!controller.signal.aborted) setRewards(payload.rewards);
    }).catch(()=>{if(!controller.signal.aborted)setError(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[attempt,revision]);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [message,setMessage]=useState('');
  const [writeError,setWriteError]=useState('');
  const [remove,setRemove]=useState<Reward|null>(null);
  function edit(r:Reward){setRemove(null);setWriteError('');setMessage('');setDraft({id:r.id,title:r.title,description:r.description??'',emoji:r.emoji,category:categories.slice(1).some(c=>c[0]===r.category)?r.category:'other',points_cost:String(r.points_cost),min_age:String(r.min_age),max_age:r.max_age===null?'':String(r.max_age)});}
  async function write(body:object){
    if(lock.current)return;lock.current=true;setBusy(true);setWriteError('');setMessage('');
    try{const response=await fetch('/api/vardag/rewards',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json();if(!response.ok||!result.ok)throw new Error(result.error||'Belöningen kunde inte sparas.');setDraft(null);setRemove(null);setMessage('Ändringen är sparad.');setLoading(true);setAttempt(n=>n+1);onPointsChanged();}
    catch(e){setWriteError(e instanceof Error?e.message:'Ett fel uppstod.');}finally{lock.current=false;setBusy(false);}
  }
  const [purchase,setPurchase]=useState<{reward:Reward;id:string}|null>(null);
  const [orders,setOrders]=useState<{id:string;title:string;points_cost:number;status:string;created_at:string}[]>([]);
  const [orderError,setOrderError]=useState(false);
  const [orderRevision,setOrderRevision]=useState(0);
  useEffect(()=>{const c=new AbortController();setOrderError(false);void fetch(`/api/vardag/redemptions?memberId=${encodeURIComponent(memberId)}`,{cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error();const b=await r.json();if(!Array.isArray(b.redemptions))throw Error();if(!c.signal.aborted)setOrders(b.redemptions);}).catch(()=>{if(!c.signal.aborted)setOrderError(true);});return()=>c.abort();},[memberId,orderRevision,revision]);
  async function buy(){if(!purchase||lock.current)return;lock.current=true;setBusy(true);setWriteError('');setMessage('');try{const r=await fetch('/api/vardag/redemptions',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({memberId,rewardId:purchase.reward.id,cost:purchase.reward.points_cost,requestId:purchase.id})});const b=await r.json();if(!r.ok||!b.ok)throw Error(b.error||'Köpet misslyckades');setPurchase(null);setMessage(b.status==='pending'?'Köpet väntar på godkännande.':'Köpet är registrerat.');setOrderRevision(n=>n+1);onPointsChanged();}catch(e){setWriteError(e instanceof Error?e.message:'Köpet kunde inte bekräftas.');}finally{lock.current=false;setBusy(false);}}
  const age=ageOf(birthday,today);
  const fits=(r:Reward)=>ageFits(age,r);
  const visible=rewards.filter(r=>(category==="all"||r.category===category||(category==="other"&&!categories.some(c=>c[0]===r.category)))&&(!ageOnly||age===null||fits(r)));
  return <section className="min-w-0 rounded-3xl border border-white/10 bg-[#111d30] p-4 sm:p-6">
    <h2 className="flex items-center gap-2 text-xl font-bold"><Gift className="shrink-0 text-amber-300"/> {adminOnly?"Hantera belöningar":"Belöningsbutiken"}</h2>
    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white/5 p-4"><div className="min-w-0"><p className="break-words text-sm text-slate-400">{memberName} · Tillgängliga poäng</p><p className="text-2xl font-bold text-amber-300">{balance.toLocaleString("sv-SE")} p</p></div><Wallet className="shrink-0 text-amber-300"/></div>
    {adminOnly&&<div className="mt-4 flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-slate-400">Belöningarna delas av alla barn.</p><button type="button" disabled={busy} onClick={()=>{setDraft(emptyDraft());setRemove(null);setMessage('');setWriteError('');}} className="rounded-xl bg-cyan-500/20 px-4 py-2 text-sm font-semibold text-cyan-200">+ Ny belöning</button></div>}
    {message&&<p role="status" className="mt-3 text-sm text-emerald-300">{message}</p>}
    {writeError&&<p role="alert" className="mt-3 text-sm text-red-300">{writeError}</p>}
    {draft&&<VardagFormDialog title={draft.id?"Redigera belöning":"Ny belöning"} creating={!draft.id} busy={busy} onClose={()=>{setDraft(null);setWriteError('');}}><form className="space-y-3" onSubmit={e=>{e.preventDefault();void write({...draft,action:'save',points_cost:Number(draft.points_cost),min_age:Number(draft.min_age),max_age:draft.max_age===''?null:Number(draft.max_age)});}}>

      <fieldset disabled={busy} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="text-sm">Namn<input className={field} required maxLength={120} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <label className="text-sm">Symbol<input className={field} maxLength={32} value={draft.emoji} onChange={e=>setDraft({...draft,emoji:e.target.value})}/></label>
        <label className="text-sm sm:col-span-2">Beskrivning<textarea className={field} maxLength={1000} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
        <label className="text-sm">Kategori<select className={field} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{categories.slice(1).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label className="text-sm">Poängpris<input className={field} type="number" required min={1} max={100000} step={1} value={draft.points_cost} onChange={e=>setDraft({...draft,points_cost:e.target.value})}/></label>
        <label className="text-sm">Från ålder<input className={field} type="number" required min={0} max={120} step={1} value={draft.min_age} onChange={e=>setDraft({...draft,min_age:e.target.value})}/></label>
        <label className="text-sm">Till ålder (valfritt)<input className={field} type="number" min={Number(draft.min_age)||0} max={120} step={1} value={draft.max_age} onChange={e=>setDraft({...draft,max_age:e.target.value})}/></label>
      </fieldset>{writeError&&<p role="alert" className="text-sm text-rose-300">{writeError}</p>}<div className="flex flex-wrap gap-2"><button disabled={busy} type="submit" className="rounded-xl bg-cyan-500/20 px-4 py-2 text-cyan-200">{busy?'Sparar…':'Spara'}</button><button disabled={busy} type="button" onClick={()=>{setDraft(null);setWriteError('');}} className="rounded-xl border border-white/10 px-4 py-2">Avbryt</button></div>
    </form></VardagFormDialog>}
    {remove&&<VardagFormDialog title={"Bekräfta borttagning"} busy={busy} onClose={()=>{setRemove(null);setWriteError('');}} confirming><p>Ta bort {remove.title} för alla barn? Belöningen döljs men tidigare historik bevaras.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>void write({action:'remove',id:remove.id})} className="rounded-xl bg-red-500/20 px-4 py-2 text-red-200">Bekräfta borttagning</button><button type="button" disabled={busy} onClick={()=>{setRemove(null);setWriteError('');}} className="rounded-xl border border-white/10 px-4 py-2">Avbryt</button></div>{writeError&&<p role="alert" className="mt-3 text-rose-300">{writeError}</p>}</VardagFormDialog>}
    <div className="mt-4 flex flex-wrap gap-2" aria-label="Belöningskategori">{categories.map(([id,label])=><button type="button" key={id} aria-pressed={category===id} onClick={()=>setCategory(id)} className={`rounded-xl border px-3 py-2 text-sm ${category===id?"border-cyan-400 bg-cyan-400/10":"border-white/10"}`}>{label}</button>)}</div>
    <label className="mt-3 flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" checked={ageOnly&&age!==null} disabled={age===null} onChange={e=>setAgeOnly(e.target.checked)}/> Visa endast åldersanpassade belöningar</label>
    <p className="mt-3 text-xs text-slate-400">Poäng dras när köpet godkänns. Åldersgränser är rekommendationer. {age===null?"Ålder saknas – alla åldrar visas.":"Avmarkera filtret för att visa alla åldrar."}</p>
    {purchase&&<VardagFormDialog title={"Bekräfta köp"} busy={busy} onClose={()=>{setPurchase(null);setWriteError('');}} confirming><p>Välj {purchase.reward.title} för {purchase.reward.points_cost} poäng?</p><p className="text-sm text-slate-400">{requireApproval?'Köpet väntar på godkännande.':'Poängen dras direkt.'}</p><div className="mt-3 flex gap-2"><button disabled={busy} onClick={()=>void buy()} className="rounded-xl bg-amber-400/20 px-4 py-2 text-amber-200">Bekräfta köp</button><button disabled={busy} onClick={()=>setPurchase(null)} className="rounded-xl border border-white/10 px-4 py-2">Avbryt</button></div>{writeError&&<p role="alert" className="mt-3 text-rose-300">{writeError}</p>}</VardagFormDialog>}
    {loading?<p role="status" className="mt-4 text-slate-400">Hämtar belöningar…</p>:error?<div role="alert" className="mt-4"><p>Belöningar kunde inte hämtas.</p><button type="button" className="mt-2 rounded-xl border border-white/10 px-3 py-2" onClick={()=>setAttempt(n=>n+1)}>Försök igen</button></div>:visible.length===0?<p className="mt-4 text-slate-400">Inga belöningar matchar filtret.</p>:<div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map(r=>{
      const missing=Math.max(0,r.points_cost-balance), progress=Math.max(0,Math.min(100,balance/r.points_cost*100));
      return <article key={r.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-4"><span className="text-3xl" aria-hidden="true">{r.emoji}</span><h3 className="break-words font-bold">{r.title}</h3><p className="break-words text-sm text-slate-400">{r.description}</p><p className="text-xs text-slate-400">{categories.find(c=>c[0]===r.category)?.[1]??"Övrigt"} · {r.max_age===null?`${r.min_age}+ år`:`${r.min_age}–${r.max_age} år`}</p><p className="mt-auto text-lg font-bold text-amber-300">{r.points_cost.toLocaleString("sv-SE")} p</p><div role="progressbar" aria-label="Poäng mot belöning" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-700"><div className="h-full rounded-full bg-amber-300" style={{width:`${progress}%`}}/></div><p className="text-sm text-slate-300">{missing?`${missing.toLocaleString("sv-SE")} p kvar`:"Tillräckligt med poäng"}</p>{age!==null&&!fits(r)&&<p className="text-xs text-slate-400">Utanför rekommenderad ålder</p>}{!adminOnly&&<button type="button" disabled={busy||!!purchase||missing>0} onClick={()=>{setDraft(null);setRemove(null);setWriteError('');setMessage('');setPurchase({reward:r,id:crypto.randomUUID()});}} className="rounded-xl bg-amber-400/20 px-3 py-2 text-amber-200 disabled:opacity-40">Välj belöning</button>}{adminOnly&&<div className="flex flex-wrap gap-2 border-t border-white/10 pt-2"><button type="button" disabled={busy} onClick={()=>edit(r)} className="rounded-md border border-cyan-700 bg-cyan-950 px-2 py-1 text-xs text-cyan-200 hover:bg-cyan-900 min-h-7">Redigera</button><button type="button" disabled={busy} onClick={()=>{setDraft(null);setRemove(r);setWriteError('');setMessage('');}} className="rounded-md border border-red-800 bg-red-950 px-2 py-1 text-xs text-red-200 hover:bg-red-900 min-h-7">Ta bort</button></div>}</article>;
    })}</div>}
    <h3 className="mt-6 font-bold">Mina köp</h3>
    {orderError?<p role="alert">Köp kunde inte hämtas. <button onClick={()=>setOrderRevision(n=>n+1)}>Försök igen</button></p>:orders.length===0?<p className="text-sm text-slate-400">Inga köp ännu.</p>:<div className="mt-2 space-y-2">{orders.map(o=><div key={o.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white/5 p-3"><span>{o.title} · {o.points_cost} p</span><span className="text-sm text-slate-300">{({pending:'Väntar',approved:'Godkänd',completed:'Utlämnad',rejected:'Nekad',cancelled:'Avbruten'} as Record<string,string>)[o.status]??o.status}</span></div>)}</div>}
  </section>;
}
