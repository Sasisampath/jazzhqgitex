import { boothById } from "./layout";
import { boothStop, findRoute, locate, navReport, routeLength, type Dir, type P } from "./nav";
import { live, useNav } from "./store";

/**
 * Automatic walking. A route is a list of way-points on the navigation graph; Player.tsx follows it.
 * Nothing here moves the visitor directly, so a route can always be cancelled or interrupted.
 */
type Dest = { id: string | null; label: string; face: Dir | null };

function arrive(dest: Dest) {
  if (dest.face !== null) live.facing = dest.face;
  live.route = null;
  const s = useNav.getState();
  s.set({ route: null });
  if (dest.id && s.selectedId !== dest.id && !s.guide) s.select(dest.id);
}

export function startRoute(to: P, dest: Dest): boolean {
  const s = useNav.getState();
  const pts = findRoute([live.player.x, live.player.z], to);
  if (!pts) {
    live.route = null;
    s.set({ route: null, notice: `No walkable path to ${dest.label} from here.` });
    return false;
  }
  s.set({ view: "3d", panel: null, notice: null });
  if (routeLength(pts) < 0.5) { arrive(dest); return true; }
  live.route = { pts, i: 1, dest, progress: Infinity, tick: 0 };
  s.set({ route: { destId: dest.id, label: dest.label } });
  return true;
}

/** "Walk me there": a continuous walk along the aisles to the booth's stopping point. */
export function walkToBooth(id: string) {
  const b = boothById(id);
  const stop = boothStop(id);
  if (!b || !stop) return false;
  // on a phone the company sheet covers the hall, so it steps aside for the walk and returns on arrival
  if (typeof window !== "undefined" && window.innerWidth < 768) useNav.getState().select(null);
  return startRoute(stop.p, { id, label: b.exhibitor.shortName, face: stop.face });
}

export function cancelRoute(notice: string | null = null) {
  if (!live.route) return;
  live.route = null;
  useNav.getState().set({ route: null, notice });
}

export function finishRoute() {
  if (live.route) arrive(live.route.dest);
}

// Test hook for local QA scripts only.
if (typeof window !== "undefined") Object.assign((window as unknown as { __nav: object }).__nav, { walk: { walkToBooth, startRoute, cancelRoute, navReport, locate, findRoute, routeLength } });
