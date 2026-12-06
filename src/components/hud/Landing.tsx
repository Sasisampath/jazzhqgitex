"use client";

import Image from "next/image";
import { ArrowRight, Map as MapIcon } from "lucide-react";
import { useProgress } from "@react-three/drei";
import { event, exhibitors } from "@/data/event";
import { useNav } from "@/lib/store";

export function Landing() {
  const phase = useNav((s) => s.phase);
  const ready = useNav((s) => s.ready);
  const member = useNav((s) => s.member);
  const { enter, set } = useNav.getState();
  const { progress } = useProgress();
  if (phase === "explore") return null;
  const leaving = phase === "entering";

  return (
    <div className={`pointer-events-none absolute inset-0 z-20 flex flex-col transition-all duration-700 ${leaving ? "opacity-0 -translate-y-3" : "opacity-100"}`}>
      {/* legibility scrim behind the copy only */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(235,231,223,.98)_0%,rgba(235,231,223,.94)_34%,rgba(235,231,223,0)_62%)] max-md:bg-[linear-gradient(180deg,rgba(235,231,223,.98)_0%,rgba(235,231,223,.96)_44%,rgba(235,231,223,0)_62%,rgba(235,231,223,0)_80%,rgba(235,231,223,.92)_100%)]" />

      <header className="relative flex items-center justify-between px-5 pt-5 md:px-10 md:pt-8">
        <div className="flex items-center gap-3">
          <Image src="/brand/jazzhq.svg" alt="JazzHQ" width={112} height={18} priority className="h-[18px] w-auto" />
          <span className="h-4 w-px bg-[#c9c3b5]" />
          <span className="text-[15px] font-medium tracking-tight text-[var(--ink)]">Navigator</span>
        </div>
        <button className="btn surface pointer-events-auto !min-h-11 !rounded-xl !px-4 text-[14px]" onClick={() => (member ? set({ panel: "profile" }) : useNav.getState().requestJoin(null))}>
          {member ? member.name : "Join or sign in"}
        </button>
      </header>

      <div className="relative flex flex-1 flex-col justify-center px-5 pb-8 md:px-10 max-md:justify-start max-md:pt-10">
        <p className="eyebrow rise" style={{ animationDelay: ".05s" }}>{event.name} · {event.hall.label} · {event.section}</p>
        <h1 className="rise mt-4 max-w-[11ch] text-[clamp(52px,8.2vw,124px)] font-semibold leading-[0.92] tracking-[-0.045em] text-[var(--ink)]" style={{ animationDelay: ".12s" }}>
          Talk before you walk.
        </h1>
        <p className="rise mt-6 max-w-[34ch] text-[17px] leading-[1.45] text-[var(--ink-2)] md:text-[19px]" style={{ animationDelay: ".2s" }}>
          Walk the hall from your desk. Meet {exhibitors.length} exhibitors and ask their AI guides your questions before you get to Dubai.
        </p>
        <dl className="rise mt-7 flex gap-8 text-[14px] text-[var(--ink)]" style={{ animationDelay: ".26s" }}>
          <div><dt className="eyebrow">Dates</dt><dd className="mt-1 font-medium">{event.dates}</dd></div>
          <div><dt className="eyebrow">Venue</dt><dd className="mt-1 font-medium">{event.venue}</dd></div>
        </dl>
        <div className="rise pointer-events-auto mt-9 flex flex-wrap items-center gap-3 max-md:mt-auto" style={{ animationDelay: ".34s" }}>
          <button className="btn btn-primary h-[54px] px-6 text-[16px] max-md:flex-1" disabled={!ready} onClick={enter}>
            {ready ? (<>Enter exhibition <ArrowRight size={18} /></>) : `Preparing the hall… ${Math.round(progress)}%`}
          </button>
          <button className="btn btn-quiet h-[54px] px-5 text-[15px]" onClick={() => set({ phase: "explore", view: "2d" })}>
            <MapIcon size={17} /> 2D map
          </button>
        </div>
        <p className="rise mt-4 text-[13px] text-[var(--ink-3)] max-md:hidden" style={{ animationDelay: ".4s" }}>No account needed to look around.</p>
      </div>

      <footer className="relative flex items-end justify-between gap-6 px-5 pb-5 text-[12px] leading-snug text-[var(--ink-2)] md:px-10 md:pb-7 max-md:hidden">
        <p className="max-w-[52ch]">Internal demonstration. Stand positions follow the public German Pavilion plan; hall scale, fit-out and neighbouring stands are illustrative.</p>
        <p className="eyebrow shrink-0">Not affiliated with GITEX</p>
      </footer>
    </div>
  );
}
