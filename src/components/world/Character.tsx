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
  /** blazer colour; `top` then reads as the shirt or blouse underneath */
  jacket?: string;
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

const NECK = { m: 1.5, f: 1.465 }; // bind-pose height of the collar line, metres
const LANYARD = "#5E5FF1";

/**
 * Business attire is drawn in bind-pose space, so it follows the body as it moves:
 * blazer with lapels and buttons over a collared shirt, a jacket hem below the waist,
 * shirt cuffs, and an optional exhibition lanyard with badge.
 */
function garmentMaterial(map: THREE.Texture | null, o: Outfit, lanyard: boolean) {
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0 });
  const uniforms = {
    uTop: { value: new THREE.Color(o.top) },
    uBottom: { value: new THREE.Color(o.bottom) },
    uShoes: { value: new THREE.Color(o.shoes) },
    uSkin: { value: new THREE.Color(o.skinTint ?? "#ffffff") },
    uJacket: { value: new THREE.Color(o.jacket ?? o.top) },
    uLanyardCol: { value: new THREE.Color(LANYARD) },
    uFlags: { value: new THREE.Vector3(o.jacket ? 1 : 0, lanyard ? 1 : 0, NECK[o.body]) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 garment;\nvarying vec3 vGarment;\nvarying vec3 vBind;\nuniform vec3 uFlags;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vGarment = garment;
        vBind = position;
        float cloth = smoothstep(0.4, 0.6, max(max(garment.x, garment.y), garment.z));
        // a blazer sits further off the body than a shirt and hangs a little below the waist
        float hemV = step(uFlags.z - 0.6, position.y) * smoothstep(0.4, 0.6, garment.y);
        transformed += objectNormal * (0.007 * cloth + uFlags.x * (0.012 * smoothstep(0.4, 0.6, garment.x) + 0.014 * hemV));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGarment;\nvarying vec3 vBind;\nuniform vec3 uTop;\nuniform vec3 uBottom;\nuniform vec3 uShoes;\nuniform vec3 uSkin;\nuniform vec3 uJacket;\nuniform vec3 uLanyardCol;\nuniform vec3 uFlags;")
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
        diffuseColor.rgb = mix(diffuseColor.rgb, uShoes, gShoes);
        float ax = abs(vBind.x);
        float v = uFlags.z - vBind.y;            // distance below the collar line
        float front = step(0.0, vBind.z);
        float torso = step(ax, 0.26);
        if (uFlags.x > 0.5) {
          vec3 jacket = uJacket;
          // shirt shows in a V at the chest; lapels are a darker band along its edge
          float depth = 0.27;
          float halfW = 0.082 * clamp(1.0 - v / depth, 0.0, 1.0);
          float inV = front * step(-0.045, v) * step(v, depth) * (1.0 - smoothstep(halfW - 0.004, halfW + 0.004, ax));
          float lapel = front * step(-0.03, v) * step(v, depth + 0.02) * (1.0 - smoothstep(halfW + 0.03, halfW + 0.038, ax)) * (1.0 - inV);
          // jacket front edge and two buttons below the V
          float edge = front * step(depth, v) * step(v, 0.6) * (1.0 - smoothstep(0.003, 0.006, ax));
          float btn = front * (1.0 - smoothstep(0.011, 0.014, min(distance(vBind.xy, vec2(0.014, uFlags.z - 0.33)), distance(vBind.xy, vec2(0.014, uFlags.z - 0.42)))));
          jacket = mix(jacket, uJacket * 0.72, lapel);
          jacket = mix(jacket, uJacket * 0.6, edge);
          jacket = mix(jacket, uJacket * 0.35, btn);
          vec3 upper = mix(jacket, uTop, inV);
          // shirt cuff at the wrist, where sleeve weights fade into the hand
          float cuff = step(0.5, ax) * smoothstep(0.3, 0.47, vGarment.x) * (1.0 - gTop);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTop, cuff);
          diffuseColor.rgb = mix(diffuseColor.rgb, upper, gTop);
          // collar stands a little up the neck
          float collar = step(-0.03, v) * step(v, 0.012) * step(ax, 0.09) * (1.0 - gTop);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTop, collar * step(-0.02, vBind.z));
          // jacket hem covers the top of the trousers
          float skirt = torso * step(v, 0.6) * gBottom;
          diffuseColor.rgb = mix(diffuseColor.rgb, uJacket * (1.0 - 0.25 * smoothstep(0.57, 0.6, v)), skirt);
        }
        if (uFlags.y > 0.5) {
          float drop = 0.3;
          float lineX = 0.07 * clamp(1.0 - v / drop, 0.0, 1.0);
          float strap = front * torso * step(-0.02, v) * step(v, drop) * (1.0 - smoothstep(0.005, 0.008, abs(ax - lineX)));
          float badge = front * step(ax, 0.036) * step(drop, v) * step(v, drop + 0.085);
          float band = step(v, drop + 0.02);
          diffuseColor.rgb = mix(diffuseColor.rgb, uLanyardCol, strap);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.97), uLanyardCol, band), badge);
        }`,
      );
  };
  mat.customProgramCacheKey = () => "jhq-garment-3";
  return mat;
}

const qRoot = new THREE.Quaternion();
const qParent = new THREE.Quaternion();
const qDelta = new THREE.Quaternion();
const qTmp = new THREE.Quaternion();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const ARM_IN = 0.16;
const LEG_IN = 0.085;

// ── component ────────────────────────────────────────────────────────────────
type Props = { outfit: Outfit; clip?: Clip; timeOffset?: number; paused?: boolean; lanyard?: boolean } & Omit<React.ComponentProps<"group">, "ref">;

export const Character = forwardRef<CharacterHandle, Props>(function Character({ outfit, clip = "Idle_Loop", timeOffset = 0, paused, lanyard = false, ...rest }, ref) {
  const base = useGLTF(MODEL[outfit.body]);
  const hairGltf = useGLTF(HAIR(outfit.hair ?? "buzzed"));
  const beardGltf = useGLTF(HAIR("beard"));
  const clips = useClips();

  const { scene, mixer, fingers, arms } = useMemo(() => {
    const scene = cloneSkinned(base.scene) as THREE.Group;
    scene.updateWorldMatrix(true, true);
    let head: THREE.Object3D | null = null;
    const fingers: { bone: THREE.Bone; rest: THREE.Quaternion }[] = [];
    const arms: { bone: THREE.Bone; side: number; by: number }[] = [];
    scene.traverse((o) => {
      if (o.name === "Head") head = o;
      const bone = o as THREE.Bone;
      if (bone.isBone && /^(thumb|index|middle|ring|pinky)_/.test(o.name)) fingers.push({ bone, rest: bone.quaternion.clone() });
      if (bone.isBone && /^upperarm_[lr]$/.test(o.name)) arms.push({ bone, side: o.name.endsWith("_l") ? 1 : -1, by: ARM_IN });
      if (bone.isBone && /^thigh_[lr]$/.test(o.name)) arms.push({ bone, side: o.name.endsWith("_l") ? 1 : -1, by: LEG_IN });
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.castShadow = true;
      m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      if (/Superhero/i.test(src.name)) {
        m.geometry = garmentGeometry(m, `${outfit.body}:${outfit.sleeves}`, outfit.sleeves);
        m.material = garmentMaterial(src.map, outfit, lanyard);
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
    return { scene, mixer: new THREE.AnimationMixer(scene), fingers, arms };
  }, [base, hairGltf, beardGltf, outfit, lanyard]);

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
    if (paused) return;
    mixer.update(Math.min(dt, 0.05));
    // The library's standing clips hold clenched fists with the arms flared. For a trade-show
    // crowd, open the hands and bring the arms and feet in whenever a character is standing.
    const name = state.current.name;
    if (name !== "Idle_Loop" && name !== "Idle_Talking_Loop") return;
    for (const f of fingers) f.bone.quaternion.slerp(f.rest, 0.72);
    scene.getWorldQuaternion(qRoot).invert();
    for (const a of arms) {
      if (!a.bone.parent) continue;
      a.bone.parent.getWorldQuaternion(qParent).premultiply(qRoot); // parent, in character space
      qDelta.setFromAxisAngle(Z_AXIS, -a.side * a.by);
      qTmp.copy(qParent).invert().multiply(qDelta).multiply(qParent);
      a.bone.quaternion.premultiply(qTmp);
    }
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

// Business attire for a trade show: blazer, collared shirt or blouse, tailored trousers, formal shoes.
const suit = (body: "m" | "f", jacket: string, top: string, bottom: string, hair: HairName, hairColor: string, extra: Partial<Outfit> = {}): Outfit => ({
  body, jacket, top, bottom, shoes: "#17181c", sleeves: "long", hair, hairColor, ...extra,
});
const WHITE_SHIRT = "#f4f2ec", BLUE_SHIRT = "#cfdcee", CREAM = "#efe8da";

export const WARDROBE: Outfit[] = [
  suit("m", "#1f2a44", WHITE_SHIRT, "#1f2a44", "simpleparted", "#3a2a1e"),
  suit("f", "#2b2e36", CREAM, "#2b2e36", "long", "#2a1c14"),
  suit("m", "#3b4150", BLUE_SHIRT, "#23262e", "buzzed", "#1c1612", { beard: true }),
  suit("f", "#5e2a3c", WHITE_SHIRT, "#23262e", "buns", "#5a3a22"),
  suit("m", "#2b2e36", WHITE_SHIRT, "#2b2e36", "simpleparted", "#8a8478", { beard: true }),
  suit("f", "#1f2a44", BLUE_SHIRT, "#1f2a44", "long", "#6b4226"),
  suit("m", "#5b6270", WHITE_SHIRT, "#2b3140", "simpleparted", "#1c1612"),
  suit("f", "#1e4f57", CREAM, "#23262e", "buns", "#1c1612"),
  suit("m", "#24483c", CREAM, "#23262e", "buzzed", "#2a1c14"),
  suit("f", "#46536b", WHITE_SHIRT, "#23262e", "long", "#1c1612"),
  suit("m", "#4a4f45", BLUE_SHIRT, "#2b2e36", "simpleparted", "#5a3a22", { beard: true, shoes: "#3a2a1e" }),
  suit("f", "#17181c", WHITE_SHIRT, "#17181c", "buns", "#6b4226"),
  suit("m", "#27408B", WHITE_SHIRT, "#1d2330", "buzzed", "#8a8478"),
  suit("f", "#8b8f9a", CREAM, "#2b2e36", "long", "#33221a"),
];
/** The four visitor avatars offered in the picker. Index 1 is the guest default. */
export const AVATARS: { name: string; outfit: Outfit }[] = [
  { name: "Navy suit", outfit: suit("m", "#1f2a44", WHITE_SHIRT, "#1f2a44", "simpleparted", "#2b1d14") },
  { name: "Indigo blazer", outfit: suit("f", "#33347a", WHITE_SHIRT, "#1f2430", "long", "#33221a") },
  { name: "Charcoal blazer", outfit: suit("m", "#2b2e36", BLUE_SHIRT, "#5b6270", "buzzed", "#1c1612", { beard: true }) },
  { name: "Slate blazer", outfit: suit("f", "#46536b", CREAM, "#23262e", "buns", "#2a1c14") },
];
/** Generic JazzHQ guide: never a likeness of a real person. */
export const GUIDE_OUTFIT: Outfit = suit("m", "#23262e", WHITE_SHIRT, "#23262e", "simpleparted", "#1c1612");
export const PLAYER_OUTFIT: Outfit = AVATARS[1].outfit;
