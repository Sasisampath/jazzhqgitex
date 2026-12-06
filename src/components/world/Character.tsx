"use client";

import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

/**
 * Quaternius Universal Base Characters (CC0) driven by the Universal Animation Library (CC0).
 * The free base meshes are unclothed, so clothing is painted on in the shader from skin weights:
 * every vertex knows how much it belongs to torso/arm, hip/leg and foot bones.
 */

export type HairName = "simpleparted" | "long" | "buns" | "buzzed";
export type Outfit = {
  body: "m" | "f";
  top: string;
  bottom: string;
  shoes: string;
  sleeves: "long" | "short";
  hair: HairName | null;
  hairColor: string;
  beard?: boolean;
  skinTint?: string;
};

export type Clip =
  | "Idle_Loop" | "Walk_Loop" | "Jog_Fwd_Loop" | "Sprint_Loop" | "Idle_Talking_Loop" | "Walk_Formal_Loop"
  | "Jump_Start" | "Jump_Loop" | "Jump_Land" | "Interact" | "Sitting_Idle_Loop" | "Sitting_Talking_Loop";

export type CharacterHandle = { play: (clip: Clip, fade?: number) => void; current: () => Clip };

const MODEL = { m: "/models/character-m.glb", f: "/models/character-f.glb" };
const HAIR = (h: string) => `/models/hair-${h}.glb`;
const ANIMS = "/models/animations.glb";

// ── clips ────────────────────────────────────────────────────────────────────
const clipCache = new WeakMap<object, Record<string, THREE.AnimationClip>>();
function prepareClips(animations: THREE.AnimationClip[]) {
  const hit = clipCache.get(animations);
  if (hit) return hit;
  const out: Record<string, THREE.AnimationClip> = {};
  for (const src of animations) {
    // Keep each character's own proportions: rotations only, plus hip travel.
    const tracks = src.tracks.filter((t) => t.name.endsWith(".quaternion") || t.name === "pelvis.position").map((t) => t.clone());
    out[src.name] = new THREE.AnimationClip(src.name, src.duration, tracks);
  }
  clipCache.set(animations, out);
  return out;
}
function useClips() {
  const { animations } = useGLTF(ANIMS);
  return useMemo(() => prepareClips(animations), [animations]);
}

// ── garment geometry / material ──────────────────────────────────────────────
const TOP_LONG = /^(spine_0[123]|clavicle|upperarm|lowerarm)/;
const TOP_SHORT = /^(spine_0[123]|clavicle|upperarm)/;
const BOTTOM = /^(pelvis|thigh|calf)/;
const SHOES = /^(foot|ball)/;
const geoCache = new Map<string, THREE.BufferGeometry>();

function garmentGeometry(mesh: THREE.SkinnedMesh, key: string, sleeves: "long" | "short") {
  const hit = geoCache.get(key);
  if (hit) return hit;
  const geo = mesh.geometry.clone();
  const bones = mesh.skeleton.bones.map((b) => b.name);
  const top = sleeves === "long" ? TOP_LONG : TOP_SHORT;
  const kind = bones.map((n) => (top.test(n) ? 0 : BOTTOM.test(n) ? 1 : SHOES.test(n) ? 2 : -1));
  const si = geo.getAttribute("skinIndex");
  const sw = geo.getAttribute("skinWeight");
  const out = new Float32Array(si.count * 3);
  for (let i = 0; i < si.count; i++)
    for (let k = 0; k < 4; k++) {
      const g = kind[si.getComponent(i, k)];
      if (g >= 0) out[i * 3 + g] += sw.getComponent(i, k);
    }
  geo.setAttribute("garment", new THREE.BufferAttribute(out, 3));
  geoCache.set(key, geo);
  return geo;
}

