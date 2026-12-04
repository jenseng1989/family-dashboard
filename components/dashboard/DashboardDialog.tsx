"use client";

import { useEffect, useRef, useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, PlusCircle, Pencil, ClipboardCheck } from 'lucide-react';

export default function DashboardDialog({ title, creating = false, confirming = false, busy, onClose, children }: {
  title: string; creating?: boolean; confirming?: boolean; busy: boolean; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    const viewport = window.visualViewport;
    const updateSize = () => {
      const height = viewport?.height || window.innerHeight;
      dialog.style.height = `${Math.max(1, height)}px`;
      dialog.style.top = `${viewport?.offsetTop || 0}px`;
    };
    updateSize();
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    viewport?.addEventListener('resize', updateSize);
    viewport?.addEventListener('scroll', updateSize);
    window.addEventListener('resize', updateSize);
    if (window.matchMedia('(pointer: fine)').matches) {
      dialog.querySelector<HTMLElement>('input:not([type="hidden"]),select,textarea')?.focus();
    }
    return () => {
      viewport?.removeEventListener('resize', updateSize);
      viewport?.removeEventListener('scroll', updateSize);
      window.removeEventListener('resize', updateSize);
      dialog.close();
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  const Icon = confirming ? ClipboardCheck : creating ? PlusCircle : Pencil;
  return createPortal(
    <dialog ref={ref} aria-labelledby={id} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}
      className="fixed inset-x-0 top-0 m-0 h-screen max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-slate-100 backdrop:bg-black/75">
      <div className="flex h-full min-h-0 items-center justify-center p-4">
        <section className="flex max-h-full min-h-0 w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#111d30] shadow-2xl">
          <div className="flex shrink-0 items-center gap-3 px-5 pt-5 pb-4">
            <Icon className="shrink-0 text-cyan-300" size={22} />
            <h2 id={id} className="min-w-0 flex-1 text-lg font-bold">{title}</h2>
            <button type="button" autoFocus aria-label="Stäng" disabled={busy} onClick={onClose} className="shrink-0 rounded-lg border border-white/15 p-2 hover:bg-white/10 disabled:opacity-40"><X size={18} /></button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        </section>
      </div>
    </dialog>, document.body
  );
}
