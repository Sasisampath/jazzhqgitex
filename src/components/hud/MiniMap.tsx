"use client";

import { useEffect, useRef } from "react";
import { booths, HALL, LOUNGE, neighbours } from "@/lib/layout";
import { nav } from "@/lib/nav";
import { live, useNav } from "@/lib/store";

// The mini-map frames the pavilion and its aisles rather than the whole hall.
const VIEW = { minX: -21, maxX: 21, minZ: -44, maxZ: 38 };

export function MiniMap({ width = 148, compact = false }: { width?: number; compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const height = Math.round((width * (VIEW.maxZ - VIEW.minZ)) / (VIEW.maxX - VIEW.minX));

  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = width * dpr;
    c.height = height * dpr;
    const g = c.getContext("2d")!;
    const k = width / (VIEW.maxX - VIEW.minX);
    const X = (x: number) => (x - VIEW.minX) * k;
    const Z = (z: number) => (z - VIEW.minZ) * k;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const { selectedId, nearId, shortlist } = useNav.getState();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, width, height);
      g.fillStyle = "#efebe3";
      g.fillRect(0, 0, width, height);
      g.fillStyle = "#e2ddd2";
      for (const n of neighbours) g.fillRect(X(n.x - n.w / 2), Z(n.z - n.d / 2), n.w * k, n.d * k);
      g.fillStyle = "#dfe7ee";
      g.fillRect(X(LOUNGE.x - LOUNGE.w / 2), Z(LOUNGE.z - LOUNGE.d / 2), LOUNGE.w * k, LOUNGE.d * k);
      for (const b of booths) {
        if (b.kind === "lounge") continue;
        const on = b.id === selectedId || b.id === nearId;
        g.fillStyle = on ? "#5e5ff1" : shortlist.includes(b.id) ? "#1db261" : "#2f3a4e";
        g.fillRect(X(b.rect.x - b.rect.w / 2) + 0.5, Z(b.rect.z - b.rect.d / 2) + 0.5, b.rect.w * k - 1, b.rect.d * k - 1);
      }
      // entrances: the fixed reference for orientation
      g.fillStyle = "#101828";
      g.fillRect(X(-16), Z(HALL.minZ) , 4 * k, 2);
      g.fillRect(X(12), Z(HALL.minZ), 4 * k, 2);
      if (!compact) {
        g.font = "600 7px ui-monospace, monospace";
        g.textAlign = "center";
        g.fillStyle = "#7b8494";
        g.fillText("ENTRANCES", X(0), Z(HALL.minZ) + 9);
      }
      // the aisles a visitor can walk
      g.strokeStyle = "rgba(16,24,40,.16)";
      g.lineWidth = 1;
      g.beginPath();
      for (const e of nav.edges) { const a = nav.nodes[e.a].p, b = nav.nodes[e.b].p; g.moveTo(X(a[0]), Z(a[1])); g.lineTo(X(b[0]), Z(b[1])); }
      g.stroke();
      // you
      const { x, z, heading } = live.player;
      const rt = live.route;
      if (rt) {
        const end = rt.pts[rt.pts.length - 1];
        g.strokeStyle = "#5e5ff1"; g.lineWidth = 2; g.lineJoin = "round";
        g.beginPath(); g.moveTo(X(x), Z(z));
        for (let i = rt.i; i < rt.pts.length; i++) g.lineTo(X(rt.pts[i][0]), Z(rt.pts[i][1]));
        g.stroke();
        g.fillStyle = "#5e5ff1"; g.beginPath(); g.arc(X(end[0]), Z(end[1]), 3.2, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke();
      }
      // the JazzHQ guide
      g.fillStyle = "#5e5ff1"; g.strokeStyle = "#fff"; g.lineWidth = 1.2;
      g.beginPath(); g.arc(X(live.companion.x), Z(live.companion.z), 2.6, 0, Math.PI * 2); g.fill(); g.stroke();
      g.save();
      g.translate(X(x), Z(z));
      // view cone: where the camera is looking
      const look = Math.atan2(-Math.cos(live.cam.yaw), -Math.sin(live.cam.yaw));
      const cone = g.createRadialGradient(0, 0, 2, 0, 0, 26);
      cone.addColorStop(0, "rgba(240,78,79,.42)");
      cone.addColorStop(1, "rgba(240,78,79,0)");
      g.fillStyle = cone;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 26, look - 0.5, look + 0.5); g.closePath(); g.fill();
      g.rotate(-heading + Math.PI);
      g.fillStyle = "#f04e4f";
      g.strokeStyle = "#fff";
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, -6.5); g.lineTo(4.6, 4.6); g.lineTo(0, 2.4); g.lineTo(-4.6, 4.6); g.closePath(); g.fill(); g.stroke();
      g.restore();
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [width, height, compact]);

  return (
    <button
      aria-label="Open the 2D floor plan"
      onClick={() => useNav.getState().set({ view: "2d" })}
      className={`surface pointer-events-auto group block overflow-hidden rounded-xl text-left ${compact ? "p-1" : "p-1.5"}`}
    >
      <canvas ref={ref} style={{ width, height }} className="block rounded-lg" />
      <span className={compact ? "hidden" : "flex items-center justify-between px-1.5 pb-0.5 pt-1.5"}>
        <span className="eyebrow !text-[10px]">Hall 35</span>
        <span className="text-[11px] font-medium text-[var(--ink-2)] group-hover:text-[var(--ink)]">Open map</span>
      </span>
    </button>
  );
}
