"use client";
import type {ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';
export const foldSummary='flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl p-3 font-semibold hover:bg-white/5 [&::-webkit-details-marker]:hidden';
export default function VardagFold({title,children}:{title:string;children:ReactNode}){return <details className="group rounded-xl border border-white/10 bg-[#111d30]"><summary className={foldSummary}>{title}<ChevronDown size={18} className="shrink-0 text-cyan-300 group-open:rotate-180"/></summary><div className="space-y-3 border-t border-white/10 p-3">{children}</div></details>}
