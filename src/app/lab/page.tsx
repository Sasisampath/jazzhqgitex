"use client";
import dynamic from "next/dynamic";
const Lab = dynamic(() => import("@/components/world/Lab"), { ssr: false });
export default function Page() {
  return <div style={{ position: "fixed", inset: 0, background: "#e9e5dc" }}><Lab /></div>;
}
