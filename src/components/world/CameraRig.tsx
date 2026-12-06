"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import { HALL } from "@/lib/layout";
import { live, useNav } from "@/lib/store";

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const target = new THREE.Vector3();
const want = new THREE.Vector3();
const look = new THREE.Vector3();
const from = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 30 };

/**
 * One camera, three behaviours:
 *  landing  – slow cinematic drift around the pavilion
 *  entering – eased move down to the visitor
 *  explore  – third-person follow; drag to look, wheel/pinch to zoom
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
      live.cam.pitch = 0.3;
      live.cam.dist = size.width < 700 ? 7.4 : 6.4;
    }
  }, [phase, cam, size.width]);

  // look + zoom input
  useEffect(() => {
    const el = gl.domElement;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const down = (e: PointerEvent) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p || useNav.getState().phase !== "explore") return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) live.cam.dist = THREE.MathUtils.clamp(live.cam.dist * (pinch / d), 3.2, 16);
        pinch = d;
        return;
      }
      live.cam.yaw -= dx * 0.0052;
      live.cam.pitch = THREE.MathUtils.clamp(live.cam.pitch + dy * 0.004, 0.06, 1.25);
    };
    const wheel = (e: WheelEvent) => {
      if (useNav.getState().phase !== "explore") return;
      e.preventDefault();
      live.cam.dist = THREE.MathUtils.clamp(live.cam.dist * (1 + Math.sign(e.deltaY) * 0.08), 3.2, 16);
    };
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

    // follow pose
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
