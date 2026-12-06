import { exhibitors, type Exhibitor } from "@/data/event";

/**
 * Turns floor-plan rectangles into a walkable hall.
 * Booth footprints and their relative positions come from the public pavilion plan (800 px wide frame).
 * The metre scale, which side is open, wall heights, furniture and neighbouring stands are illustrative.
 */

export const PLAN = { frameWidth: 800, scale: 0.05, cx: 272, cy: 1262 };

export type Side = "n" | "s" | "e" | "w";
export type Rect = { x: number; z: number; w: number; d: number }; // centre + size, metres

export type Booth = {
  id: string;
  kind: "stand" | "counter" | "lounge";
  exhibitor: Exhibitor;
  rect: Rect;
  open: Side;
  /** where a visitor stands to talk to the booth */
  approach: [number, number];
  accent: string;
  variant: number;
};

export const toWorld = (p: { x: number; y: number; w: number; h: number }): Rect => ({
  x: (p.x + p.w / 2 - PLAN.cx) * PLAN.scale,
  z: (p.y + p.h / 2 - PLAN.cy) * PLAN.scale,
  w: p.w * PLAN.scale,
  d: p.h * PLAN.scale,
});

// Illustrative: which aisle each stand faces.
const openSide = (booth: string): Side => {
  if (/C4[0-3]$/.test(booth)) return "w";
  if (/C4[4-6]$/.test(booth)) return "e";
  if (/B6[0-2]$/.test(booth)) return "w";
  if (/B63$/.test(booth)) return "n";
  if (/B67$/.test(booth)) return "s";
  return "e";
};

export const ACCENTS = ["#27408B", "#1F7A5A", "#D4573B", "#D9A21B", "#5E5FF1", "#0F6E7C", "#8A3B5E", "#3D4A5C"];

const SIDE_VEC: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export const sideAngle: Record<Side, number> = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

export const booths: Booth[] = exhibitors.map((e, i) => {
  const rect = toWorld(e.plan);
  const open = openSide(e.booth);
  const [vx, vz] = SIDE_VEC[open];
  const kind: Booth["kind"] = /B66-/.test(e.booth) ? "counter" : /B67/.test(e.booth) ? "lounge" : "stand";
  const reach = kind === "lounge" ? 0.6 : 1.5;
  return {
    id: e.id,
    kind,
    exhibitor: e,
    rect,
    open,
    approach: kind === "lounge" ? [0.2, 25.6] : [rect.x + vx * (rect.w / 2 + reach), rect.z + vz * (rect.d / 2 + reach)],
    accent: ACCENTS[(i * 3) % ACCENTS.length],
    variant: i % 3,
  };
});

export const boothById = (id: string | null) => booths.find((b) => b.id === id) ?? null;

/** Local frame for a booth: +Z points out of the open side. */
export const localSize = (b: Booth) => (b.open === "n" || b.open === "s" ? { w: b.rect.w, d: b.rect.d } : { w: b.rect.d, d: b.rect.w });

// ── Hall shell (illustrative) ────────────────────────────────────────────────
export const HALL = { minX: -36, maxX: 36, minZ: -45, maxZ: 40, height: 14 };
export const SPAWN: [number, number, number] = [0, 1.2, -36.5];
export const ENTRANCES = [-14, 14];

// Open lounge in the middle of the B block (the pale area on the plan).
export const LOUNGE: Rect = toWorld({ x: 172, y: 1468, w: 243, h: 403 });

// Neighbouring stands: the plan shows the hall is full, but names and sizes are not in this dataset.
export const neighbours: Rect[] = (() => {
  const out: Rect[] = [];
  const cols = [-30.5, -22, 22, 30.5];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const x of cols) {
    let z = -33;
    while (z < 32) {
      const d = 6 + Math.floor(rnd() * 3) * 2;
      if (z + d > 34) break;
      out.push({ x, z: z + d / 2, w: 6.5, d });
      z += d + (rnd() > 0.6 ? 3 : 0.3);
    }
  }
  return out;
})();

/** Loops the animated visitors walk (aisle centre lines). */
export const WALK_LOOPS: [number, number][][] = [
  [[-15.6, -34.4], [15.6, -34.4], [15.6, 33.5], [-15.6, 33.5]],
  [[-8.6, -34.8], [8.6, -34.8], [8.6, -0.2], [-8.6, -0.2]],
  [[15.2, -0.4], [15.2, 33.2], [-15.2, 33.2], [-15.2, -0.4]],
  [[-17.2, -35.4], [17.2, -35.4], [17.2, 35.2], [-17.2, 35.2]],
];
