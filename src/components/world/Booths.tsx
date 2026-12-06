"use client";

import * as THREE from "three";
import { memo, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Html, RoundedBox, Text } from "@react-three/drei";
import { CuboidCollider, RigidBody, useRapier } from "@react-three/rapier";
import { booths, GUIDE_BOOTHS, guideLocal, localSize, LOUNGE, sideAngle, type Booth } from "@/lib/layout";
import { GUIDE_WELCOME, hasMemberDetails, personFor, profileTitle } from "@/data/people";
import { live, useNav } from "@/lib/store";
import { Character, GUIDE_OUTFIT, WARDROBE } from "./Character";
import { FONT, FONT_BOLD } from "./Hall";

const WHITE = "#faf8f3";
const INK = "#1f2430";
const BRAND = "#5E5FF1";
const WALL_H = 3.4;

type V3 = [number, number, number];
const Box = ({ s, p, c, r = 0.85, shadow = true, ...rest }: { s: V3; p: V3; c: string; r?: number; shadow?: boolean } & Omit<React.ComponentProps<"mesh">, "scale" | "position">) => (
  <mesh position={p} castShadow={shadow} receiveShadow {...rest}>
    <boxGeometry args={s} />
    <meshStandardMaterial color={c} roughness={r} />
  </mesh>
);

const tint = (hex: string, amount: number) => "#" + new THREE.Color(hex).lerp(new THREE.Color("#f6f3ec"), amount).getHexString();

function useScreenTexture(b: Booth) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 640; c.height = 360;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 640, 360);
    grad.addColorStop(0, "#12151d");
    grad.addColorStop(1, "#" + new THREE.Color(b.accent).multiplyScalar(0.55).getHexString());
    g.fillStyle = grad; g.fillRect(0, 0, 640, 360);
    g.fillStyle = b.accent; g.fillRect(44, 60, 56, 8);
    g.fillStyle = "#ffffff";
    g.font = "700 54px Inter, system-ui, sans-serif";
    const words = b.exhibitor.shortName.split(" ");
    let line = "", y = 138;
    for (const w of words) {
      if (g.measureText(line + w).width > 540 && line) { g.fillText(line.trim(), 44, y); y += 62; line = ""; }
      line += w + " ";
    }
    g.fillText(line.trim(), 44, y);
    g.fillStyle = "rgba(255,255,255,0.72)";
    g.font = "500 22px Inter, system-ui, sans-serif";
    b.exhibitor.categories.slice(0, 3).forEach((cat, i) => g.fillText(cat, 44, 268 + i * 30));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [b]);
}

function Plant({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.28, 0]} castShadow><cylinderGeometry args={[0.24, 0.18, 0.56, 14]} /><meshStandardMaterial color="#efeae0" roughness={0.9} /></mesh>
      {([[0, 0.95, 0, 0.42], [0.22, 0.78, 0.1, 0.3], [-0.2, 0.82, -0.08, 0.32], [0.05, 1.3, -0.05, 0.3]] as const).map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow><icosahedronGeometry args={[r, 1]} /><meshStandardMaterial color={i % 2 ? "#3f7d55" : "#2f6a48"} roughness={0.9} flatShading /></mesh>
      ))}
    </group>
  );
}

function Stool({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <mesh position={[0, 0.72, 0]} castShadow><cylinderGeometry args={[0.19, 0.19, 0.07, 18]} /><meshStandardMaterial color={INK} roughness={0.6} /></mesh>
      <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.025, 0.025, 0.7, 8]} /><meshStandardMaterial color="#8d9099" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.2, 0.2, 0.03, 18]} /><meshStandardMaterial color="#8d9099" metalness={0.6} roughness={0.35} /></mesh>
    </group>
  );
}

