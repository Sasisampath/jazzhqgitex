"use client";

import * as THREE from "three";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useRapier } from "@react-three/rapier";
import { directoryHasMemberDetails, directoryTag, namedRoamers, ROAMER_WELCOME, type DirectoryPerson } from "@/data/directory";
import { live, useNav } from "@/lib/store";
import { Character, GUIDE_OUTFIT } from "./Character";
import { INFO, sample } from "./Visitors";

/**
 * Roaming characters for People of GITEX.
 *
 * Generic JazzHQ guides always walk the hall and open the directory. A named character appears
 * only for someone in `namedRoamers` (approved, or the local preview switch). Every position here
 * is simulated on a fixed aisle loop: it is never where a real person is. All of them use the same
 * generic guide model, so no character is a likeness.
 */
type Slot = { id: string; person: DirectoryPerson | null; loop: number; dir: 1 | -1; start: number; say: string };
type Sim = { id: string; x: number; z: number; fx: number; fz: number };

const SPEED = 0.95;
const STOP_AT = 2.6; // stop and turn to the visitor
const LABEL_AT = 9; // labels are only drawn close by, so they never pile up across the hall
const GAP = 1.6; // roamers keep this distance from each other
const BRAND = "#5E5FF1";
const pos = new THREE.Vector3();
const head = new THREE.Vector3();
const toHead = new THREE.Vector3();

function buildSlots(lite: boolean): Slot[] {
  const named = namedRoamers.slice(0, lite ? 4 : 8);
  const list: { id: string; person: DirectoryPerson | null }[] = [
    ...Array.from({ length: lite ? 2 : 3 }, (_, i) => ({ id: `guide:${i}`, person: null })),
    ...named.map((p) => ({ id: `person:${p.id}`, person: p })),
  ];
  // two aisle loops, walked in directions that never meet head-on where the loops touch
  const lanes = [{ loop: 1, dir: 1 as const, base: 11.5 }, { loop: 2, dir: -1 as const, base: 20 }];
  const counts = [Math.ceil(list.length / 2), Math.floor(list.length / 2)];
  const used = [0, 0];
  return list.map((r, i) => {
    const k = i % 2;
    const lane = lanes[k];
    const start = lane.base + (INFO[lane.loop].total * used[k]++) / Math.max(1, counts[k]);
    return { ...r, loop: lane.loop, dir: lane.dir, start, say: ROAMER_WELCOME[i % ROAMER_WELCOME.length] };
  });
}

const Lock = () => (
  <i aria-hidden><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg></i>
);

function act(slot: Slot) {
  const s = useNav.getState();
  if (s.phase !== "explore") return;
  if (slot.person) s.openDirectory(slot.person.id);
  else s.set({ panel: "people" });
}

