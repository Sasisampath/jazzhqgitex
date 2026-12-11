"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { Ecctrl, type EcctrlHandle } from "ecctrl";
import { booths, SPAWN } from "@/lib/layout";
import { exits, LANE, locate, nav, type Dir, type P } from "@/lib/nav";
import { trackMove, trackVisit } from "@/lib/journeyStore";
import { live, useNav } from "@/lib/store";
import { cancelRoute, finishRoute } from "@/lib/walk";
import { AVATARS, Character, type CharacterHandle, type Clip } from "./Character";

const fwd = new THREE.Vector3();
const VIOLET = "#5E5FF1";
/** forward, right, back, left → world direction, for a visitor facing `f` */
const turn = (f: Dir, rel: number) => ((f + [0, 3, 2, 1][rel]) % 4) as Dir;
const KEY_REL = ["forward", "rightward", "backward", "leftward"] as const;
const SEGMENTS = 10;

/**
 * The visitor walks on the aisle network only (lib/nav.ts).
 *  - Forward and back follow the aisle; left and right take a branch at a junction.
 *  - A route (lib/walk.ts) is followed way-point by way-point on the same network.
 * Ecctrl still does the physics and the character turn; this component only decides where to head.
 */
/** Pace in metres a second. Running is a mode (Run button or Shift); walking is the default. */
export const WALK = 2.3, RUN = 4.5;

