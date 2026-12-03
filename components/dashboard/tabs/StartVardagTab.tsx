"use client";

import { useEffect, useState } from "react";
import { Star, Settings, ListChecks, Gift, History, LayoutDashboard, RefreshCw, ClipboardCheck } from "lucide-react";
import { getFamilyMembersFromDatabase } from "@/lib/family-db";
import type { FamilyMember } from "@/lib/family";
import { ageOf, ageFocus, stockholmDate } from "./vardagAge";
import VardagPin, {parentAction,VardagChangePin} from "./VardagPin";
import VardagFold from "./VardagFold";
import VardagApprovals, {type Pending} from "./VardagApprovals";
import VardagSettings from "./VardagSettings";
import VardagMedalAdmin from "./VardagMedalAdmin";
import VardagHistory from "./VardagHistory";
import VardagProgress from "./VardagProgress";
import VardagMedals from "./VardagMedals";
import VardagManage from "./VardagManage";
import VardagAllowance from "./VardagAllowance";
import VardagRewardShop from "./VardagRewardShop";
import VardagWeek from "./VardagWeek";
import VardagTaskBank from "./VardagTaskBank";

type Account = { memberId: string; enabled: boolean; pointsPerSek: number; allowanceEnabled: boolean; requireTaskApproval: boolean; requireRewardApproval: boolean; balance: number; weeklyPoints: number; lifetimeXp: number; totalSpent: number };

function ageLabel(birthday:string, today:string) {
  const age=ageOf(birthday,today);
  return age===null?"Ålder saknas":age<1?"Under 1 år":`${age} år`;
}