function Roamer({ slot, index, sims }: { slot: Slot; index: number; sims: Sim[] }) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const dist = useRef(slot.start);
  const heading = useRef<number | null>(null);
  const tick = useRef(index);
  const [walking, setWalking] = useState(true);
  const [close, setClose] = useState(false);
  const [hidden, setHidden] = useState(false);
  const near = useNav((s) => s.nearRoamer === slot.id);
  const open = useNav((s) => !!slot.person && s.personId === slot.person.id);
  const quiet = useNav((s) => s.phase !== "explore" || s.view !== "3d" || !!s.panel || !!s.guide);
  const member = useNav((s) => !!s.member);
  // a profile is already open beside the scene: keep the label, drop the bubble and the chip
  const reading = useNav((s) => !!s.personId || !!s.selectedId);
  const { world, rapier } = useRapier();
  const elsewhere = useNav((s) => (s.nearRoamer ?? s.nearGuide) !== null && s.nearRoamer !== slot.id);
  const p = slot.person;
  const locked = !member && (p ? directoryHasMemberDetails(p) : true);

  useFrame(({ camera, clock }, dt) => {
    const g = group.current;
    const me = sims[index];
    if (!g) return;
    const d = Math.min(dt, 0.05);
    const px = live.player.x - me.x, pz = live.player.z - me.z;
    const pd = Math.hypot(px, pz);
    const meet = pd < STOP_AT || open;
    // give way to a roamer just ahead; when two see each other, the earlier one in the list goes first
    let wait = false;
    for (let j = 0; j < sims.length && !wait; j++) {
      if (j === index) continue;
      const o = sims[j];
      const ox = o.x - me.x, oz = o.z - me.z;
      if (Math.hypot(ox, oz) > GAP || ox * me.fx + oz * me.fz <= 0) continue;
      wait = j < index || -ox * o.fx - oz * o.fz <= 0;
    }
    const move = !meet && !wait;
    if (move) dist.current += SPEED * slot.dir * d;
    let a = sample(slot.loop, dist.current, pos);
    if (slot.dir < 0) a += Math.PI;
    me.fx = Math.sin(a);
    me.fz = Math.cos(a);
    if (meet && pd > 0.2) a = Math.atan2(px, pz);
    if (heading.current === null) { heading.current = a; g.position.copy(pos); }
    const diff = Math.atan2(Math.sin(a - heading.current), Math.cos(a - heading.current));
    heading.current += diff * Math.min(1, d * 5);
    g.position.lerp(pos, Math.min(1, d * 6));
    g.rotation.y = heading.current;
    me.x = g.position.x;
    me.z = g.position.z;
    if (ring.current) { const k = 1 + Math.sin(clock.elapsedTime * 3) * 0.05; ring.current.scale.set(k, k, 1); }

    if (tick.current++ % 6) return;
    if (move !== walking) setWalking(move);
    const isClose = pd < LABEL_AT;
    if (isClose !== close) setClose(isClose);
    if (!isClose || !live.body || quiet) return;
    // hide the label when a wall stands between the camera and the character
    head.copy(g.position).setY(2.15);
    toHead.copy(head).sub(camera.position);
    const len = toHead.length();
    toHead.divideScalar(len);
    const hit = world.castRay(new rapier.Ray(camera.position, toHead), len - 0.5, true, undefined, undefined, undefined, (live.body ?? undefined) as never);
    if (!!hit !== hidden) setHidden(!!hit);
  });

  // one conversation at a time: while another character is the nearest interaction, this label stays out of its way
  const show = close && !quiet && !hidden && !elsewhere;
  return (
    <group ref={group} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); act(slot); }}>
      <Character lanyard outfit={GUIDE_OUTFIT} clip={walking ? "Walk_Formal_Loop" : near && !open ? "Idle_Talking_Loop" : "Idle_Loop"} />
      {(near || open) && (
        <mesh ref={ring} position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.5, 0.62, 56]} />
          <meshBasicMaterial color={BRAND} transparent opacity={0.95} toneMapped={false} depthWrite={false} />
        </mesh>
      )}
      {show && (
        <Html position={[0, 1.98, 0]} zIndexRange={[8, 0]} pointerEvents="none">
          <div className="guide-tag">
            {!p && near && !reading && <p className="guide-bubble">{slot.say}</p>}
            {p ? (
              <span className="guide-name"><b>{p.name}</b>{p.designation && <span>{p.designation}</span>}{p.company && <span>{p.company}</span>}<small>{p.kind === "host" ? directoryTag(p) : "Virtual profile"}</small></span>
            ) : (
              <span className="guide-label">JazzHQ guide<i /></span>
            )}
          </div>
        </Html>
      )}
      {show && near && !reading && (
        <Html position={[0.5, 1.22, 0.2]} zIndexRange={[8, 0]}>
          <button className="guide-chip" onClick={() => act(slot)}>
            {locked ? <Lock /> : null}
            {p ? "View profile" : "People of GITEX"}
          </button>
        </Html>
      )}
    </group>
  );
}

export function Roamers({ lite }: { lite: boolean }) {
  const slots = useMemo(() => buildSlots(lite), [lite]);
  const sims = useMemo<Sim[]>(() => slots.map((s) => {
    let a = sample(s.loop, s.start, pos);
    if (s.dir < 0) a += Math.PI;
    return { id: s.id, x: pos.x, z: pos.z, fx: Math.sin(a), fz: Math.cos(a) };
  }), [slots]);
  useEffect(() => {
    live.roamers = sims;
    return () => { live.roamers = []; };
  }, [sims]);
  return <>{slots.map((s, i) => <Roamer key={s.id} slot={s} index={i} sims={sims} />)}</>;
}