function Podium({ p, accent, shape }: { p: V3; accent: string; shape: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 0.5; });
  return (
    <group position={p}>
      <RoundedBox args={[0.55, 0.95, 0.55]} radius={0.04} position={[0, 0.475, 0]} castShadow><meshStandardMaterial color={WHITE} roughness={0.8} /></RoundedBox>
      <mesh ref={ref} position={[0, 1.22, 0]} castShadow>
        {shape === 0 ? <torusKnotGeometry args={[0.13, 0.045, 80, 12]} /> : shape === 1 ? <octahedronGeometry args={[0.2, 0]} /> : <torusGeometry args={[0.16, 0.06, 14, 36]} />}
        <meshStandardMaterial color={accent} roughness={0.35} metalness={0.2} />
      </mesh>
    </group>
  );
}

/** Edge glow + floating pin that show which stand you can talk to. */
function Highlight({ b, w, d }: { b: Booth; w: number; d: number }) {
  const active = useNav((s) => s.nearId === b.id || s.selectedId === b.id);
  const pin = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    // pins are for wayfinding from a distance; up close the fascia already names the stand
    if (pin.current) pin.current.visible = useNav.getState().phase !== "explore" || Math.hypot(live.player.x - b.rect.x, live.player.z - b.rect.z) > 10;
    if (pin.current) pin.current.position.y = (b.kind === "counter" ? 3.2 : 4.75) + Math.sin(clock.elapsedTime * 2 + b.rect.x) * 0.08;
  });
  const t = 0.07;
  return (
    <>
      {active && (
        <group position={[0, 0.115, 0]}>
          {([[0, d / 2 - t / 2, w, t], [0, -d / 2 + t / 2, w, t], [w / 2 - t / 2, 0, t, d], [-w / 2 + t / 2, 0, t, d]] as const).map(([x, z, sx, sz], i) => (
            <mesh key={i} position={[x, 0, z]}><boxGeometry args={[sx, 0.03, sz]} /><meshBasicMaterial color={BRAND} toneMapped={false} /></mesh>
          ))}
        </group>
      )}
      <group ref={pin} position={[0, 4.5, 0]}>
        <Billboard>
          <mesh scale={active ? 1.25 : 1}>
            <circleGeometry args={[0.34, 32]} />
            <meshBasicMaterial color={active ? BRAND : INK} toneMapped={false} />
          </mesh>
          <Text font={FONT_BOLD} position={[0, 0, 0.01]} fontSize={b.kind === "counter" ? 0.13 : 0.19} color="#ffffff" anchorX="center" anchorY="middle" scale={active ? 1.25 : 1}>
            {b.id.replace("H35-", "")}
          </Text>
        </Billboard>
      </group>
    </>
  );
}

const head = new THREE.Vector3();
const toHead = new THREE.Vector3();

/**
 * Generic JazzHQ guide with a name label, a welcome bubble and an interaction ring.
 * It is never a likeness of a real person: founders appear only from verified, permitted records.
 */