function garmentMaterial(map: THREE.Texture | null, o: Outfit) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0 });
  const uniforms = {
    uTop: { value: new THREE.Color(o.top) },
    uBottom: { value: new THREE.Color(o.bottom) },
    uShoes: { value: new THREE.Color(o.shoes) },
    uSkin: { value: new THREE.Color(o.skinTint ?? "#ffffff") },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 garment;\nvarying vec3 vGarment;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGarment = garment;\ntransformed += objectNormal * 0.007 * smoothstep(0.4, 0.6, max(max(garment.x, garment.y), garment.z));",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGarment;\nuniform vec3 uTop;\nuniform vec3 uBottom;\nuniform vec3 uShoes;\nuniform vec3 uSkin;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        diffuseColor.rgb *= uSkin;
        float gTop = smoothstep(0.47, 0.53, vGarment.x);
        float gBottom = smoothstep(0.47, 0.53, vGarment.y);
        float gShoes = smoothstep(0.47, 0.53, vGarment.z);
        // a darker hem where two garments meet reads as a waistband / cuff
        float hem = (1.0 - smoothstep(0.0, 0.07, abs(vGarment.y - 0.5))) * 0.22;
        diffuseColor.rgb = mix(diffuseColor.rgb, uTop, gTop);
        diffuseColor.rgb = mix(diffuseColor.rgb, uBottom * (1.0 - hem), gBottom);
        diffuseColor.rgb = mix(diffuseColor.rgb, uShoes, gShoes);`,
      );
  };
  mat.customProgramCacheKey = () => "jhq-garment";
  return mat;
}

// ── component ────────────────────────────────────────────────────────────────
type Props = { outfit: Outfit; clip?: Clip; timeOffset?: number; paused?: boolean } & Omit<React.ComponentProps<"group">, "ref">;

export const Character = forwardRef<CharacterHandle, Props>(function Character({ outfit, clip = "Idle_Loop", timeOffset = 0, paused, ...rest }, ref) {
  const base = useGLTF(MODEL[outfit.body]);
  const hairGltf = useGLTF(HAIR(outfit.hair ?? "buzzed"));
  const beardGltf = useGLTF(HAIR("beard"));
  const clips = useClips();

  const { scene, mixer } = useMemo(() => {
    const scene = cloneSkinned(base.scene) as THREE.Group;
    scene.updateWorldMatrix(true, true);
    let head: THREE.Object3D | null = null;
    scene.traverse((o) => {
      if (o.name === "Head") head = o;
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.castShadow = true;
      m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      if (/Superhero/i.test(src.name)) {
        m.geometry = garmentGeometry(m, `${outfit.body}:${outfit.sleeves}`, outfit.sleeves);
        m.material = garmentMaterial(src.map, outfit);
      } else if (/Hair/i.test(src.name)) {
        m.material = new THREE.MeshStandardMaterial({ map: src.map, color: outfit.hairColor, roughness: 0.9, alphaTest: 0.4, transparent: false });
      }
    });
    const attach = (g: { scene: THREE.Group }) => {
      if (!head) return;
      g.scene.updateWorldMatrix(true, true);
      const inv = (head as THREE.Object3D).matrixWorld.clone().invert();
      g.scene.traverse((o) => {
        const hm = o as THREE.Mesh;
        if (!hm.isMesh) return;
        const srcMat = hm.material as THREE.MeshStandardMaterial;
        const mesh = new THREE.Mesh(hm.geometry, new THREE.MeshStandardMaterial({ map: srcMat.map, color: outfit.hairColor, roughness: 0.92, alphaTest: 0.35, side: THREE.DoubleSide }));
        mesh.castShadow = true;
        mesh.applyMatrix4(inv.clone().multiply(hm.matrixWorld));
        (head as THREE.Object3D).add(mesh);
      });
    };
    if (outfit.hair) attach(hairGltf);
    if (outfit.beard) attach(beardGltf);
    return { scene, mixer: new THREE.AnimationMixer(scene) };
  }, [base, hairGltf, beardGltf, outfit]);

  const state = useRef<{ name: Clip | null; action: THREE.AnimationAction | null }>({ name: null, action: null });

  const play = (name: Clip, fade = 0.25) => {
    if (state.current.name === name) return;
    const src = clips[name];
    if (!src) return;
    const next = mixer.clipAction(src);
    const once = name === "Jump_Start" || name === "Jump_Land" || name === "Interact";
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.fadeIn(fade).play();
    state.current.action?.fadeOut(fade);
    state.current = { name, action: next };
  };

  useImperativeHandle(ref, () => ({ play, current: () => state.current.name ?? "Idle_Loop" }));

  useEffect(() => {
    state.current = { name: null, action: null };
    play(clip, 0);
    if (timeOffset) mixer.setTime(timeOffset);
    return () => {
      mixer.stopAllAction();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixer, clip]);

  useFrame((_, dt) => {
    if (!paused) mixer.update(Math.min(dt, 0.05));
  });

  return (
    <group {...rest}>
      <primitive object={scene} />
    </group>
  );
});

export const preloadCharacters = () => {
  [MODEL.m, MODEL.f, ANIMS, ...["simpleparted", "long", "buns", "buzzed", "beard"].map(HAIR)].forEach((u) => useGLTF.preload(u));
};

// A small cast for visitors and booth staff.
export const WARDROBE: Outfit[] = [
  { body: "m", top: "#f2efe8", bottom: "#27324a", shoes: "#2a2622", sleeves: "long", hair: "simpleparted", hairColor: "#3a2a1e" },
  { body: "f", top: "#27408B", bottom: "#23262e", shoes: "#4a4f5a", sleeves: "long", hair: "long", hairColor: "#2a1c14" },
  { body: "m", top: "#1F7A5A", bottom: "#d8cfbd", shoes: "#3a2d22", sleeves: "short", hair: "buzzed", hairColor: "#1c1612", beard: true },
  { body: "f", top: "#f2efe8", bottom: "#8A3B5E", shoes: "#2a2622", sleeves: "short", hair: "buns", hairColor: "#5a3a22" },
  { body: "m", top: "#3D4A5C", bottom: "#1d2330", shoes: "#111111", sleeves: "long", hair: "simpleparted", hairColor: "#8a8478", beard: true },
  { body: "f", top: "#D4573B", bottom: "#2f3545", shoes: "#3b3f48", sleeves: "long", hair: "long", hairColor: "#6b4226" },
  { body: "m", top: "#D9A21B", bottom: "#2b3140", shoes: "#3b3f48", sleeves: "short", hair: "simpleparted", hairColor: "#1c1612" },
  { body: "f", top: "#0F6E7C", bottom: "#e6dfd0", shoes: "#3a2d22", sleeves: "long", hair: "buns", hairColor: "#1c1612" },
];
export const PLAYER_OUTFIT: Outfit = { body: "f", top: "#5E5FF1", bottom: "#1f2430", shoes: "#2b2e36", sleeves: "long", hair: "long", hairColor: "#33221a" };
