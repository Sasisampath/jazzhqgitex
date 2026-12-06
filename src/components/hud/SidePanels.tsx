"use client";

import { useMemo, useState } from "react";
import { Bookmark, ChevronRight, Footprints, Lock, Search, Sparkles, UsersRound, X } from "lucide-react";
import { categories, event, exhibitors, type Exhibitor } from "@/data/event";
import { searchExhibitors, searchPeople } from "@/lib/adapters/search";
import { personEntries } from "@/data/directory";
import { boothById } from "@/lib/layout";
import { useNav } from "@/lib/store";
import { walkTo } from "./ExhibitorPanel";
import { PersonRow } from "./PeoplePanel";

const shell = "surface !bg-[var(--paper)] panel-in pointer-events-auto absolute z-20 flex flex-col overflow-hidden md:left-5 md:top-[76px] md:w-[380px] md:max-h-[calc(100dvh-96px)] md:rounded-2xl max-md:inset-x-0 max-md:bottom-0 max-md:top-[64px] max-md:rounded-t-2xl max-md:border-x-0 max-md:border-b-0";

function Row({ e, trailing }: { e: Exhibitor; trailing?: React.ReactNode }) {
  const b = boothById(e.id);
  const open = () => { const s = useNav.getState(); s.select(e.id); if (window.innerWidth < 768) s.set({ panel: null }); };
  return (
    <li className="flex items-center">
      <button className="row flex min-h-[60px] min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-left" onClick={open}>
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: b?.accent }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium text-[var(--ink)]">{e.name}</span>
          <span className="block truncate text-[12.5px] text-[var(--ink-2)]">{e.categories.slice(0, 2).join(" · ")}</span>
        </span>
        <span className="shrink-0 font-mono text-[11.5px] text-[var(--ink-2)]">{e.booth.replace("H35-", "")}</span>
      </button>
      {trailing}
    </li>
  );
}

