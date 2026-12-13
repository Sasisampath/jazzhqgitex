import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { event } from "@/data/event";
import { addDistance, addResearch, addVisit, emptyJourney, sanitise, settle, stepsOf, stride, type Journey, type Odometer } from "./journey";

/**
 * Feature flag for My Event Journey (internal review). On when the build sets
 * NEXT_PUBLIC_EVENT_JOURNEY=1, or for one tab when the page is opened with ?journey=1.
 * When off, nothing below tracks, renders or writes to storage.
 */
export const JOURNEY_ON =
  process.env.NEXT_PUBLIC_EVENT_JOURNEY === "1" ||
  (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("journey") === "1");

type Toast = { id: string; title: string };
type State = Journey & { toasts: Toast[]; dismiss: () => void };

export const useJourney = create<State>()(
  persist(
    (set) => ({ ...emptyJourney(), toasts: [], dismiss: () => set((s) => ({ toasts: s.toasts.slice(1) })) }),
    {
      name: `jazzhq-journey:${event.id}`,
      // this tab only, and only the four metrics: no names, no positions
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ metres, visited, researched, unlocked }) => ({ metres, visited, researched, unlocked }),
      merge: (saved, current) => ({ ...current, ...sanitise(saved) }),
      skipHydration: true,
    },
  ),
);
if (JOURNEY_ON && typeof window !== "undefined") void useJourney.persist.rehydrate();

const commit = (next: Journey) => {
  const { journey, earned } = settle(next);
  useJourney.setState((s) => ({ ...journey, toasts: [...s.toasts, ...earned.map((a) => ({ id: a.id, title: a.title }))] }));
};
const current = (): Journey => { const { metres, visited, researched, unlocked } = useJourney.getState(); return { metres, visited, researched, unlocked }; };

let odo: Odometer = null;
let pending = 0;
let flushed = 0;

/**
 * Called once per frame with the visitor's position. Distance is added up outside React; the
 * store (and so the screen and sessionStorage) is updated only when the whole-step count changes,
 * and at most about twice a second.
 */
export function trackMove(x: number, z: number, warp: number, now: number) {
  if (!JOURNEY_ON) return;
  const r = stride(odo, x, z, warp);
  odo = r.o;
  pending += r.metres;
  if (pending <= 0 || now - flushed < 0.5) return;
  const j = current();
  if (stepsOf({ metres: j.metres + pending }) === stepsOf(j)) return;
  flushed = now;
  commit(addDistance(j, pending));
  pending = 0;
}

/** The visitor has stopped beside a stand. Repeat visits change nothing. */
export function trackVisit(id: string) {
  if (!JOURNEY_ON) return;
  const j = current();
  if (j.visited.includes(id)) return;
  commit(addVisit(addDistance(j, pending), id));
  pending = 0;
}

/** The guide gave a sourced answer about this exhibitor. Repeat conversations change nothing. */
export function trackResearch(id: string) {
  if (!JOURNEY_ON) return;
  const j = current();
  if (!j.researched.includes(id)) commit(addResearch(j, id));
}

// Test hook for local QA scripts only.
if (JOURNEY_ON && typeof window !== "undefined") (window as unknown as { __journey: unknown }).__journey = { useJourney, trackResearch };
