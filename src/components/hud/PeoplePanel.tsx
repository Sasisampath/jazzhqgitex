"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, Briefcase, Info, Link2, Lock, Search, UserRound, X } from "lucide-react";
import { directory, directoryById, directoryHasMemberDetails, directoryTag, directoryTitle, personEntries, roleLine, type PersonEntry } from "@/data/directory";
import { event } from "@/data/event";
import { searchPeople } from "@/lib/adapters/search";
import { useNav } from "@/lib/store";
import { shell as rightShell } from "./ExhibitorPanel";

const leftShell = "surface !bg-[var(--paper)] panel-in pointer-events-auto absolute z-20 flex flex-col overflow-hidden md:left-5 md:top-[76px] md:w-[380px] md:max-h-[calc(100dvh-96px)] md:rounded-2xl max-md:inset-x-0 max-md:bottom-0 max-md:top-[64px] max-md:rounded-t-2xl max-md:border-x-0 max-md:border-b-0";

const GROUP_TAG: Record<PersonEntry["group"], string> = { participant: "Participant", host: "JazzHQ host", exhibitor: "Exhibitor" };

/** One person in a list. Name, designation and company are public; the lock marks member-only extras. */
export function PersonRow({ p }: { p: PersonEntry }) {
  const member = useNav((s) => !!s.member);
  const open = () => { const s = useNav.getState(); if (p.exhibitorId) s.openPerson(p.exhibitorId); else if (p.directoryId) s.openDirectory(p.directoryId); };
  return (
    <li>
      <button className="row flex min-h-[60px] w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-left" onClick={open}>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eeecfb] text-[#4a4bd0]"><UserRound size={17} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium text-[var(--ink)]">{p.name}</span>
          <span className="block truncate text-[12.5px] text-[var(--ink-2)]">{roleLine(p) || "Role not listed"}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-[11.5px] text-[var(--ink-2)]">
          {p.exhibitorId ? <span className="font-mono">{p.exhibitorId.replace("H35-", "")}</span> : GROUP_TAG[p.group]}
          {p.locked && !member && <Lock size={12} className="text-[var(--brand)]" aria-label="Some details are for members" />}
        </span>
      </button>
    </li>
  );
}

const FILTERS: { id: "all" | PersonEntry["group"]; label: string }[] = [
  { id: "all", label: "All" },
  { id: "participant", label: "Announced participants" },
  { id: "exhibitor", label: `${event.section} exhibitors` },
  { id: "host", label: "JazzHQ hosts" },
];

/** People of GITEX: the directory list. Opened from a roaming guide or from search. */
export function PeoplePanel() {
  const open = useNav((s) => s.panel === "people");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<(typeof FILTERS)[number]["id"]>("all");
  const list = useMemo(() => (q.trim() ? searchPeople(q) : personEntries).filter((p) => group === "all" || p.group === group), [q, group]);
  if (!open) return null;
  const { set } = useNav.getState();
  return (
    <section className={leftShell} aria-label="People of GITEX">
      <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] py-2.5 pl-5 pr-3">
        <h2 className="text-[16px] font-semibold tracking-tight">People of GITEX</h2>
        <button aria-label="Close People of GITEX" className="icon-btn" onClick={() => set({ panel: null })}><X size={18} /></button>
      </div>
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--line)] px-3 py-1.5">
        <Search size={16} className="ml-2 shrink-0 text-[var(--ink-3)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, role or company" aria-label="Search people" className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--ink-3)]" />
      </div>
      <div className="thin-scroll flex shrink-0 gap-1.5 overflow-x-auto border-b border-[var(--line)] px-4 py-2.5">
        {FILTERS.map((f) => (
          <button key={f.id} aria-pressed={group === f.id} onClick={() => setGroup(f.id)}
            className={`min-h-9 shrink-0 rounded-full border px-3 text-[12.5px] transition-colors ${group === f.id ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[#c9c3b5]"}`}>
            {f.label}
          </button>
        ))}
      </div>
      <ul className="thin-scroll flex-1 overflow-y-auto p-2">
        {list.map((p) => <PersonRow key={p.key} p={p} />)}
        {list.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-[var(--ink-2)]">No one in the directory matches that.</li>}
      </ul>
      <p className="flex items-start gap-2 border-t border-[var(--line)] px-5 py-2.5 text-[12px] leading-snug text-[var(--ink-2)]">
        <Info size={13} className="mt-0.5 shrink-0" />
        {list.length} of {personEntries.length} profiles. A directory of public professional profiles, not live attendance or location.
      </p>
    </section>
  );
}

const ROWS = [
  { key: "linkedin", label: "LinkedIn profile", icon: Link2 },
  { key: "background", label: "Professional background", icon: Briefcase },
  { key: "story", label: "Founder story", icon: BookOpen },
] as const;

/** "H43-P127" reads as "Hall 43, stand P127". */
const listing = (code: string) => { const m = /^H(\d+)-(.+)$/.exec(code); return m ? `Hall ${m[1]}, stand ${m[2]}` : code; };