function Guide({ b, p }: { b: Booth; p: V3 }) {
  const near = useNav((s) => s.nearGuide === b.id);
  // counters sit side by side, so only the nearest one may speak
  const inRange = useNav((s) => s.nearGuide === b.id || (b.kind !== "counter" && s.nearId === b.id && !s.nearGuide && !s.nearRoamer));
  const open = useNav((s) => s.selectedId === b.id && s.person);
  const quiet = useNav((s) => s.phase !== "explore" || s.view !== "3d" || !!s.panel || !!s.guide);
  const [hidden, setHidden] = useState(false);
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const tick = useRef(0);
  const { world, rapier } = useRapier();
  const record = personFor(b.id);
  const member = useNav((s) => !!s.member);
  const title = profileTitle(record);
  const locked = !member && hasMemberDetails(record);

  useFrame(({ camera, clock }) => {
    if (ring.current) {
      const k = 1 + Math.sin(clock.elapsedTime * 3) * 0.05;
      ring.current.scale.set(k, k, 1);
    }
    if (!inRange || tick.current++ % 5 || !group.current) return;
    // hide the label when a wall stands between the camera and the guide
    group.current.getWorldPosition(head);
    head.y += 2.15;
    toHead.copy(head).sub(camera.position);
    const dist = toHead.length();
    toHead.divideScalar(dist);
    const hit = world.castRay(new rapier.Ray(camera.position, toHead), dist - 0.5, true, undefined, undefined, undefined, (live.body ?? undefined) as never);
    const blocked = !!hit;
    if (blocked !== hidden) setHidden(blocked);
  });

  const show = inRange && !quiet && !hidden;
  return (
    <group ref={group} position={p} onClick={(e) => { if (useNav.getState().phase !== "explore" || e.delta > 6) return; e.stopPropagation(); useNav.getState().openPerson(b.id); }}>
      <Character lanyard outfit={GUIDE_OUTFIT} clip={near && !open ? "Idle_Talking_Loop" : "Idle_Loop"} />
      {(inRange || open) && (
        <mesh ref={ring} position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.5, near || open ? 0.62 : 0.56, 56]} />
          <meshBasicMaterial color={BRAND} transparent opacity={near || open ? 0.95 : 0.45} toneMapped={false} depthWrite={false} />
        </mesh>
      )}
      {show && (
        <Html position={[0, 1.98, 0]} zIndexRange={[8, 0]} pointerEvents="none">
          <div className="guide-tag">
            {near && !open && <p className="guide-bubble">{GUIDE_WELCOME}</p>}
            {record ? (
              <span className="guide-name"><b>{record.name}</b><span>{record.designation}</span><small>Virtual profile</small></span>
            ) : (
              <span className="guide-label">JazzHQ guide<i /></span>
            )}
          </div>
        </Html>
      )}
      {show && near && !open && (
        <Html position={[0.5, 1.22, 0.2]} zIndexRange={[8, 0]}>
          <button className="guide-chip" onClick={() => useNav.getState().openPerson(b.id)}>
            {!locked ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
            ) : (
              <i aria-hidden><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg></i>
            )}
            {locked ? `Unlock ${title.toLowerCase()}` : title}
          </button>
        </Html>
      )}
    </group>
  );
}

