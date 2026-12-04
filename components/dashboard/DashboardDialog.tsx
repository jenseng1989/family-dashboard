"use client";
import {useEffect,useRef,useId,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {X,PlusCircle,Pencil,ClipboardCheck} from 'lucide-react';
export default function DashboardDialog({title,creating=false,confirming=false,busy,onClose,children}:{title:string;creating?:boolean;confirming?:boolean;busy:boolean;onClose:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);const id=useId();
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;const previous=document.activeElement;const overflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow='hidden';dialog.querySelector<HTMLElement>('input:not([type="hidden"]),select,textarea')?.focus();return()=>{dialog.close();document.body.style.overflow=overflow;if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 const Icon=confirming?ClipboardCheck:creating?PlusCircle:Pencil;
 return createPortal(<dialog ref={ref} aria-labelledby={id} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#111d30] p-5 text-slate-100 shadow-2xl backdrop:bg-black/75"><div className="mb-4 flex items-center gap-3"><Icon className="shrink-0 text-cyan-300" size={22}/><h2 id={id} className="flex-1 text-lg font-bold">{title}</h2><button type="button" aria-label="Stäng" disabled={busy} onClick={onClose} className="rounded-lg border border-white/15 p-2 hover:bg-white/10 disabled:opacity-40"><X size={18}/></button></div>{children}</dialog>,document.body);
}
