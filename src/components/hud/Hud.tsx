"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Bookmark, Box, ChevronDown, Map as MapIcon, Minus, Plus, RotateCcw, Search, X } from "lucide-react";
import { Joystick, VirtualButton } from "ecctrl/input";
import { event } from "@/data/event";
import { boothById } from "@/lib/layout";
import { live, useNav } from "@/lib/store";
import { MiniMap } from "./MiniMap";

function HallPill() {
  const [open, setOpen] = useState(false);
  return (
    <div className="pointer-events-auto relative">
      <button className="surface flex h-11 items-center gap-2.5 rounded-xl pl-3 pr-2.5 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="grid size-6 place-items-center rounded-md bg-[var(--ink)] text-[11px] font-semibold text-white">35</span>
        <span className="leading-tight">
          <span className="block whitespace-nowrap text-[13px] font-semibold text-[var(--ink)]">{event.hall.label}<span className="max-md:hidden"> · {event.hall.zone}</span></span>
          <span className="block whitespace-nowrap text-[11px] text-[var(--ink-2)] md:hidden">{event.hall.zone}</span>
          <span className="block text-[11px] text-[var(--ink-2)] max-md:hidden">{event.section} — {event.name}</span>
        </span>
        <ChevronDown size={15} className={`text-[var(--ink-3)] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="surface fade absolute left-0 top-[52px] w-[290px] rounded-xl p-1.5">
          <div className="flex items-center justify-between rounded-lg bg-[rgba(16,24,40,.05)] px-3 py-2.5">
            <span><span className="block text-[13px] font-semibold">Hall 35 — German Pavilion</span><span className="block text-[12px] text-[var(--ink-2)]">19 exhibitors mapped</span></span>
            <span className="eyebrow !text-[10px] text-[var(--ok)]">You are here</span>
          </div>
          <p className="px-3 py-2.5 text-[12px] leading-snug text-[var(--ink-2)]">Other halls are not mapped yet. The engine builds a hall from floor-plan data, so each one is added as its plan is cleared for use.</p>
        </div>
      )}
    </div>
  );
}

function Prompt() {
  const nearId = useNav((s) => s.nearId);
  const selectedId = useNav((s) => s.selectedId);
  const guide = useNav((s) => s.guide);
  const b = boothById(nearId);
  if (!b || selectedId === nearId || guide) return null;
  return (
    <button key={b.id} onClick={() => live.interact++} className="surface rise pointer-events-auto flex h-12 items-center gap-3 rounded-full pl-2 pr-5" style={{ animationDuration: ".3s" }}>
      <span className="kbd h-8 min-w-8 rounded-full border-[var(--ink)] bg-[var(--ink)] text-white max-md:hidden">E</span>
      <span className="grid size-8 place-items-center rounded-full bg-[var(--ink)] text-white md:hidden"><Box size={15} /></span>
      <span className="text-[14px] font-medium text-[var(--ink)]">Meet {b.exhibitor.shortName}</span>
      <span className="text-[12.5px] text-[var(--ink-2)]">{b.id.replace("H35-", "Booth ")}</span>
    </button>
  );
}

const Item = ({ k, label }: { k: string[]; label: string }) => (
  <span className="flex items-center gap-1.5"><span className="flex gap-0.5">{k.map((x) => <span key={x} className="kbd">{x}</span>)}</span><span>{label}</span></span>
);

function Hints() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 22000);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="surface fade pointer-events-auto flex items-center gap-4 rounded-xl py-2 pl-3.5 pr-1.5 text-[12px] text-[var(--ink-2)] max-lg:hidden">
      <Item k={["W", "A", "S", "D"]} label="Move" />
      <Item k={["Shift"]} label="Run" />
      <Item k={["Drag"]} label="Look" />
      <Item k={["E"]} label="Meet" />
      <button aria-label="Hide controls" className="icon-btn !size-8" onClick={() => setShow(false)}><X size={14} /></button>
    </div>
  );
}

function CameraControls() {
  const zoom = (f: number) => (live.cam.dist = Math.min(16, Math.max(3.2, live.cam.dist * f)));
  return (
    <div className="surface pointer-events-auto flex flex-col rounded-xl p-0.5 max-md:hidden">
      <button aria-label="Zoom in" className="icon-btn !size-10" onClick={() => zoom(0.8)}><Plus size={17} /></button>
      <button aria-label="Zoom out" className="icon-btn !size-10" onClick={() => zoom(1.25)}><Minus size={17} /></button>
      <button aria-label="Reset camera" className="icon-btn !size-10" onClick={() => { live.cam.dist = 6.4; live.cam.pitch = 0.3; live.cam.yaw = live.player.heading + Math.PI; }}><RotateCcw size={15} /></button>
    </div>
  );
}

export function Hud() {
  const phase = useNav((s) => s.phase);
  const view = useNav((s) => s.view);
  const member = useNav((s) => s.member);
  const count = useNav((s) => s.shortlist.length);
  const panel = useNav((s) => s.panel);
  const busy = useNav((s) => !!s.selectedId || !!s.guide);
  const { set } = useNav.getState();
  // The HUD only renders after the visitor has entered, so reading the device here cannot cause a hydration mismatch.
  const [touch] = useState(() => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768));
  if (phase !== "explore") return null;
  const toggle = (p: "search" | "shortlist") => set({ panel: panel === p ? null : p });

  return (
    <div className="fade pointer-events-none absolute inset-0 z-10">
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 md:p-5">
        <div className="flex items-center gap-2.5">
          <span className="surface pointer-events-auto grid h-11 place-items-center rounded-xl px-3 max-md:hidden"><Image src="/brand/jazzhq.svg" alt="JazzHQ Navigator" width={88} height={14} className="h-[14px] w-auto" /></span>
          <HallPill />
        </div>
        <div className="surface pointer-events-auto flex items-center rounded-xl p-0.5">
          <button aria-label="Search exhibitors" className={`icon-btn !size-10 ${panel === "search" ? "bg-[rgba(16,24,40,.08)]" : ""}`} onClick={() => toggle("search")}><Search size={17} /></button>
          <button aria-label={`Shortlist, ${count} saved`} className={`icon-btn !size-10 ${panel === "shortlist" ? "bg-[rgba(16,24,40,.08)]" : ""}`} onClick={() => toggle("shortlist")}>
            <Bookmark size={17} />
            {count > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-semibold text-white">{count}</span>}
          </button>
          <button aria-label={view === "3d" ? "Switch to 2D floor plan" : "Switch to 3D walkthrough"} className="btn btn-ghost !min-h-10 !px-3 text-[13px]" onClick={() => set({ view: view === "3d" ? "2d" : "3d" })}>
            {view === "3d" ? <MapIcon size={16} /> : <Box size={16} />}<span className="max-md:hidden">{view === "3d" ? "2D map" : "3D walk"}</span>
          </button>
          <span className="mx-1 h-5 w-px bg-[var(--line)]" />
          <button className="btn !min-h-10 !px-3 text-[13px] btn-primary !rounded-[9px]" onClick={() => set({ panel: member ? "profile" : "join", afterJoin: null })}>
            {member ? member.name.split(" ")[0] : "Join"}
          </button>
        </div>
      </div>

      {view === "3d" && (
        <>
          <div className={`absolute bottom-0 left-0 p-3 md:p-5 ${touch ? "max-md:top-[64px] max-md:bottom-auto" : ""}`}>
            {!(touch && (busy || panel)) && <MiniMap width={touch ? 76 : 148} compact={touch} />}
          </div>
          <div className={`absolute inset-x-0 flex justify-center px-3 ${touch ? "bottom-[190px]" : "bottom-6"} ${busy ? "md:pr-[420px]" : ""}`}><Prompt /></div>
          <div className="absolute bottom-0 right-0 flex items-end gap-2.5 p-5 max-md:hidden">{!busy && <><Hints /><CameraControls /></>}</div>
          {touch && !busy && panel === null && (
            <div className="pointer-events-auto">
              <Joystick
                joystickWrapperStyle={{ left: 10, bottom: 14, width: 160, height: 160 }}
                joystickBaseStyle={{ width: 104, height: 104, background: "rgba(251,250,247,.5)", border: "1.5px solid rgba(16,24,40,.22)", backdropFilter: "blur(6px)" }}
                joystickKnobStyle={{ width: 52, height: 52, background: "#fff", boxShadow: "0 4px 14px rgba(16,24,40,.25)" }}
              />
              <VirtualButton
                id="run"
                label="Run"
                buttonWrapperStyle={{ right: 22, bottom: 42, width: 68, height: 68, background: "rgba(251,250,247,.5)", border: "1.5px solid rgba(16,24,40,.22)" }}
                buttonCapStyle={{ width: 50, height: 50, background: "#131315", color: "#fff", fontSize: 12, fontWeight: 600 }}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