function Stand({ b, w, d, staff }: { b: Booth; w: number; d: number; staff: boolean }) {
  const screen = useScreenTexture(b);
  const carpet = tint(b.accent, 0.8);
  const big = w > 7;
  const cx = -w / 2 + 1.5;
  return (
    <>
      <Box s={[w, 0.1, d]} p={[0, 0.05, 0]} c={carpet} r={0.95} shadow={false} />
      {/* back wall with an accent bay */}
      <Box s={[w, WALL_H, 0.16]} p={[0, WALL_H / 2 + 0.1, -d / 2 + 0.08]} c={WHITE} />
      <Box s={[w * 0.36, WALL_H, 0.04]} p={[-w / 2 + w * 0.18, WALL_H / 2 + 0.1, -d / 2 + 0.18]} c={b.accent} shadow={false} />
      <Text font={FONT_BOLD} position={[-w / 2 + w * 0.18, 2.55, -d / 2 + 0.21]} fontSize={Math.min(0.34, (w * 0.3) / Math.max(4, b.exhibitor.shortName.length * 0.55))} color="#ffffff" maxWidth={w * 0.3} textAlign="center" anchorX="center" anchorY="middle" lineHeight={1.05}>
        {b.exhibitor.shortName}
      </Text>
      <Text font={FONT} position={[-w / 2 + w * 0.18, 1.5, -d / 2 + 0.21]} fontSize={0.105} color="#ffffff" fillOpacity={0.8} maxWidth={w * 0.3} textAlign="center" anchorX="center" anchorY="middle" letterSpacing={0.08} lineHeight={1.5}>
        {b.exhibitor.categories.slice(0, 2).join("\n").toUpperCase()}
      </Text>
      {/* screen */}
      <group position={[w * 0.2, 1.95, -d / 2 + 0.2]}>
        <Box s={[2.56, 1.5, 0.07]} p={[0, 0, 0]} c="#15171c" r={0.4} shadow={false} />
        <mesh position={[0, 0, 0.04]}><planeGeometry args={[2.44, 1.38]} /><meshBasicMaterial map={screen} toneMapped={false} /></mesh>
      </group>
      {/* side fins: three treatments so neighbouring stands don't repeat */}
      {b.variant === 0 && (<>
        <Box s={[0.16, WALL_H, d * 0.5]} p={[w / 2 - 0.08, WALL_H / 2 + 0.1, -d / 4]} c={WHITE} />
        <Box s={[0.16, WALL_H, d * 0.5]} p={[-w / 2 + 0.08, WALL_H / 2 + 0.1, -d / 4]} c={WHITE} />
      </>)}
      {b.variant === 1 && (<>
        <Box s={[0.16, WALL_H, d * 0.62]} p={[w / 2 - 0.08, WALL_H / 2 + 0.1, -d * 0.19]} c={tint(b.accent, 0.15)} />
        <Box s={[0.16, 1.1, d * 0.5]} p={[-w / 2 + 0.08, 0.65, -d / 4]} c={WHITE} />
      </>)}
      {b.variant === 2 && (<>
        {Array.from({ length: Math.max(3, Math.floor((d * 0.55) / 0.45)) }, (_, i) => (
          <Box key={i} s={[0.3, WALL_H, 0.07]} p={[w / 2 - 0.15, WALL_H / 2 + 0.1, -d / 2 + 0.4 + i * 0.45]} c={tint(b.accent, 0.3)} />
        ))}
        <Box s={[0.16, WALL_H, d * 0.4]} p={[-w / 2 + 0.08, WALL_H / 2 + 0.1, -d * 0.3]} c={WHITE} />
      </>)}
      {/* portal frame + fascia */}
      <Box s={[0.14, WALL_H + 0.5, 0.14]} p={[w / 2 - 0.07, (WALL_H + 0.5) / 2 + 0.1, d / 2 - 0.07]} c={INK} r={0.5} />
      <Box s={[0.14, WALL_H + 0.5, 0.14]} p={[-w / 2 + 0.07, (WALL_H + 0.5) / 2 + 0.1, d / 2 - 0.07]} c={INK} r={0.5} />
      <Box s={[0.1, 0.1, d]} p={[w / 2 - 0.07, WALL_H + 0.55, 0]} c={INK} r={0.5} />
      <Box s={[0.1, 0.1, d]} p={[-w / 2 + 0.07, WALL_H + 0.55, 0]} c={INK} r={0.5} />
      <Box s={[w, 0.62, 0.2]} p={[0, WALL_H + 0.29, d / 2 - 0.1]} c={INK} r={0.6} />
      <Text font={FONT_BOLD} position={[0, WALL_H + 0.29, d / 2 + 0.012]} fontSize={Math.min(0.34, (w * 0.86) / Math.max(6, b.exhibitor.shortName.length * 0.6))} color="#ffffff" anchorX="center" anchorY="middle" letterSpacing={0.02}>
        {b.exhibitor.shortName}
      </Text>
      {/* pendant ring */}
      <mesh position={[0, WALL_H - 0.25, 0.2]} rotation-x={Math.PI / 2}><torusGeometry args={[Math.min(w, d) * 0.13, 0.03, 10, 64]} /><meshBasicMaterial color="#fff3d6" toneMapped={false} /></mesh>
      {/* reception counter */}
      <group position={[cx, 0.1, d / 2 - 1.25]}>
        <RoundedBox args={[1.8, 1.02, 0.62]} radius={0.06} position={[0, 0.51, 0]} castShadow receiveShadow><meshStandardMaterial color={WHITE} roughness={0.75} /></RoundedBox>
        <Box s={[1.5, 0.74, 0.02]} p={[0, 0.5, 0.315]} c={b.accent} shadow={false} />
        <Box s={[1.92, 0.05, 0.74]} p={[0, 1.045, 0]} c={INK} r={0.5} />
        <Box s={[0.36, 0.015, 0.25]} p={[0.45, 1.08, -0.05]} c="#b9bcc4" r={0.3} shadow={false} />
        <Box s={[0.36, 0.24, 0.012]} p={[0.45, 1.2, -0.17]} c="#2a2d35" r={0.3} shadow={false} rotation={[-0.2, 0, 0]} />
      </group>
      {staff && <Character lanyard outfit={WARDROBE[(b.variant + b.id.length + b.id.charCodeAt(b.id.length - 1)) % WARDROBE.length]} clip={b.variant === 1 ? "Idle_Talking_Loop" : "Idle_Loop"} timeOffset={b.rect.z} position={[cx - 0.1, 0.1, d / 2 - 2.0]} />}
      {GUIDE_BOOTHS.includes(b.id) && <Guide b={b} p={[guideLocal(b)[0], 0.1, guideLocal(b)[1]]} />}
      {/* warm light pool under the pendant */}
      <mesh position={[0, 0.104, 0.2]} rotation-x={-Math.PI / 2}><circleGeometry args={[Math.min(w, d) * 0.3, 40]} /><meshBasicMaterial color="#fff1cf" transparent opacity={0.28} depthWrite={false} /></mesh>
      {/* one extra piece per fit-out so neighbouring stands differ */}
      {b.variant === 0 && (
        <group position={[-w / 2 + 0.55, 0.1, 0.4]}>
          <Box s={[0.5, 1.5, 0.3]} p={[0, 0.75, 0]} c={INK} r={0.6} />
          {[0.5, 0.85, 1.2].map((y, i) => <Box key={y} s={[0.4, 0.26, 0.03]} p={[0, y, 0.16]} c={i === 1 ? b.accent : WHITE} shadow={false} />)}
        </group>
      )}
      {b.variant === 1 && (
        <group position={[w / 2 - 0.7, 0.1, d / 2 - 0.55]}>
          <Box s={[0.7, 2.5, 0.22]} p={[0, 1.25, 0]} c={WHITE} />
          <mesh position={[0, 1.4, 0.115]}><planeGeometry args={[0.56, 1.9]} /><meshBasicMaterial color={tint(b.accent, 0.25)} toneMapped={false} /></mesh>
          <Text font={FONT_BOLD} position={[0, 2.05, 0.12]} fontSize={0.085} maxWidth={0.5} textAlign="center" color="#ffffff" anchorX="center" anchorY="middle" lineHeight={1.1}>{b.exhibitor.shortName}</Text>
        </group>
      )}
      {b.variant === 2 && (
        <group position={[-w / 2 + 0.6, 0.1, 0.3]} rotation={[0, Math.PI / 2, 0]}>
          <RoundedBox args={[1.7, 0.42, 0.5]} radius={0.08} position={[0, 0.24, 0]} castShadow><meshStandardMaterial color={tint(b.accent, 0.1)} roughness={0.95} /></RoundedBox>
        </group>
      )}
      {/* product podiums */}
      <Podium p={[w * 0.2 - 0.9, 0.1, -d / 2 + 1.3]} accent={b.accent} shape={b.variant} />
      {big && <Podium p={[w * 0.2 + 0.9, 0.1, -d / 2 + 1.3]} accent={INK} shape={(b.variant + 1) % 3} />}
      {/* meeting point */}
      {d > 5 && (
        <group position={[w / 2 - 1.5, 0.1, d / 2 - 1.9]}>
          <mesh position={[0, 1.04, 0]} castShadow><cylinderGeometry args={[0.42, 0.42, 0.045, 28]} /><meshStandardMaterial color={WHITE} roughness={0.6} /></mesh>
          <mesh position={[0, 0.52, 0]}><cylinderGeometry args={[0.035, 0.035, 1.04, 8]} /><meshStandardMaterial color="#8d9099" metalness={0.6} roughness={0.35} /></mesh>
          <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.3, 0.3, 0.03, 20]} /><meshStandardMaterial color="#8d9099" metalness={0.6} roughness={0.35} /></mesh>
          <Stool p={[0.72, 0, 0.1]} />
          <Stool p={[-0.5, 0, 0.6]} />
        </group>
      )}
      <Plant p={[w / 2 - 0.65, 0.1, -d / 2 + 0.65]} />
      {big && <Plant p={[-w / 2 + 0.6, 0.1, -d / 2 + 0.75]} s={0.85} />}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[w / 2, 1.8, 0.12]} position={[0, 1.8, -d / 2 + 0.1]} />
        <CuboidCollider args={[0.12, 1.8, b.variant === 1 ? d * 0.31 : d * 0.25]} position={[w / 2 - 0.1, 1.8, b.variant === 1 ? -d * 0.19 : -d / 4]} />
        <CuboidCollider args={[0.12, 1.8, d * 0.25]} position={[-w / 2 + 0.1, 1.8, -d / 4]} />
        <CuboidCollider args={[0.98, 0.6, 0.38]} position={[cx, 0.7, d / 2 - 1.25]} />
        {staff && <CuboidCollider args={[0.3, 0.9, 0.28]} position={[cx - 0.1, 1, d / 2 - 2.0]} />}
        {GUIDE_BOOTHS.includes(b.id) && <CuboidCollider args={[0.26, 0.9, 0.24]} position={[guideLocal(b)[0], 1, guideLocal(b)[1]]} />}
        {d > 5 && <CuboidCollider args={[0.45, 0.6, 0.45]} position={[w / 2 - 1.5, 0.7, d / 2 - 1.9]} />}
        <CuboidCollider args={[0.1, 1.8, 0.1]} position={[w / 2 - 0.07, 1.8, d / 2 - 0.07]} />
        <CuboidCollider args={[0.1, 1.8, 0.1]} position={[-w / 2 + 0.07, 1.8, d / 2 - 0.07]} />
      </RigidBody>
    </>
  );
}

