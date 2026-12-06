"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Bookmark, Box, ChevronDown, Lock, LogOut, Map as MapIcon, Minus, Plus, RotateCcw, Search, Sparkles, UserRound, X } from "lucide-react";
import { Joystick, VirtualButton } from "ecctrl/input";
import { event } from "@/data/event";
import { hasMemberDetails, personFor, profileTitle } from "@/data/people";
import { directoryById, directoryHasMemberDetails } from "@/data/directory";
import { boothById } from "@/lib/layout";
import { live, useNav } from "@/lib/store";
import { DemoAuth } from "@/lib/adapters/auth";
import { DEFAULT_AVATAR } from "@/lib/store";
import { MiniMap } from "./MiniMap";
import { AvatarDot } from "./AvatarDialog";

const menuRow = "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-[14px] text-[var(--ink)] hover:bg-[rgba(16,24,40,.06)]";

/** Guest / member control: who you are here, and the way into avatar personalisation. */
function ProfileMenu() {
  const member = useNav((s) => s.member);
  const avatar = useNav((s) => s.avatar);
  const [open, setOpen] = useState(false);
  const { set, requestJoin } = useNav.getState();
  const go = (fn: () => void) => () => { setOpen(false); fn(); };
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest("[data-profile-menu]")) setOpen(false); };
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [open]);
  return (
    <div data-profile-menu className="pointer-events-auto relative">
      <button aria-haspopup="menu" aria-expanded={open} aria-label={member ? `${member.name}, member menu` : "Guest menu"} className="surface flex h-11 items-center gap-2 rounded-xl pl-1.5 pr-2.5" onClick={() => setOpen((o) => !o)}>
        <AvatarDot index={avatar} size={32} />
        <span className="max-w-[110px] truncate text-[14px] font-semibold text-[var(--ink)] max-md:hidden">{member ? member.name.split(" ")[0] : "Guest"}</span>
        <ChevronDown size={15} className={`text-[var(--ink-3)] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" className="surface fade absolute right-0 top-[52px] z-40 w-[268px] rounded-xl p-1.5">
          <div className="flex items-center gap-3 px-3 pb-2.5 pt-2">
            <AvatarDot index={avatar} size={40} />
            <span className="min-w-0">
              <span className="block truncate text-[14.5px] font-semibold text-[var(--ink)]">{member ? member.name : "Guest"}</span>
              <span className="block text-[12px] text-[var(--ink-2)]">{member ? "Demo member session" : "Exploring anonymously"}</span>
            </span>
          </div>
          <div className="border-t border-[var(--line)] pt-1.5">
            <button role="menuitem" className={menuRow} onClick={go(() => set({ panel: "avatar" }))}><Sparkles size={16} className="text-[var(--brand)]" />Customise my avatar</button>
            {member ? (
              <>
                <button role="menuitem" className={menuRow} onClick={go(() => set({ panel: "profile" }))}><UserRound size={16} />Member profile</button>
                <button role="menuitem" className={menuRow} onClick={go(async () => { await DemoAuth.signOut(); set({ member: null, avatar: DEFAULT_AVATAR, shortlist: [], accepted: {}, guide: null }); })}><LogOut size={16} />End demo session</button>
              </>
            ) : (
              <button role="menuitem" className={menuRow} onClick={go(() => requestJoin(null))}><UserRound size={16} />Join JazzHQ<span className="ml-auto text-[11.5px] text-[var(--ink-3)]">Demo</span></button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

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
  const nearGuide = useNav((s) => s.nearGuide);
  const person = useNav((s) => s.person);
  const member = useNav((s) => !!s.member);
  const nearRoamer = useNav((s) => s.nearRoamer);
  const personId = useNav((s) => s.personId);
  const b = boothById(nearId);
  if (guide) return null;
  if (nearRoamer) {
    const named = nearRoamer.startsWith("person:") ? directoryById(nearRoamer.slice(7)) : null;
    if (named && personId === named.id) return null;
    return (
      <button key={nearRoamer} onClick={() => live.interact++} className="surface rise pointer-events-auto flex h-12 items-center gap-3 rounded-full pl-2 pr-5" style={{ animationDuration: ".3s" }}>
        <span className="kbd h-8 min-w-8 rounded-full border-[var(--ink)] bg-[var(--ink)] text-white max-md:hidden">E</span>
        <span className="grid size-8 place-items-center rounded-full bg-[var(--ink)] text-white md:hidden"><UserRound size={15} /></span>
        <span className="text-[14px] font-medium text-[var(--ink)]">{named ? "View profile" : "View profiles"}</span>
        {named ? <span className="max-w-[40vw] truncate text-[12.5px] text-[var(--ink-2)]">{named.name}</span> : <span className="text-[12.5px] text-[var(--ink-2)] max-md:hidden">People of GITEX</span>}
        {!member && (named ? directoryHasMemberDetails(named) : true) && <Lock size={14} className="text-[var(--brand)]" aria-label="Some details are for members" />}
      </button>
    );
  }
  if (nearGuide && !(selectedId === nearGuide && person)) {
    return (
      <button key="guide" onClick={() => live.interact++} className="surface rise pointer-events-auto flex h-12 items-center gap-3 rounded-full pl-2 pr-5" style={{ animationDuration: ".3s" }}>
        <span className="kbd h-8 min-w-8 rounded-full border-[var(--ink)] bg-[var(--ink)] text-white max-md:hidden">E</span>
        <span className="grid size-8 place-items-center rounded-full bg-[var(--ink)] text-white md:hidden"><UserRound size={15} /></span>
        <span className="text-[14px] font-medium text-[var(--ink)]">View {profileTitle(personFor(nearGuide)).toLowerCase()}</span>
        {!member && hasMemberDetails(personFor(nearGuide)) && <Lock size={14} className="text-[var(--brand)]" aria-label="Some details are for members" />}
      </button>
    );
  }
  if (!b || selectedId === nearId) return null;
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
  const count = useNav((s) => s.shortlist.length);
  const panel = useNav((s) => s.panel);
  const busy = useNav((s) => !!s.selectedId || !!s.guide || !!s.personId);
  const { set } = useNav.getState();
  // The HUD only renders after the visitor has entered, so reading the device here cannot cause a hydration mismatch.
  const [touch] = useState(() => typeof window !== "undefined" && (window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA"))) return;
      const s = useNav.getState();
      if (s.phase !== "explore" || s.panel) return;
      e.preventDefault();
      s.set({ panel: "search" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (phase !== "explore") return null;
  const toggle = (p: "search" | "shortlist") => set({ panel: panel === p ? null : p });

  return (
    <div className="fade pointer-events-none absolute inset-0 z-10">
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 md:p-5">
        <div className="flex items-center gap-2.5">
          <span className="surface pointer-events-auto flex h-11 items-center gap-2.5 rounded-xl px-3 max-lg:hidden">
            <Image src="/brand/jazzhq.svg" alt="JazzHQ" width={88} height={14} className="h-[14px] w-auto" />
            <span className="h-4 w-px bg-[#c9c3b5]" />
            <span className="text-[13.5px] font-medium text-[var(--ink)]">Navigator</span>
            <span className="rounded-full bg-[var(--brand)] px-2 py-0.5 text-[10.5px] font-semibold text-white">Beta</span>
          </span>
          <HallPill />
        </div>
        <div className="flex items-center gap-2">
          <div className="surface pointer-events-auto flex items-center rounded-xl p-0.5">
            <button aria-label="Search exhibitors" className={`flex h-10 items-center gap-2 rounded-[9px] px-2.5 text-[13.5px] text-[var(--ink-2)] hover:bg-[rgba(16,24,40,.06)] xl:w-[210px] ${panel === "search" ? "bg-[rgba(16,24,40,.08)]" : ""}`} onClick={() => toggle("search")}>
              <Search size={17} className="text-[var(--ink)]" /><span className="max-xl:hidden">Search exhibitors</span><span className="kbd ml-auto max-xl:hidden">/</span>
            </button>
            <button aria-label={`Shortlist, ${count} saved`} className={`icon-btn !size-10 ${panel === "shortlist" ? "bg-[rgba(16,24,40,.08)]" : ""}`} onClick={() => toggle("shortlist")}>
              <Bookmark size={17} />
              {count > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--brand)] px-1 text-[10px] font-semibold text-white">{count}</span>}
            </button>
            <button aria-label={view === "3d" ? "Switch to 2D floor plan" : "Switch to 3D walkthrough"} className="btn btn-ghost !min-h-10 !px-3 text-[13px]" onClick={() => set({ view: view === "3d" ? "2d" : "3d" })}>
              {view === "3d" ? <MapIcon size={16} /> : <Box size={16} />}<span className="max-md:hidden">{view === "3d" ? "2D map" : "3D walk"}</span>
            </button>
          </div>
          <ProfileMenu />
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
