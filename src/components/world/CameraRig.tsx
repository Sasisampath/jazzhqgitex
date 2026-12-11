"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { HALL } from "@/lib/layout";
import { live, useNav } from "@/lib/store";

/** The one viewing angle used while exploring. */
const PITCH = 0.3;
/** How far the view may be turned to either side while standing still. */
const LOOK_MAX = 1.9;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const target = new THREE.Vector3();
const want = new THREE.Vector3();
const look = new THREE.Vector3();
const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30 };

/**
 * One camera, three behaviours:
 *  landing  – slow cinematic drift around the pavilion
 *  entering – eased move down to the visitor
 *  explore  – third-person follow at a fixed tilt; the view turns with the aisle, drag sideways to look around when standing
 */
export function CameraRig() {
  const { camera, gl, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const phase = useNav((s) => s.phase);
  const t0 = useRef(0);
  const lookAt = useRef(new THREE.Vector3(0, 2, 0));
  const offset = useRef(0);
  const started = useRef(false);
  const { world, rapier } = useRapier();
  const reach = useRef(6.4);

  useEffect(() => {
    if (phase === "entering") {
      from.pos.copy(cam.position);
      from.look.copy(lookAt.current);
      from.fov = cam.fov;
      t0.current = performance.now();
      live.cam.yaw = Math.PI;
      live.facing = 0;
      live.look = 0;
    }
  }, [phase, cam, size.width]);

  // look-around: a horizontal drag turns the view while the visitor stands still. No tilt, no zoom.
  useEffect(() => {
    const el = gl.domElement;
    let last: { id: number; x: number } | null = null;
    const down = (e: PointerEvent) => { last = { id: e.pointerId, x: e.clientX }; };
    const up = (e: PointerEvent) => { if (last?.id === e.pointerId) last = null; };
    const move = (e: PointerEvent) => {
      if (!last || last.id !== e.pointerId) return;
      const dx = e.clientX - last.x;
      last.x = e.clientX;
      if (useNav.getState().phase !== "explore" || live.moving) return;
      live.look = THREE.MathUtils.clamp(live.look - dx * 0.0048, -LOOK_MAX, LOOK_MAX);
    };
    const wheel = (e: WheelEvent) => e.preventDefault();
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("pointermove", move);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("pointermove", move);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  useFrame(({ clock }, dt) => {
    const s = useNav.getState();
    const wide = size.width >= 900;
    const t = clock.elapsedTime;

    // cinematic pose
    const a = 0.75 + t * 0.04;
    const cine = want.set(Math.sin(a) * 32, 10 + Math.sin(t * 0.13) * 1.5, Math.cos(a) * 40);
    const cineLook = look.set(0, 1.2, 1);

    // follow pose: one fixed tilt and distance; the heading follows the aisle being walked
    if (s.phase === "explore") {
      if (live.moving) live.look = THREE.MathUtils.damp(live.look, 0, 5, dt);
      const goal = live.facing * (Math.PI / 2) + Math.PI + live.look;
      const diff = Math.atan2(Math.sin(goal - live.cam.yaw), Math.cos(goal - live.cam.yaw));
      live.cam.yaw += diff * (1 - Math.exp(-dt * 3.6));
    }
    live.cam.pitch = PITCH;
    live.cam.dist = size.width < 700 ? 7.4 : 6.4;
    const { yaw, pitch, dist } = live.cam;
    target.set(live.player.x, 1.5, live.player.z);

    if (s.phase === "landing") {
      if (!started.current) { cam.position.copy(cine); started.current = true; }
      cam.position.lerp(cine, 1 - Math.exp(-dt * 2));
      lookAt.current.lerp(cineLook, 1 - Math.exp(-dt * 2));
      cam.fov = THREE.MathUtils.damp(cam.fov, wide ? 50 : 62, 3, dt);
    } else {
      // pull the camera in when a wall or stand would come between it and the visitor
      const dir = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
      let free = dist;
      const hit = world.castRay(new rapier.Ray(target, dir), dist + 0.4, true, undefined, undefined, undefined, (live.body ?? undefined) as never);
      if (hit) free = Math.max(1.4, hit.timeOfImpact - 0.4);
      for (const [p, d, lo, hi] of [[target.x, dir.x, HALL.minX + 0.6, HALL.maxX - 0.6], [target.z, dir.z, HALL.minZ + 0.6, HALL.maxZ - 0.6]] as const) {
        if (d > 1e-4) free = Math.min(free, (hi - p) / d);
        else if (d < -1e-4) free = Math.min(free, (lo - p) / d);
      }
      free = Math.max(1.2, free);
      reach.current = free < reach.current ? THREE.MathUtils.damp(reach.current, free, 18, dt) : THREE.MathUtils.damp(reach.current, free, 3, dt);
      const r = s.phase === "entering" ? free : reach.current;
      const fx = target.x + dir.x * r;
      const fy = target.y + dir.y * r;
      const fz = target.z + dir.z * r;
      if (s.phase === "entering") {
        const k = ease(Math.min(1, (performance.now() - t0.current) / 2300));
        cam.position.set(THREE.MathUtils.lerp(from.pos.x, fx, k), THREE.MathUtils.lerp(from.pos.y, fy, k) + Math.sin(k * Math.PI) * 3, THREE.MathUtils.lerp(from.pos.z, fz, k));
        lookAt.current.lerpVectors(from.look, target, k);
        cam.fov = THREE.MathUtils.lerp(from.fov, 46, k);
      } else {
        const l = 1 - Math.exp(-dt * 9);
        cam.position.x += (fx - cam.position.x) * l;
        cam.position.y += (fy - cam.position.y) * l;
        cam.position.z += (fz - cam.position.z) * l;
        lookAt.current.lerp(target, 1 - Math.exp(-dt * 12));
        cam.fov = THREE.MathUtils.damp(cam.fov, 46, 4, dt);
      }
    }
    cam.lookAt(lookAt.current);

    // keep the subject clear of the UI: landing copy sits left, the profile panel sits right
    const goal = !wide ? 0 : s.phase === "landing" ? -size.width * 0.2 : s.selectedId || s.guide || s.personId ? size.width * 0.14 : 0;
    offset.current = THREE.MathUtils.damp(offset.current, goal, 4, dt);
    if (Math.abs(offset.current) > 0.5) cam.setViewOffset(size.width, size.height, offset.current, 0, size.width, size.height);
    else if (cam.view?.enabled) cam.clearViewOffset();
    cam.updateProjectionMatrix();
  });

  return null;
}