/** Co-exhibitor desk inside the shared stand B66. Here `w` runs along the aisle. */
function Counter({ b, w, d, staff }: { b: Booth; w: number; d: number; staff: boolean }) {
  return (
    <>
      <Box s={[w, 0.1, d]} p={[0, 0.05, 0]} c={tint(b.accent, 0.84)} r={0.95} shadow={false} />
      <Box s={[w - 0.2, 2.7, 0.08]} p={[0, 1.45, d / 2 - 2.6]} c={b.accent} />
      <Text font={FONT_BOLD} position={[0, 2.25, d / 2 - 2.55]} fontSize={0.17} maxWidth={w - 0.4} textAlign="center" color="#ffffff" anchorX="center" anchorY="middle" lineHeight={1.1}>{b.exhibitor.shortName}</Text>
      <Text font={FONT} position={[0, 1.55, d / 2 - 2.55]} fontSize={0.075} maxWidth={w - 0.45} textAlign="center" color="#ffffff" fillOpacity={0.8} anchorX="center" anchorY="middle" letterSpacing={0.06} lineHeight={1.5}>{b.exhibitor.categories.slice(0, 2).join("\n").toUpperCase()}</Text>
      <RoundedBox args={[w - 0.35, 1.0, 0.5]} radius={0.05} position={[0, 0.6, d / 2 - 0.75]} castShadow><meshStandardMaterial color={WHITE} roughness={0.75} /></RoundedBox>
      <Box s={[w - 0.25, 0.045, 0.6]} p={[0, 1.12, d / 2 - 0.75]} c={INK} r={0.5} />
      <Text font={FONT_BOLD} position={[0, 0.66, d / 2 - 0.49]} fontSize={0.1} maxWidth={w - 0.5} textAlign="center" color={INK} anchorX="center" anchorY="middle">{b.exhibitor.shortName}</Text>
      {GUIDE_BOOTHS.includes(b.id)
        ? <Guide b={b} p={[guideLocal(b)[0], 0.1, guideLocal(b)[1]]} />
        : staff && <Character lanyard outfit={WARDROBE[(b.id.charCodeAt(b.id.length - 1) + 3) % WARDROBE.length]} clip="Idle_Loop" timeOffset={b.rect.z} position={[0, 0.1, d / 2 - 1.5]} />}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[w / 2 - 0.15, 0.6, 0.3]} position={[0, 0.7, d / 2 - 0.75]} />
        {(staff || GUIDE_BOOTHS.includes(b.id)) && <CuboidCollider args={[0.3, 0.9, 0.28]} position={[0, 1, d / 2 - 1.5]} />}
        <CuboidCollider args={[w / 2 - 0.1, 1.4, 0.08]} position={[0, 1.5, d / 2 - 2.6]} />
      </RigidBody>
    </>
  );
}

