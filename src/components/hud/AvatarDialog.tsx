"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera, View } from "@react-three/drei";
import { Check, CircleDashed, UserRound } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AVATARS, Character, type Outfit } from "@/components/world/Character";
import { useNav } from "@/lib/store";

/** Small CSS portrait used wherever a visitor avatar is shown outside the 3D world. */
export function AvatarDot({ index, size = 28 }: { index: number; size?: number }) {
  const o = AVATARS[index].outfit;
  return (
    <span aria-hidden className="relative inline-block shrink-0 overflow-hidden rounded-full bg-[#e9e4f7]" style={{ width: size, height: size }}>
      <span className="absolute left-1/2 top-[18%] size-[42%] -translate-x-1/2 rounded-full" style={{ background: "#c99673", boxShadow: `0 -${size * 0.07}px 0 ${size * 0.03}px ${o.hairColor}` }} />
      <span className="absolute bottom-[-22%] left-1/2 h-[56%] w-[78%] -translate-x-1/2 rounded-[45%]" style={{ background: o.top }} />
    </span>
  );
}

function Figure({ outfit, zoom }: { outfit: Outfit; zoom: "full" | "thumb" }) {
  return (
    <>
      <PerspectiveCamera makeDefault fov={zoom === "full" ? 24 : 22} position={zoom === "full" ? [0, 0.98, 6.4] : [0, 0.98, 5.4]} />
      <hemisphereLight args={["#ffffff", "#cfc6b6", 1.5]} />
      <directionalLight position={[2.5, 4, 4]} intensity={2.1} color="#fff6e8" />
      <directionalLight position={[-3, 2, -2]} intensity={0.7} color="#dfe6ff" />
      <Suspense fallback={null}>
        <Character outfit={outfit} clip="Idle_Loop" rotation={[0, zoom === "full" ? -0.28 : 0, 0]} />
      </Suspense>
      {zoom === "full" && (
        <mesh position={[0, -0.09, 0]}>
          <cylinderGeometry args={[0.78, 0.82, 0.18, 48]} />
          <meshStandardMaterial color="#d9d2c4" roughness={0.9} />
        </mesh>
      )}
    </>
  );
}

function Picker() {
  const member = useNav((s) => s.member);
  const [pick, setPick] = useState(() => useNav.getState().avatar);
  const [name, setName] = useState(() => useNav.getState().member?.name ?? "");
  const box = useRef<HTMLDivElement>(null);
  const close = () => useNav.getState().set({ panel: null });

  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    const s = useNav.getState();
    if (s.member) return s.set({ avatar: pick, member: { ...s.member, name: name.trim() || s.member.name }, panel: null });
    // Personalisation is a member feature: keep the choice and resume once the visitor has joined.
    s.set({ pending: { avatar: pick, name: name.trim() } });
    s.requestJoin("avatar");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[94dvh] gap-0 overflow-y-auto rounded-3xl border-[var(--line)] bg-[var(--paper)] p-0 sm:max-w-[900px]">
        <div ref={box} className="relative grid md:grid-cols-[1.45fr_1fr]">
          <form onSubmit={save} className="p-6 md:p-10">
            <p className="eyebrow">Your event. Your experience.</p>
            <DialogTitle className="mt-2 text-[34px] font-semibold leading-[1.02] tracking-[-0.03em] text-[var(--ink)] md:text-[44px]">Make it yours.</DialogTitle>
            <DialogDescription className="mt-2 text-[15.5px] text-[var(--ink-2)]">Choose your avatar and personalise your visit.</DialogDescription>

            <div role="radiogroup" aria-label="Avatar" className="mt-6 grid grid-cols-4 gap-2 md:gap-3">
              {AVATARS.map((a, i) => (
                <button
                  type="button"
                  key={a.name}
                  role="radio"
                  aria-checked={pick === i}
                  aria-label={a.name}
                  onClick={() => setPick(i)}
                  className={`relative aspect-[5/7] rounded-xl border-2 bg-[#f1ede4] transition-colors ${pick === i ? "border-[var(--brand)] bg-[#eeecfb]" : "border-transparent hover:border-[#d6d0c3]"}`}
                >
                  <View className="absolute inset-0"><Figure outfit={a.outfit} zoom="thumb" /></View>
                  {pick === i && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-[var(--brand)] text-white"><Check size={13} strokeWidth={3} /></span>}
                </button>
              ))}
            </div>

            <label className="relative mt-4 block">
              <span className="sr-only">Display name</span>
              <UserRound size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-3)]" />
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Your display name" autoComplete="off" className="h-12 w-full rounded-xl border border-[var(--input)] bg-white pl-10 pr-3.5 text-[15px] outline-none placeholder:text-[var(--ink-3)] focus:border-[var(--brand)]" />
            </label>

            <button className="btn btn-primary mt-3 w-full !h-12 text-[15px]">{member ? "Save avatar" : "Join JazzHQ to save"}</button>
            <button type="button" className="btn btn-quiet mt-2.5 w-full !h-12 text-[15px]" onClick={close}>{member ? "Cancel" : "Continue as guest"}</button>
            <p className="mt-3.5 flex items-start gap-1.5 text-[12.5px] leading-snug text-[var(--ink-2)]">
              <CircleDashed size={14} className="mt-px shrink-0" />
              {member ? "Demo member session. Your avatar is kept in this tab only." : "Preview freely. Personalising your avatar is for JazzHQ members. Demo sign-in, nothing is sent."}
            </p>
          </form>

          <div className="relative border-l border-[var(--line)] bg-[var(--sand)] max-md:hidden">
            <View className="absolute inset-0"><Figure outfit={AVATARS[pick].outfit} zoom="full" /></View>
            <p className="eyebrow absolute inset-x-0 bottom-5 text-center !text-[10px]">{AVATARS[pick].name}</p>
          </div>

          {/* one WebGL canvas draws every figure above through drei's View */}
          <Canvas className="!pointer-events-none !absolute inset-0" eventSource={box as React.RefObject<HTMLElement>} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
            <View.Port />
          </Canvas>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AvatarDialog() {
  const open = useNav((s) => s.panel === "avatar");
  return open ? <Picker /> : null;
}
