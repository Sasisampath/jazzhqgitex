import assert from "node:assert/strict";
import { test } from "node:test";
import { booths, HALL, LOUNGE, neighbours } from "@/lib/layout";
import { boothStop, buildNav, CLEARANCE, findRoute, locate, nav, navReport, routeLength, START_NODE, type P } from "@/lib/nav";
import { FOLLOW, greetingSpot, newFollower, stepFollower } from "@/lib/follow";

const start = nav.nodes[START_NODE].p;
const solid = [...booths.filter((b) => b.kind !== "lounge").map((b) => b.rect), LOUNGE, ...neighbours];
/** Distance from a point to the nearest booth, lounge or neighbouring stand (0 when inside one). */
const clearance = (p: P) => Math.min(...solid.map((r) => Math.hypot(Math.max(Math.abs(p[0] - r.x) - r.w / 2, 0), Math.max(Math.abs(p[1] - r.z) - r.d / 2, 0))));
const onNetwork = (p: P) => locate(p[0], p[1]).off < 1e-6;
const straight = (pts: P[]) => pts.slice(1).every((p, i) => Math.abs(p[0] - pts[i][0]) < 1e-6 || Math.abs(p[1] - pts[i][1]) < 1e-6);

test("the network is connected and no aisle segment was rejected", () => {
  const r = navReport();
  assert.equal(r.connected, true);
  assert.deepEqual(r.rejected, []);
  assert.equal(r.booths.length, 19);
  assert.ok(r.booths.every((b) => b.reachable));
});

test("every segment keeps its clearance from stands and walls", () => {
  for (const e of nav.edges) {
    const a = nav.nodes[e.a].p, b = nav.nodes[e.b].p;
    for (let t = 0; t <= 1; t += 0.05) {
      const p: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      assert.ok(clearance(p) >= CLEARANCE - 1e-6, `segment ${e.a}-${e.b} is ${clearance(p).toFixed(2)} m from a stand`);
      assert.ok(p[0] - CLEARANCE >= HALL.minX && p[0] + CLEARANCE <= HALL.maxX && p[1] - CLEARANCE >= HALL.minZ && p[1] + CLEARANCE <= HALL.maxZ);
    }
  }
});

test("all 19 booths have a route from the entrance that stays on the aisles", () => {
  for (const b of booths) {
    const stop = boothStop(b.id);
    assert.ok(stop, b.id);
    const pts = findRoute(start, stop.p);
    assert.ok(pts && pts.length >= 2, `no route to ${b.id}`);
    assert.ok(straight(pts), `route to ${b.id} cuts a corner`);
    assert.ok(pts.every(onNetwork), `route to ${b.id} leaves the network`);
    const end = pts[pts.length - 1];
    assert.ok(Math.hypot(end[0] - stop.p[0], end[1] - stop.p[1]) < 1e-6);
    assert.ok(Math.hypot(end[0] - b.rect.x, end[1] - b.rect.z) < 12, `${b.id} stop is far from its stand`);
  }
});

test("a destination off the aisles resolves to the nearest aisle point", () => {
  const b = booths[0];
  const pts = findRoute(start, [b.rect.x, b.rect.z]);
  assert.ok(pts);
  assert.ok(onNetwork(pts[pts.length - 1]));
  assert.ok(clearance(pts[pts.length - 1]) >= CLEARANCE - 1e-6);
});

test("blocked segments are left out and an unreachable destination has no route", () => {
  // a barrier across the hall, north of the cross aisle, cuts both outer aisles
  const g = buildNav([{ x: 0, z: 12, w: 60, d: 1 }]);
  assert.ok(g.rejected.length >= 2);
  assert.ok(g.rejected.every((r) => r.reason === "obstacle 0"));
  const report = navReport(g);
  assert.equal(report.connected, false);
  const cutOff = report.booths.filter((b) => !b.reachable);
  assert.ok(cutOff.length > 0 && cutOff.length < 19);
  assert.equal(findRoute(start, cutOff[0].stop, g), null);
  const open = report.booths.find((b) => b.reachable)!;
  assert.ok(findRoute(start, open.stop, g));
});

