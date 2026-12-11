import { booths, HALL, LOUNGE, neighbours, SPAWN, type Rect } from "./layout";

/**
 * The walkable network of the hall: one graph for manual movement, automatic routes and (later)
 * the companion. Aisle centre lines are illustrative, like the rest of the hall shell; booth
 * approach points come from the booth footprints.
 *
 * Every edge is axis-aligned and is checked against booth footprints, the lounge, neighbouring
 * stands, the directory wall and the hall walls before it is accepted.
 */
export type P = [number, number]; // x, z in metres
export type Dir = 0 | 1 | 2 | 3; // +z, +x, -z, -x  (heading = dir * 90° about Y, matching atan2(x, z))
export const DIR_VEC: P[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export type NavNode = { id: number; p: P; booth: string | null; out: (number | null)[] };
export type NavEdge = { a: number; b: number; len: number };

/** Body radius plus a margin: how far a path must stay from anything solid. */
export const CLEARANCE = 0.85;
/** How far from the centre line a visitor may drift before being steered back. */
export const LANE = 0.45;

// These follow the centre lines of the floor runners drawn in Hall.tsx.
export const AISLE = { west: -15.6, innerWest: -7.5, innerEast: 7.5, east: 15.6, south: -34.55, mid: -0.3, north: 33.6 };
const DIRECTORY_WALL: Rect = { x: 0, z: -32.3, w: 9.6, d: 0.4 };

// Aisle centre lines. Each is a straight run; nodes are created wherever runs meet or a booth is served.
const RUNS: [P, P][] = [
  [[AISLE.west, AISLE.south], [AISLE.east, AISLE.south]],
  [[AISLE.west, AISLE.mid], [AISLE.east, AISLE.mid]],
  [[AISLE.west, AISLE.north], [AISLE.east, AISLE.north]],
  [[AISLE.west, AISLE.south], [AISLE.west, AISLE.north]],
  [[AISLE.east, AISLE.south], [AISLE.east, AISLE.north]],
  [[AISLE.innerWest, AISLE.south], [AISLE.innerWest, AISLE.mid]],
  [[AISLE.innerEast, AISLE.south], [AISLE.innerEast, AISLE.mid]],
  [[SPAWN[0], SPAWN[2]], [SPAWN[0], AISLE.south]],
];

const onRun = (p: P, [a, b]: [P, P]) =>
  Math.abs(a[0] - b[0]) < 1e-6
    ? Math.abs(p[0] - a[0]) < 1e-6 && p[1] >= Math.min(a[1], b[1]) - 1e-6 && p[1] <= Math.max(a[1], b[1]) + 1e-6
    : Math.abs(p[1] - a[1]) < 1e-6 && p[0] >= Math.min(a[0], b[0]) - 1e-6 && p[0] <= Math.max(a[0], b[0]) + 1e-6;

/** Where a booth is served from: its approach point moved onto the nearest aisle centre line. */
function serve(approach: P): P {
  let best: P = approach, bestD = Infinity;
  for (const [a, b] of RUNS) {
    const vertical = Math.abs(a[0] - b[0]) < 1e-6;
    const q: P = vertical
      ? [a[0], Math.min(Math.max(approach[1], Math.min(a[1], b[1])), Math.max(a[1], b[1]))]
      : [Math.min(Math.max(approach[0], Math.min(a[0], b[0])), Math.max(a[0], b[0])), a[1]];
    const d = Math.hypot(q[0] - approach[0], q[1] - approach[1]);
    if (d < bestD) { bestD = d; best = q; }
  }
  return [Math.round(best[0] * 100) / 100, Math.round(best[1] * 100) / 100];
}

const SOLIDS: { name: string; r: Rect }[] = [
  ...booths.filter((b) => b.kind !== "lounge").map((b) => ({ name: b.id, r: b.rect })),
  { name: "lounge", r: LOUNGE },
  { name: "directory wall", r: DIRECTORY_WALL },
  ...neighbours.map((r, i) => ({ name: `neighbour ${i}`, r })),
];

/** First obstacle an axis-aligned segment comes too close to, or null when the segment is clear. */
function blocked(a: P, b: P, solids: { name: string; r: Rect }[]): string | null {
  const x0 = Math.min(a[0], b[0]) - CLEARANCE, x1 = Math.max(a[0], b[0]) + CLEARANCE;
  const z0 = Math.min(a[1], b[1]) - CLEARANCE, z1 = Math.max(a[1], b[1]) + CLEARANCE;
  if (x0 < HALL.minX || x1 > HALL.maxX || z0 < HALL.minZ || z1 > HALL.maxZ) return "hall wall";
  for (const s of solids) {
    if (x1 > s.r.x - s.r.w / 2 && x0 < s.r.x + s.r.w / 2 && z1 > s.r.z - s.r.d / 2 && z0 < s.r.z + s.r.d / 2) return s.name;
  }
  return null;
}

export type Graph = ReturnType<typeof buildNav>;

/** Builds the network. `extra` adds obstacles; tests use it to prove that blocked segments are left out. */
export function buildNav(extra: Rect[] = []) {
  const solids = [...SOLIDS, ...extra.map((r, i) => ({ name: `obstacle ${i}`, r }))];
  const pts: { p: P; booth: string | null }[] = [];
  const add = (p: P, booth: string | null = null) => {
    const hit = pts.find((q) => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < 0.05);
    if (hit) { hit.booth = hit.booth ?? booth; return; }
    pts.push({ p, booth });
  };
  for (const [a, b] of RUNS) { add(a); add(b); }
  // crossings between runs
  for (const r of RUNS) for (const q of RUNS) {
    if (r === q) continue;
    for (const c of [[r[0][0], q[0][1]], [q[0][0], r[0][1]]] as P[]) if (onRun(c, r) && onRun(c, q)) add(c);
  }
  const served: Record<string, P> = {};
  for (const b of booths) { served[b.id] = serve(b.approach); add(served[b.id], b.id); }

  const nodes: NavNode[] = pts.map((n, id) => ({ id, p: n.p, booth: n.booth, out: [null, null, null, null] }));
  const edges: NavEdge[] = [];
  const rejected: { from: P; to: P; reason: string }[] = [];
  for (const run of RUNS) {
    const vertical = Math.abs(run[0][0] - run[1][0]) < 1e-6;
    const on = nodes.filter((n) => onRun(n.p, run)).sort((m, n) => (vertical ? m.p[1] - n.p[1] : m.p[0] - n.p[0]));
    for (let i = 0; i + 1 < on.length; i++) {
      const a = on[i], b = on[i + 1];
      const why = blocked(a.p, b.p, solids);
      if (why) { rejected.push({ from: a.p, to: b.p, reason: why }); continue; }
      edges.push({ a: a.id, b: b.id, len: Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]) });
      a.out[vertical ? 0 : 1] = b.id;
      b.out[vertical ? 2 : 3] = a.id;
    }
  }
  const boothNode: Record<string, number> = {};
  for (const b of booths) boothNode[b.id] = nodes.find((n) => Math.hypot(n.p[0] - served[b.id][0], n.p[1] - served[b.id][1]) < 0.05)!.id;
  return { nodes, edges, rejected, boothNode };
}

