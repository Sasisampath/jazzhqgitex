import assert from "node:assert/strict";
import { test } from "node:test";
import { ACHIEVEMENTS, addDistance, addResearch, addVisit, emptyJourney, ring, sanitise, settle, stepsOf, STRIDE, stride, TARGETS, type Journey, type Odometer } from "@/lib/journey";
import { booths } from "@/lib/layout";
import { boothStop, findRoute, nav, routeLength, START_NODE, type P } from "@/lib/nav";

/** Walks a list of points in small frames and returns the distance the odometer counted. */
function walk(pts: P[], speed = 3, dt = 1 / 60, warp = 0, o: Odometer = null) {
  let total = 0;
  let p = pts[0];
  ({ o } = stride(o, p[0], p[1], warp));
  for (let i = 1; i < pts.length; ) {
    const d = Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]);
    const s = speed * dt;
    p = d <= s ? pts[i++] : [p[0] + ((pts[i][0] - p[0]) / d) * s, p[1] + ((pts[i][1] - p[1]) / d) * s];
    const r = stride(o, p[0], p[1], warp);
    o = r.o;
    total += r.metres;
  }
  return { total, o };
}

test("steps come from distance at a 0.75 m stride", () => {
  assert.equal(STRIDE, 0.75);
  assert.equal(stepsOf({ metres: 0 }), 0);
  assert.equal(stepsOf({ metres: 0.74 }), 0);
  assert.equal(stepsOf({ metres: 0.75 }), 1);
  assert.equal(stepsOf({ metres: 75 }), 100);
});

test("walked distance matches the path length for manual and routed walks to every booth", () => {
  const start = nav.nodes[START_NODE].p;
  for (const b of booths) {
    const route = findRoute(start, boothStop(b.id)!.p)!;
    for (const speed of [3, 4.6]) {
      const { total } = walk(route, speed);
      assert.ok(Math.abs(total - routeLength(route)) < 0.02, `${b.id} at ${speed} m/s: ${total} vs ${routeLength(route)}`);
    }
  }
});

test("spawning, teleports, implausible jumps and standing still add nothing", () => {
  let r = stride(null, 0, -36.5, 0);
  assert.equal(r.metres, 0); // spawn
  r = stride(r.o, 0, -35.5, 0);
  assert.equal(r.metres, 1);
  r = stride(r.o, 15.6, 20, 1); // sign-in restore: warp counter changed
  assert.equal(r.metres, 0);
  r = stride(r.o, 15.6, 20.5, 1);
  assert.equal(r.metres, 0.5);
  r = stride(r.o, -15, -30, 1); // a jump without a warp is still not walking
  assert.equal(r.metres, 0);
  let still = 0;
  for (let i = 0; i < 6000; i++) { r = stride(r.o, -15 + Math.sin(i) * 0.001, -30 + Math.cos(i) * 0.001, 1); still += r.metres; }
  assert.equal(still, 0);
});

test("booths and researched companies are counted once each", () => {
  let j = emptyJourney();
  j = addVisit(addVisit(addVisit(j, "H35-C40"), "H35-C40"), "H35-C41");
  assert.deepEqual(j.visited, ["H35-C40", "H35-C41"]);
  const same = addVisit(j, "H35-C41");
  assert.equal(same, j); // unchanged object: nothing to render or store
  j = addResearch(addResearch(j, "H35-C40"), "H35-C40");
  assert.deepEqual(j.researched, ["H35-C40"]);
  assert.equal(addResearch(j, "H35-C40"), j);
  assert.equal(addDistance(j, 0), j);
});

test("each achievement unlocks once, at its threshold", () => {
  assert.deepEqual(ACHIEVEMENTS.map((a) => a.id), ["steps-50", "steps-100", "booth-1", "booth-5", "research-1", "booth-all"]);
  let j = emptyJourney();
  const earn = (next: Journey) => { const r = settle(next); j = r.journey; return r.earned.map((a) => a.id); };
  assert.deepEqual(earn(j), []);
  assert.deepEqual(earn(addDistance(j, 49 * STRIDE)), []);
  assert.deepEqual(earn(addDistance(j, STRIDE)), ["steps-50"]);
  assert.deepEqual(earn(addDistance(j, 10)), []); // not again
  assert.deepEqual(earn(addDistance(j, 200)), ["steps-100"]);
  assert.deepEqual(earn(addVisit(j, booths[0].id)), ["booth-1"]);
  assert.deepEqual(earn(addVisit(j, booths[0].id)), []);
  for (let i = 1; i < 4; i++) assert.deepEqual(earn(addVisit(j, booths[i].id)), []);
  assert.deepEqual(earn(addVisit(j, booths[4].id)), ["booth-5"]);
  assert.deepEqual(earn(addResearch(j, booths[0].id)), ["research-1"]);
  assert.deepEqual(earn(addResearch(j, booths[1].id)), []);
  for (let i = 5; i < 18; i++) assert.deepEqual(earn(addVisit(j, booths[i].id)), []);
  assert.deepEqual(earn(addVisit(j, booths[18].id)), ["booth-all"]);
  assert.equal(j.unlocked.length, 6);
  assert.deepEqual(settle(j).earned, []);
});

test("progress continues past the targets", () => {
  assert.deepEqual(ring(50, TARGETS.steps), { lap: 0.5, over: 0 });
  assert.deepEqual(ring(100, TARGETS.steps), { lap: 1, over: 0 });
  assert.deepEqual(ring(150, TARGETS.steps), { lap: 1, over: 0.5 });
  assert.equal(ring(7, TARGETS.researched).lap, 1);
});

test("stored progress is restored, and damaged storage is ignored", () => {
  const j: Journey = { metres: 81.5, visited: ["H35-C40"], researched: ["H35-C40"], unlocked: ["steps-50", "booth-1"] };
  assert.deepEqual(sanitise(JSON.parse(JSON.stringify(j))), j);
  assert.deepEqual(settle(sanitise(JSON.parse(JSON.stringify(j)))).earned.map((a) => a.id), ["steps-100", "research-1"]);
  assert.deepEqual(sanitise(null), emptyJourney());
  assert.deepEqual(sanitise({ metres: "9", visited: [1, "a", "a"], researched: "x" }), { metres: 0, visited: ["a"], researched: [], unlocked: [] });
  assert.deepEqual(Object.keys(sanitise({ metres: 1, name: "x", x: 3, z: 4 })).sort(), ["metres", "researched", "unlocked", "visited"]);
});
