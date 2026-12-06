"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { event } from "@/data/event";
import { booths, HALL, LOUNGE, neighbours, type Rect } from "@/lib/layout";
import { live, useNav } from "@/lib/store";

// Leaflet CRS.Simple: lat = -z, lng = x (metres).
const box = (r: Rect): L.LatLngBoundsExpression => [[-(r.z + r.d / 2), r.x - r.w / 2], [-(r.z - r.d / 2), r.x + r.w / 2]];

export default function Map2D() {
  const el = useRef<HTMLDivElement>(null);
  const selectedId = useNav((s) => s.selectedId);
  const shortlist = useNav((s) => s.shortlist);
  const layers = useRef(new Map<string, L.Rectangle>());
  const map = useRef<L.Map | null>(null);

  useEffect(() => {
    const rects = layers.current;
    const m = L.map(el.current!, { crs: L.CRS.Simple, minZoom: 1.5, maxZoom: 6, zoomSnap: 0.25, attributionControl: false, zoomControl: false, maxBounds: [[-HALL.maxZ - 30, HALL.minX - 40], [-HALL.minZ + 30, HALL.maxX + 40]] });
    map.current = m;
    L.control.zoom({ position: "topleft" }).addTo(m);
    const hall: Rect = { x: 0, z: (HALL.minZ + HALL.maxZ) / 2, w: HALL.maxX - HALL.minX, d: HALL.maxZ - HALL.minZ };
    L.rectangle(box(hall), { color: "#b9b2a4", weight: 2, fillColor: "#f4f1ea", fillOpacity: 1, interactive: false }).addTo(m);
    L.rectangle(box({ x: 0, z: 0, w: 36.8, d: 73 }), { stroke: false, fillColor: "#e3ddd0", fillOpacity: 1, interactive: false }).addTo(m);
    for (const n of neighbours) L.rectangle(box(n), { color: "#d2ccbf", weight: 1, fillColor: "#e9e5db", fillOpacity: 1, dashArray: "3 3", interactive: false }).addTo(m);
    L.rectangle(box(LOUNGE), { stroke: false, fillColor: "#dfe7ee", fillOpacity: 1, interactive: false }).addTo(m);
    for (const b of booths) {
      const r = L.rectangle(box(b.rect), { color: "#f4f1ea", weight: 1.5, fillColor: b.accent, fillOpacity: 0.95 }).addTo(m);
      const code = b.id.replace("H35-", "");
      const roomy = b.kind !== "counter" && b.rect.w * b.rect.d > 44 && b.exhibitor.shortName.length < b.rect.w * 1.7;
      r.bindTooltip(b.kind === "counter" ? code.replace("B66-", "66·") : roomy ? `${b.exhibitor.shortName}<br><span style="opacity:.8;font-weight:500">${code}</span>` : code, { permanent: true, direction: "center", className: "booth-label" });
      r.on("click", () => useNav.getState().select(b.id));
      rects.set(b.id, r);
    }
    L.marker([-HALL.minZ + 1.6, 0], { interactive: false, icon: L.divIcon({ className: "", html: `<div style="transform:translate(-50%,-50%);white-space:nowrap;font:600 11px var(--font-geist-mono),monospace;letter-spacing:.09em;color:#4a5565">ENTRANCES ↓</div>` }) }).addTo(m);
    const you = L.marker([0, 0], { interactive: false, zIndexOffset: 1000, icon: L.divIcon({ className: "", html: `<div style="transform:translate(-50%,-50%);width:16px;height:16px;border-radius:50%;background:#f04e4f;border:3px solid #fff;box-shadow:0 0 0 6px rgba(240,78,79,.22)"></div>` }) }).addTo(m);
    you.setLatLng([-live.player.z, live.player.x]);
    const reset = () => m.fitBounds(box({ x: 0, z: 0, w: 30, d: 66 }), window.innerWidth >= 768 ? { paddingTopLeft: [40, 70], paddingBottomRight: [440, 30] } : { paddingTopLeft: [10, 70], paddingBottomRight: [10, 110] });
    reset();
    (m as L.Map & { _reset?: () => void })._reset = reset;
    return () => { m.remove(); map.current = null; rects.clear(); };
  }, []);

  useEffect(() => {
    layers.current.forEach((r, id) => r.setStyle({ color: id === selectedId ? "#101828" : shortlist.includes(id) ? "#1db261" : "#f4f1ea", weight: id === selectedId ? 3.5 : shortlist.includes(id) ? 3 : 1.5 }));
    if (selectedId) layers.current.get(selectedId)?.bringToFront();
  }, [selectedId, shortlist]);

  return (
    <div className="fade absolute inset-0 z-[5]">
      <div ref={el} className="absolute inset-0" />
      <div className="surface pointer-events-auto absolute bottom-5 left-5 z-[500] max-w-[300px] rounded-xl px-3.5 py-3 text-[12px] leading-snug text-[var(--ink-2)] max-md:bottom-3 max-md:left-3 max-md:right-16 max-md:max-w-none">
        <p className="text-[13px] font-semibold text-[var(--ink)]">{event.section} · {event.hall.label}</p>
        <p className="mt-1"><span className="mr-1.5 inline-block size-2.5 rounded-sm bg-[#27408B] align-[-1px]" />Stand positions from the public pavilion plan</p>
        <p className="mt-0.5"><span className="mr-1.5 inline-block size-2.5 rounded-sm border border-dashed border-[#b9b2a4] bg-[#e9e5db] align-[-1px]" />Other stands and hall scale are illustrative</p>
        <button className="mt-2 font-medium text-[var(--ink)] underline decoration-[#c9c3b5] underline-offset-4" onClick={() => (map.current as (L.Map & { _reset?: () => void }) | null)?._reset?.()}>Reset view</button>
      </div>
    </div>
  );
}
