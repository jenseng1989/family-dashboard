"use client";

import { useState } from "react";

export const LEVELS = [
  { xp: 0, emoji: "🐣", title: "Nybörjare" },
  { xp: 100, emoji: "🌱", title: "Lilla hjälpredan" },
  { xp: 250, emoji: "⭐", title: "Hjälpredan" },
  { xp: 500, emoji: "🐝", title: "Flitiga biet" },
  { xp: 1000, emoji: "🛡️", title: "Vardagshjälten" },
  { xp: 1750, emoji: "🥉", title: "Bronsmästaren" },
  { xp: 2750, emoji: "🥈", title: "Silvermästaren" },
  { xp: 4000, emoji: "🥇", title: "Guldmästaren" },
  { xp: 6000, emoji: "💎", title: "Diamanthjälten" },
  { xp: 8500, emoji: "🏆", title: "Vardagsmästaren" },
  { xp: 12000, emoji: "⚡", title: "Superhjälten" },
  { xp: 16000, emoji: "🔥", title: "Supermästaren" },
  { xp: 21000, emoji: "🌟", title: "Familjens stjärna" },
  { xp: 30000, emoji: "👑", title: "Vardagslegend" },
  { xp: 50000, emoji: "🚀", title: "Superlegend" },
] as const;

export function getLevelProgress(xp: number) {
  const index = LEVELS.reduce((current, level, i) => xp >= level.xp ? i : current, 0);
  const current = LEVELS[index];
  const next = LEVELS[index + 1];
  const percent = next ? Math.max(0, Math.min(100, (xp - current.xp) / (next.xp - current.xp) * 100)) : 100;
  return { index, current, next, percent, remaining: next ? next.xp - xp : 0 };
}
const format = (n: number) => n.toLocaleString("sv-SE");

export default function VardagProgress({ memberName, lifetimeXp }: { memberName: string; lifetimeXp: number }) {
  const [expanded, setExpanded] = useState(false);
  if (!Number.isSafeInteger(lifetimeXp) || lifetimeXp < 0) return <p role="alert" className="rounded-2xl border border-white/10 p-4 text-amber-300">XP kunde inte visas.</p>;
  const { index, current, next, percent, remaining } = getLevelProgress(lifetimeXp);
  return (
    <section aria-label="Min utveckling" className="min-w-0">
      <div className="mt-4">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-slate-700 text-3xl sm:h-20 sm:w-20 sm:text-4xl">{current.emoji}</span>
          <div className="min-w-0">
            <p className="break-words text-sm text-slate-400">{memberName} · Nivå {index + 1} av {LEVELS.length}</p>
            <p className="break-words text-xl font-bold text-amber-300 sm:text-2xl">{current.title}</p>
            <p className="mt-1 break-words text-violet-300">{format(lifetimeXp)} XP</p>
          </div>
        </div>
        <div role="progressbar" aria-label="Framsteg till nästa nivå" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percent)} className="mt-3 h-2 overflow-hidden rounded-full bg-slate-700">
          <div className="h-full rounded-full bg-amber-400 transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-slate-400">
          <span>{next ? `${Math.floor(percent)} % till nästa nivå` : "Maximal nivå uppnådd!"}</span>
          {next && <span>{format(remaining)} XP kvar</span>}
        </div>
        {next && <p className="mt-2 text-sm text-slate-300">Nästa nivå: <strong>{next.emoji} {next.title}</strong> · {format(next.xp)} XP</p>}
      </div>
      <p className="mt-3 text-sm text-slate-400">XP samlas när aktiviteter godkänns och förbrukas inte vid uttag.</p>
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(v => !v)} className="mt-4 rounded-xl border border-white/10 px-4 py-2 text-sm hover:bg-white/5">{expanded ? "Dölj nivåer" : "Visa alla nivåer"}</button>
      {expanded && <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {LEVELS.map((level, i) => <li key={level.xp} aria-current={i === index ? "step" : undefined} className={`min-w-0 rounded-xl border p-3 ${i === index ? "border-amber-400/70 bg-amber-400/10" : "border-white/10 bg-white/5"}`}>
          <p className="break-words font-semibold">{level.emoji} {i + 1}. {level.title}</p>
          <p className="mt-1 text-xs text-slate-400">{format(level.xp)} XP · {i === index ? "Aktuell nivå" : i < index ? "Uppnådd" : "Kommande"}</p>
        </li>)}
      </ol>}
    </section>
  );
}
