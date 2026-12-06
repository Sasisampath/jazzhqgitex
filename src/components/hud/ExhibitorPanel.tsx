"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, Bookmark, BookmarkCheck, Briefcase, Building2, ChevronRight, CircleDashed, Footprints, Info, Link2, Lock, MessageSquareText, Send, UserRound, X } from "lucide-react";
import { event, exhibitorById, type Exhibitor } from "@/data/event";
import { hasMemberDetails, personFor, profileTitle } from "@/data/people";
import { boothById, guides } from "@/lib/layout";
import { DISCLAIMER, SimulatedGuide, type GuideAnswer } from "@/lib/adapters/guide";
import { live, useNav } from "@/lib/store";

export const shell = "surface !bg-[var(--paper)] panel-in pointer-events-auto absolute z-30 flex flex-col overflow-hidden md:right-5 md:top-[76px] md:bottom-5 md:w-[400px] md:rounded-2xl max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[68dvh] max-md:rounded-t-2xl max-md:border-x-0 max-md:border-b-0";

export function walkTo(id: string) {
  const b = boothById(id);
  if (!b) return;
  live.teleport = b.approach;
  // face the booth's profile character when it has one, otherwise the middle of the stand
  const g = guides.find((x) => x.id === id);
  const dx = (g ? g.x : b.rect.x) - b.approach[0], dz = (g ? g.z : b.rect.z) - b.approach[1];
  live.cam.yaw = Math.atan2(-dx, -dz);
  live.cam.pitch = 0.28;
  useNav.getState().set({ view: "3d", panel: null });
}

function Monogram({ e }: { e: Exhibitor }) {
  const b = boothById(e.id);
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-xl text-[17px] font-semibold text-white" style={{ background: b?.accent ?? "#1f2430" }}>
      {e.shortName.replace(/[^A-Za-z0-9 ]/g, "").split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
    </span>
  );
}

function Profile({ e }: { e: Exhibitor }) {
  const member = useNav((s) => s.member);
  const saved = useNav((s) => s.shortlist.includes(e.id));
  const claim = useNav((s) => s.claims[e.id]);
  const { select, research, toggleShortlist, set } = useNav.getState();
  return (
    <>
      <div className="flex items-start gap-3.5 px-5 pt-5">
        <Monogram e={e} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold leading-tight tracking-tight text-[var(--ink)]">{e.name}</h2>
          <p className="mt-1 text-[13.5px] text-[var(--ink-2)]">{event.hall.label} · Booth {e.booth.replace("H35-", "")} · {event.section}</p>
        </div>
        <button aria-label="Close profile" className="icon-btn -mr-2 -mt-2" onClick={() => select(null)}><X size={18} /></button>
      </div>

      <div className="thin-scroll flex-1 overflow-y-auto px-5 pb-4">
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--line)] bg-white/60 px-3 py-2.5">
          <CircleDashed size={16} className="mt-0.5 shrink-0 text-[var(--ink-3)]" />
          <p className="text-[12.5px] leading-snug text-[var(--ink-2)]">
            <span className="font-semibold text-[var(--ink)]">{claim ? "Claim pending review" : "Unclaimed profile"}</span> — built by JazzHQ from public sources. Not verified by the exhibitor.
          </p>
        </div>

        <p className="mt-5 text-[15px] leading-[1.55] text-[var(--ink)]">{e.description}</p>

        {personFor(e.id) && (
          <button className="mt-5 flex min-h-12 w-full items-center gap-3 rounded-xl border border-[var(--line)] bg-white px-3.5 text-left hover:border-[#c9c3b5]" onClick={() => useNav.getState().openPerson(e.id)}>
            <UserRound size={17} className="text-[var(--brand)]" />
            <span className="flex-1 text-[14px] font-medium text-[var(--ink)]">People behind the products</span>
            <ChevronRight size={16} className="text-[var(--ink-3)]" />
          </button>
        )}

        <h3 className="eyebrow mt-6">Products and solutions</h3>
        <ul className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)]">
          {e.categories.map((c) => <li key={c} className="py-2.5 text-[14px] text-[var(--ink)]">{c}</li>)}
        </ul>

        <div className="mt-5 flex flex-col gap-1.5 text-[13px]">
          {e.website && <a className="inline-flex items-center gap-1 font-medium text-[var(--ink)] underline decoration-[#c9c3b5] underline-offset-4 hover:decoration-[var(--ink)]" href={e.website} target="_blank" rel="noreferrer">{e.website.replace(/^https?:\/\/(www\.)?/, "")}<ArrowUpRight size={14} /></a>}
          <a className="inline-flex items-center gap-1 text-[var(--ink-2)] hover:text-[var(--ink)]" href={e.sourceUrl} target="_blank" rel="noreferrer">Source: German Pavilion directory, checked {event.sources.checked}<ArrowUpRight size={13} /></a>
        </div>

        <button className="mt-6 text-[13px] text-[var(--ink-2)] underline decoration-[#c9c3b5] underline-offset-4 hover:text-[var(--ink)]" onClick={() => set({ panel: "claim" })}>
          {claim ? "View your claim request" : `Work at ${e.shortName}? Claim this profile`}
        </button>
      </div>

      <div className="border-t border-[var(--line)] bg-white/50 p-4">
        <button className="btn btn-primary w-full !h-12" onClick={research}>
          {member ? <MessageSquareText size={17} /> : <Lock size={15} />} Research this exhibitor
        </button>
        {!member && <p className="mt-2 text-center text-[12px] text-[var(--ink-2)]">AI guide research is for JazzHQ members. Joining takes a minute.</p>}
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button className="btn btn-quiet" aria-pressed={saved} onClick={() => toggleShortlist(e.id)}>{saved ? <BookmarkCheck size={16} className="text-[var(--ok)]" /> : <Bookmark size={16} />}{saved ? "Shortlisted" : "Shortlist"}</button>
          <button className="btn btn-quiet" onClick={() => walkTo(e.id)}><Footprints size={16} />Walk me there</button>
        </div>
      </div>
    </>
  );
}

