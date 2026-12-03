"use client";
import { useEffect, useRef, useState } from "react";
import { Lock, Trophy } from "lucide-react";
import { getLevelProgress } from "./VardagProgress";
import VardagCelebration, { type Celebration } from "./VardagCelebration";
type Medal = {id:string;title:string;emoji:string;description:string;category:string;earnedAt:string|null;available:boolean;active:boolean};
const categories = [["xp","Erfarenhet"],["activities","Aktiviteter"],["chores","Vardagssysslor"],["weeks","Veckoprestationer"],["rewards","Belöningar och sparande"]];
const dateLabel = (date:string) => new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Stockholm",year:"numeric",month:"short",day:"numeric"}).format(new Date(date));
export default function VardagMedals({memberId,revision,lifetimeXp,memberName}:{memberId:string;revision:number;lifetimeXp:number;memberName:string}) {
  const [medals,setMedals]=useState<Medal[]|null>(null);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const seen = useRef<Set<string>|null>(null);
  const previousLevel = useRef<number|null>(null);
  const [celebrations,setCelebrations] = useState<Celebration[]>([]);
  useEffect(()=>{
    if (!Number.isSafeInteger(lifetimeXp) || lifetimeXp < 0) return;
    const {index,current}=getLevelProgress(lifetimeXp);
    if(previousLevel.current !== null && index > previousLevel.current) {
      setCelebrations(old=>[...old,{id:`level-${index}`,emoji:current.emoji,title:`Nivå ${index+1} – ${current.title}`,kind:"Ny nivå"}]);
    }
    previousLevel.current=Math.max(previousLevel.current??index,index);
  },[lifetimeXp]);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);
    void fetch(`/api/vardag/medals?memberId=${encodeURIComponent(memberId)}`,{cache:"no-store",credentials:"same-origin",signal:controller.signal}).then(async r=>{
      if(!r.ok) throw new Error("Medaljer kunde inte hämtas");
      const data=await r.json();
      if(!Array.isArray(data.medals)) throw new Error("Ogiltigt svar");
      if(!controller.signal.aborted) {
        const incoming=data.medals as Medal[];
        const unlocked=incoming.filter(m=>m.earnedAt);
        if(seen.current!==null) {
          const fresh=unlocked.filter(m=>!seen.current!.has(m.id));
          if(fresh.length) setCelebrations(old=>[...old,...fresh.map(m=>({id:`medal-${m.id}`,emoji:m.emoji,title:m.title,kind:"Ny medalj"}))]);
        }
        seen.current=new Set([...(seen.current??[]),...unlocked.map(m=>m.id)]);
        setMedals(incoming);
      }
    }).catch(()=>{if(!controller.signal.aborted) setError(true);});
    return ()=>controller.abort();
  },[memberId,revision,retry]);
  const earned=(medals??[]).filter(m=>m.earnedAt).sort((a,b)=>Date.parse(b.earnedAt!)-Date.parse(a.earnedAt!) || a.id.localeCompare(b.id));
  return <section className="mt-4 border-t border-white/10 pt-4" aria-label="Medaljsamling">
    {celebrations.length>0 && <VardagCelebration memberName={memberName} items={celebrations} onClose={()=>setCelebrations([])} />}
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold"><Trophy size={18} className="text-amber-300"/> Medaljer</h3>{medals && <span className="text-sm text-slate-400">{earned.length} av {medals.length}</span>}</div>
    {error && <p role="alert" className="mt-2 text-sm text-amber-300">Medaljer kunde inte uppdateras. <button type="button" className="underline" onClick={()=>setRetry(n=>n+1)}>Försök igen</button></p>}
    {!medals ? !error && <p role="status" className="mt-2 text-sm text-slate-400">Hämtar medaljer…</p> : <>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Upplåsta medaljer" aria-valuemin={0} aria-valuemax={medals.length||1} aria-valuenow={earned.length}><div className="h-full rounded-full bg-amber-300" style={{width:`${medals.length?earned.length/medals.length*100:0}%`}}/></div>
      {earned.length ? <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">{earned.slice(0,6).map(m=><div key={m.id} className="min-w-0 rounded-lg bg-white/5 p-2 text-center" title={`${m.title} · ${dateLabel(m.earnedAt!)}`}><span className="block text-2xl">{m.emoji}</span><span className="block break-words text-xs text-slate-300">{m.title}</span></div>)}</div>:<p className="mt-3 text-sm text-slate-400">Inga medaljer upplåsta ännu.</p>}
      <details className="mt-3"><summary className="inline-flex min-h-7 cursor-pointer items-center rounded-md border border-cyan-700 bg-cyan-950 px-2 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-900">Visa hela medaljsamlingen</summary><div className="mt-3 space-y-4">{categories.map(([id,label])=>{const items=medals.filter(m=>m.category===id);if(!items.length)return null;return <div key={id}><h4 className="mb-2 text-sm font-semibold text-slate-300">{label} · {items.filter(m=>m.earnedAt).length}/{items.length}</h4><div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{items.map(m=><article key={m.id} className={`min-w-0 rounded-xl border p-3 ${m.earnedAt?"border-amber-300/30 bg-amber-300/5":"border-white/10 bg-white/[0.03]"}`}><div className="flex items-center justify-between gap-1"><span className={`text-2xl ${m.earnedAt?"":"grayscale opacity-50"}`}>{m.emoji}</span>{!m.earnedAt && <Lock size={14} className="text-slate-400"/>}</div><p className="mt-2 break-words text-sm font-semibold">{m.title}</p><p className="mt-1 break-words text-xs text-slate-400">{m.description}</p><p className={`mt-2 text-xs ${m.earnedAt?"text-emerald-300":"text-slate-400"}`}>{m.earnedAt?`Upplåst ${dateLabel(m.earnedAt)}`:m.available?"Låst":"Kommer senare"}</p>{!m.active && <p className="text-xs text-slate-400">Arkiverad medalj</p>}</article>)}</div></div>})}</div></details>
    </>}
  </section>;
}