export const nav = buildNav();
const defaultNav = nav;
export const START_NODE = nav.nodes.find((n) => Math.abs(n.p[0] - SPAWN[0]) < 0.05 && Math.abs(n.p[1] - SPAWN[2]) < 0.05)!.id;

/** Where a visitor stands for a booth, and which way they turn to face it. */
export function boothStop(id: string): { p: P; face: Dir } | null {
  const n = nav.nodes[nav.boothNode[id]];
  const b = booths.find((x) => x.id === id);
  if (!n || !b) return null;
  const dx = b.rect.x - n.p[0], dz = b.rect.z - n.p[1];
  // face across the aisle, towards the stand
  const along = n.out[0] !== null || n.out[2] !== null; // the aisle here runs along z
  const face: Dir = along ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2;
  return { p: n.p, face };
}

export type Spot = { edge: number; t: number; p: P; node: number | null; off: number };

/** Nearest place on the network to a world position. */
export function locate(x: number, z: number, nav: Graph = defaultNav): Spot {
  let best: Spot = { edge: 0, t: 0, p: nav.nodes[0].p, node: null, off: Infinity };
  nav.edges.forEach((e, i) => {
    const a = nav.nodes[e.a].p, b = nav.nodes[e.b].p;
    const t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (e.len * e.len)));
    const p: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const off = Math.hypot(x - p[0], z - p[1]);
    if (off < best.off) best = { edge: i, t, p, node: null, off };
  });
  const e = nav.edges[best.edge];
  const along = best.t * e.len;
  if (along < 0.4) best.node = e.a;
  else if (e.len - along < 0.4) best.node = e.b;
  return best;
}

