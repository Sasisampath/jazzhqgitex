"use client";

import * as THREE from "three";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { WALK_LOOPS } from "@/lib/layout";
import { Character, WARDROBE } from "./Character";

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

type Walker = { loop: number; start: number; speed: number; dir: 1 | -1; outfit: number; lane: number };

function loopInfo(pts: [number, number][]) {
  const segs = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return { p, q, len: Math.hypot(q[0] - p[0], q[1] - p[1]) };
  });
  return { segs, total: segs.reduce((s, x) => s + x.len, 0) };
}
export const INFO = WALK_LOOPS.map(loopInfo);

export function sample(loop: number, dist: number, out: THREE.Vector3) {
  const { segs, total } = INFO[loop];
  let d = ((dist % total) + total) % total;
  for (const s of segs) {
    if (d <= s.len) {
      const k = d / s.len;
      out.set(s.p[0] + (s.q[0] - s.p[0]) * k, 0, s.p[1] + (s.q[1] - s.p[1]) * k);
      return Math.atan2(s.q[0] - s.p[0], s.q[1] - s.p[1]);
    }
    d -= s.len;
  }
  return 0;
}

function WalkerView({ w }: { w: Walker }) {
  const ref = useRef<THREE.Group>(null);
  const dist = useRef(w.start);
  const target = useRef(new THREE.Vector3());
  const heading = useRef<number | null>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const pos = target.current;
    dist.current += w.speed * w.dir * Math.min(dt, 0.05);
    let a = sample(w.loop, dist.current, pos);
    if (w.dir < 0) a += Math.PI;
    // keep to one side of the aisle
    pos.x += Math.cos(a) * w.lane;
    pos.z -= Math.sin(a) * w.lane;
    if (heading.current === null) heading.current = a;
    let diff = a - heading.current;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    heading.current += diff * Math.min(1, dt * 5);
    ref.current.position.lerp(pos, Math.min(1, dt * 6));
    ref.current.rotation.y = heading.current;
  });
  return (
    <group ref={ref}>
      <Character outfit={WARDROBE[w.outfit]} clip={w.speed > 1.25 ? "Walk_Loop" : "Walk_Formal_Loop"} timeOffset={w.start} />
    </group>
  );
}

// People who have stopped to talk at the aisle edge (illustrative crowd, not attendees).
const GROUPS: [number, number, number][] = [[13.9, -19, 0.4], [-13.8, 13, 2.2], [4, 34.4, 1.2], [-6, -35.3, -0.6]];

function Group({ at, n }: { at: [number, number, number]; n: number }) {
  const [x, z, r] = at;
  return (
    <group position={[x, 0, z]} rotation={[0, r, 0]}>
      <Character outfit={WARDROBE[(n * 3 + 8) % WARDROBE.length]} clip="Idle_Talking_Loop" timeOffset={n} position={[-0.45, 0, 0]} rotation={[0, Math.PI / 2, 0]} />
      <Character outfit={WARDROBE[(n * 3 + 11) % WARDROBE.length]} clip="Idle_Loop" timeOffset={n * 1.7} position={[0.45, 0, 0]} rotation={[0, -Math.PI / 2, 0]} />
    </group>
  );
}

export function Visitors({ count }: { count: number }) {
  const walkers = useMemo<Walker[]>(() => {
    const rnd = seeded(11);
    return Array.from({ length: count }, (_, i) => {
      const loop = i % WALK_LOOPS.length;
      return { loop, start: rnd() * INFO[loop].total, speed: 1.05 + rnd() * 0.45, dir: rnd() > 0.5 ? 1 : -1, outfit: (i * 5 + 2) % WARDROBE.length, lane: 0.55 + rnd() * 0.5 };
    });
  }, [count]);
  return (
    <>
      {walkers.map((w, i) => <WalkerView key={i} w={w} />)}
      {GROUPS.slice(0, count > 8 ? 4 : 1).map((g, i) => <Group key={i} at={g} n={i} />)}
    </>
  );
}