const FOUNDER_ROWS = [
  { key: "linkedin", label: "LinkedIn profile", icon: Link2 },
  { key: "background", label: "Professional background", icon: Briefcase },
  { key: "story", label: "Founder story", icon: BookOpen },
  { key: "insights", label: "Company insights", icon: Building2 },
] as const;

/**
 * Founder / co-founder profile. Public preview: verified name, designation, company.
 * Everything else is for members. With no verified record the panel is a labelled layout preview.
 */
function Founder({ e }: { e: Exhibitor }) {
  const member = useNav((s) => s.member);
  const { select, set, requestJoin } = useNav.getState();
  const p = personFor(e.id);
  const rows = FOUNDER_ROWS.filter((r) => p?.member[r.key]);
  const locked = !member && hasMemberDetails(p);
  return (
    <>
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 className="text-[19px] font-semibold tracking-tight text-[var(--ink)]">{profileTitle(p)}</h2>
        <button aria-label="Close founder profile" className="icon-btn -mr-2" onClick={() => select(null)}><X size={18} /></button>
      </div>
      <div className="thin-scroll flex-1 overflow-y-auto px-5 pb-4">
        <div className="mt-2 flex items-center gap-3.5">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#eeecfb] text-[#4a4bd0]"><UserRound size={30} strokeWidth={1.75} /></span>
          <div className="min-w-0">
            <p className="text-[18px] font-semibold leading-tight tracking-tight text-[var(--ink)]">{p ? p.name : "JazzHQ guide"}</p>
            <p className="mt-0.5 text-[13.5px] leading-snug text-[var(--ink-2)]">{p ? `${p.designation} · ${e.name}` : e.name}</p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#eeecfb] px-2.5 py-1 text-[11.5px] font-medium text-[#3d3ea8]">
              <Info size={12} />{p ? "Virtual profile · Not a live attendee" : "Founder details not yet verified"}
            </p>
          </div>
        </div>
        {!p && (
          <p className="mt-3.5 text-[12.5px] leading-snug text-[var(--ink-2)]">
            A JazzHQ guide is standing in until {e.shortName} confirms who to show here. Founder names and roles appear only once verified.
          </p>
        )}
        {p && (
          <p className="mt-3.5 text-[12.5px] leading-snug text-[var(--ink-2)]">
            The character in the hall is a generic guide, not a likeness, and does not speak for {p.name}.
          </p>
        )}
        {rows.length > 0 && (
          <>
            <div className="mt-4 flex items-center justify-between">
              <h3 className="eyebrow">For JazzHQ members</h3>
              {!member && <span className="text-[11.5px] font-medium text-[#4a4bd0]">{rows.length} locked</span>}
            </div>
            <ul className="mt-2 divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)] bg-white">
              {rows.map(({ key, label, icon: Icon }) => {
                const value = p!.member[key]!;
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
      </div>
      <div className="border-t border-[var(--line)] bg-white/50 p-4">
        {!locked ? (
          <>
            <button className="btn btn-primary w-full !h-12" onClick={() => set({ person: false })}>View {e.shortName} profile</button>
            {member && rows.length > 0 && <p className="mt-2 text-center text-[12px] text-[var(--ink-2)]">Unlocked for members.</p>}
          </>
        ) : (
          <>
            <p className="mb-3 text-center text-[13px] leading-snug text-[var(--ink-2)]">Keep exploring freely. Members also meet the people behind the products.</p>
            <button className="btn btn-primary w-full !h-12" onClick={() => requestJoin("person")}><Lock size={15} />Join JazzHQ to unlock</button>
            <button className="mt-1 w-full py-2 text-center text-[13.5px] font-medium text-[var(--ink)] underline decoration-[#c9c3b5] underline-offset-4" onClick={() => select(null)}>Continue as guest</button>
          </>
        )}
      </div>
    </>
  );
}

type Msg = { from: "you" | "guide"; text: string; answer?: GuideAnswer };
const threads: Record<string, Msg[]> = {};

function Chat({ e }: { e: Exhibitor }) {
  const saved = useNav((s) => s.shortlist.includes(e.id));
  const { set, toggleShortlist } = useNav.getState();
  const [msgs, setMsgs] = useState<Msg[]>(threads[e.id] ?? []);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { threads[e.id] = msgs; end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy, e.id]);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setText("");
    setMsgs((m) => [...m, { from: "you", text: q.trim() }]);
    setBusy(true);
    const answer = await SimulatedGuide.ask(e, q);
    setMsgs((m) => [...m, { from: "guide", text: answer.text, answer }]);
    setBusy(false);
  };

  return (
    <>
      <div className="flex items-center gap-2 border-b border-[var(--line)] px-3 py-3">
        <button aria-label="Back to profile" className="icon-btn" onClick={() => set({ guide: null })}><ArrowLeft size={18} /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-tight">JazzHQ guide · {e.shortName}</p>
          <p className="text-[12px] text-[var(--ink-2)]">Independent of the exhibitor · Simulated demo</p>
        </div>
        <button aria-label={saved ? "Remove from shortlist" : "Shortlist exhibitor"} className="icon-btn" onClick={() => toggleShortlist(e.id)}>{saved ? <BookmarkCheck size={18} className="text-[var(--ok)]" /> : <Bookmark size={18} />}</button>
      </div>

      <div className="thin-scroll flex-1 space-y-4 overflow-y-auto px-5 py-5">
        <div className="max-w-[92%] text-[14.5px] leading-[1.55] text-[var(--ink)]">
          I can help you prepare for booth {e.booth.replace("H35-", "")}. I answer from sources and say so when I don&apos;t know.
        </div>
        {msgs.map((m, i) =>
          m.from === "you" ? (
            <div key={i} className="fade ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[var(--ink)] px-3.5 py-2.5 text-[14.5px] leading-snug text-white">{m.text}</div>
          ) : (
            <div key={i} className="fade max-w-[94%]">
              <p className="text-[14.5px] leading-[1.55] text-[var(--ink)]">{m.text}</p>
              {m.answer?.abstained && <p className="mt-1.5 text-[12px] font-medium text-[var(--ink-2)]">No sourced answer available</p>}
              <ol className="mt-2.5 space-y-1 border-l-2 border-[var(--line)] pl-3">
                {m.answer?.citations.map((c, j) => (
                  <li key={j} className="text-[12px] leading-snug text-[var(--ink-2)]">
                    <span className="mr-1.5 font-mono text-[10.5px] text-[var(--ink-3)]">[{j + 1}]</span>
                    <a href={c.url} target="_blank" rel="noreferrer" className="underline decoration-[#c9c3b5] underline-offset-2 hover:text-[var(--ink)]">{c.label}</a>
                  </li>
                ))}
              </ol>
            </div>
          ),
        )}
        {busy && <div className="flex gap-1 py-1" aria-label="Guide is answering">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 animate-pulse rounded-full bg-[var(--ink-3)]" style={{ animationDelay: `${i * 0.18}s` }} />)}</div>}
        <div ref={end} />
      </div>

      <div className="border-t border-[var(--line)] bg-white/50 p-3">
        <div className="thin-scroll -mx-3 mb-2.5 flex gap-2 overflow-x-auto px-3 pb-1">
          {SimulatedGuide.suggestions(e).map((q) => (
            <button key={q} disabled={busy} onClick={() => ask(q)} className="shrink-0 rounded-full border border-[var(--line)] bg-white px-3.5 py-2 text-[13px] text-[var(--ink)] transition-colors hover:border-[#c9c3b5] disabled:opacity-50">{q}</button>
          ))}
        </div>
        <form className="flex items-center gap-2" onSubmit={(ev) => { ev.preventDefault(); ask(text); }}>
          <input value={text} onChange={(ev) => setText(ev.target.value)} placeholder={`Ask about ${e.shortName}`} aria-label="Your question" className="h-12 min-w-0 flex-1 rounded-xl border border-[var(--input)] bg-white px-3.5 text-[15px] outline-none placeholder:text-[var(--ink-3)] focus:border-[var(--brand)]" />
          <button aria-label="Send" disabled={busy || !text.trim()} className="btn btn-primary !w-12 !px-0 disabled:!cursor-default"><Send size={17} /></button>
        </form>
        <button className="mt-2 w-full py-1.5 text-center text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)]" onClick={() => useNav.getState().select(null)}>Return to exhibition</button>
      </div>
    </>
  );
}

function Disclaimer({ e }: { e: Exhibitor }) {
  const { set, select } = useNav.getState();
  return (
    <div className="flex h-full flex-col">
      <div className="thin-scroll flex-1 overflow-y-auto px-5 pt-6">
        <p className="eyebrow">Before you start</p>
        <h2 className="mt-2 text-[22px] font-semibold leading-[1.15] tracking-tight">This guide is independent of {e.shortName}.</h2>
        <p className="mt-4 text-[15px] leading-[1.6] text-[var(--ink)]">{DISCLAIMER.text}</p>
        <p className="mt-4 text-[13px] leading-snug text-[var(--ink-2)]">In this demo the guide is simulated and answers only from the public directory entry. Your acceptance is kept in this tab and is not sent anywhere.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--line)] bg-white/50 p-4">
        <button className="btn btn-quiet !h-12" onClick={() => select(null)}>Decline</button>
        <button className="btn btn-primary !h-12" onClick={() => set({ accepted: { ...useNav.getState().accepted, [e.id]: new Date().toISOString() }, guide: "chat" })}>Accept and continue</button>
      </div>
    </div>
  );
}

export function ExhibitorPanel() {
  const id = useNav((s) => s.selectedId);
  const guide = useNav((s) => s.guide);
  const phase = useNav((s) => s.phase);
  const person = useNav((s) => s.person);
  const e = exhibitorById(id);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") { const s = useNav.getState(); if (s.panel) s.set({ panel: null }); else if (s.guide) s.set({ guide: null }); else s.select(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!e || phase !== "explore") return null;
  return (
    <aside key={e.id + (guide ?? "") + (person ? "p" : "")} className={`${shell} ${person && !guide ? "md:!bottom-auto md:max-h-[calc(100dvh-96px)]" : ""}`} aria-label={person ? profileTitle(personFor(e.id)) : `${e.name} profile`}>
      {guide === "disclaimer" ? <Disclaimer e={e} /> : guide === "chat" ? <Chat e={e} /> : person ? <Founder e={e} /> : <Profile e={e} />}
    </aside>
  );
}