export function SearchPanel() {
  const open = useNav((s) => s.panel === "search");
  const member = useNav((s) => !!s.member);
  const category = useNav((s) => s.category);
  const [q, setQ] = useState("");
  const results = useMemo(() => searchExhibitors(q, { member, category }), [q, member, category]);
  const found = useMemo(() => searchPeople(q), [q]);
  const { set } = useNav.getState();
  if (!open) return null;
  const more = found.length - 5;
  return (
    <section className={shell} aria-label="Search exhibitors and people">
      <div className="flex items-center gap-2 border-b border-[var(--line)] px-3 py-2.5">
        <Search size={17} className="ml-2 shrink-0 text-[var(--ink-3)]" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={member ? "Describe what you need, or a name" : "Company, booth or person"} aria-label="Search" className="h-11 min-w-0 flex-1 bg-transparent text-[15.5px] outline-none placeholder:text-[var(--ink-3)]" />
        <button aria-label="Close search" className="icon-btn" onClick={() => set({ panel: null })}><X size={18} /></button>
      </div>
      <div className="thin-scroll flex gap-1.5 overflow-x-auto border-b border-[var(--line)] px-4 py-2.5">
        {[{ name: null as string | null, label: "All" }, ...categories.slice(0, 9).map((c) => ({ name: c.name as string | null, label: c.name }))].map((c) => (
          <button key={c.label} aria-pressed={category === c.name} onClick={() => set({ category: c.name })}
            className={`min-h-9 shrink-0 rounded-full border px-3 text-[12.5px] transition-colors ${category === c.name ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[#c9c3b5]"}`}>
            {c.label}
          </button>
        ))}
      </div>
      {member ? (
        <p className="flex items-center gap-2 px-5 pt-3 text-[12px] text-[var(--ink-2)]"><Sparkles size={13} />Keyword-ranked across names, categories and descriptions. Not semantic search yet.</p>
      ) : (
        <button className="row mx-2 mt-2 flex items-center gap-3 rounded-lg border border-dashed border-[#cfc9bc] px-3 py-2.5 text-left" onClick={() => set({ panel: "join", afterJoin: "search" })}>
          <Lock size={15} className="shrink-0 text-[var(--ink-2)]" />
          <span className="text-[13px] leading-snug text-[var(--ink)]"><span className="font-semibold">Search by what you need</span> — members can describe a problem and get matching exhibitors.</span>
        </button>
      )}
      <ul className="thin-scroll flex-1 overflow-y-auto p-2">
        {found.length > 0 && (
          <>
            <li className="eyebrow px-3 pb-1 pt-2">People</li>
            {found.slice(0, 5).map((p) => <PersonRow key={p.key} p={p} />)}
            {more > 0 && <li><button className="row w-full rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-[var(--ink)]" onClick={() => set({ panel: "people" })}>{more} more in People of GITEX</button></li>}
            {results.length > 0 && <li className="eyebrow px-3 pb-1 pt-3">Exhibitors</li>}
          </>
        )}
        {!q.trim() && !category && (
          <li>
            <button className="row mb-1 flex min-h-[52px] w-full items-center gap-3 rounded-lg border border-[var(--line)] bg-white px-3 text-left" onClick={() => set({ panel: "people" })}>
              <UsersRound size={17} className="shrink-0 text-[var(--brand)]" />
              <span className="flex-1 text-[14px] font-medium text-[var(--ink)]">People of GITEX</span>
              <span className="text-[12px] text-[var(--ink-2)]">{personEntries.length} profiles</span>
              <ChevronRight size={16} className="text-[var(--ink-3)]" />
            </button>
          </li>
        )}
        {results.map((e) => <Row key={e.id} e={e} />)}
        {results.length === 0 && found.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-[var(--ink-2)]">No exhibitor in {event.section} matches that.{!member && " Guests can search by company, booth or person."}</li>}
      </ul>
      <p className="border-t border-[var(--line)] px-5 py-2.5 text-[12px] text-[var(--ink-2)]">{found.length > 0 && `${found.length} ${found.length === 1 ? "person" : "people"} · `}{results.length} of {exhibitors.length} exhibitors · {event.section}, {event.hall.label}</p>
    </section>
  );
}

export function ShortlistPanel() {
  const open = useNav((s) => s.panel === "shortlist");
  const ids = useNav((s) => s.shortlist);
  const member = useNav((s) => !!s.member);
  const { set, toggleShortlist } = useNav.getState();
  if (!open) return null;
  const list = ids.map((id) => exhibitors.find((e) => e.id === id)!).filter(Boolean);
  return (
    <section className={shell} aria-label="Your shortlist">
      <div className="flex items-center justify-between border-b border-[var(--line)] py-2.5 pl-5 pr-3">
        <h2 className="text-[16px] font-semibold tracking-tight">Shortlist</h2>
        <button aria-label="Close shortlist" className="icon-btn" onClick={() => set({ panel: null })}><X size={18} /></button>
      </div>
      {list.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <Bookmark size={22} className="mx-auto text-[var(--ink-3)]" />
          <p className="mt-3 text-[15px] font-medium">Nothing saved yet</p>
          <p className="mx-auto mt-1 max-w-[30ch] text-[13.5px] leading-snug text-[var(--ink-2)]">{member ? "Shortlist a stand from its profile and it appears here with its hall and booth." : "Members can save stands and plan a route through the hall."}</p>
          {!member && <button className="btn btn-primary mt-5" onClick={() => set({ panel: "join", afterJoin: null })}>Join JazzHQ</button>}
        </div>
      ) : (
        <>
          <ul className="thin-scroll flex-1 overflow-y-auto p-2">
            {list.map((e) => (
              <Row key={e.id} e={e} trailing={
                <span className="flex shrink-0">
                  <button aria-label={`Walk to ${e.name}`} className="icon-btn" onClick={() => { useNav.getState().select(e.id); walkTo(e.id); }}><Footprints size={16} /></button>
                  <button aria-label={`Remove ${e.name}`} className="icon-btn" onClick={() => toggleShortlist(e.id)}><X size={16} /></button>
                </span>
              } />
            ))}
          </ul>
          <p className="border-t border-[var(--line)] px-5 py-2.5 text-[12px] leading-snug text-[var(--ink-2)]">{list.length} stand{list.length === 1 ? "" : "s"} in {event.hall.label}. Your shortlist is not shared with exhibitors.</p>
        </>
      )}
    </section>
  );
}
