"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bookmark, Box, ChevronDown, Compass, Lock, LogOut, Map as MapIcon, MessageSquareText, Navigation, Search, Sparkles, UserRound, X } from "lucide-react";
import { event } from "@/data/event";
import { boothById } from "@/lib/layout";
import { JOURNEY_ON } from "@/lib/journeyStore";
import { EventJourney, JourneyToast } from "./EventJourney";
import { live, useNav } from "@/lib/store";
import { cancelRoute } from "@/lib/walk";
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

/** Bottom centre: the one thing the visitor can do here, which is to ask the guide about the stand beside them. */
function Prompt() {
  const nearId = useNav((s) => s.nearId);
  const guide = useNav((s) => s.guide);
  const member = useNav((s) => !!s.member);
  const b = boothById(nearId);
  if (!b || guide) return null;
  return (
    <button key={b.id} onClick={() => live.interact++} className="surface rise pointer-events-auto flex h-12 max-w-full items-center gap-3 rounded-full pl-2 pr-5" style={{ animationDuration: ".3s" }}>
      <span className="kbd h-8 min-w-8 rounded-full border-[var(--ink)] bg-[var(--ink)] text-white max-md:hidden">E</span>
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-white md:hidden"><MessageSquareText size={15} /></span>
      <span className="whitespace-nowrap text-[14px] font-medium text-[var(--ink)]">Ask your guide</span>
      <span className="min-w-0 truncate text-[12.5px] text-[var(--ink-2)]">{b.exhibitor.shortName} · {b.id.replace("H35-", "")}</span>
      {!member && <Lock size={14} className="shrink-0 text-[var(--brand)]" aria-label="For JazzHQ members" />}
    </button>
  );
}

/** Phones only: the guide's words, shown above the prompt because the guide itself may be off the narrow screen. */
function Said() {
  const say = useNav((s) => s.say);
  const hidden = useNav((s) => !!s.selectedId || !!s.guide || !!s.panel);
  if (!say || hidden) return null;
  return (
    <p key={say} role="status" className="surface rise max-w-[300px] rounded-2xl px-3.5 py-2.5 text-[13px] font-medium leading-snug text-[var(--ink)] md:hidden" style={{ animationDuration: ".3s" }}>
      <span className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--brand)]"><i className="size-1.5 rounded-full bg-[var(--brand)]" />JazzHQ Guide</span>
      {say}
    </p>
  );
}

const PAD = [
  { rel: 0, key: "W", label: "Walk forward", icon: ArrowUp, area: "col-start-2 row-start-1" },
  { rel: 3, key: "A", label: "Go left", icon: ArrowLeft, area: "col-start-1 row-start-2" },
  { rel: 2, key: "S", label: "Walk back", icon: ArrowDown, area: "col-start-2 row-start-2" },
  { rel: 1, key: "D", label: "Go right", icon: ArrowRight, area: "col-start-3 row-start-2" },
] as const;

/**
 * Direction pad. Movement follows the aisles, so there are only four choices and the pad shows
 * which of them are open from where the visitor stands. Large arrows on touch, key caps on desktop.
 */
function Pad({ touch }: { touch: boolean }) {
  const ways = useNav((s) => s.ways);
  const press = (rel: number) => (e: React.PointerEvent) => { e.preventDefault(); live.pad = rel; };
  const release = () => { live.pad = -1; };
  useEffect(() => () => { live.pad = -1; }, []);
  return (
    <div className={`pointer-events-auto ${touch ? "" : "surface rounded-2xl p-2.5"}`}>
      <div className={`grid grid-cols-3 ${touch ? "gap-2" : "gap-1"}`} role="group" aria-label="Movement">
        {PAD.map(({ rel, key, label, icon: Icon, area }) => {
          const open = (ways & (1 << rel)) !== 0;
          return (
            <button key={key} aria-label={label} aria-disabled={!open} onPointerDown={press(rel)} onPointerUp={release} onPointerLeave={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}
              className={`pad-btn ${area} ${touch ? "size-[58px] rounded-2xl" : "size-10 rounded-lg"} ${open ? "" : "pad-off"}`}>
              {touch ? <Icon size={24} strokeWidth={2.4} /> : <span className="font-mono text-[13px] font-semibold">{key}</span>}
            </button>
          );
        })}
      </div>
      {!touch && <p className="mt-2 text-center text-[11.5px] leading-tight text-[var(--ink-2)]">Follow the aisles · <span className="kbd !h-[18px] !min-w-[18px] !text-[10px]">E</span> ask your guide<br />Hold <span className="kbd !h-[18px] !text-[10px]">Shift</span> to run · click floor to walk</p>}
    </div>
  );
}

/** A running figure. Lucide has no runner, so this is a small drawing of our own in the same line style. */
const Runner = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="15.5" cy="4.5" r="1.8" fill="currentColor" stroke="none" />
    <path d="M6.5 9.5 10.5 8l3.5 1.5 2 3 3 .5" />
    <path d="M14 9.5 11.5 14l3 2.5.5 5" />
    <path d="M11.5 14 9 17l-4.5.5" />
  </svg>
);

