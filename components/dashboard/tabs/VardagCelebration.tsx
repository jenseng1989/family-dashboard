"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
export type Celebration = {id:string;emoji:string;title:string;kind:string};
const colors=["#fbbf24","#67e8f9","#c4b5fd","#34d399","#fb7185"];
export default function VardagCelebration({memberName,items,onClose}:{memberName:string;items:Celebration[];onClose:()=>void}) {
  useEffect(()=>{
    const handler=(event:KeyboardEvent)=>{if(event.key==="Escape") onClose();};
    window.addEventListener("keydown",handler);
    return ()=>window.removeEventListener("keydown",handler);
  },[onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(<aside aria-label="Nya prestationer" className="fixed inset-x-3 bottom-5 z-[100] mx-auto max-h-[75dvh] max-w-md overflow-auto rounded-2xl border border-amber-300/50 bg-[#111d30] p-5 text-slate-100 shadow-2xl sm:bottom-8">
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 overflow-hidden motion-reduce:hidden">
      {Array.from({length:24},(_,i)=><span key={i} className="absolute h-2 w-2 rounded-sm" style={{left:`${(i*37)%100}%`,background:colors[i%colors.length],animation:`vardag-confetti 1.8s ${i%5*0.08}s ease-out both`}}/>)}
    </div>
    <style>{`@keyframes vardag-confetti {0%{transform:translateY(-12px) rotate(0deg);opacity:1} 100%{transform:translateY(100px) rotate(300deg);opacity:0}}`}</style>
    <div className="relative flex items-start justify-between gap-3"><div role="status" aria-live="polite"><p className="text-xs font-semibold uppercase tracking-widest text-amber-300">Ny prestation!</p><h3 className="mt-1 break-words text-xl font-bold">Bra jobbat, {memberName}!</h3><p className="mt-1 text-sm text-slate-300">{items.map(item=>item.title).join(" · ")}</p></div><button type="button" aria-label="Stäng firandet" onClick={onClose} className="rounded-lg p-2 hover:bg-white/10"><X size={20}/></button></div>
    <ul className="relative mt-3 space-y-2">{items.map(item=><li key={item.id} className="flex items-center gap-3 rounded-xl bg-white/5 p-3"><span aria-hidden="true" className="text-3xl">{item.emoji}</span><div className="min-w-0"><p className="text-xs text-amber-300">{item.kind}</p><p className="break-words font-semibold">{item.title}</p></div></li>)}</ul>
    <button type="button" onClick={onClose} className="relative mt-4 w-full rounded-xl bg-amber-300 px-4 py-2 font-semibold text-slate-900">Fortsätt</button>
  </aside>, document.body);
}