const Sofa = ({ p, r = 0 }: { p: V3; r?: number }) => (
  <group position={p} rotation={[0, r, 0]}>
    <RoundedBox args={[2.1, 0.42, 0.85]} radius={0.1} position={[0, 0.27, 0]} castShadow><meshStandardMaterial color="#3D4A5C" roughness={0.95} /></RoundedBox>
    <RoundedBox args={[2.1, 0.55, 0.22]} radius={0.09} position={[0, 0.62, -0.33]} castShadow><meshStandardMaterial color="#344152" roughness={0.95} /></RoundedBox>
  </group>
);

/** Pavilion information lounge (B67). The carpet itself is drawn by the hall. */
function Lounge({ b }: { b: Booth }) {
  const lx = LOUNGE.x - b.rect.x;
  const lz = LOUNGE.z - b.rect.z; // lounge centre in booth-local space (booth faces +Z = south)
  const deskZ = lz + LOUNGE.d / 2 - 7.2;
  return (
    <>
      <group position={[lx, 0.06, deskZ]}>
        <RoundedBox args={[3.4, 1.04, 0.8]} radius={0.08} position={[0, 0.52, 0]} castShadow><meshStandardMaterial color={WHITE} roughness={0.7} /></RoundedBox>
        <Box s={[3.5, 0.05, 0.92]} p={[0, 1.065, 0]} c={INK} r={0.5} />
        <Text font={FONT_BOLD} position={[0, 0.58, 0.41]} fontSize={0.2} color={INK} anchorX="center" anchorY="middle" letterSpacing={0.04}>Information</Text>
        {GUIDE_BOOTHS.includes(b.id) ? <Guide b={b} p={[-0.6, 0, -0.8]} /> : <Character lanyard outfit={WARDROBE[1]} clip="Idle_Talking_Loop" position={[-0.6, 0, -0.8]} />}
        <Character lanyard outfit={WARDROBE[4]} clip="Idle_Loop" timeOffset={1.3} position={[0.8, 0, -0.8]} />
      </group>
      {/* info totem */}
      <group position={[lx - 3.6, 0.06, deskZ + 0.4]}>
        <Box s={[0.9, 3.2, 0.22]} p={[0, 1.6, 0]} c={INK} r={0.6} />
        <Text font={FONT_BOLD} position={[0, 2.5, 0.12]} fontSize={0.62} color="#ffffff">i</Text>
        <Text font={FONT_BOLD} position={[0, 1.6, 0.12]} fontSize={0.2} color="#ffffff">{b.exhibitor.shortName}</Text>
        <Text font={FONT} position={[0, 1.22, 0.12]} fontSize={0.085} color="#b9bfcc" letterSpacing={0.12} maxWidth={0.8} textAlign="center" lineHeight={1.4}>{"GERMAN PAVILION\nINFORMATION"}</Text>
      </group>
      <Sofa p={[lx - 2.6, 0.06, lz - 4.5]} r={Math.PI / 2} />
      <Sofa p={[lx + 0.6, 0.06, lz - 6.6]} />
      <Sofa p={[lx + 0.6, 0.06, lz - 2.4]} r={Math.PI} />
      <mesh position={[lx + 0.4, 0.4, lz - 4.5]} castShadow><cylinderGeometry args={[0.7, 0.7, 0.06, 32]} /><meshStandardMaterial color={WHITE} roughness={0.6} /></mesh>
      <mesh position={[lx + 0.4, 0.2, lz - 4.5]}><cylinderGeometry args={[0.08, 0.3, 0.36, 16]} /><meshStandardMaterial color={INK} roughness={0.6} /></mesh>
      <Character outfit={WARDROBE[5]} clip="Sitting_Talking_Loop" position={[lx + 0.2, 0.06, lz - 6.45]} />
      <Character outfit={WARDROBE[0]} clip="Sitting_Idle_Loop" timeOffset={2} position={[lx + 1.0, 0.06, lz - 2.55]} rotation={[0, Math.PI, 0]} />
      <Plant p={[lx - 3.9, 0.06, lz - 7.6]} s={1.3} />
      <Plant p={[lx + 4.6, 0.06, lz - 8.6]} s={1.2} />
      <Plant p={[lx + 3.4, 0.06, lz + 0.6]} s={1.1} />
      <mesh position={[lx, 3.6, lz - 4.5]} rotation-x={Math.PI / 2}><torusGeometry args={[2.2, 0.04, 10, 80]} /><meshBasicMaterial color="#fff3d6" toneMapped={false} /></mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[1.75, 0.6, 0.46]} position={[lx, 0.7, deskZ]} />
        <CuboidCollider args={[1.1, 0.9, 0.3]} position={[lx + 0.1, 1, deskZ - 0.8]} />
        <CuboidCollider args={[0.45, 1.6, 0.14]} position={[lx - 3.6, 1.6, deskZ + 0.4]} />
        <CuboidCollider args={[0.45, 0.4, 1.05]} position={[lx - 2.6, 0.45, lz - 4.5]} />
        <CuboidCollider args={[1.05, 0.4, 0.45]} position={[lx + 0.6, 0.45, lz - 6.6]} />
        <CuboidCollider args={[1.05, 0.4, 0.45]} position={[lx + 0.6, 0.45, lz - 2.4]} />
        <CuboidCollider args={[0.7, 0.25, 0.7]} position={[lx + 0.4, 0.3, lz - 4.5]} />
      </RigidBody>
    </>
  );
}