/** Run mode. A tap toggles it; on a keyboard, holding Shift does the same for as long as it is held. */
function RunButton({ touch }: { touch: boolean }) {
  const on = useNav((s) => s.run);
  const running = useNav((s) => s.running);
  return (
    <button aria-pressed={on} aria-label={running ? "Running. Switch to walking" : "Run"} onClick={() => useNav.getState().set({ run: !on })}
      className={`run-btn pointer-events-auto ${running ? "run-on" : ""} ${touch ? "h-[58px] w-[64px] rounded-2xl" : "h-[58px] w-[68px] rounded-xl"}`}>
      <Runner size={touch ? 22 : 20} />
      <span className="text-[11px] font-semibold leading-none">{running ? "Running" : "Run"}</span>
    </button>
  );
}

/** Top centre: where the visitor is being walked to, with a way to stop. */
function Destination() {
  const route = useNav((s) => s.route);
  const notice = useNav((s) => s.notice);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => useNav.getState().set({ notice: null }), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  if (!route && !notice) return null;
  const booth = boothById(route?.destId ?? null);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[68px] z-10 flex flex-col items-center gap-2 px-3 min-[1380px]:top-5" aria-live="polite">
      {route && (
        <div className="surface rise pointer-events-auto flex h-12 max-w-full items-center gap-2.5 rounded-full pl-4 pr-1.5" style={{ animationDuration: ".3s" }}>
          <Navigation size={15} className="shrink-0 text-[var(--brand)]" fill="currentColor" />
          <span className="min-w-0 truncate text-[14px] text-[var(--ink)]"><span className="text-[var(--ink-2)]">Walking to </span><span className="font-semibold">{route.label}</span>{booth && <span className="ml-1.5 font-mono text-[12px] text-[var(--ink-2)]">{booth.id.replace("H35-", "")}</span>}</span>
          <button className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 text-[13px] font-semibold text-white" onClick={() => cancelRoute()}><X size={14} />Cancel</button>
        </div>
      )}
      {notice && <p className="surface rise pointer-events-auto rounded-full px-4 py-2 text-[13px] text-[var(--ink)]" role="status">{notice}</p>}
    </div>
  );
}

export function Hud() {
  const phase = useNav((s) => s.phase);
  const view = useNav((s) => s.view);
  const count = useNav((s) => s.shortlist.length);
  const panel = useNav((s) => s.panel);
  const busy = useNav((s) => !!s.selectedId || !!s.guide);
  const { set } = useNav.getState();
  // The HUD only renders after the visitor has entered, so reading the device here cannot cause a hydration mismatch.
  const [mapOpen, setMapOpen] = useState(true);
  const routing = useNav((s) => !!s.route || !!s.notice);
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
          <Destination />
          <div className={`absolute bottom-0 left-0 p-3 md:p-5 ${touch ? `max-md:bottom-auto ${routing ? "max-md:top-[122px]" : "max-md:top-[64px]"}` : ""}`}>
            {touch ? (
              !(busy || panel) && (mapOpen ? (
                <div className="relative">
                  <MiniMap width={76} compact />
                  <button aria-label="Hide mini-map" className="surface pointer-events-auto absolute -right-3 -top-2 grid size-7 place-items-center rounded-full" onClick={() => setMapOpen(false)}><X size={13} /></button>
                </div>
              ) : (
                <button aria-label="Show mini-map" className="surface pointer-events-auto grid size-11 place-items-center rounded-xl" onClick={() => setMapOpen(true)}><Compass size={18} /></button>
              ))
            ) : <>{JOURNEY_ON && <EventJourney touch={false} />}<MiniMap width={148} /></>}
          </div>
          {JOURNEY_ON && touch && !(busy || panel) && <div className={`absolute right-3 md:hidden ${routing ? "top-[122px]" : "top-[64px]"}`}><EventJourney touch /></div>}
          <div className={`absolute inset-x-0 flex justify-center px-3 ${touch ? "bottom-[156px]" : "bottom-6"} ${busy ? "md:pr-[420px]" : ""}`}><div className="flex max-w-full flex-col items-center gap-2"><Said /><Prompt /></div></div>
          {/* achievement note: above the prompt on desktop; on a phone at the top, clear of the bottom sheet */}
          {JOURNEY_ON && <div className={`absolute z-40 flex px-3 max-md:right-0 max-md:justify-end ${routing ? "max-md:top-[172px]" : "max-md:top-[114px]"} md:inset-x-0 md:bottom-[84px] md:justify-center ${busy ? "md:pr-[420px]" : ""}`}><JourneyToast /></div>}
          {!busy && panel === null && <div className={`absolute bottom-0 right-0 flex items-end gap-2 ${touch ? "p-4" : "p-5"}`}><RunButton touch={touch} /><Pad touch={touch} /></div>}
        </>
      )}
    </div>
  );
}
