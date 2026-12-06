// Converts the CC0 Quaternius packs (downloaded separately) into the trimmed GLBs in public/models.
// Usage: node scripts/prepare-assets.mjs <dir containing the two unzipped "[Standard]" folders>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, dedup, resample, textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";
import path from "node:path";
import fs from "node:fs";

const src = process.argv[2];
if (!src) throw new Error("Pass the directory that holds the unzipped Quaternius packs");
const out = path.resolve("public/models");
fs.mkdirSync(out, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const find = (dir, name) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const r = find(p, name); if (r) return r; }
    else if (e.name === name) return p;
  }
  return null;
};
const findIn = (hint, name) => {
  const all = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === name) all.push(p); } };
  walk(src);
  return all.find((p) => p.includes(hint)) ?? all[0];
};

async function slim(file, target, size) {
  // The pack's .gltf files reference a few image names that are not shipped (e.g. *_Normal_png.png); alias them.
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  const dir = path.dirname(file);
  const resources = {};
  const load = (uri) => {
    const tries = [uri, uri.replace("_png.png", ".png"), uri.replace("_png", "")];
    const hit = tries.map((u) => path.join(dir, decodeURIComponent(u))).find((f) => fs.existsSync(f));
    return hit ? fs.readFileSync(hit) : null;
  };
  let fallback = null;
  for (const b of json.buffers ?? []) resources[b.uri] = load(b.uri);
  for (const i of json.images ?? []) { const d = load(i.uri); if (d) { resources[i.uri] = d; fallback ??= d; } }
  for (const i of json.images ?? []) resources[i.uri] ??= fallback;
  const doc = await io.readJSON({ json, resources });
  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null);
    m.setMetallicFactor(0); m.setRoughnessFactor(0.85);
  }
  await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [size, size], quality: 86 }));
  await io.write(path.join(out, target), doc);
  console.log(target, (fs.statSync(path.join(out, target)).size / 1024).toFixed(0) + " KB");
}

await slim(findIn("Godot - UE", "Superhero_Male_FullBody.gltf"), "character-m.glb", 1024);
await slim(findIn("Godot - UE", "Superhero_Female_FullBody.gltf"), "character-f.glb", 1024);
for (const h of ["Hair_SimpleParted", "Hair_Long", "Hair_Buns", "Hair_Buzzed", "Hair_Beard"])
  await slim(findIn("Rigged to Head Bone", h + ".gltf"), h.toLowerCase().replace("_", "-") + ".glb", 512);

const KEEP = new Set(["Idle_Loop", "Walk_Loop", "Jog_Fwd_Loop", "Sprint_Loop", "Idle_Talking_Loop", "Walk_Formal_Loop", "Jump_Start", "Jump_Loop", "Jump_Land", "Interact", "Sitting_Idle_Loop", "Sitting_Talking_Loop"]);
const anim = await io.read(find(src, "UAL1_Standard.glb"));
for (const a of anim.getRoot().listAnimations()) if (!KEEP.has(a.getName())) a.dispose();
for (const m of anim.getRoot().listMeshes()) m.dispose();
for (const s of anim.getRoot().listSkins()) s.dispose();
await anim.transform(resample({ tolerance: 0.0005 }), prune({ keepLeaves: true }));
await io.write(path.join(out, "animations.glb"), anim);
console.log("animations.glb", (fs.statSync(path.join(out, "animations.glb")).size / 1024).toFixed(0) + " KB", anim.getRoot().listAnimations().map((a) => a.getName()).join(", "));
