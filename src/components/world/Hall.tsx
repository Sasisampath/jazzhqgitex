"use client";

import * as THREE from "three";
import { useMemo } from "react";
import { Edges, Text, Instances, Instance } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { ACCENTS, ENTRANCES, HALL, LOUNGE, neighbours } from "@/lib/layout";
import { useNav } from "@/lib/store";
import { startRoute } from "@/lib/walk";
import { event, exhibitors } from "@/data/event";

export const FONT_BOLD = "/fonts/inter-latin-700-normal.woff";
export const FONT = "/fonts/inter-latin-500-normal.woff";

const W = HALL.maxX - HALL.minX;
const D = HALL.maxZ - HALL.minZ;
const CX = (HALL.minX + HALL.maxX) / 2;
const CZ = (HALL.minZ + HALL.maxZ) / 2;

const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Floor finish drawn once to a canvas: aisle carpet, stand numbers, wayfinding. */
function useFloorTexture() {
  return useMemo(() => {
    const S = 2048;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d")!;
    const px = (x: number) => ((x - HALL.minX) / W) * S;
    const pz = (z: number) => ((z - HALL.minZ) / D) * S;
    const sx = S / W, sz = S / D;

    g.fillStyle = "#d9d3c7";
    g.fillRect(0, 0, S, S);
    // polished-concrete tiling
    g.strokeStyle = "rgba(120,110,95,0.10)";
    g.lineWidth = 1;
    for (let x = HALL.minX; x <= HALL.maxX; x += 3) { g.beginPath(); g.moveTo(px(x), 0); g.lineTo(px(x), S); g.stroke(); }
    for (let z = HALL.minZ; z <= HALL.maxZ; z += 3) { g.beginPath(); g.moveTo(0, pz(z)); g.lineTo(S, pz(z)); g.stroke(); }
    const rnd = seeded(3);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${i % 2 ? 255 : 90},${i % 2 ? 255 : 80},${i % 2 ? 250 : 70},0.035)`;
      g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    // aisle carpet around the pavilion
    const carpet = (x0: number, z0: number, x1: number, z1: number) => {
      g.fillStyle = "#c4bcad";
      g.fillRect(px(x0), pz(z0), (x1 - x0) * sx, (z1 - z0) * sz);
      g.strokeStyle = "rgba(255,255,255,0.75)";
      g.lineWidth = 3;
      g.strokeRect(px(x0) + 4, pz(z0) + 4, (x1 - x0) * sx - 8, (z1 - z0) * sz - 8);
    };
    carpet(-18.4, -36.5, 18.4, 36.5);
    // coloured aisle runners (illustrative): slate for the ring aisle, violet for the cross aisle and entrances
    const runner = (x0: number, z0: number, x1: number, z1: number, colour: string) => {
      g.fillStyle = colour;
      g.fillRect(px(x0), pz(z0), (x1 - x0) * sx, (z1 - z0) * sz);
      g.strokeStyle = "rgba(255,255,255,0.55)";
      g.lineWidth = 2;
      g.strokeRect(px(x0) + 3, pz(z0) + 3, (x1 - x0) * sx - 6, (z1 - z0) * sz - 6);
    };
    const SLATE = "#9fb0c2", VIOLET = "#b3b1ea";
    runner(-17.1, -35.9, -14.1, 35, SLATE);
    runner(14.1, -35.9, 17.1, 35, SLATE);
    runner(-14.1, -35.9, 14.1, -33.2, SLATE);
    runner(-14.1, 32.2, 14.1, 35, SLATE);
    runner(-14.1, -1.6, 14.1, 1.0, VIOLET);
    // the two inner aisles beside the C block, and the link from the doors to the first cross aisle
    runner(-8.6, -33.2, -6.4, -1.6, SLATE);
    runner(6.4, -33.2, 8.6, -1.6, SLATE);
    runner(-1.1, -37.6, 1.1, -35.9, SLATE);
    for (const ex of ENTRANCES) runner(ex - 3, HALL.minZ, ex + 3, -35.9, VIOLET);
    // direction chevrons along the runners
    g.fillStyle = "rgba(255,255,255,0.7)";
    const chevron = (x: number, z: number, dir: 1 | -1) => {
      g.beginPath();
      g.moveTo(px(x - 0.55), pz(z - 0.3 * dir)); g.lineTo(px(x), pz(z + 0.3 * dir)); g.lineTo(px(x + 0.55), pz(z - 0.3 * dir));
      g.lineTo(px(x + 0.55), pz(z - 0.55 * dir)); g.lineTo(px(x), pz(z + 0.05 * dir)); g.lineTo(px(x - 0.55), pz(z - 0.55 * dir));
      g.closePath(); g.fill();
    };
    for (let z = -30; z <= 30; z += 10) { chevron(-15.6, z, 1); chevron(15.6, z, -1); }
    for (const ex of ENTRANCES) chevron(ex, -40.5, 1);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
}

function Truss() {
  const beamsX = useMemo(() => Array.from({ length: Math.floor(D / 8) + 1 }, (_, i) => HALL.minZ + 2 + i * 8), []);
  const beamsZ = useMemo(() => Array.from({ length: Math.floor(W / 12) + 1 }, (_, i) => HALL.minX + i * 12), []);
  const lights = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = -30; x <= 30; x += 12) for (let z = -38; z <= 36; z += 8) out.push([x, z]);
    return out;
  }, []);
  return (
    <group>
      <Instances limit={64}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#8f9299" roughness={0.7} />
        {beamsX.map((z) => <Instance key={"x" + z} position={[CX, HALL.height - 0.4, z]} scale={[W, 0.3, 0.18]} />)}
        {beamsZ.map((x) => <Instance key={"z" + x} position={[x, HALL.height - 0.05, CZ]} scale={[0.22, 0.42, D]} />)}
      </Instances>
      <Instances limit={80}>
        <boxGeometry args={[5.5, 0.08, 0.28]} />
        <meshBasicMaterial color="#fff6e2" toneMapped={false} />
        {lights.map(([x, z], i) => <Instance key={i} position={[x, HALL.height - 1.6, z]} />)}
      </Instances>
      <Instances limit={160}>
        <cylinderGeometry args={[0.012, 0.012, 1.2, 4]} />
        <meshBasicMaterial color="#565a62" />
        {lights.flatMap(([x, z], i) => [<Instance key={i + "a"} position={[x - 2.4, HALL.height - 1, z]} />, <Instance key={i + "b"} position={[x + 2.4, HALL.height - 1, z]} />])}
      </Instances>
    </group>
  );
}

function Walls() {
  const ribs = useMemo(() => {
    const out: { p: [number, number, number]; r: number }[] = [];
    for (let x = HALL.minX + 3; x < HALL.maxX; x += 3) { out.push({ p: [x, HALL.height / 2, HALL.minZ + 0.2], r: 0 }); out.push({ p: [x, HALL.height / 2, HALL.maxZ - 0.2], r: 0 }); }
    for (let z = HALL.minZ + 3; z < HALL.maxZ; z += 3) { out.push({ p: [HALL.minX + 0.2, HALL.height / 2, z], r: Math.PI / 2 }); out.push({ p: [HALL.maxX - 0.2, HALL.height / 2, z], r: Math.PI / 2 }); }
    return out;
  }, []);
  const wall = <meshStandardMaterial color="#ece7dd" roughness={0.95} />;
  return (
    <group>
      <mesh position={[CX, HALL.height / 2, HALL.minZ - 0.25]} receiveShadow>{wall}<boxGeometry args={[W + 1, HALL.height, 0.5]} /></mesh>
      <mesh position={[CX, HALL.height / 2, HALL.maxZ + 0.25]} receiveShadow>{wall}<boxGeometry args={[W + 1, HALL.height, 0.5]} /></mesh>
      <mesh position={[HALL.minX - 0.25, HALL.height / 2, CZ]} receiveShadow>{wall}<boxGeometry args={[0.5, HALL.height, D]} /></mesh>
      <mesh position={[HALL.maxX + 0.25, HALL.height / 2, CZ]} receiveShadow>{wall}<boxGeometry args={[0.5, HALL.height, D]} /></mesh>
      <Instances limit={240}>
        <boxGeometry args={[0.12, HALL.height, 0.18]} />
        <meshStandardMaterial color="#e6e0d4" roughness={0.9} />
        {ribs.map((r, i) => <Instance key={i} position={r.p} rotation={[0, r.r, 0]} />)}
      </Instances>
      {/* wayfinding band */}
      <mesh position={[CX, 5.6, HALL.minZ + 0.32]}><boxGeometry args={[W, 1.5, 0.08]} /><meshStandardMaterial color="#1f2430" roughness={0.8} /></mesh>
      <Text font={FONT_BOLD} position={[0, 5.6, HALL.minZ + 0.38]} fontSize={0.78} color="#f4f1ea" letterSpacing={0.14} anchorX="center" anchorY="middle">
        {`HALL 35  ·  ${event.hall.zone.toUpperCase()}`}
      </Text>
      <mesh position={[CX, 5.6, HALL.maxZ - 0.32]}><boxGeometry args={[W, 1.5, 0.08]} /><meshStandardMaterial color="#1f2430" roughness={0.8} /></mesh>
      <Text font={FONT_BOLD} position={[0, 5.6, HALL.maxZ - 0.38]} rotation={[0, Math.PI, 0]} fontSize={0.78} color="#f4f1ea" letterSpacing={0.14} anchorX="center" anchorY="middle">
        {`${event.name.toUpperCase()}  ·  ${event.venue.toUpperCase()}`}
      </Text>
      {/* entrances */}
      {ENTRANCES.map((x) => (
        <group key={x} position={[x, 0, HALL.minZ + 0.3]}>
          <mesh position={[0, 2.2, 0]}><boxGeometry args={[6.4, 4.4, 0.1]} /><meshStandardMaterial color="#2a2f3a" roughness={0.5} /></mesh>
          <mesh position={[0, 2.15, 0.06]}><planeGeometry args={[5.8, 4.1]} /><meshBasicMaterial color="#fdf7e8" toneMapped={false} /></mesh>
          <mesh position={[0, 2.15, 0.07]}><boxGeometry args={[0.1, 4.1, 0.02]} /><meshStandardMaterial color="#2a2f3a" /></mesh>
          <Text font={FONT_BOLD} position={[0, 4.75, 0.12]} fontSize={0.34} color="#f4f1ea" letterSpacing={0.2}>ENTRANCE</Text>
        </group>
      ))}
    </group>
  );
}

function Neighbours() {
  // Deliberately abstract: the hall is full, but these stands are not in the dataset.
  return (
    <group>
      {neighbours.map((n, i) => (
        <group key={i} position={[n.x, 0, n.z]}>
          <mesh position={[0, 0.04, 0]} receiveShadow><boxGeometry args={[n.w, 0.08, n.d]} /><meshStandardMaterial color="#e4dfd4" roughness={0.95} /></mesh>
          <mesh position={[0, 1.65, 0]} castShadow>
            <boxGeometry args={[n.w - 0.3, 3.1, n.d - 0.3]} />
            <meshStandardMaterial color="#f3f0e9" roughness={0.9} transparent opacity={0.5} />
            <Edges color="#b5ad9d" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function PavilionSign() {
  // Illustrative hanging sign above the pavilion's cross aisle.
  return (
    <group position={[0, 9.2, -0.1]}>
      <mesh castShadow><boxGeometry args={[9, 1.5, 9]} /><meshStandardMaterial color="#1f2430" roughness={0.7} /></mesh>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
          <Text font={FONT_BOLD} position={[0, 0.12, 4.52]} fontSize={0.62} color="#f4f1ea" letterSpacing={0.04}>{event.section}</Text>
          <Text font={FONT} position={[0, -0.42, 4.52]} fontSize={0.2} color="#b9bfcc" letterSpacing={0.22}>{`HALL 35  ·  B60–B67  ·  C40–C46`}</Text>
        </group>
      ))}
      {[[-4.3, -4.3], [4.3, -4.3], [-4.3, 4.3], [4.3, 4.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 2.7, z]}><cylinderGeometry args={[0.015, 0.015, 4, 4]} /><meshBasicMaterial color="#565a62" /></mesh>
      ))}
    </group>
  );
}

const Arrow = ({ p, r }: { p: [number, number, number]; r: number }) => (
  <mesh position={p} rotation={[0, 0, r]}><circleGeometry args={[0.2, 3]} /><meshBasicMaterial color="#b3b1ea" toneMapped={false} /></mesh>
);

/** Hanging wayfinding over the ring aisle. Booth ranges are from the dataset; the signs themselves are illustrative. */
function Wayfinding() {
  // [x, z, text on the face seen walking south, text on the face seen walking north]
  const signs: [number, number, string, string][] = [
    [-15.6, -8, "B60 – B67  ·  Information", "C40 – C46  ·  Entrances"],
    [15.6, -8, "B60 – B67  ·  Information", "C40 – C46  ·  Entrances"],
    [-15.6, 16, "B60 – B67", "C40 – C46  ·  Entrances"],
    [15.6, 16, "B60 – B67", "C40 – C46  ·  Entrances"],
  ];
  return (
    <group>
      {signs.map(([x, z, south, north], i) => (
        <group key={i} position={[x, 4.7, z]}>
          <mesh castShadow><boxGeometry args={[4.6, 0.72, 0.1]} /><meshStandardMaterial color="#1f2430" roughness={0.7} /></mesh>
          {[-2.1, 2.1].map((dx) => <mesh key={dx} position={[dx, 4.3, 0]}><cylinderGeometry args={[0.012, 0.012, 8, 4]} /><meshBasicMaterial color="#565a62" /></mesh>)}
          <group position={[0, 0, -0.06]} rotation={[0, Math.PI, 0]}>
            <Arrow p={[-1.9, 0, 0]} r={Math.PI / 2} />
            <Text font={FONT_BOLD} position={[-1.55, 0, 0]} fontSize={0.21} color="#f4f1ea" anchorX="left" anchorY="middle" letterSpacing={0.03}>{south}</Text>
          </group>
          <group position={[0, 0, 0.06]}>
            <Arrow p={[-1.9, 0, 0]} r={Math.PI / 2} />
            <Text font={FONT_BOLD} position={[-1.55, 0, 0]} fontSize={0.21} color="#f4f1ea" anchorX="left" anchorY="middle" letterSpacing={0.03}>{north}</Text>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Colour panels on the long side walls: colour and depth only, no branding. */
function Banners() {
  const items = useMemo(() => {
    const out: { p: [number, number, number]; c: string; r: number }[] = [];
    let i = 0;
    for (const side of [-1, 1]) for (let z = -36; z <= 32; z += 9) out.push({ p: [side * (HALL.maxX - 0.42), 9.2, z + 1.5], c: ACCENTS[i++ % ACCENTS.length], r: (side * -Math.PI) / 2 });
    return out;
  }, []);
  return (
    <Instances limit={24}>
      <boxGeometry args={[5.4, 3.4, 0.06]} />
      <meshStandardMaterial roughness={0.9} />
      {items.map((b, i) => <Instance key={i} position={b.p} rotation={[0, b.r, 0]} color={b.c} />)}
    </Instances>
  );
}

/** Pavilion directory wall facing the entrances: real names and booth numbers from the dataset. */
function Directory() {
  const list = [...exhibitors].sort((a, b) => a.shortName.localeCompare(b.shortName));
  const half = Math.ceil(list.length / 2);
  const cols = [list.slice(0, half), list.slice(half)];
  return (
    <group position={[0, 0, -32.3]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 2.05, 0]} castShadow receiveShadow><boxGeometry args={[9.6, 4.1, 0.28]} /><meshStandardMaterial color="#1f2430" roughness={0.75} /></mesh>
      <mesh position={[0, 0.06, 0.1]} receiveShadow><boxGeometry args={[10.2, 0.12, 1]} /><meshStandardMaterial color="#efeae0" roughness={0.9} /></mesh>
      <Text font={FONT} position={[-4.3, 3.62, 0.15]} fontSize={0.13} color="#9aa3b5" letterSpacing={0.2} anchorX="left" anchorY="middle">{`${event.name.toUpperCase()}  ·  HALL 35`}</Text>
      <Text font={FONT_BOLD} position={[-4.3, 3.12, 0.15]} fontSize={0.56} color="#ffffff" letterSpacing={-0.01} anchorX="left" anchorY="middle">{event.section}</Text>
      <mesh position={[0, 2.68, 0.15]}><planeGeometry args={[8.6, 0.012]} /><meshBasicMaterial color="#4b5263" /></mesh>
      {cols.map((col, c) =>
        col.map((e, i) => (
          <group key={e.id} position={[-4.3 + c * 4.45, 2.38 - i * 0.215, 0.15]}>
            <Text font={FONT} fontSize={0.125} color="#e8eaf0" anchorX="left" anchorY="middle">{e.shortName}</Text>
            <Text font={FONT} position={[3.85, 0, 0]} fontSize={0.105} color="#9aa3b5" anchorX="right" anchorY="middle" letterSpacing={0.05}>{e.booth.replace("H35-", "")}</Text>
          </group>
        )),
      )}
      <RigidBody type="fixed" colliders={false}><CuboidCollider args={[4.8, 2.05, 0.2]} position={[0, 2.05, 0]} /></RigidBody>
    </group>
  );
}

/** Click or tap the floor to walk to the nearest point on the aisles. */
const walkHere = (e: { delta: number; point: THREE.Vector3; stopPropagation: () => void }) => {
  const s = useNav.getState();
  if (s.phase !== "explore" || e.delta > 6 || s.panel) return;
  e.stopPropagation();
  startRoute([e.point.x, e.point.z], { id: null, label: "the spot you picked", face: null });
};

export function Hall() {
  const floor = useFloorTexture();
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[CX, 0, CZ]} receiveShadow onClick={walkHere}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={floor} roughness={0.62} metalness={0.02} />
      </mesh>
      {/* ground beyond the walls so high camera angles never see a void */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, 0]}><planeGeometry args={[600, 600]} /><meshBasicMaterial color="#ebe7df" /></mesh>
      <Text font={FONT_BOLD} position={[0, 0.02, -40.6]} rotation={[-Math.PI / 2, 0, 0]} fontSize={3.2} color="#b3ab9b" letterSpacing={0.06} anchorX="center" anchorY="middle">HALL 35</Text>
      <Walls />
      <Truss />
      <Neighbours />
      <PavilionSign />
      <Wayfinding />
      <Banners />
      <Directory />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[W / 2 + 5, 0.5, D / 2 + 5]} position={[CX, -0.5, CZ]} />
        <CuboidCollider args={[W / 2, 6, 0.5]} position={[CX, 6, HALL.minZ - 0.5]} />
        <CuboidCollider args={[W / 2, 6, 0.5]} position={[CX, 6, HALL.maxZ + 0.5]} />
        <CuboidCollider args={[0.5, 6, D / 2]} position={[HALL.minX - 0.5, 6, CZ]} />
        <CuboidCollider args={[0.5, 6, D / 2]} position={[HALL.maxX + 0.5, 6, CZ]} />
        {neighbours.map((n, i) => <CuboidCollider key={i} args={[n.w / 2, 1.6, n.d / 2]} position={[n.x, 1.6, n.z]} />)}
      </RigidBody>
      {/* lounge carpet */}
      <mesh position={[LOUNGE.x, 0.03, LOUNGE.z]} receiveShadow onClick={walkHere}><boxGeometry args={[LOUNGE.w, 0.06, LOUNGE.d]} /><meshStandardMaterial color="#dfe7ee" roughness={0.95} /></mesh>
    </group>
  );
}
