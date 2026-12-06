"use client";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Suspense } from "react";
import { AVATARS, Character, GUIDE_OUTFIT, WARDROBE, type Clip } from "./Character";

const CLIPS: Clip[] = ["Idle_Loop", "Idle_Loop", "Idle_Talking_Loop", "Idle_Loop", "Walk_Formal_Loop", "Idle_Loop", "Idle_Talking_Loop", "Walk_Loop", "Idle_Loop"];
export default function Lab() {
  return (
    <Canvas shadows camera={{ position: [0, 1.25, 6.2], fov: 30 }}>
      <hemisphereLight args={["#ffffff", "#b9b2a4", 1.2]} />
      <directionalLight position={[4, 8, 5]} intensity={2.2} castShadow />
      <Suspense fallback={null}>
        {[GUIDE_OUTFIT, ...AVATARS.map((a) => a.outfit), ...WARDROBE.slice(1, 5)].map((o, i) => (
          <Character key={i} outfit={o} lanyard={i % 2 === 0} clip={CLIPS[i]} position={[(i - 4) * 0.95, 0, 0]} />
        ))}
      </Suspense>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial color="#e9e5dc" /></mesh>
      <OrbitControls target={[0, 1, 0]} />
    </Canvas>
  );
}
