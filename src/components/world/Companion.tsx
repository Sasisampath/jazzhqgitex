"use client";

import * as THREE from "three";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { exhibitorById } from "@/data/event";
import { FOLLOW, greetingSpot, newFollower, stepFollower } from "@/lib/follow";
import { SPAWN } from "@/lib/layout";
import { locate, standNear, type P } from "@/lib/nav";
import { live, useNav } from "@/lib/store";
import { Character, GUIDE_OUTFIT, type CharacterHandle, type Clip } from "./Character";

const BRAND = "#5E5FF1";
export const WELCOME = "Hi! I'm your JazzHQ guide. Let's explore the exhibition together.";
const TIP = "Walk up to any stand and I'll tell you who is exhibiting there.";

/** What the guide says beside a stand. Only the public directory entry is used: name, booth and listed category. */
export function boothIntro(id: string): string | null {
  const e = exhibitorById(id);
  if (!e) return null;
  const listed = e.categories[0] ? ` It is listed under ${e.categories[0]}.` : "";
  return `This is ${e.shortName}, booth ${e.booth.replace("H35-", "")}.${listed} Ask me about them.`;
}

/**
 * The one JazzHQ companion. It is an independent guide in a generic business outfit, not a likeness
 * of anyone and not a representative of any exhibitor. It has no physics body: it walks the same
 * aisle graph as the visitor (lib/follow.ts), so it cannot enter a stand or cross a wall.
 */
export function Companion() {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const model = useRef<CharacterHandle>(null);
  const st = useRef({
    f: newFollower(greetingSpot([SPAWN[0], SPAWN[2]])),
    off: [0, FOLLOW.side] as P,
    yaw: Math.PI,
    warp: live.warp,
    hold: true,
    welcomed: false,
    until: 0,
    kind: "" as "" | "welcome" | "booth" | "tip",
    introFor: null as string | null,
    awaySince: 0,
    tick: 0,
    tip: false,
    clip: "Idle_Loop" as Clip,
  });
  const say = useNav((s) => s.say);
  const setSay = (text: string | null) => useNav.getState().set({ say: text });
  const visible = useNav((s) => s.phase !== "landing");
  // the bubble steps aside for dialogs, the guide conversation and the 2D map
  const quiet = useNav((s) => s.phase !== "explore" || s.view !== "3d" || !!s.panel || !!s.guide);

  const speak = (kind: "welcome" | "booth" | "tip", text: string, now: number, seconds = 9) => {
    st.current.kind = kind;
    st.current.until = now + seconds;
    setSay(text);
  };
  const hush = () => { if (st.current.kind) { st.current.kind = ""; setSay(null); } };

  useFrame(({ clock }, delta) => {
    const s = st.current;
    const nav = useNav.getState();
    const now = clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    const you: P = [live.player.x, live.player.z];
    const here = locate(you[0], you[1]).p;

    if (nav.phase === "explore") {
      if (live.warp !== s.warp) {
        // the visitor was put back after signing in: the guide is put back beside them
        s.warp = live.warp;
        s.f.p = standNear(here, FOLLOW.near);
        s.f.going = false;
        s.hold = false;
      }
      // the guide waits at the doors until the visitor takes a first step
      if (s.hold && Math.hypot(you[0] - SPAWN[0], you[1] - SPAWN[2]) > 0.6) s.hold = false;
      if (!s.hold) stepFollower(s.f, here, dt, undefined, live.pace);
    }
    const f = s.f;

    // drawn one step to the right of the centre line, so the visitor and the camera have the aisle
    const want: P = f.going ? [-f.dir[1] * FOLLOW.side, f.dir[0] * FOLLOW.side] : s.off;
    const k = Math.min(1, dt * 3.5);
    s.off = [s.off[0] + (want[0] - s.off[0]) * k, s.off[1] + (want[1] - s.off[1]) * k];
    const x = f.p[0] + s.off[0], z = f.p[1] + s.off[1];
    live.companion.x = x;
    live.companion.z = z;

    // faces the way it walks, and the visitor when it stands
    const face = f.going ? Math.atan2(f.dir[0], f.dir[1]) : Math.atan2(you[0] - x, you[1] - z);
    let d = face - s.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    s.yaw += d * Math.min(1, dt * (f.going ? 9 : 5));
    if (group.current) {
      group.current.position.set(x, 0.1, z);
      group.current.rotation.y = s.yaw;
    }
    if (ring.current) {
      const p = 1 + Math.sin(now * 2.4) * 0.04;
      ring.current.scale.set(p, p, 1);
    }
    const clip: Clip = f.going ? ((s.clip === "Jog_Fwd_Loop" ? f.v > 3.0 : f.v > 3.6) ? "Jog_Fwd_Loop" : "Walk_Loop") : s.kind ? "Idle_Talking_Loop" : "Idle_Loop";
    if (clip !== s.clip && model.current) { s.clip = clip; model.current.play(clip, 0.25); }

    if (s.tip) { s.tip = false; speak("tip", TIP, now, 6); }
    if (s.tick++ % 8 || nav.phase !== "explore") return;
    // ── what the guide says ──
    if (!s.welcomed) { s.welcomed = true; speak("welcome", WELCOME, now, 10); return; }
    if (s.kind && now > s.until) hush();
    const near = nav.nearId;
    const standing = !live.moving && !live.route && !f.going;
    if (near) s.awaySince = now;
    else if (s.introFor && now - s.awaySince > 40) s.introFor = null;
    if (s.kind === "booth" && (near !== s.introFor || live.moving)) hush();
    if (s.kind === "welcome" && near && standing) hush(); // at a stand, the introduction takes over
    if (s.kind === "tip" && live.moving) hush();
    // one introduction per visit to a stand: standing there longer does not repeat it
    if (near && standing && near !== s.introFor) {
      const text = boothIntro(near);
      if (text) { s.introFor = near; speak("booth", text, now); }
    }
  });

  const onTap = () => {
    const nav = useNav.getState();
    if (nav.phase !== "explore") return;
    if (nav.nearId) nav.ask(nav.nearId);
    else st.current.tip = true;
  };

  if (!visible) return null;
  return (
    <group ref={group} onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); onTap(); }}>
      <Character ref={model} lanyard outfit={GUIDE_OUTFIT} />
      <mesh ref={ring} position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.44, 0.5, 48]} />
        <meshBasicMaterial color={BRAND} transparent opacity={0.55} toneMapped={false} depthWrite={false} />
      </mesh>
      {!quiet && (
        <Html position={[0, 1.98, 0]} zIndexRange={[8, 0]} pointerEvents="none">
          <div className="guide-tag">
            {/* on a phone the guide is often at the edge of the screen, so the HUD shows the words instead */}
            {say && <p className="guide-bubble max-md:hidden" role="status">{say}</p>}
            <span className="guide-label">JazzHQ Guide<i /></span>
          </div>
        </Html>
      )}
    </group>
  );
}