/** Directions a visitor can take from a spot: at a node its branches, between nodes the two ways along the aisle. */
export function exits(s: Spot): (number | null)[] {
  if (s.node !== null) return nav.nodes[s.node].out;
  const e = nav.edges[s.edge];
  const out: (number | null)[] = [null, null, null, null];
  const a = nav.nodes[e.a], b = nav.nodes[e.b];
  const d = a.out.indexOf(b.id) as Dir;
  out[d] = b.id;
  out[(d + 2) % 4] = a.id;
  return out;
}

/**
 * Shortest route along the network between two world positions (Dijkstra; the graph has ~40 nodes).
 * Returns the way-points to walk through, ending on the network at the point nearest to `to`.
 */
export function findRoute(from: P, to: P, nav: Graph = defaultNav): P[] | null {
  const s = locate(from[0], from[1], nav);
  const g = locate(to[0], to[1], nav);
  if (s.edge === g.edge) return [s.p, g.p];
  const se = nav.edges[s.edge], ge = nav.edges[g.edge];
  const dist = new Map<number, number>([[se.a, s.t * se.len], [se.b, (1 - s.t) * se.len]]);
  const prev = new Map<number, number>();
  const open = new Set<number>([se.a, se.b]);
  const done = new Set<number>();
  while (open.size) {
    let u = -1;
    for (const n of open) if (u < 0 || dist.get(n)! < dist.get(u)!) u = n;
    open.delete(u);
    done.add(u);
    for (const v of nav.nodes[u].out) {
      if (v === null || done.has(v)) continue;
      const d = dist.get(u)! + Math.hypot(nav.nodes[v].p[0] - nav.nodes[u].p[0], nav.nodes[v].p[1] - nav.nodes[u].p[1]);
      if (d < (dist.get(v) ?? Infinity)) { dist.set(v, d); prev.set(v, u); open.add(v); }
    }
  }
  const viaA = (dist.get(ge.a) ?? Infinity) + g.t * ge.len;
  const viaB = (dist.get(ge.b) ?? Infinity) + (1 - g.t) * ge.len;
  if (!isFinite(Math.min(viaA, viaB))) return null;
  const chain: P[] = [g.p];
  for (let n: number | undefined = viaA <= viaB ? ge.a : ge.b; n !== undefined; n = prev.get(n)) chain.push(nav.nodes[n].p);
  chain.push(s.p);
  chain.reverse();
  // drop repeated points and way-points that lie on a straight line
  const out: P[] = [];
  for (const p of chain) {
    const a = out[out.length - 2], b = out[out.length - 1];
    if (b && Math.hypot(p[0] - b[0], p[1] - b[1]) < 1e-6) continue; // (a looser test would let a route cut a corner)
    if (a && b && Math.abs((b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0])) < 1e-6 && (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1]) > 0) out.pop();
    out.push(p);
  }
  return out;
}

export const routeLength = (pts: P[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/** A point on the network about `d` metres from `p`, used to stand a follower beside the visitor. */
export function standNear(p: P, d: number, nav: Graph = defaultNav): P {
  const s = locate(p[0], p[1], nav);
  const e = nav.edges[s.edge];
  const a = nav.nodes[e.a].p, b = nav.nodes[e.b].p;
  const toB = (1 - s.t) * e.len, toA = s.t * e.len;
  const t = toB >= d ? s.t + d / e.len : toA >= d ? s.t - d / e.len : toB > toA ? 1 : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Self-check used by the tests and the QA hook. */
export function navReport(nav: Graph = defaultNav) {
  const reach = new Set<number>([START_NODE]);
  const stack = [START_NODE];
  while (stack.length) for (const v of nav.nodes[stack.pop()!].out) if (v !== null && !reach.has(v)) { reach.add(v); stack.push(v); }
  return {
    nodes: nav.nodes.length,
    edges: nav.edges.length,
    rejected: nav.rejected,
    connected: reach.size === nav.nodes.length,
    booths: booths.map((b) => ({ id: b.id, reachable: reach.has(nav.boothNode[b.id]), stop: nav.nodes[nav.boothNode[b.id]].p })),
  };
}
