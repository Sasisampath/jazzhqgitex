"use client";

import * as THREE from "three";
import { Suspense, useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, KeyboardControls, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { useNav } from "@/lib/store";
import { Hall } from "./Hall";
import { Booths } from "./Booths";
import { Player } from "./Player";
import { Visitors } from "./Visitors";
import { Roamers } from "./Roamers";
import { CameraRig } from "./CameraRig";
import { preloadCharacters } from "./Character";

const KEYS = [
  { name: "forward", keys: ["ArrowUp", "KeyW"] },
  { name: "backward", keys: ["ArrowDown", "KeyS"] },
  { name: "leftward", keys: ["ArrowLeft", "KeyA"] },
  { name: "rightward", keys: ["ArrowRight", "KeyD"] },
  { name: "jump", keys: ["Space"] },
  { name: "run", keys: ["Shift"] },
];

preloadCharacters();

function Ready() {
  useEffect(() => {
    const id = setTimeout(() => useNav.getState().set({ ready: true }), 350);
    return () => clearTimeout(id);
  }, []);
  return null;
}

export default function Experience() {
  const view = useNav((s) => s.view);
  const lite = useMemo(() => typeof window !== "undefined" && (window.innerWidth < 700 || window.matchMedia("(pointer: coarse)").matches), []);
  return (
    <Canvas
      shadows
      dpr={[1, lite ? 1.5 : 1.75]}
      frameloop={view === "2d" ? "never" : "always"}
      camera={{ fov: 30, near: 0.2, far: 260, position: [30, 16, 40] }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.92 }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#ebe7df"]} />
      <fog attach="fog" args={["#ebe7df", 70, 190]} />
      <hemisphereLight args={["#fdfbf6", "#cfc4b0", 0.85]} />
      <directionalLight position={[26, 18, -22]} intensity={0.55} color="#e8eefc" />
      <directionalLight
        position={[-20, 34, 24]}
        intensity={1.9}
        color="#fff4e3"
        castShadow
        shadow-mapSize={lite ? [2048, 2048] : [4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
        shadow-radius={5}
        shadow-blurSamples={12}
      >
        <orthographicCamera attach="shadow-camera" args={[-48, 48, 50, -50, 1, 120]} />
      </directionalLight>
      <Environment resolution={128} frames={1} environmentIntensity={0.3}>
        <color attach="background" args={["#d9d4c9"]} />
        <Lightformer form="rect" intensity={3} position={[0, 12, 0]} rotation-x={Math.PI / 2} scale={[60, 60, 1]} color="#fffaf0" />
        <Lightformer form="rect" intensity={1.2} position={[-30, 4, 0]} rotation-y={Math.PI / 2} scale={[60, 8, 1]} color="#e9eef5" />
        <Lightformer form="rect" intensity={1.2} position={[30, 4, 0]} rotation-y={-Math.PI / 2} scale={[60, 8, 1]} color="#f7efe2" />
      </Environment>
      <Suspense fallback={null}>
        <Physics timeStep="vary">
          <Hall />
          <Booths lite={lite} />
          <KeyboardControls map={KEYS}>
            <Player />
          </KeyboardControls>
          <CameraRig />
          <Roamers lite={lite} />
        </Physics>
        <Visitors count={lite ? 7 : 18} />
        <Ready />
      </Suspense>
    </Canvas>
  );
}