export default function StartVardagTab() {
  const [view,setView]=useState("overview");
  const [target,setTarget]=useState<string|null>(null),[expires,setExpires]=useState(0);
  const protectedView=view==="admin"||view==="approvals";
  const unlocked=protectedView&&expires>Date.now();
  const navigate=(id:string)=>{if(id===view)return;if(protectedView){setExpires(0);void parentAction({action:"lock"}).catch(()=>{});}if(id==="admin"||id==="approvals"){setView("overview");setTarget(id);}else{setTarget(null);setView(id);}};
  useEffect(()=>{if(!expires)return;const timer=window.setTimeout(()=>{setExpires(0);setView("overview");void parentAction({action:"lock"}).catch(()=>{});},Math.max(0,expires-Date.now()));return()=>window.clearTimeout(timer);},[expires]);
  useEffect(()=>()=>{void parentAction({action:"lock"}).catch(()=>{});},[]);
  const [today,setToday]=useState(stockholmDate);
  useEffect(()=>{const refresh=()=>setToday(stockholmDate()); const timer=window.setInterval(refresh,60000); window.addEventListener("focus",refresh); document.addEventListener("visibilitychange",refresh); return()=>{window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[]);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [redemptionRevision, setRedemptionRevision] = useState(0);
  const refreshRedemptions = () => { setAttempt(n=>n+1); setRedemptionRevision(n=>n+1); };
  useEffect(() => {
    const week = () => {
      const date = new Intl.DateTimeFormat("sv-SE", {timeZone:"Europe/Stockholm",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
      const d = new Date(date + "T00:00:00Z");
      return d.getTime() - ((d.getUTCDay()+6)%7)*86400000;
    };
    let previous = week();
    const refresh = () => { const next = week(); if (next !== previous) { previous = next; setAttempt(n => n+1); } };
    const timer = window.setInterval(refresh, 1000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([getFamilyMembersFromDatabase(true), fetch("/api/vardag/accounts", { cache: "no-store", credentials: "same-origin" }).then(async response => {
      if (!response.ok) throw new Error("Poängkonton kunde inte hämtas");
      const payload = await response.json();
      if (!Array.isArray(payload.accounts)) throw new Error("Ogiltigt svar");
      return payload.accounts as Account[];
    })]).then(([data, accountData]) => {
      if (!cancelled) {
        setMembers(data.filter(member => member.isActive && member.memberType === "child"));
        setAccounts(accountData);
        setError(false);
      }
    }).catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);
  const [pending,setPending]=useState<Pending[]>([]),[pendingCount,setPendingCount]=useState(0),[pendingError,setPendingError]=useState(''),[pendingLoading,setPendingLoading]=useState(true);
  useEffect(()=>{const c=new AbortController();setPendingLoading(true);setPendingError('');fetch('/api/vardag/approvals',{cache:'no-store',signal:c.signal,credentials:'same-origin'}).then(async r=>{if(!r.ok)throw Error();const b=await r.json();if(!Array.isArray(b.items))throw Error();if(!c.signal.aborted){setPending(b.items);setPendingCount(b.count);}}).catch(()=>{if(!c.signal.aborted)setPendingError('Kunde inte hämta godkännanden.');}).finally(()=>{if(!c.signal.aborted)setPendingLoading(false);});return()=>c.abort();},[attempt,view]);
  const approvalsChanged=()=>{setAttempt(n=>n+1);window.dispatchEvent(new Event('vardag-tasks-changed'));};
  const selected = members.find(member => member.id === selectedId) ?? members[0];
  const account = accounts.find(item => item.memberId === selected?.id);
  return (
    <section className="w-full min-w-0 space-y-3 text-slate-100">
      {target&&<VardagPin onCancel={()=>setTarget(null)} onUnlock={until=>{setExpires(until);setView(target);setTarget(null);}}/>}
      <header className="rounded-2xl border border-white/10 bg-[#111d30] p-3 sm:p-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">Hemmet / Vardag</p>
        <h1 className="mt-1 flex items-center gap-2 text-xl font-bold"><Star className="shrink-0 text-amber-300" /> Vardag</h1>
        <p className="mt-1 text-xs text-slate-400">Barnens vardagsuppdrag, poäng och belöningar.</p>
      </header>
      {loading ? <p role="status" className="p-4 text-slate-400">Hämtar familjemedlemmar och poängkonton…</p> : error ? (
        <div role="alert" className="rounded-2xl border border-white/10 p-4">
          <p>Familjemedlemmarna eller poängkontona kunde inte hämtas.</p>
          <button type="button" className="mt-3 rounded-xl bg-cyan-700 px-4 py-2" onClick={() => { setLoading(true); setAttempt(n => n + 1); }}>Försök igen</button>
        </div>
      ) : !selected ? <p className="rounded-2xl border border-white/10 p-4">Inga aktiva barn finns i familjeregistret. Lägg till ett barn under Admin → Familj.</p> : (
        <>
          <div className="flex flex-wrap gap-2" aria-label="Välj barn">
            {members.map(member => (
              <button type="button" key={member.id} aria-pressed={selected.id === member.id} onClick={() => setSelectedId(member.id)} className={`min-w-0 rounded-lg border px-3 py-2 text-left ${selected.id === member.id ? "border-amber-300/70 bg-amber-400/10" : "border-white/10 bg-white/5 hover:bg-white/10"}`}>
                <span className="text-lg" aria-hidden="true">{member.emoji}</span>
                <span className="ml-2 inline break-words font-bold">{member.displayName}</span>
                <span className="ml-2 text-xs text-slate-400">{ageLabel(member.birthday,today)}</span>
              </button>
            ))}
          </div>
          <nav aria-label="Vardags navigering" className="grid grid-cols-3 gap-2 xl:grid-cols-6">
            {([{id:"overview",label:"Översikt",Icon:LayoutDashboard,color:"text-cyan-300"},{id:"week",label:"Sysslor",Icon:ListChecks,color:"text-emerald-300"},{id:"rewards",label:"Belöningar",Icon:Gift,color:"text-amber-300"},{id:"history",label:"Historik",Icon:History,color:"text-violet-300"},{id:"admin",label:"Inställningar",Icon:Settings,color:"text-slate-300"},{id:"approvals",label:"Godkännanden",Icon:ClipboardCheck,color:"text-orange-300"}]).map(({id,label,Icon,color})=><button key={id} type="button" aria-pressed={view===id} onClick={()=>navigate(id)} className={`relative flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 rounded-xl border p-2 text-center text-xs font-medium sm:text-sm ${view===id?"border-cyan-400/60 bg-cyan-400/15":"border-white/10 bg-[#1e293b] hover:bg-white/10"}`}><Icon size={26} className={color}/><span className="break-words max-w-full">{label}</span>{id==='approvals'&&!pendingError&&pendingCount>0&&<span className="absolute right-1 top-1 rounded-full bg-orange-700 px-1.5 text-xs">{pendingCount}</span>}</button>)}
          </nav>
          {account && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-slate-400"><span>Saldo <strong className="text-amber-300">{account.balance.toLocaleString("sv-SE")} p</strong></span><span>Veckan <strong className="text-emerald-300">{account.weeklyPoints.toLocaleString("sv-SE")} p</strong></span><span>XP <strong className="text-violet-300">{account.lifetimeXp.toLocaleString("sv-SE")}</strong></span><button type="button" aria-label="Uppdatera poäng" onClick={refreshRedemptions} className="ml-auto flex min-h-7 items-center gap-1 rounded-md border border-white/10 px-2 hover:bg-white/10"><RefreshCw size={12}/> Uppdatera</button></div>}
          {account && !account.enabled && <p className="text-sm text-amber-300">Poängkontot är inaktiverat.</p>}
          <div style={{display:view!=="overview"?"none":undefined}} className="rounded-2xl border border-white/10 bg-[#111d30] p-3 sm:p-4">
            <h2 className="break-words text-xl font-bold">Översikt</h2>
            <p className="mt-1 text-xs text-slate-400">{ageLabel(selected.birthday,today)} · {ageFocus(ageOf(selected.birthday,today))}</p>
            {account && <VardagProgress key={`VardagProgress-${selected.id}`} memberName={selected.displayName} lifetimeXp={account.lifetimeXp} />}
            <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
              {["Poängsaldo", "Veckans poäng", "Totalt XP", "Uttagna poäng (netto)"].map((label, index) => <div key={label} className="min-w-0 rounded-xl bg-white/5 p-3"><p className="text-sm text-slate-400">{label}</p><p className={`mt-1 break-words text-xl font-bold sm:text-2xl ${["text-amber-300", "text-emerald-300", "text-violet-300", "text-cyan-300"][index]}`}>{account ? [account.balance, account.weeklyPoints, account.lifetimeXp, account.totalSpent][index].toLocaleString("sv-SE") : "—"}</p></div>)}
            </div>
            {account && <VardagMedals key={`VardagMedals-${selected.id}`} memberId={selected.id} revision={attempt} lifetimeXp={account.lifetimeXp} memberName={selected.displayName} />}
            {!account && <p role="alert" className="mt-4 text-sm text-amber-300">Poängkonto saknas för detta barn.</p>}

          </div>
          <div style={{display:view!=="week"?"none":undefined}} className="space-y-3">
          {account?.enabled && <VardagWeek key={`VardagWeek-${selected.id}`} memberId={selected.id} memberName={selected.displayName} onPointsChanged={()=>setAttempt(n=>n+1)} onOpenApprovals={()=>navigate("approvals")} />}
          </div>
          <div style={{display:view!=="rewards"?"none":undefined}} className="space-y-3">
          {account?.enabled && <VardagFold title="Belöningsbutiken"><VardagRewardShop key={`VardagRewardShop-${selected.id}`} memberName={selected.displayName} birthday={selected.birthday} today={today} balance={account.balance} memberId={selected.id} requireApproval={account.requireRewardApproval} onPointsChanged={refreshRedemptions} revision={redemptionRevision} /></VardagFold>}
          {account?.enabled && <VardagFold title="Extra veckopeng"><VardagAllowance key={`VardagAllowance-${selected.id}`} memberId={selected.id} memberName={selected.displayName} balance={account.balance} rate={account.pointsPerSek} enabled={account.allowanceEnabled} requireApproval={account.requireRewardApproval} onPointsChanged={refreshRedemptions} refreshRevision={redemptionRevision} /></VardagFold>}
          {account && <VardagFold title="Hantera uttag"><button type="button" onClick={()=>navigate("approvals")} className="rounded-lg border border-cyan-500/40 bg-cyan-900 px-3 py-1 text-sm">Öppna föräldragodkännanden</button></VardagFold>}
          </div>
          <div style={{display:view!=="history"?"none":undefined}}>
          {account && <VardagHistory key={`VardagHistory-${selected.id}`} memberId={selected.id} memberName={selected.displayName} revision={attempt} />}
          </div>
          {unlocked&&view==="approvals"&&<div className="space-y-3"><VardagApprovals items={pending} count={pendingCount} error={pendingError} loading={pendingLoading} onChanged={approvalsChanged}/>{account && <VardagFold title="Hantera uttag"><VardagManage key={`VardagManage-${selected.id}`} memberId={selected.id} memberName={selected.displayName} balance={account.balance} revision={redemptionRevision} onChanged={refreshRedemptions} /></VardagFold>}</div>}
          {unlocked&&view==="admin"&&<div className="rounded-2xl border border-white/10 bg-[#111d30] p-3 sm:p-4">
            
            <div className="mt-4 space-y-4">
              {account && <VardagFold title="Administration och inställningar"><VardagSettings key={`VardagSettings-${selected.id}`} memberId={selected.id} memberName={selected.displayName} settings={account} onChanged={refreshRedemptions}/></VardagFold>}
              <VardagTaskBank key={`VardagTaskBank-${selected.id}`} memberId={selected.id} memberName={selected.displayName} birthday={selected.birthday} today={today} enabled={account?.enabled === true}/>
              {account && <VardagFold title="Hantera belöningar"><VardagRewardShop key={`VardagRewardShop-${selected.id}`} adminOnly memberName={selected.displayName} birthday={selected.birthday} today={today} balance={account.balance} memberId={selected.id} requireApproval={account.requireRewardApproval} onPointsChanged={refreshRedemptions} revision={redemptionRevision}/></VardagFold>}
              <VardagMedalAdmin onChanged={()=>setAttempt(n=>n+1)}/><VardagFold title="Ändra PIN-kod"><VardagChangePin onChanged={setExpires}/></VardagFold>
            </div>
          </div>}
        </>
      )}

    </section>
  );
}
