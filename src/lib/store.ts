import { create } from "zustand";
import type { Member } from "./adapters/auth";

export type Panel = null | "search" | "shortlist" | "join" | "profile" | "claim";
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
  afterJoin: null | "research" | "search";
  member: Member | null;
  shortlist: string[];
  accepted: Record<string, string>; // exhibitorId -> ISO time of disclaimer acceptance (session only)
  claims: Record<string, "pending-review">;
  category: string | null;
  set: (p: Partial<State>) => void;
  enter: () => void;
  select: (id: string | null) => void;
  research: () => void;
  toggleShortlist: (id: string) => void;
};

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
  shortlist: [],
  accepted: {},
  claims: {},
  category: null,
  set: (p) => set(p),
  enter: () => {
    if (get().phase !== "landing") return;
    set({ phase: "entering" });
    setTimeout(() => set({ phase: "explore" }), 2400);
  },
  select: (id) => set({ selectedId: id, guide: null, panel: id ? null : get().panel }),
  research: () => {
    const s = get();
    if (!s.selectedId) return;
    if (!s.member) return set({ panel: "join", afterJoin: "research" });
    set({ guide: s.accepted[s.selectedId] ? "chat" : "disclaimer", panel: null });
  },
  toggleShortlist: (id) => {
    const s = get();
    if (!s.member) return set({ panel: "join", afterJoin: null });
    set({ shortlist: s.shortlist.includes(id) ? s.shortlist.filter((x) => x !== id) : [...s.shortlist, id] });
  },
}));

/** Per-frame values that must not trigger React renders. */
export const live = {
  player: { x: 0, z: -39, heading: 0 },
  cam: { yaw: Math.PI, pitch: 0.32, dist: 6.5 },
  interact: 0, // incremented by the E key / prompt tap
  teleport: null as null | [number, number],
  body: null as null | { handle: number },
};

// Test hook for local QA scripts only.
if (typeof window !== "undefined") (window as unknown as { __nav: unknown }).__nav = { live, useNav };