export function Player() {
  const ecctrl = useRef<EcctrlHandle>(null);
  const model = useRef<CharacterHandle>(null);
  const frame = useRef(0);
  const interactSeen = useRef(0);
  const held = useRef(-1);
  const go = useRef<Dir | null>(null);
  const back = useRef(0);
  const jogging = useRef(false);
  const marker = useRef<THREE.Group>(null);
  const line = useRef<THREE.Group>(null);
  const [, keys] = useKeyboardControls();
  const avatar = useNav((s) => s.avatar);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.code === "KeyE" || e.code === "Enter") live.interact++;
      if (e.code === "Escape" && live.route) cancelRoute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useFrame(({ clock }, dt) => {
    const h = ecctrl.current;
    if (!h?.body) return;
    live.body = h.body;

    if (live.teleport) {
      h.body.setTranslation({ x: live.teleport[0], y: 1.2, z: live.teleport[1] }, true);
      h.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      live.teleport = null;
      live.warp++;
    }

    const p = h.currPos;
    // There is no jumping, so the visitor never leaves the floor. A long frame can make the
    // controller's floating spring overshoot; this puts the body straight back down.
    const vel = h.body.linvel();
    if (p.y > 1.7 || vel.y > 2.5) {
      h.body.setTranslation({ x: p.x, y: Math.min(p.y, 1.05), z: p.z }, true);
      h.body.setLinvel({ x: vel.x, y: 0, z: vel.z }, true);
    }
    const s0 = useNav.getState();
    const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
    const modal = s0.panel === "join" || s0.panel === "claim" || s0.panel === "profile" || s0.panel === "avatar";
    const can = s0.phase === "explore" && s0.view === "3d" && !modal;
    const spot = locate(p.x, p.z);
    const ex = exits(spot);

    // which direction is being asked for: keyboard first, then the on-screen pad
    const k = keys() as Record<string, boolean>;
    let rel = -1;
    if (can && !typing) for (let i = 0; i < 4; i++) if (k[KEY_REL[i]]) rel = i;
    if (can && rel < 0) rel = live.pad;
    if (rel !== held.current) {
      // the world direction is fixed when the key goes down, so a turn does not change what the key means mid-press
      held.current = rel;
      go.current = rel < 0 ? null : turn(live.facing, rel);
      back.current = 0;
    }
    if (go.current !== null && live.route) cancelRoute();

    // running mode: the Run button, or Shift held. It changes the pace, never starts movement.
    const fast = can && (s0.run || (!typing && !!k.run));
    if (s0.running !== fast) s0.set({ running: fast });

    let tgt: P | null = null;
    let slow = false;
    const r = live.route;
    if (r && can) {
      let d = Math.hypot(r.pts[r.i][0] - p.x, r.pts[r.i][1] - p.z);
      while (d < 0.5 && r.i < r.pts.length - 1) { r.i++; d = Math.hypot(r.pts[r.i][0] - p.x, r.pts[r.i][1] - p.z); }
      // slow to a walk for the last couple of metres so the visitor stops on the mark
      slow = r.i === r.pts.length - 1 && d < (fast ? 3 : 1.6);
      if (r.i === r.pts.length - 1 && d < 0.22) { finishRoute(); h.body.setLinvel({ x: 0, y: 0, z: 0 }, true); }
      else {
        tgt = r.pts[r.i];
        // look down the stretch being walked
        const dx = tgt[0] - p.x, dz = tgt[1] - p.z;
        if (d > 0.9) live.facing = (Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2) as Dir;
        // no progress for a while means something is in the way
        if (r.tick++ % 90 === 89) {
          const left = d + r.pts.slice(r.i + 1).reduce((a, q, i) => a + Math.hypot(q[0] - r.pts[r.i + i][0], q[1] - r.pts[r.i + i][1]), 0);
          if (r.progress - left < 0.4) cancelRoute(`Could not reach ${r.dest.label}. The way is blocked.`);
          r.progress = left;
        }
      }
    } else if (go.current !== null) {
      const g = go.current;
      const next = ex[g];
      if (next !== null) {
        tgt = nav.nodes[next].p;
        // the aisle ends at that junction: ease off before it so a run does not carry past
        slow = nav.nodes[next].out[g] === null && Math.hypot(tgt[0] - p.x, tgt[1] - p.z) < (fast ? 2.6 : 0);
      }
      else if (spot.node === null) {
        // asked to turn between junctions: step to the nearer end of this stretch if it branches that way
        const e = nav.edges[spot.edge];
        for (const c of [e.a, e.b]) {
          const n = nav.nodes[c];
          if (n.out[g] !== null && Math.hypot(n.p[0] - p.x, n.p[1] - p.z) < 2.2) { tgt = n.p; slow = true; }
        }
      }
      if (tgt) {
        const turning = g !== live.facing && g !== (live.facing + 2) % 4;
        if (turning && next !== null) live.facing = g;
        // walking backwards for a moment is a step back; keep going and the visitor turns round
        if (g === (live.facing + 2) % 4 && next !== null && (back.current += dt) > 0.9) live.facing = g;
      }
    }

    let jx = 0, jy = 0;
    if (tgt) {
      let dx = tgt[0] - p.x, dz = tgt[1] - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.12) tgt = null;
      else {
        dx /= dist; dz /= dist;
        // pull back onto the aisle centre line
        dx += (spot.p[0] - p.x) * 1.6; dz += (spot.p[1] - p.z) * 1.6;
        const n = Math.hypot(dx, dz) || 1;
        const m = Math.min(1, Math.max(slow ? 0.3 : 0.45, dist / (slow ? 1.4 : 0.8)));
        const fx = -Math.sin(live.cam.yaw), fz = -Math.cos(live.cam.yaw);
        jy = ((dx * fx + dz * fz) / n) * m;
        jx = ((dx * -fz + dz * fx) / n) * m;
      }
    }
    live.moving = !!tgt;
    const run = fast && !slow && !!tgt;
    live.pace.speed = tgt ? (run ? RUN : WALK) : 0;
    live.pace.running = run;
    h.setMovement({ forward: false, backward: false, leftward: false, rightward: false, run, jump: false, joystick: { x: jx, y: jy } });

    // the network is the only place to stand: anything that pushes the visitor off it is undone
    if (spot.off > LANE + 0.9) {
      h.body.setTranslation({ x: spot.p[0], y: p.y, z: spot.p[1] }, true);
      h.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // destination marker and the violet line from the visitor to it
    if (marker.current && line.current) {
      const rt = live.route;
      marker.current.visible = line.current.visible = !!rt;
      if (rt) {
        const end = rt.pts[rt.pts.length - 1];
        marker.current.position.set(end[0], 0.04, end[1]);
        const k2 = 1 + Math.sin(performance.now() / 160) * 0.08;
        marker.current.scale.set(k2, 1, k2);
        let a: P = [p.x, p.z];
        line.current.children.forEach((seg, i) => {
          const b = rt.pts[rt.i + i];
          seg.visible = !!b;
          if (!b) return;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          seg.position.set((a[0] + b[0]) / 2, 0.035, (a[1] + b[1]) / 2);
          seg.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
          seg.scale.set(1, 1, Math.max(0.001, len));
          a = b;
        });
      }
    }

    live.player.x = p.x;
    live.player.z = p.z;
    if (s0.phase === "explore") trackMove(p.x, p.z, live.warp, clock.elapsedTime);
    fwd.set(0, 0, 1).applyQuaternion(h.currQuat);
    live.player.heading = Math.atan2(fwd.x, fwd.z);

    // locomotion → animation
    const speed = h.moveSpeed;
    // hysteresis keeps the change between walk and jog from flickering while the pace settles
    const jog = jogging.current ? speed > 2.9 : speed > 3.5;
    jogging.current = jog;
    const clip: Clip = jog ? "Jog_Fwd_Loop" : speed > 0.35 ? "Walk_Loop" : "Idle_Loop";
    model.current?.play(clip, 0.3);

    if (frame.current++ % 6 === 0) {
      // nearest stand you can talk to
      let best: string | null = null;
      let bestD = 3.6;
      for (const b of booths) {
        const d = Math.hypot(p.x - b.approach[0], p.z - b.approach[1]);
        if (d < bestD) { bestD = d; best = b.id; }
      }
      // which ways are open from here, relative to the way the visitor faces (for the direction pad)
      let ways = 0;
      for (let i = 0; i < 4; i++) {
        const g = turn(live.facing, i);
        let open = ex[g] !== null;
        if (!open && spot.node === null) {
          const e = nav.edges[spot.edge];
          open = [e.a, e.b].some((c) => nav.nodes[c].out[g] !== null && Math.hypot(nav.nodes[c].p[0] - p.x, nav.nodes[c].p[1] - p.z) < 2.2);
        }
        if (open) ways |= 1 << i;
      }
      const s = useNav.getState();
      if (s.nearId !== best || s.ways !== ways) s.set({ nearId: best, ways });
      // a visit is a stop beside a stand, however the visitor got there
      if (best && !live.moving && !live.route && s.phase === "explore") trackVisit(best);
    }

    if (interactSeen.current !== live.interact) {
      interactSeen.current = live.interact;
      const s = useNav.getState();
      if (s.phase !== "explore" || s.guide || s.panel) return;
      if (s.nearId) s.ask(s.nearId);
    }
  });

  return (
    <>
      <group ref={marker} visible={false}>
        <mesh rotation-x={-Math.PI / 2}><ringGeometry args={[0.42, 0.56, 48]} /><meshBasicMaterial color={VIOLET} transparent opacity={0.95} toneMapped={false} depthWrite={false} /></mesh>
        <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[0.16, 24]} /><meshBasicMaterial color={VIOLET} toneMapped={false} depthWrite={false} /></mesh>
      </group>
      <group ref={line} visible={false}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <mesh key={i} visible={false}>
            <boxGeometry args={[0.3, 0.01, 1]} />
            <meshBasicMaterial color={VIOLET} transparent opacity={0.8} toneMapped={false} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <Ecctrl
        ref={ecctrl}
        position={SPAWN}
        capsuleHalfHeight={0.5}
        capsuleRadius={0.3}
        maxWalkVel={WALK}
        maxRunVel={RUN}
        enableToggleRun={false}
        jumpVel={0}
        followPlatform={false}
        applyCounterMass={false}
        applyCounterMoveImp={false}
        applyCounterJumpImp={false}
      >
        <Character key={avatar} ref={model} outfit={AVATARS[avatar].outfit} position={[0, -1.0, 0]} />
      </Ecctrl>
    </>
  );
}