const BoothView = memo(function BoothView({ b, staff }: { b: Booth; staff: boolean }) {
  const { w, d } = localSize(b);
  const [hover, setHover] = useState(false);
  const select = useNav((s) => s.select);
  return (
    <group
      position={[b.rect.x, 0, b.rect.z]}
      rotation={[0, sideAngle[b.open], 0]}
      onClick={(e) => { if (useNav.getState().phase !== "explore" || e.delta > 6) return; e.stopPropagation(); select(b.id); }}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = ""; }}
    >
      {b.kind === "stand" && <Stand b={b} w={w} d={d} staff={staff} />}
      {b.kind === "counter" && <Counter b={b} w={w} d={d} staff={staff} />}
      {b.kind === "lounge" && <Lounge b={b} />}
      <Highlight b={b} w={b.kind === "lounge" ? 0 : w} d={b.kind === "lounge" ? 0 : d} />
      {b.kind === "stand" && (
        <Text font={FONT_BOLD} position={[0, 0.012, d / 2 + 0.75]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.42} color="#9c9485" letterSpacing={0.06} anchorX="center" anchorY="middle">{b.id.replace("H35-", "")}</Text>
      )}
      {hover && b.kind !== "lounge" && (
        <mesh position={[0, 0.112, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[w, d]} /><meshBasicMaterial color={BRAND} transparent opacity={0.1} depthWrite={false} /></mesh>
      )}
    </group>
  );
});

export function Booths({ lite }: { lite: boolean }) {
  return (
    <group>
      {/* shared back wall for the co-exhibitor stand */}
      <mesh position={[5.18, 1.8, 26.7]} castShadow><boxGeometry args={[0.16, 3.4, 8.3]} /><meshStandardMaterial color={WHITE} roughness={0.85} /></mesh>
      {booths.map((b, i) => (
        <BoothView key={b.id} b={b} staff={b.kind === "counter" ? i % 2 === 0 && !lite : !lite || i % 2 === 0} />
      ))}
    </group>
  );
}
