"use client";

import { Target, CalendarDays, Clock3, RefreshCw, Footprints, Settings, ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getFamilyMembersFromDatabase } from "@/lib/family-db";

type Person = "Jens" | "Lenita";
type StepDay = { date: string; steps: number; source: string; updated_at: string };
const GOAL = 10000;
const numberFormat = new Intl.NumberFormat("sv-SE");

function stockholmDay(date: Date): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}
function dayOffset(iso: string, offset: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
function weekday(iso: string): string {
  return new Intl.DateTimeFormat("sv-SE", { weekday: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}
function formatSync(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Okänd" : d.toLocaleString("sv-SE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Stockholm" });
}

function ActivityAnalysis({ entries, year, today }: { entries: StepDay[]; year: number; today: string }) {
  const [month, setMonth] = useState<number | null>(null);
  const sorted = [...entries].sort((a,b) => a.date.localeCompare(b.date));
  const sum = (rows: StepDay[]) => rows.reduce((s,d) => s+d.steps,0);
  const avg = (rows: StepDay[]) => rows.length ? Math.round(sum(rows)/rows.length) : null;
  const fmt = (n: number | null) => n === null ? '–' : numberFormat.format(n);
  const monthName = (m: number, short = false) => new Date(Date.UTC(year,m,1)).toLocaleDateString('sv-SE',{month:short?'short':'long',timeZone:'UTC'});
  const weekdayIndex = (d: StepDay) => (new Date(`${d.date}T12:00:00Z`).getUTCDay()+6)%7;
  const months = Array.from({length:12},(_,m)=>({m,rows:sorted.filter(d=>Number(d.date.slice(5,7))===m+1)})).map(m=>({...m,total:sum(m.rows)}));
  const weekdays = ['Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag','Söndag'].map((name,i)=>({name,value:avg(sorted.filter(d=>weekdayIndex(d)===i))}));
  const bestMonth = months.filter(m=>m.rows.length).sort((a,b)=>b.total-a.total)[0];
  const bestWeekday = weekdays.filter(d=>d.value!==null).sort((a,b)=>(b.value??0)-(a.value??0))[0];
  const bestDay = [...sorted].sort((a,b)=>b.steps-a.steps)[0];
  const weeks = new Map<string,StepDay[]>();
  for(const d of sorted){ const monday=dayOffset(d.date,-weekdayIndex(d)); weeks.set(monday,[...(weeks.get(monday)??[]),d]); }
  // Only fully recorded Monday–Sunday weeks within the selected year qualify.
  const bestWeek = [...weeks.entries()].filter(([start,rows])=>rows.length===7 && start.startsWith(`${year}-`) && dayOffset(start,6).startsWith(`${year}-`) && dayOffset(start,6)<today).sort((a,b)=>sum(b[1])-sum(a[1]))[0];
  let streak=0, longest=0, previous='', start='', bestStart='', bestEnd='';
  for(const d of sorted){
    if(d.steps>=GOAL){ if(!previous || dayOffset(previous,1)!==d.date || !streak){streak=0;start=d.date;} streak++; if(streak>longest){longest=streak;bestStart=start;bestEnd=d.date;} } else streak=0;
    previous=d.date;
  }
  const maxMonth=Math.max(1,...months.map(m=>m.total));
  const maxWeekday=Math.max(1,...weekdays.map(d=>d.value??0));
  const selected=month===null?null:months[month];
  const cards=[['Aktivaste månaden',bestMonth?monthName(bestMonth.m):'–',bestMonth?`${fmt(bestMonth.total)} steg`:'Ingen data'],['Aktivaste veckodagen',bestWeekday?.name??'–',bestWeekday?`${fmt(bestWeekday.value)} steg/dag`:'Ingen data'],['Vardagar',fmt(avg(sorted.filter(d=>weekdayIndex(d)<5))),'Steg per registrerad dag'],['Helger',fmt(avg(sorted.filter(d=>weekdayIndex(d)>=5))),'Steg per registrerad dag']];
  const records=[['Bästa dagen',bestDay?fmt(bestDay.steps):'–',bestDay?.date??'Ingen data'],['Bästa veckan',bestWeek?fmt(sum(bestWeek[1])):'–',bestWeek?`${bestWeek[0]} – ${dayOffset(bestWeek[0],6)}`:'Ingen komplett avslutad vecka'],['Bästa månaden',bestMonth?fmt(bestMonth.total):'–',bestMonth?`${monthName(bestMonth.m)} · ${bestMonth.rows.length} dagar med data`:'Ingen data'],['Längsta målsvit',longest?`${longest} dagar`:'–',longest?`${bestStart} – ${bestEnd}`:'Ingen uppnådd målsvit']];
  return <div className="space-y-5">
    <div className="rounded-3xl border border-white/10 bg-[#15263d] p-5 sm:p-6 space-y-5">
      <h2 className="flex items-center gap-2 font-semibold"><CalendarDays size={19} className="text-emerald-300"/> Aktivitetsanalys {year}</h2>
      <p className="text-xs text-slate-400">Totalt antal steg per månad · välj en månad för detaljer</p>
      <div className="overflow-x-auto"><div className="grid min-w-[480px] grid-cols-12 gap-2">
        {months.map(m=><button type="button" key={m.m} onClick={()=>setMonth(month===m.m?null:m.m)} aria-pressed={month===m.m} aria-label={`${monthName(m.m)}: ${m.rows.length?fmt(m.total)+' steg':'Ingen data'}`} className={`flex flex-col items-center gap-2 rounded-lg p-1 hover:bg-white/10 ${month===m.m?'ring-1 ring-emerald-300':''}`}>
          <span className="text-[10px] tabular-nums text-slate-300">{m.rows.length?fmt(m.total):'–'}</span><span className="flex h-32 w-full items-end rounded bg-white/5"><span className={`w-full rounded-t ${bestMonth?.m===m.m?'bg-emerald-300':'bg-emerald-600'}`} style={{height:`${m.rows.length?Math.max(2,m.total/maxMonth*100):0}%`}}/></span><span className="text-xs capitalize text-slate-400">{monthName(m.m,true)}</span>
        </button>)}
      </div></div>
      {selected && <div className="rounded-xl border border-emerald-400/30 p-4"><h3 className="font-semibold capitalize">{monthName(selected.m)}</h3><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Totalt',selected.rows.length?fmt(selected.total):'–'],['Dagligt snitt',fmt(avg(selected.rows))],['Måldagar',`${selected.rows.filter(d=>d.steps>=GOAL).length} av ${selected.rows.length}`],['Registrerade dagar',String(selected.rows.length)]].map(([label,value])=><div key={label}><p className="text-xs text-slate-400">{label}</p><p className="font-bold tabular-nums">{value}</p></div>)}</div></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([label,value,detail])=><div key={label} className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-lg font-bold capitalize">{value}</p><p className="text-xs text-slate-400">{detail}</p></div>)}</div>
      <h3 className="text-sm font-semibold">Genomsnitt per veckodag</h3>
      <div className="space-y-3">{weekdays.map(d=><div key={d.name} className="flex items-center gap-3"><span className="w-16 shrink-0 text-xs text-slate-300">{d.name}</span><div className="h-3 flex-1 rounded bg-white/5"><div className={`h-full rounded ${d.name===bestWeekday?.name?'bg-emerald-300':'bg-emerald-600'}`} style={{width:`${(d.value??0)/maxWeekday*100}%`}}/></div><span className="w-16 text-right text-xs tabular-nums">{fmt(d.value)}</span></div>)}</div>
      <p className="text-xs text-slate-400">Snitt baseras på registrerade dagar. Pågående och delvis registrerade månader kan ha lägre total än hela månader.</p>
    </div>
    <div className="rounded-3xl border border-white/10 bg-[#15263d] p-5 sm:p-6 space-y-4">
      <h2 className="flex items-center gap-2 font-semibold"><Trophy size={19} className="text-amber-300"/> Personliga rekord {year}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{records.map(([label,value,detail],i)=><div key={label} className="rounded-xl border border-amber-300/15 bg-white/5 p-4"><Trophy size={20} className="mb-3 text-amber-300"/><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-xl font-bold tabular-nums">{value}{i<3&&value!=='–'?<span className="ml-1 text-xs font-normal text-slate-400">steg</span>:null}</p><p className="mt-2 text-xs capitalize text-slate-400">{detail}</p></div>)}</div>
      <p className="text-xs text-slate-400">Rekorden gäller valt år. Veckorekord kräver sju registrerade dagar i en avslutad kalendervecka inom året. Månadsrekord inkluderar delmånader. Saknade dagar bryter målsviten.</p>
    </div>
  </div>;
}

function ActivityCalendar({ person, today, refreshing }: { person: Person; today: string; refreshing: boolean }) {
  const currentYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [selected, setSelected] = useState(today);
  const [records, setRecords] = useState<StepDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function loadYear() {
      setLoading(true); setError(null); setRecords([]);
      try {
        const members = await getFamilyMembersFromDatabase();
        const member = members.find(m => m.isActive && m.memberType === "adult" && m.displayName.trim().toLocaleLowerCase("sv-SE") === person.toLocaleLowerCase("sv-SE"));
        if (!member) throw new Error("Hittade inte familjemedlemmen.");
        const params = new URLSearchParams({ memberId: member.id, from: `${year}-01-01`, to: year === currentYear ? today : `${year}-12-31` });
        const response = await fetch(`/api/health/steps?${params}`, { credentials: "same-origin", cache: "no-store", signal: controller.signal });
        const result: { days?: StepDay[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Kunde inte hämta årsdata.");
        if (active) setRecords(Array.isArray(result.days) ? result.days : []);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Kunde inte hämta årsdata.");
      } finally { if (active) setLoading(false); }
    }
    if (!refreshing) void loadYear();
    return () => { active = false; controller.abort(); };
  }, [person, year, today, currentYear, refreshing]);
  const totals = useMemo(() => {
    const map = new Map<string, StepDay>();
    for (const item of records) {
      if (!item.date.startsWith(`${year}-`) || item.date > today || !Number.isFinite(item.steps) || item.steps < 0) continue;
      const previous = map.get(item.date);
      if (!previous || item.updated_at > previous.updated_at) map.set(item.date, item);
    }
    return map;
  }, [records, year, today]);
  const first = `${year}-01-01`;
  const offset = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const count = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000;
  const columns = Math.ceil((offset + count) / 7);
  const entries = [...totals.values()];
  const total = entries.reduce((sum, d) => sum + d.steps, 0);
  const best = entries.reduce<StepDay | undefined>((b, d) => !b || d.steps > b.steps ? d : b, undefined);
  const chosen = totals.get(selected);
  const dateLabel = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("sv-SE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const colors = ["#334155", "#183b29", "#14532d", "#166534", "#22c55e", "#86efac"];
  const shade = (steps: number | undefined) => colors[steps === undefined ? 0 : steps < 2500 ? 1 : steps < 5000 ? 2 : steps < 7500 ? 3 : steps < GOAL ? 4 : 5];
  function changeYear(next: number) {
    setYear(next); setSelected(next === currentYear ? today : `${next}-01-01`);
  }
  return (
    <>
    <div className="rounded-3xl border border-white/10 bg-[#15263d] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-semibold"><CalendarDays size={19} className="text-emerald-300"/> Mitt aktiva år</div>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Föregående år" disabled={year <= 1900} onClick={() => changeYear(year - 1)} className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-30"><ChevronLeft size={20}/></button>
          <span className="font-bold tabular-nums">{year}</span>
          <button type="button" aria-label="Nästa år" disabled={year >= currentYear} onClick={() => changeYear(year + 1)} className="rounded-lg p-2 hover:bg-white/10 disabled:opacity-30"><ChevronRight size={20}/></button>
        </div>
      </div>
      {loading || refreshing ? <p className="text-sm text-slate-400">Hämtar årsdata…</p> : error ? <p role="alert" className="text-sm text-red-300">{error}</p> : <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[["Totalt antal steg", entries.length ? numberFormat.format(total) : "–"], ["Dagligt snitt", entries.length ? numberFormat.format(Math.round(total / entries.length)) : "–"], ["Uppnådda mål", entries.length ? `${entries.filter(d => d.steps >= GOAL).length} dagar` : "–"], ["Bästa dagen", best ? numberFormat.format(best.steps) + " steg" : "–"]].map(([label, value]) => <div key={label} className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-lg font-bold tabular-nums">{value}</p>{label === "Bästa dagen" && best && <p className="text-xs text-slate-400">{best.date}</p>}</div>)}
        </div>
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[760px]">
            <div className="ml-9 grid gap-[3px] mb-2" style={{gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`}}>
              {Array.from({length:12}, (_, m) => {
                const col = Math.floor((offset + (Date.UTC(year,m,1)-Date.UTC(year,0,1))/86400000)/7)+1;
                return <span key={m} className="text-[10px] text-slate-400 whitespace-nowrap" style={{gridColumn: `${col} / span 3`, gridRow:1}}>{new Date(Date.UTC(year,m,1)).toLocaleDateString("sv-SE", {month:"short",timeZone:"UTC"})}</span>;
              })}
            </div>
            <div className="flex gap-2">
              <div className="grid w-7 shrink-0 grid-rows-7 gap-[3px] text-[10px] text-slate-400">{["Mån","","Ons","","Fre","","Sön"].map((label,i)=><span key={i} className="self-center">{label}</span>)}</div>
              <div className="grid flex-1 grid-flow-col grid-rows-7 gap-[3px]" style={{gridTemplateColumns:`repeat(${columns}, minmax(0, 1fr))`}}>
                {Array.from({length:columns*7}, (_, i) => {
                  const n = i-offset;
                  if(n<0 || n>=count) return <span key={i}/>;
                  const date = dayOffset(first,n);
                  const future = date > today;
                  const value = totals.get(date)?.steps;
                  const label = `${dateLabel(date)}: ${future ? "Framtida datum" : value === undefined ? "Ingen data" : numberFormat.format(value)+" steg"}`;
                  return <button key={date} type="button" disabled={future} aria-label={label} aria-pressed={selected===date} title={label} onClick={()=>setSelected(date)} className="aspect-square min-h-3 rounded-[2px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-30" style={{background:shade(value), outline:selected===date?"2px solid white":undefined, outlineOffset:1}}/>;
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-400">{["Ingen data","0–2 499","2 500–4 999","5 000–7 499","7 500–9 999","10 000+"].map((label,i)=><span key={label} className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm" style={{background:colors[i]}}/>{label}</span>)}</div>
        <div className="rounded-xl border border-white/10 p-4">
          <p className="text-sm capitalize text-slate-400">{dateLabel(selected)}</p>
          <p className="mt-2 text-2xl font-bold">{chosen ? `${numberFormat.format(chosen.steps)} steg` : "Ingen registrerad data"}</p>
          {chosen && <><div className="mt-3 h-2 rounded-full bg-slate-700"><div className="h-full rounded-full bg-emerald-400" style={{width:`${Math.min(100,chosen.steps/GOAL*100)}%`}}/></div><p className="mt-2 text-xs text-slate-400">{Math.round(chosen.steps/GOAL*100)} % av stegmålet · {chosen.steps>=GOAL?"Målet uppnått":`${numberFormat.format(GOAL-chosen.steps)} steg kvar`}</p></>}
        </div>
        <p className="text-xs text-slate-400">{entries.length} registrerade dagar. Snittet baseras endast på dagar med data. Framtida dagar visas nedtonade.</p>
      </>}
    </div>
    {!loading && !refreshing && !error && <ActivityAnalysis key={year} entries={entries} year={year} today={today} />}
    </>
  );
}

export default function HealthDashboardTab({ selectedLabel = "Jens" }: { selectedLabel?: Person }) {
  const [days, setDays] = useState<StepDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(() => stockholmDay(new Date()));
  const [isAndroidApp, setIsAndroidApp] = useState(false);

  useEffect(() => {
    const update = () => setIsAndroidApp(Boolean(
      (window as Window & { __familyDashboardAndroid?: boolean }).__familyDashboardAndroid ||
      navigator.userAgent.includes("FamilyDashboardAndroid/1.0")
    ));
    update();
    window.addEventListener("family-dashboard-android-ready", update);
    return () => window.removeEventListener("family-dashboard-android-ready", update);
  }, []);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const current = stockholmDay(new Date());
      setToday(current);
      const members = await getFamilyMembersFromDatabase();
      const member = members.find(m => m.isActive && m.memberType === "adult" && m.displayName.trim().toLocaleLowerCase("sv-SE") === selectedLabel.toLocaleLowerCase("sv-SE"));
      if (!member) throw new Error(`Hittade inte ${selectedLabel} bland aktiva familjemedlemmar.`);
      const params = new URLSearchParams({ memberId: member.id, from: dayOffset(current, -6), to: current });
      const response = await fetch(`/api/health/steps?${params}`, { credentials: "same-origin", cache: "no-store" });
      const result: { days?: StepDay[]; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Kunde inte hämta stegdata.");
      setDays(Array.isArray(result.days) ? result.days : []);
    } catch (e) {
      setDays([]);
      setError(e instanceof Error ? e.message : "Ett okänt fel uppstod.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedLabel]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(true); }, 300000); return () => window.clearInterval(timer); }, [load]);
  const week = useMemo(() => {
    const totals = new Map<string, { steps: number; updated_at: string }>();
    for (const item of days) {
      if (!Number.isFinite(item.steps) || item.steps < 0) continue;
      const existing = totals.get(item.date);
      // En källa används för närvarande. Om flera källor finns, välj den senaste
      // i stället för att addera potentiellt överlappande steg.
      if (!existing || item.updated_at > existing.updated_at) totals.set(item.date, item);
    }
    return Array.from({ length: 7 }, (_, index) => {
      const date = dayOffset(today, index - 6);
      return { date, steps: totals.get(date)?.steps ?? null, updated_at: totals.get(date)?.updated_at ?? null };
    });
  }, [days, today]);
  const current = week[6];
  const steps = current.steps;
  const percentage = steps === null ? 0 : Math.round(steps / GOAL * 100);
  const monday = dayOffset(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
  const calendarWeek = week.filter(d => d.date >= monday);
  const weekRecorded = calendarWeek.filter(d => d.steps !== null);
  const weekTotal = weekRecorded.reduce((sum, d) => sum + (d.steps ?? 0), 0);
  const average = weekRecorded.length ? Math.round(weekTotal / weekRecorded.length) : null;
  const goalDays = weekRecorded.filter(d => (d.steps ?? 0) >= GOAL).length;
  const max = Math.max(GOAL, ...week.map(d => d.steps ?? 0));

  return (
    <section className="w-full min-w-0 space-y-5 text-slate-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-emerald-300">Hälsa och Träning</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{selectedLabel}</h1>
          <p className="mt-1 text-sm text-slate-400">Personlig aktivitetsöversikt</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void load(true)} disabled={loading || refreshing}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-semibold hover:bg-white/10 disabled:opacity-50">
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Uppdatera
          </button>
          {selectedLabel === "Jens" && isAndroidApp ? (
            <button type="button" aria-label="Inställningar för stegsynkronisering" title="Stegsynkronisering"
              onClick={() => { window.location.href = "familydashboard://health-settings"; }}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3 hover:bg-white/10">
              <Settings size={19} />
            </button>
          ) : null}
        </div>
      </div>
      {error ? <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</div> : null}
      {loading ? <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-slate-400">Hämtar stegdata…</div> : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-3xl border border-white/10 bg-[#15263d] p-6 lg:col-span-2">
              <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-emerald-200"><Footprints size={18}/> Dagens steg</div>
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
                <div className="relative grid h-48 w-48 shrink-0 place-items-center rounded-full"
                  style={{ background: `conic-gradient(#4ade80 ${Math.min(100, percentage)}%, #334155 ${Math.min(100, percentage)}% 100%)` }}>
                  <div className="grid h-40 w-40 place-content-center rounded-full bg-[#15263d] text-center">
                    <span className="text-3xl font-bold tabular-nums">{steps === null ? "–" : numberFormat.format(steps)}</span>
                    <span className="mt-1 text-xs text-slate-400">av {numberFormat.format(GOAL)} steg</span>
                  </div>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-3xl font-bold text-emerald-300">{steps === null ? "–" : `${percentage} %`}</p>
                  <p className="mt-2 text-sm text-slate-400">{steps === null ? "Inga steg har synkroniserats idag." : steps >= GOAL ? "Dagens stegmål är uppnått!" : `${numberFormat.format(GOAL - steps)} steg kvar till målet.`}</p>
                  <p className="mt-3 text-xs text-slate-400"><Clock3 size={13} className="mr-1 inline"/> {current.updated_at ? `Synkroniserad ${formatSync(current.updated_at)}` : "Ingen synkronisering idag"}</p>
                  {selectedLabel === "Jens" && <p className="mt-2 text-xs text-emerald-300">Samsung Health via Health Connect</p>}
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <div className="rounded-3xl border border-white/10 bg-[#15263d] p-5">
                <div className="flex items-center gap-2 text-sm text-slate-400"><Footprints size={17} className="text-emerald-300"/> Veckans steg</div>
                <p className="mt-3 text-3xl font-bold tabular-nums">{weekRecorded.length ? numberFormat.format(weekTotal) : "–"}</p>
                <p className="mt-1 text-xs text-slate-400">{average === null ? "Ingen data" : `${numberFormat.format(average)} steg/dag med data`} · {weekRecorded.length} av {calendarWeek.length} dagar registrerade</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-[#15263d] p-5">
                <div className="flex items-center gap-2 text-sm text-slate-400"><Target size={17} className="text-amber-300"/> Uppnådda mål</div>
                <p className="mt-3 text-3xl font-bold tabular-nums">{weekRecorded.length ? `${goalDays} av ${weekRecorded.length}` : "–"}</p>
                <p className="mt-2 text-xs text-slate-400">Registrerade dagar denna vecka · {numberFormat.format(GOAL)} steg/dag</p>
              </div>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#15263d] p-5 sm:p-6">
            <div className="mb-6 flex items-center gap-2 font-semibold"><CalendarDays size={19} className="text-emerald-300"/> Senaste 7 dagarna</div>
            <div className="grid grid-cols-7 gap-2 sm:gap-4">
              {week.map(day => (
                <div key={day.date} className="flex min-w-0 flex-col items-center gap-2">
                  <div className="relative flex h-40 w-full items-end justify-center rounded-lg bg-white/[0.03]" title={`${day.date}: ${day.steps === null ? "Ingen data" : `${numberFormat.format(day.steps)} steg`}`}>
                    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-emerald-400/70" style={{ bottom: `${GOAL / max * 100}%` }} />
                    <div className={`w-3/4 max-w-14 rounded-t-md transition-all ${day.steps !== null && day.steps >= GOAL ? "bg-emerald-400" : day.date === today ? "bg-sky-400" : "bg-slate-500"}`}
                      style={{ height: day.steps === null ? "0%" : `${Math.max(day.steps > 0 ? 3 : 0, day.steps / max * 100)}%` }} />
                  </div>
                  <span className="text-xs capitalize text-slate-400">{weekday(day.date)}</span>
                  <span className="text-[10px] tabular-nums text-slate-300 sm:text-xs">{day.steps === null ? "–" : numberFormat.format(day.steps)}</span>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs text-slate-500">Streckad linje: 10 000 steg. Grön stapel: uppnått mål. Blå stapel: idag, innan målet uppnåtts. – betyder att data saknas.</p>
          </div>
          <ActivityCalendar key={selectedLabel} person={selectedLabel} today={today} refreshing={refreshing} />
        </>
      )}
    </section>
  );
}
