"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { Ecctrl, type EcctrlHandle } from "ecctrl";
import { useButtonStore, useJoystickStore } from "ecctrl/input";
import { booths, guides, SPAWN } from "@/lib/layout";
import { live, useNav } from "@/lib/store";
import { AVATARS, Character, type CharacterHandle, type Clip } from "./Character";

const fwd = new THREE.Vector3();

export function Player() {
  const ecctrl = useRef<EcctrlHandle>(null);
  const model = useRef<CharacterHandle>(null);
  const frame = useRef(0);
  const interactSeen = useRef(0);
  const walkTick = useRef(0);
  const walkLast = useRef(Infinity);
  const marker = useRef<THREE.Group>(null);
  const [, keys] = useKeyboardControls();
  const avatar = useNav((s) => s.avatar);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.code === "KeyE" || e.code === "Enter") live.interact++;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useFrame(() => {
    const h = ecctrl.current;
    if (!h?.body) return;
    live.body = h.body;

    // Ecctrl 2 takes input through setMovement; keyboard and touch are merged here.
    const s0 = useNav.getState();
    const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
    const can = s0.phase === "explore" && s0.view === "3d" && !typing && s0.panel !== "join" && s0.panel !== "claim" && s0.panel !== "profile" && s0.panel !== "avatar";
    const k = keys() as Record<string, boolean>;
    const joy = Object.values(useJoystickStore.getState().joysticks)[0];
    let jx = can ? joy?.x ?? 0 : 0, jy = can ? joy?.y ?? 0 : 0;

    // click-to-walk: steer straight at the chosen spot; any manual input, arrival or an obstacle ends it
    let auto = false;
    if (live.walkTo) {
      const dx = live.walkTo[0] - live.player.x, dz = live.walkTo[1] - live.player.z;
      const dist = Math.hypot(dx, dz);
      const manual = k.forward || k.backward || k.leftward || k.rightward || Math.hypot(jx, jy) > 0.1;
      if (walkTick.current++ % 40 === 39) {
        if (walkLast.current - dist < 0.25) live.walkTo = null;
        walkLast.current = dist;
      }
      if (!can || manual || dist < 0.35) live.walkTo = null;
      if (live.walkTo) {
        const fx = -Math.sin(live.cam.yaw), fz = -Math.cos(live.cam.yaw);
        const m = dist > 7 ? 1 : 0.8;
        jy = ((dx * fx + dz * fz) / dist) * m;
        jx = ((dx * -fz + dz * fx) / dist) * m;
        auto = true;
      } else { walkTick.current = 0; walkLast.current = Infinity; }
    }
    h.setMovement({
      forward: can && !!k.forward,
      backward: can && !!k.backward,
      leftward: can && !!k.leftward,
      rightward: can && !!k.rightward,
      run: can && (!!k.run || !!useButtonStore.getState().buttons?.run || Math.hypot(jx, jy) > 0.92 || (auto && Math.hypot(jx, jy) > 0.95)),
      jump: can && !!k.jump,
      joystick: { x: jx, y: jy },
    });

    if (live.teleport) {
      h.body.setTranslation({ x: live.teleport[0], y: 1.2, z: live.teleport[1] }, true);
      h.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      live.teleport = null;
    }

    if (marker.current) {
      marker.current.visible = !!live.walkTo;
      if (live.walkTo) {
        marker.current.position.set(live.walkTo[0], 0.03, live.walkTo[1]);
        const k2 = 1 + Math.sin(performance.now() / 160) * 0.08;
        marker.current.scale.set(k2, 1, k2);
      }
    }

    const p = h.currPos;
    live.player.x = p.x;
    live.player.z = p.z;
    fwd.set(0, 0, 1).applyQuaternion(h.currQuat);
    live.player.heading = Math.atan2(fwd.x, fwd.z);

    // locomotion → animation
    const speed = h.moveSpeed;
    let clip: Clip = "Idle_Loop";
    if (!h.isOnGround && Math.abs(h.verticalSpeed) > 1.2) clip = "Jump_Loop";
    else if (speed > 3.3) clip = "Jog_Fwd_Loop";
    else if (speed > 0.35) clip = "Walk_Loop";
    model.current?.play(clip, clip === "Jump_Loop" ? 0.12 : 0.22);

    // nearest stand you can talk to
    if (frame.current++ % 6 === 0) {
      let best: string | null = null;
      let bestD = 3.6;
      for (const b of booths) {
        const inside = Math.abs(p.x - b.rect.x) < b.rect.w / 2 && Math.abs(p.z - b.rect.z) < b.rect.d / 2;
        const d = inside && b.kind !== "counter" ? 0.5 : Math.hypot(p.x - b.approach[0], p.z - b.approach[1]);
        if (d < bestD) { bestD = d; best = b.id; }
      }
      let guide: string | null = null;
      let guideD = 3.6;
      for (const g of guides) { const gd = Math.hypot(p.x - g.x, p.z - g.z); if (gd < guideD) { guideD = gd; guide = g.id; } }
      // roaming characters compete with booth guides: only the single nearest one is offered
      let roamer: string | null = null;
      let roamerD = 3.0;
      for (const r of live.roamers) { const rd = Math.hypot(p.x - r.x, p.z - r.z); if (rd < roamerD) { roamerD = rd; roamer = r.id; } }
      if (roamer && guide) { if (roamerD <= guideD) guide = null; else roamer = null; }
      const s = useNav.getState();
      if (s.nearId !== best || s.nearGuide !== guide || s.nearRoamer !== roamer) s.set({ nearId: best, nearGuide: guide, nearRoamer: roamer });
    }

    if (interactSeen.current !== live.interact) {
      interactSeen.current = live.interact;
      const s = useNav.getState();
      if (s.phase !== "explore" || s.guide || s.panel) return;
      if (s.nearRoamer) {
        const named = s.nearRoamer.startsWith("person:") ? s.nearRoamer.slice(7) : null;
        if (named) { if (s.personId !== named) s.openDirectory(named); }
        else s.set({ panel: "people" });
      } else if (s.nearGuide && !(s.selectedId === s.nearGuide && s.person)) s.openPerson(s.nearGuide);
      else if (s.nearId && s.selectedId !== s.nearId) s.select(s.nearId);
    }
  });

  return (
    <>
    <group ref={marker} visible={false}>
      <mesh rotation-x={-Math.PI / 2}><ringGeometry args={[0.26, 0.34, 40]} /><meshBasicMaterial color="#5E5FF1" transparent opacity={0.9} toneMapped={false} depthWrite={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[0.09, 20]} /><meshBasicMaterial color="#5E5FF1" toneMapped={false} depthWrite={false} /></mesh>
    </group>
    <Ecctrl
      ref={ecctrl}
      position={SPAWN}
      capsuleHalfHeight={0.5}
      capsuleRadius={0.3}
      maxWalkVel={2.3}
      maxRunVel={5}
      enableToggleRun={false}
      jumpVel={3.6}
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
