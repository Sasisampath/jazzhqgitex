import { create } from "zustand";
import type { Member } from "./adapters/auth";
import type { Dir, P } from "./nav";

export type Panel = null | "search" | "shortlist" | "join" | "profile" | "claim" | "avatar";
export type AfterJoin = null | "research" | "search" | "avatar";
export type GuideStage = null | "disclaimer" | "chat";

type State = {
  phase: "landing" | "entering" | "explore";
  view: "3d" | "2d";
  ready: boolean;
  selectedId: string | null;
  nearId: string | null;
  panel: Panel;
  guide: GuideStage;
  /** what to resume after a successful join */
  afterJoin: AfterJoin;
  member: Member | null;
  /** index into AVATARS; guests keep the default */
  avatar: number;
  /** avatar and display name chosen in the picker, applied once the visitor is a member */
  pending: null | { avatar: number; name: string };
  /** where the visitor was, and what was open, when onboarding started */
  resume: null | { x: number; z: number; selectedId: string | null };
  shortlist: string[];
  accepted: Record<string, string>; // exhibitorId -> ISO time of disclaimer acceptance (session only)
  claims: Record<string, "pending-review">;
  category: string | null;
  /** automatic walk in progress (the way-points live in `live.route`) */
  route: null | { destId: string | null; label: string };
  /** short status line under the destination bar, e.g. an unreachable destination */
  notice: string | null;
  /** which of forward, right, back, left are open from where the visitor stands (bit 0..3) */
  ways: number;
  /** running mode chosen with the Run button; walking is the default */
  run: boolean;
  /** running mode in effect right now: the Run button, or Shift held */
  running: boolean;
  /** what the JazzHQ companion is saying right now, if anything */
  say: string | null;
  set: (p: Partial<State>) => void;
  enter: () => void;
  select: (id: string | null) => void;
  research: () => void;
  /** "Ask your guide" beside a stand: open its company profile, then the guide conversation */
  ask: (id: string) => void;
  requestJoin: (after: AfterJoin) => void;
  completeJoin: (member: Member) => void;
  toggleShortlist: (id: string) => void;
};

export const DEFAULT_AVATAR = 1;

export const useNav = create<State>((set, get) => ({
  phase: "landing",
  view: "3d",
  ready: false,
  selectedId: null,
  nearId: null,
  panel: null,
  guide: null,
  afterJoin: null,
  member: null,
  avatar: DEFAULT_AVATAR,
  pending: null,
  resume: null,
  shortlist: [],
  accepted: {},
  claims: {},
  category: null,
  route: null,
  notice: null,
  ways: 1,
  run: false,
  running: false,
  say: null,
  set: (p) => set(p),
  enter: () => {
    if (get().phase !== "landing") return;
    set({ phase: "entering", run: false, running: false });
    setTimeout(() => set({ phase: "explore" }), 2400);
  },
  select: (id) => set({ selectedId: id, guide: null, panel: id ? null : get().panel }),
  requestJoin: (after) => {
    const s = get();
    set({ panel: "join", afterJoin: after, resume: { x: live.player.x, z: live.player.z, selectedId: s.selectedId } });
  },
  completeJoin: (member) => {
    const s = get();
    const r = s.resume;
    // Put the visitor back where they were and reopen what they were looking at.
    if (r && Math.hypot(live.player.x - r.x, live.player.z - r.z) > 0.5) live.teleport = [r.x, r.z];
    set({
      member: s.pending?.name ? { ...member, name: member.name || s.pending.name } : member,
      avatar: s.afterJoin === "avatar" && s.pending ? s.pending.avatar : s.avatar,
      pending: null,
      resume: null,
      selectedId: r ? r.selectedId : s.selectedId,
      panel: s.afterJoin === "search" ? "search" : null,
      afterJoin: null,
    });
    if (s.afterJoin === "research") get().research();
  },
  research: () => {
    const s = get();
    if (!s.selectedId) return;
    if (!s.member) return s.requestJoin("research");
    set({ guide: s.accepted[s.selectedId] ? "chat" : "disclaimer", panel: null });
  },
  ask: (id) => {
    const s = get();
    // One step for everyone: the stand becomes the context, then members reach the guide and guests
    // are offered membership with that stand kept, so joining lands them in the same conversation.
    if (s.selectedId !== id || s.guide) s.select(id);
    get().research();
  },
  toggleShortlist: (id) => {
    const s = get();
    if (!s.member) return s.requestJoin(null);
    set({ shortlist: s.shortlist.includes(id) ? s.shortlist.filter((x) => x !== id) : [...s.shortlist, id] });
  },
}));

/** Per-frame values that must not trigger React renders. */
export const live = {
  player: { x: 0, z: -39, heading: 0 },
  cam: { yaw: Math.PI, pitch: 0.32, dist: 6.5 },
  interact: 0, // incremented by the E key / prompt tap
  teleport: null as null | [number, number],
  /** counts teleports, so followers know to jump with the visitor rather than walk after them */
  warp: 0,
  /** where the JazzHQ companion is drawn (for the mini-map) */
  companion: { x: 0, z: 0 },
  /** which way the visitor and the camera face along the aisles (see nav.ts Dir) */
  facing: 0 as Dir,
  /** horizontal look-around offset in radians, only while standing still */
  look: 0,
  moving: false,
  /** how fast the visitor is being moved (m/s, 0 when standing) and whether that is a run; the companion matches it */
  pace: { speed: 0, running: false },
  /** on-screen direction pad: 0 forward, 1 right, 2 back, 3 left, -1 released */
  pad: -1,
  /** active automatic walk */
  route: null as null | { pts: P[]; i: number; dest: { id: string | null; label: string; face: Dir | null }; progress: number; tick: number },
  body: null as null | { handle: number },
};

// Test hook for local QA scripts only.
if (typeof window !== "undefined") (window as unknown as { __nav: unknown }).__nav = { live, useNav };
