import { findRoute, nav, routeLength, standNear, type Graph, type P } from "./nav";

/**
 * How the JazzHQ companion keeps up with the visitor. Pure geometry on the navigation graph, so it
 * can be tested without the 3D scene: the companion only ever stands on an aisle centre line, and
 * Companion.tsx draws it a fixed step to one side of that point.
 */
export const FOLLOW = {
  /** stops this far behind the visitor, measured along the aisles */
  near: 1.45,
  /** sets off again once the visitor is this far away */
  far: 2.4,
  /** breaks into a jog beyond this gap and settles back to a walk under `calm` */
  hurry: 2.9,
  calm: 1.9,
  walk: 3.1,
  jog: 4.9,
  /** the gap the companion settles at while both are moving */
  cruise: 1.9,
  /** further than this (or no path): appear beside the visitor rather than walk */
  lost: 18,
  /** how far to the side of the centre line the companion is drawn; less than the path clearance */
  side: 0.68,
};

export type Follower = { p: P; going: boolean; jog: boolean; v: number; dir: P };

export const newFollower = (p: P): Follower => ({ p, going: false, jog: false, v: 0, dir: [0, 1] });

export type Lead = { speed: number; running: boolean };

/**
 * Advances the follower by `dt` seconds towards `target`. Returns the gap left along the aisles.
 * With `lead` (the visitor's pace) the follower matches it: it walks when the visitor walks and
 * jogs when the visitor runs, easing its speed to hold the cruise gap instead of stopping and starting.
 */
export function stepFollower(f: Follower, target: P, dt: number, g: Graph = nav, lead?: Lead): number {
  const pts = findRoute(f.p, target, g);
  const gap = pts ? routeLength(pts) : Infinity;
  if (!pts || gap > FOLLOW.lost) {
    f.p = standNear(target, FOLLOW.near, g);
    f.going = f.jog = false;
    f.v = 0;
    return Math.hypot(f.p[0] - target[0], f.p[1] - target[1]);
  }
  if (gap > FOLLOW.far) f.going = true;
  if (gap <= FOLLOW.near + 0.01) f.going = false;
  let want: number;
  if (lead) {
    // jog with a running visitor; also to catch up after falling well behind
    if (lead.running || gap > FOLLOW.hurry + 1.6) f.jog = true;
    else if (gap < FOLLOW.far) f.jog = false;
    want = f.going ? Math.min(f.jog ? FOLLOW.jog : FOLLOW.walk, Math.max(1.4, lead.speed + (gap - FOLLOW.cruise) * 1.8)) : 0;
  } else {
    if (gap > FOLLOW.hurry) f.jog = true;
    if (gap < FOLLOW.calm) f.jog = false;
    want = f.going ? (f.jog ? FOLLOW.jog : FOLLOW.walk) : 0;
  }
  f.v += (want - f.v) * Math.min(1, dt * 7);
  if (!f.going) { f.v = 0; return gap; }
  let left = Math.min(f.v * dt, gap - FOLLOW.near);
  for (let i = 1; i < pts.length && left > 1e-6; i++) {
    const a: P = i === 1 ? f.p : pts[i - 1], b = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const step = Math.min(left, len);
    f.dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    f.p = [a[0] + f.dir[0] * step, a[1] + f.dir[1] * step];
    left -= step;
  }
  return gap;
}

/** Where the companion waits at the doors: on the first cross aisle, just beside the way in. */
export const greetingSpot = (start: P, g: Graph = nav): P => {
  const ahead = findRoute(start, [start[0] + 1.3, start[1] + 40], g);
  return ahead && ahead.length > 1 ? standNear([ahead[1][0] + 1.3, ahead[1][1]], 0, g) : standNear(start, FOLLOW.near, g);
};
