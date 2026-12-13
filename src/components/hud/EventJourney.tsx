"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Check, ChevronRight, Lock, Trophy, X } from "lucide-react";
import { ACHIEVEMENTS, ring, stepsOf, TARGETS } from "@/lib/journey";
import { useJourney } from "@/lib/journeyStore";
import { useNav } from "@/lib/store";

/** JazzHQ journey colours: steps, booths visited, companies researched. */
const COLOURS = ["#564EF0", "#14AE5D", "#DCA72F"] as const;

/**
 * Concentric activity rings as plain SVG circles drawn with a stroke dash.
 * The approach follows react-activity-rings by JonasDoesThings (MIT licence),
 * https://github.com/JonasDoesThings/react-activity-rings, reduced to what this panel needs.
 */
export function Rings({ values, size, stroke, label }: { values: [number, number][]; size: number; stroke: number; label: string }) {
  const gap = Math.max(1.5, stroke * 0.22);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="shrink-0">
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {values.map(([value, target], i) => {
          const r = size / 2 - stroke / 2 - i * (stroke + gap);
          const c = 2 * Math.PI * r;
          const { lap, over } = ring(value, target);
          const arc = "transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none";
          return (
            <g key={i} fill="none" strokeWidth={stroke} strokeLinecap="round">
              <circle cx={size / 2} cy={size / 2} r={r} stroke={COLOURS[i]} opacity={0.18} />
              {lap > 0 && <circle cx={size / 2} cy={size / 2} r={r} stroke={COLOURS[i]} strokeDasharray={c} strokeDashoffset={c * (1 - lap)} className={arc} />}
              {/* past the target: a second lap drawn over the first */}
              {over > 0 && <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(16,24,40,.32)" strokeDasharray={c} strokeDashoffset={c * (1 - over)} className={arc} />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function useMetrics() {
  const steps = useJourney((s) => stepsOf(s));
  const booths = useJourney((s) => s.visited.length);
  const researched = useJourney((s) => s.researched.length);
  const values: [number, number][] = [[steps, TARGETS.steps], [booths, TARGETS.booths], [researched, TARGETS.researched]];
  return { steps, booths, researched, values, summary: `${steps} of ${TARGETS.steps} virtual steps, ${booths} of ${TARGETS.booths} booths visited, ${researched} of ${TARGETS.researched} companies researched` };
}

function Details({ onClose }: { onClose: () => void }) {
  const m = useMetrics();
  const unlocked = useJourney((s) => s.unlocked);
  const saved = useNav((s) => s.shortlist.length);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { close.current?.focus(); }, []);
  const rows = [
    ["Virtual steps", m.steps, TARGETS.steps],
    ["Booths visited", m.booths, TARGETS.booths],
    ["Companies researched", m.researched, TARGETS.researched],
  ] as const;
  return (
    <>
      <div className="flex items-center gap-2 px-4 pt-3.5">
        <h2 className="flex-1 text-[16px] font-semibold tracking-tight text-[var(--ink)]">My Event Journey</h2>
        <button ref={close} aria-label="Close My Event Journey" className="icon-btn -mr-2" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="thin-scroll overflow-y-auto px-4 pb-4">
        <div className="mt-1 flex items-center gap-4">
          <Rings values={m.values} size={112} stroke={11} label={m.summary} />
          <ul className="min-w-0 flex-1 space-y-2.5">
            {rows.map(([label, value, target], i) => (
              <li key={label} className="flex items-start gap-2">
                <i className="mt-[5px] size-2.5 shrink-0 rounded-full" style={{ background: COLOURS[i] }} />
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold leading-none tracking-tight text-[var(--ink)] tabular-nums">{value}<span className="text-[12.5px] font-medium text-[var(--ink-2)]"> / {target}</span></span>
                  <span className="mt-1 block text-[12px] leading-tight text-[var(--ink-2)]">{label}{value >= target ? " · target reached" : ""}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <button className="mt-4 flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-[var(--line)] bg-white px-3 text-left" onClick={() => { onClose(); useNav.getState().set({ panel: "shortlist" }); }}>
          <Bookmark size={16} className="shrink-0 text-[var(--ink)]" />
          <span className="flex-1 text-[13.5px] text-[var(--ink)]"><b className="font-semibold tabular-nums">{saved}</b> {saved === 1 ? "company" : "companies"} shortlisted</span>
          <ChevronRight size={16} className="text-[var(--ink-3)]" />
        </button>

        <h3 className="eyebrow mt-4">Achievements · {unlocked.length} of {ACHIEVEMENTS.length}</h3>
        <ul className="mt-2 grid grid-cols-2 gap-1.5">
          {ACHIEVEMENTS.map((a) => {
            const done = unlocked.includes(a.id);
            return (
              <li key={a.id} className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 ${done ? "border-[var(--line)] bg-white" : "border-dashed border-[var(--line)]"}`}>
                <span className={`mt-px grid size-5 shrink-0 place-items-center rounded-full ${done ? "bg-[var(--ink)] text-white" : "bg-[var(--sand)] text-[var(--ink-3)]"}`}>{done ? <Check size={12} strokeWidth={3} /> : <Lock size={10} />}</span>
                <span className="min-w-0">
                  <span className={`block text-[12.5px] font-semibold leading-tight ${done ? "text-[var(--ink)]" : "text-[var(--ink-2)]"}`}>{a.title}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-tight text-[var(--ink-2)]">{done ? "Earned" : a.detail}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[11.5px] leading-snug text-[var(--ink-2)]">Steps are estimated from the distance you walk in the virtual hall, at 0.75 m a step. Kept in this browser tab only.</p>
      </div>
    </>
  );
}

/**
 * My Event Journey. Rendered only when the feature flag is on (see lib/journeyStore.ts).
 * Desktop: a small indicator above the mini-map that opens a card in the same corner.
 * Phone: a compact ring button that opens a bottom sheet.
 */
export function EventJourney({ touch }: { touch: boolean }) {
  const [open, setOpen] = useState(false);
  const m = useMetrics();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  if (touch)
    return (
      <>
        <button aria-label={`My Event Journey: ${m.summary}`} aria-expanded={open} className="surface pointer-events-auto grid size-11 place-items-center rounded-xl" onClick={() => setOpen(true)}>
          <Rings values={m.values} size={28} stroke={3.4} label="" />
        </button>
        {open && (
          <div className="pointer-events-auto fixed inset-0 z-40 flex items-end bg-[rgba(16,24,40,.28)] fade" onClick={() => setOpen(false)}>
            <div role="dialog" aria-modal="true" aria-label="My Event Journey" className="panel-in flex max-h-[82dvh] w-full flex-col rounded-t-2xl bg-[var(--paper)] pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_-16px_rgba(16,24,40,.4)]" onClick={(e) => e.stopPropagation()}>
              <Details onClose={() => setOpen(false)} />
            </div>
          </div>
        )}
      </>
    );

  return open ? (
    <div role="dialog" aria-label="My Event Journey" className="surface rise pointer-events-auto absolute bottom-5 left-5 z-20 flex max-h-[calc(100dvh-110px)] w-[348px] flex-col rounded-2xl !bg-[var(--paper)]" style={{ animationDuration: ".3s" }}>
      <Details onClose={() => setOpen(false)} />
    </div>
  ) : (
    <button aria-expanded={false} aria-label={`My Event Journey: ${m.summary}. Open details`} className="surface pointer-events-auto mb-2 flex h-12 w-full items-center gap-2.5 rounded-xl pl-2.5 pr-3 text-left" onClick={() => setOpen(true)}>
      <Rings values={m.values} size={30} stroke={3.6} label="" />
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] font-semibold leading-tight text-[var(--ink)]">My Event Journey</span>
        <span className="block truncate text-[11.5px] leading-tight text-[var(--ink-2)] tabular-nums">{m.steps} steps · {m.booths} {m.booths === 1 ? "booth" : "booths"}</span>
      </span>
    </button>
  );
}

/** A small, non-blocking note when an achievement is earned. One at a time; it leaves by itself. */
export function JourneyToast() {
  const toast = useJourney((s) => s.toasts[0]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useJourney.getState().dismiss(), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return (
    <p key={toast.id} role="status" className="surface rise flex h-11 max-w-full items-center gap-2.5 rounded-full pl-2 pr-4" style={{ animationDuration: ".35s" }}>
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#564EF0] text-white"><Trophy size={14} /></span>
      <span className="truncate text-[13px] text-[var(--ink)]"><span className="text-[var(--ink-2)]">Achievement · </span><b className="font-semibold">{toast.title}</b></span>
    </p>
  );
}
