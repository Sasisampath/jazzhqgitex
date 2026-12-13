/**
 * My Event Journey: activity metrics for one visit to the virtual hall. Pure logic, no browser or
 * store access, so every rule here is unit-tested (tests/journey.test.ts).
 *
 * Nothing here is health or location data: "steps" are an estimate from distance walked in the
 * virtual hall, and only totals and exhibitor ids are kept.
 */
export const STRIDE = 0.75; // metres per virtual step (nominal)
export const TARGETS = { steps: 100, booths: 19, researched: 5 } as const;

export type Journey = {
  /** distance walked in the virtual hall, metres */
  metres: number;
  /** exhibitor ids of stands the visitor has stopped at */
  visited: string[];
  /** exhibitor ids the guide has given a sourced answer about */
  researched: string[];
  /** achievement ids already earned this session */
  unlocked: string[];
};

export const emptyJourney = (): Journey => ({ metres: 0, visited: [], researched: [], unlocked: [] });
export const stepsOf = (j: Pick<Journey, "metres">) => Math.floor(j.metres / STRIDE + 1e-9);

export type Achievement = { id: string; title: string; detail: string; earned: (j: Journey) => boolean };
export const ACHIEVEMENTS: Achievement[] = [
  { id: "steps-50", title: "First 50 steps", detail: "Walk 50 virtual steps", earned: (j) => stepsOf(j) >= 50 },
  { id: "steps-100", title: "100 steps", detail: "Walk 100 virtual steps", earned: (j) => stepsOf(j) >= 100 },
  { id: "booth-1", title: "First booth", detail: "Stop at your first stand", earned: (j) => j.visited.length >= 1 },
  { id: "booth-5", title: "Five booths explored", detail: "Stop at five different stands", earned: (j) => j.visited.length >= 5 },
  { id: "research-1", title: "First company researched", detail: "Get a sourced answer from your guide", earned: (j) => j.researched.length >= 1 },
  { id: "booth-all", title: "Whole pavilion", detail: "Stop at all 19 stands", earned: (j) => j.visited.length >= TARGETS.booths },
];

export const addDistance = (j: Journey, metres: number): Journey => (metres > 0 ? { ...j, metres: Math.round((j.metres + metres) * 100) / 100 } : j);
export const addVisit = (j: Journey, id: string): Journey => (j.visited.includes(id) ? j : { ...j, visited: [...j.visited, id] });
export const addResearch = (j: Journey, id: string): Journey => (j.researched.includes(id) ? j : { ...j, researched: [...j.researched, id] });

/** Marks newly met achievements as earned. Each is returned once, the first time it is met. */
export function settle(j: Journey): { journey: Journey; earned: Achievement[] } {
  const earned = ACHIEVEMENTS.filter((a) => !j.unlocked.includes(a.id) && a.earned(j));
  return earned.length ? { journey: { ...j, unlocked: [...j.unlocked, ...earned.map((a) => a.id)] }, earned } : { journey: j, earned };
}

/** Keeps only well-formed values from storage, so a damaged entry cannot break the page. */
export function sanitise(v: unknown): Journey {
  const o = (v ?? {}) as Partial<Journey>;
  const ids = (a: unknown) => (Array.isArray(a) ? [...new Set(a.filter((x): x is string => typeof x === "string"))] : []);
  return { metres: typeof o.metres === "number" && isFinite(o.metres) && o.metres > 0 ? o.metres : 0, visited: ids(o.visited), researched: ids(o.researched), unlocked: ids(o.unlocked) };
}

// ── distance ──
export type Odometer = { x: number; z: number; warp: number } | null;
/** Below this a change is physics jitter while standing; above JUMP in one sample it is not walking. */
const JITTER = 0.004, JUMP = 1.2;

/**
 * Distance walked since the last sample. The first sample (spawn), a teleport (the warp counter
 * changed, as after sign-in) and any implausible jump count as zero.
 */
export function stride(o: Odometer, x: number, z: number, warp: number): { o: Odometer; metres: number } {
  if (!o || o.warp !== warp) return { o: { x, z, warp }, metres: 0 };
  const d = Math.hypot(x - o.x, z - o.z);
  if (d < JITTER) return { o, metres: 0 };
  return { o: { x, z, warp }, metres: d > JUMP ? 0 : d };
}

/** Ring fill: the first lap up to the target, and how far round the visitor is on a later lap. */
export const ring = (value: number, target: number) => ({ lap: Math.min(1, value / target), over: value > target ? (value / target) % 1 || 1 : 0 });