/** Directory profile, in the same side panel the exhibitor profiles use. */
export function DirectoryPanel() {
  const id = useNav((s) => s.personId);
  const phase = useNav((s) => s.phase);
  const member = useNav((s) => !!s.member);
  const p = directoryById(id);
  if (!p || phase !== "explore") return null;
  const { select, set, requestJoin } = useNav.getState();
  const rows = ROWS.filter((r) => p.member[r.key]);
  const locked = !member && directoryHasMemberDetails(p);
  const source = p.sourceUrl && !/linkedin\.com/.test(p.sourceUrl) ? p.sourceUrl : null;
  const colleagues = p.company ? directory.filter((x) => x.company === p.company && x.id !== p.id).length : 0;
  return (
    <aside key={p.id} className={`${rightShell} md:!bottom-auto md:max-h-[calc(100dvh-96px)]`} aria-label={directoryTitle(p)}>
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 className="text-[19px] font-semibold tracking-tight text-[var(--ink)]">{directoryTitle(p)}</h2>
        <button aria-label="Close profile" className="icon-btn -mr-2" onClick={() => select(null)}><X size={18} /></button>
      </div>
      <div className="thin-scroll flex-1 overflow-y-auto px-5 pb-4">
        <div className="mt-2 flex items-center gap-3.5">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#eeecfb] text-[#4a4bd0]"><UserRound size={30} strokeWidth={1.75} /></span>
          <div className="min-w-0">
            <p className="text-[18px] font-semibold leading-tight tracking-tight text-[var(--ink)]">{p.name}</p>
            {roleLine(p) && <p className="mt-0.5 text-[13.5px] leading-snug text-[var(--ink-2)]">{roleLine(p)}</p>}
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#eeecfb] px-2.5 py-1 text-[11.5px] font-medium text-[#3d3ea8]">
              <Info size={12} />{directoryTag(p)} · Not a live attendee
            </p>
          </div>
        </div>

        <dl className="mt-4 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-white text-[13.5px]">
          <div className="flex gap-3 px-3.5 py-2.5"><dt className="w-[92px] shrink-0 text-[var(--ink-2)]">Status</dt><dd className="text-[var(--ink)]">{p.status}</dd></div>
          {p.companyListing && (
            <div className="flex gap-3 px-3.5 py-2.5"><dt className="w-[92px] shrink-0 text-[var(--ink-2)]">Company listing</dt><dd className="text-[var(--ink)]">{listing(p.companyListing)}<span className="mt-0.5 block text-[12px] leading-snug text-[var(--ink-2)]">The company&rsquo;s event listing, not this person&rsquo;s location. It is outside {event.section}, so it is not in this 3D hall.</span></dd></div>
          )}
        </dl>
        <p className="mt-3 text-[12.5px] leading-snug text-[var(--ink-2)]">{p.attendanceNote} This profile does not mean {p.name} endorses or is affiliated with JazzHQ Navigator.</p>

        {rows.length > 0 && (
          <>
            <div className="mt-4 flex items-center justify-between">
              <h3 className="eyebrow">For JazzHQ members</h3>
              {!member && <span className="text-[11.5px] font-medium text-[#4a4bd0]">{rows.length} locked</span>}
            </div>
            <ul className="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)] bg-white">
              {rows.map(({ key, label, icon: Icon }) => {
                const value = p.member[key]!;
                return (
                  <li key={key} className="px-3.5 py-3">
                    <div className="flex min-h-[26px] items-center gap-3">
                      <Icon size={17} className="shrink-0 text-[var(--ink-2)]" />
                      <span className="flex-1 text-[14px] font-medium text-[var(--ink)]">{label}</span>
                      {!member && <span className="lock-dot" aria-label="Members only"><Lock size={13} strokeWidth={2.4} /></span>}
                    </div>
                    {member && (key === "linkedin"
                      ? <a className="mt-1.5 inline-flex items-center gap-1 pl-[29px] text-[13px] font-medium underline decoration-[#c9c3b5] underline-offset-4" href={value} target="_blank" rel="noreferrer">{decodeURIComponent(value.replace(/^https?:\/\/(www\.)?/, ""))}<ArrowUpRight size={13} /></a>
                      : <p className="mt-1.5 pl-[29px] text-[13.5px] leading-[1.5] text-[var(--ink)]">{value}</p>)}
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {source && (
          <a className="mt-4 inline-flex items-center gap-1 text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)]" href={source} target="_blank" rel="noreferrer">
            Source: {source.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}, checked {p.checked}<ArrowUpRight size={13} />
          </a>
        )}
        {colleagues > 0 && <p className="mt-2 text-[12.5px] text-[var(--ink-2)]">{colleagues} more from {p.company} in the directory.</p>}
      </div>
      <div className="border-t border-[var(--line)] bg-white/50 p-4">
        {locked ? (
          <>
            <button className="btn btn-primary w-full !h-12" onClick={() => requestJoin("directory")}><Lock size={15} />Join JazzHQ to unlock</button>
            <button className="mt-1 w-full py-2 text-center text-[13.5px] font-medium text-[var(--ink)] underline decoration-[#c9c3b5] underline-offset-4" onClick={() => set({ panel: "people", personId: null })}>Back to People of GITEX</button>
          </>
        ) : (
          <>
            <button className="btn btn-quiet w-full !h-12" onClick={() => set({ panel: "people", personId: null })}><ArrowLeft size={16} />People of GITEX</button>
            {member && rows.length > 0 && <p className="mt-2 text-center text-[12px] text-[var(--ink-2)]">Unlocked for members.</p>}
          </>
        )}
      </div>
    </aside>
  );
}
