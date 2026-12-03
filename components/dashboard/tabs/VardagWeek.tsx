"use client";
import { useEffect, useState } from "react";

type Frequency = "daily" | "weekly" | "bonus";
type Task = { id: string; title: string; emoji: string; default_points: number; frequency: Frequency };
type Assignment = { id: string; task_id: string; points_override: number | null; frequency_override: Frequency | null; is_active: boolean };
type Item = { id: string; title: string; emoji: string; points: number; frequency: Frequency };
type Completion = {id:string;assignment_id:string;task_title:string;completed_on:string;occurrence_key:string;points:number;status:"pending"|"approved"|"rejected"};
const iso=(n:number)=>new Date(n).toISOString().slice(0,10);
const days = ["Mån", "Tis", "Ons", "Tor", "Fre", "Lör", "Sön"];
const dayMs = 86400000;
function monday() {
  const parts = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const get = (type:string) => Number(parts.find(p=>p.type===type)?.value);
  const d = new Date(Date.UTC(get("year"),get("month")-1,get("day")));
  return d.getTime() - ((d.getUTCDay()+6)%7)*dayMs;
}
function weekNumber(start:number) {
  const thursday = new Date(start+3*dayMs);
  return Math.ceil(((thursday.getTime()-Date.UTC(thursday.getUTCFullYear(),0,1))/dayMs+1)/7);
}
const format = (n:number) => new Intl.DateTimeFormat("sv-SE",{timeZone:"UTC",day:"numeric",month:"short",year:"numeric"}).format(new Date(n));
async function read(url:string) {
  const r=await fetch(url,{cache:"no-store",credentials:"same-origin"});
  if(!r.ok) throw new Error("Kunde inte hämta veckoschemat.");
  return r.json();
}
export default function VardagWeek({memberId,memberName,onPointsChanged,onOpenApprovals}:{memberId:string;memberName:string;onPointsChanged:()=>void;onOpenApprovals:()=>void}) {
  const [current,setCurrent]=useState(monday);
  const [selectedWeek,setSelectedWeek]=useState<number | null>(null);
  const [items,setItems]=useState<Item[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const refresh=()=>{setCurrent(monday());setRevision(n=>n+1);};
    const timer=window.setInterval(()=>setCurrent(monday()),1000);
    window.addEventListener("vardag-tasks-changed",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{window.clearInterval(timer);window.removeEventListener("vardag-tasks-changed",refresh);window.removeEventListener("focus",refresh);};
  },[]);
  useEffect(()=>{
    let cancelled=false;
    void Promise.all([read("/api/vardag/tasks"),read(`/api/vardag/assignments?memberId=${encodeURIComponent(memberId)}`)]).then(([t,a])=>{
      if(!Array.isArray(t.tasks)||!Array.isArray(a.assignments))throw new Error("Ogiltigt svar");
      const tasks=new Map<string,Task>((t.tasks as Task[]).map(x=>[x.id,x]));
      const result:Item[]=[];
      for(const assignment of a.assignments as Assignment[]){
        const task=tasks.get(assignment.task_id);
        if(!assignment.is_active||!task)continue;
        result.push({id:assignment.id,title:task.title,emoji:task.emoji,points:assignment.points_override??task.default_points,frequency:assignment.frequency_override??task.frequency});
      }
      if(!cancelled){setItems(result);setError(false);}
    }).catch(()=>{if(!cancelled)setError(true);}).finally(()=>{if(!cancelled)setLoading(false);});
    return ()=>{cancelled=true;};
  },[memberId,revision]);
  const start=selectedWeek??current;
  const offset=(start-current)/(7*dayMs);
  const [records,setRecords]=useState<Completion[]>([]);
  const [loadedWeek,setLoadedWeek]=useState("");
  const [serverToday,setServerToday]=useState("");
  const [recordError,setRecordError]=useState("");
  const [busy,setBusy]=useState(false);
  const startDate=iso(start);
  useEffect(()=>{
    let cancelled=false;
    setRecordError("");setLoadedWeek("");
    void read(`/api/vardag/completions?memberId=${encodeURIComponent(memberId)}&week=${startDate}`).then(data=>{
      if(!Array.isArray(data.completions)||typeof data.today!=="string")throw new Error("Ogiltigt svar");
      if(!cancelled){setRecords(data.completions);setServerToday(data.today);setLoadedWeek(startDate);}
    }).catch(()=>{if(!cancelled)setRecordError("Kunde inte hämta genomföranden.");});
    return ()=>{cancelled=true;};
  },[memberId,startDate,revision]);
  async function toggle(t:Item,date:string,checked:boolean){
    setBusy(true);setRecordError("");
    try{const r=await fetch("/api/vardag/completions",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({memberId,assignmentId:t.id,date,checked})});if(!r.ok){const b=await r.json();throw new Error(b.error??"Kunde inte spara");}setLoadedWeek("");setRevision(n=>n+1);onPointsChanged();}
    catch(e){setRecordError(e instanceof Error?e.message:"Kunde inte spara");}finally{setBusy(false);}
  }

  function check(t:Item,date:string,label:string){
    const key=t.frequency==="daily"?`daily:${date}`:`${t.frequency}:${startDate}`;
    const record=loadedWeek===startDate?records.find(r=>r.assignment_id===t.id&&r.occurrence_key===key):undefined;
    const disabled=busy||loadedWeek!==startDate||offset!==0||!serverToday||!date||date>serverToday||!!(record&&record.status!=="pending");
    const status=record?.status==="pending"?"Inväntar godkännande":record?.status==="approved"?"Godkänd":record?.status==="rejected"?"Ej godkänd":"Ej genomförd";
    return <span className="inline-flex flex-col items-center gap-1" title={status}><input type="checkbox" checked={!!record&&record.status!=="rejected"} disabled={disabled} aria-label={`${label}: ${status}`} onChange={e=>void toggle(t,date,e.target.checked)} className="h-5 w-5 accent-amber-400"/>{record&&<span className={record.status==="pending"?"text-amber-300 text-xs":record.status==="approved"?"text-emerald-300 text-xs":"text-red-300 text-xs"}>{record.status==="pending"?"⏳":record.status==="approved"?"✓":"✕"}</span>}</span>;
  }
  const approved=records.filter(r=>r.status==="approved").reduce((sum,r)=>sum+r.points,0);
  const daily=items.filter(x=>x.frequency==="daily"), weekly=items.filter(x=>x.frequency==="weekly"), bonus=items.filter(x=>x.frequency==="bonus");
  const possible=daily.reduce((s,x)=>s+x.points*7,0)+weekly.reduce((s,x)=>s+x.points,0);
  const btn="rounded-xl border border-white/15 px-3 py-2 text-sm hover:bg-white/10";
  return <section className="min-w-0 space-y-4 rounded-3xl border border-white/10 bg-[#111d30] p-4 sm:p-6">
    <h2 className="text-xl font-bold break-words">{memberName} · Veckoschema</h2>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button className={btn} type="button" onClick={()=>setSelectedWeek(start-7*dayMs)}>← Föregående</button>
      <div className="text-center"><p className="font-bold">Vecka {weekNumber(start)}</p><p className="text-xs text-slate-400">{format(start)} – {format(start+6*dayMs)}</p></div>
      <button className={btn} type="button" onClick={()=>setSelectedWeek(start+7*dayMs===current?null:start+7*dayMs)}>Nästa →</button>
      <button className={btn} type="button" onClick={()=>setSelectedWeek(null)}>Denna vecka</button>
    </div>
    <p className="text-sm text-slate-400">Bocka av genomförda aktiviteter under aktuell vecka. ⏳ betyder att aktiviteten inväntar godkännande. Poäng tilldelas när aktiviteten godkänns, eller direkt om godkännande inte krävs.</p>
    {recordError&&<div role="alert" className="text-amber-300">{recordError} <button className={btn} onClick={()=>setRevision(n=>n+1)}>Försök igen</button></div>}
    {loadedWeek===startDate&&<p className="text-sm text-emerald-300">Godkända poäng denna vecka: {approved} p</p>}
    {loadedWeek===startDate&&<p className="text-sm text-amber-300">Inväntar godkännande: {records.filter(r=>r.status==="pending").reduce((sum,r)=>sum+r.points,0)} p</p>}
    {loadedWeek===startDate&&records.some(r=>r.status==="pending")&&<div className="space-y-2"><h3 className="font-semibold">Aktiviteter att godkänna</h3>{records.filter(r=>r.status==="pending").map(r=><div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/5 p-3"><div className="flex-1"><p>{r.task_title}</p><p className="text-xs text-amber-300">{r.completed_on} · +{r.points} p</p></div><button type="button" disabled={busy} className={btn+" text-emerald-300"} onClick={onOpenApprovals}>Öppna godkännanden</button></div>)}</div>}
    {offset<0 ? <div className="space-y-2"><h3 className="font-semibold">Historiska genomföranden</h3><p className="text-sm text-slate-400">Visar sparade namn, datum och poäng, även för borttagna aktiviteter. Ej registrerade uppdrag kan inte återskapas.</p>{loadedWeek!==startDate?<p>Hämtar historik…</p>:records.length===0?<p>Inga registrerade aktiviteter.</p>:[...records].sort((a,b)=>a.completed_on.localeCompare(b.completed_on)||a.task_title.localeCompare(b.task_title,"sv")).map(r=><div key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/5 p-3"><div className="flex-1"><p>{r.task_title}</p><p className="text-xs text-slate-400">{r.completed_on}</p></div><span className={r.status==="approved"?"text-emerald-300":r.status==="pending"?"text-amber-300":"text-red-300"}>{r.status==="approved"?"Godkänd":r.status==="pending"?"Väntar":"Nekad"} · {r.points} p</span></div>)}</div>:loading?<p role="status">Hämtar uppdrag…</p>:error?<div role="alert">Kunde inte hämta uppdrag. <button className={btn} onClick={()=>{setLoading(true);setRevision(n=>n+1);}}>Försök igen</button></div>:<>
      <div className="rounded-xl bg-white/5 p-3"><p className="text-sm text-slate-400">Möjliga ordinarie poäng</p><p className="text-2xl font-bold text-amber-300">{possible.toLocaleString("sv-SE")} p</p></div>
      {!items.length&&<p className="text-slate-400">Inga aktiva uppdrag. Tilldela aktiviteter i sysslobanken nedan.</p>}
      {!!daily.length&&<><h3 className="font-semibold">Dagliga aktiviteter</h3><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left p-2">Aktivitet</th>{days.map((d,i)=><th key={d} className="p-2 text-center">{d}<span className="block text-xs text-slate-400">{new Date(start+i*dayMs).getUTCDate()}</span></th>)}</tr></thead><tbody>{daily.map(t=><tr key={t.id} className="border-t border-white/10"><td className="p-2">{t.emoji} {t.title}<span className="block text-xs text-amber-300">+{t.points} p/dag</span></td>{days.map((d,i)=><td key={d} className="text-center">{check(t,iso(start+i*dayMs),`${t.title}, ${d}`)}</td>)}</tr>)}</tbody></table></div></>}
      {([ ["Veckovisa aktiviteter",weekly],["Bonusuppdrag",bonus] ] as const).map(([label,list])=>list.length>0&&<div key={label} className="space-y-2"><h3 className="font-semibold">{label}</h3>{list.map(t=><div key={t.id} className="flex items-center gap-3 rounded-xl bg-white/5 p-3">{check(t,offset===0?serverToday:startDate,t.title)}<span className="flex-1 break-words">{t.emoji} {t.title}</span><span className="text-amber-300">+{t.points} p</span></div>)}</div>)}
    </>}
  </section>;
}
