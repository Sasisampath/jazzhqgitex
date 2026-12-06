"use client";

import dynamic from "next/dynamic";
import { useNav } from "@/lib/store";
import { Landing } from "./hud/Landing";
import { Hud } from "./hud/Hud";
import { ExhibitorPanel } from "./hud/ExhibitorPanel";
import { SearchPanel, ShortlistPanel } from "./hud/SidePanels";
import { ClaimDialog, JoinDialog, ProfileDialog } from "./hud/Dialogs";
import { DirectoryPanel, PeoplePanel } from "./hud/PeoplePanel";
import { AvatarDialog } from "./hud/AvatarDialog";

const Experience = dynamic(() => import("@/components/world/Experience"), { ssr: false });
const Map2D = dynamic(() => import("./hud/Map2D"), { ssr: false });

export function App() {
  const view = useNav((s) => s.view);
  const phase = useNav((s) => s.phase);
  return (
    <main className="fixed inset-0 select-none overflow-hidden bg-[#ebe7df] text-[var(--ink)]">
      <div className={`absolute inset-0 ${view === "2d" ? "invisible" : ""}`}><Experience /></div>
      {view === "2d" && phase === "explore" && <Map2D />}
      <Landing />
      <Hud />
      {phase === "explore" && <><SearchPanel /><ShortlistPanel /><PeoplePanel /></>}
      <ExhibitorPanel />
      <DirectoryPanel />
      <AvatarDialog />
      <JoinDialog />
      <ProfileDialog />
      <ClaimDialog />
    </main>
  );
}