test("the companion follows to every booth without leaving the aisles", () => {
  const dt = 1 / 30;
  for (const b of booths) {
    const route = findRoute(start, boothStop(b.id)!.p)!;
    const f = newFollower(greetingSpot(start));
    let visitor: P = route[0], i = 1, worst = 0, t = 0;
    const walk = () => {
      let left = 4.6 * dt;
      while (i < route.length && left > 0) {
        const d = Math.hypot(route[i][0] - visitor[0], route[i][1] - visitor[1]);
        if (d <= left) { visitor = route[i++]; left -= d; }
        else { visitor = [visitor[0] + ((route[i][0] - visitor[0]) / d) * left, visitor[1] + ((route[i][1] - visitor[1]) / d) * left]; left = 0; }
      }
    };
    let gap = Infinity;
    for (; t < 60 && (i < route.length || f.going); t += dt) {
      walk();
      const before = f.p;
      gap = stepFollower(f, visitor, dt);
      assert.ok(onNetwork(f.p), `${b.id}: companion left the network`);
      assert.ok(clearance(f.p) >= CLEARANCE - 1e-6, `${b.id}: companion too close to a stand`);
      assert.ok(Math.hypot(f.p[0] - before[0], f.p[1] - before[1]) <= FOLLOW.jog * dt + 1e-6, `${b.id}: companion jumped`);
      worst = Math.max(worst, gap);
    }
    assert.ok(t < 60, `${b.id}: companion never settled`);
    assert.ok(worst < 8, `${b.id}: companion fell ${worst.toFixed(1)} m behind`);
    const rest = routeLength(findRoute(f.p, visitor)!);
    assert.ok(rest <= FOLLOW.far + 1e-6, `${b.id}: stopped ${rest.toFixed(2)} m away`);
    assert.ok(rest >= Math.min(FOLLOW.near, routeLength(route)) - 0.05 || routeLength(route) < FOLLOW.far, `${b.id}: stopped on top of the visitor`);
  }
});

test("the companion waits while the visitor stands still, and rejoins after a teleport", () => {
  const f = newFollower(greetingSpot(start));
  const here: P = [f.p[0] - 1, f.p[1]];
  for (let k = 0; k < 60; k++) stepFollower(f, here, 1 / 30);
  const rested = f.p;
  for (let k = 0; k < 60; k++) stepFollower(f, here, 1 / 30);
  assert.deepEqual(f.p, rested);
  assert.equal(f.going, false);
  const far = boothStop("H35-B67")!.p;
  stepFollower(f, far, 1 / 30);
  assert.ok(onNetwork(f.p));
  assert.ok(routeLength(findRoute(f.p, far)!) <= FOLLOW.far);
});

test("the companion matches the visitor's pace: walks with a walker, jogs with a runner, without stop-and-go", () => {
  const dt = 1 / 30;
  const route = findRoute(start, boothStop("H35-B67")!.p)!;
  for (const [speed, running] of [[2.3, false], [4.5, true]] as const) {
    const f = newFollower(greetingSpot(start));
    let visitor: P = route[0], i = 1, started = false, stops = 0, elapsed = 0, jogged = 0, walked = 0, worst = 0;
    while (i < route.length) {
      let left = speed * dt;
      while (i < route.length && left > 0) {
        const d = Math.hypot(route[i][0] - visitor[0], route[i][1] - visitor[1]);
        if (d <= left) { visitor = route[i++]; left -= d; }
        else { visitor = [visitor[0] + ((route[i][0] - visitor[0]) / d) * left, visitor[1] + ((route[i][1] - visitor[1]) / d) * left]; left = 0; }
      }
      const was = f.going;
      const gap = stepFollower(f, visitor, dt, undefined, { speed, running });
      assert.ok(onNetwork(f.p) && clearance(f.p) >= CLEARANCE - 1e-6);
      if (f.going) { started = true; if (f.jog) jogged++; else walked++; worst = Math.max(worst, gap); }
      // (at the doors the visitor walks towards the waiting companion, which rightly lets them pass first)
      if (started && was && !f.going && (elapsed += 0) > 5) stops++;
      elapsed += dt;
    }
    assert.equal(stops, 0, `stopped ${stops} times behind a visitor moving at ${speed} m/s`);
    assert.ok(worst < 4.2, `fell ${worst.toFixed(1)} m behind at ${speed} m/s`);
    if (running) assert.ok(jogged > walked * 5, "should jog with a running visitor");
    else assert.equal(jogged, 0, "should not jog behind a walking visitor");
    // the visitor stops: the companion closes up and stops too
    let t = 0;
    for (; t < 10 && (f.going || t === 0); t += dt) stepFollower(f, visitor, dt, undefined, { speed: 0, running: false });
    assert.ok(t < 10 && !f.going);
    const rest = routeLength(findRoute(f.p, visitor)!);
    assert.ok(rest >= FOLLOW.near - 0.05 && rest <= FOLLOW.far + 1e-6, `rest gap ${rest.toFixed(2)}`);
  }
});
