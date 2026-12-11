"use client";

import { useState } from "react";
import { Check, CircleDashed } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { categories, exhibitorById } from "@/data/event";
import { DemoAuth } from "@/lib/adapters/auth";
import { DEFAULT_AVATAR, useNav } from "@/lib/store";

const field = "h-12 w-full rounded-xl border border-[var(--input)] bg-white px-3.5 text-[15px] outline-none placeholder:text-[var(--ink-3)] focus:border-[var(--brand)]";
const VALUE = [
  ["Research before you meet", "Ask your JazzHQ guide about each exhibitor and arrive with the right questions left."],
  ["Shortlist and plan", "Save the stands worth your time and see them on the map."],
  ["Stay in the room", "Side events and Jazz Club invitations, where partners make them available."],
];

const JOIN_TITLE: Record<string, string> = {
  research: "Join to research this exhibitor.",
  avatar: "Join to save your avatar.",
};

export function JoinDialog() {
  const open = useNav((s) => s.panel === "join");
  return open ? <JoinForm /> : null;
}

function JoinForm() {
  const afterJoin = useNav((s) => s.afterJoin);
  const about = useNav((s) => (s.afterJoin === "research" ? exhibitorById(s.selectedId) : null));
  const [form, setForm] = useState(() => ({ name: useNav.getState().pending?.name ?? "", role: "", company: "" }));
  const [interests, setInterests] = useState<string[]>([]);
  const close = () => useNav.getState().set({ panel: null, afterJoin: null, pending: null, resume: null });

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form.name.trim()) return;
    const member = await DemoAuth.join({ ...form, name: form.name.trim(), interests });
    useNav.getState().completeJoin(member);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-2xl border-[var(--line)] bg-[var(--paper)] p-0 sm:max-w-[820px]">
        <div className="grid md:grid-cols-[1fr_1.1fr]">
          <div className="border-b border-[var(--line)] bg-[var(--sand)] p-6 md:border-b-0 md:border-r md:p-8">
            <p className="eyebrow">JazzHQ membership</p>
            <DialogTitle className="mt-3 text-[26px] font-semibold leading-[1.1] tracking-tight text-[var(--ink)]">
              {about ? `Join to ask your guide about ${about.shortName}.` : (afterJoin && JOIN_TITLE[afterJoin]) || "Know who to meet before you land."}
            </DialogTitle>
            <ul className="mt-6 space-y-4 max-md:hidden">
              {VALUE.map(([t, d]) => (
                <li key={t} className="flex gap-3">
                  <Check size={16} className="mt-0.5 shrink-0 text-[var(--ok)]" />
                  <span><span className="block text-[14px] font-semibold text-[var(--ink)]">{t}</span><span className="block text-[13px] leading-snug text-[var(--ink-2)]">{d}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <form onSubmit={submit} className="p-6 md:p-8">
            <DialogDescription className="flex items-start gap-2 rounded-lg border border-[var(--line)] bg-white/70 px-3 py-2.5 text-[12.5px] leading-snug text-[var(--ink-2)]">
              <CircleDashed size={15} className="mt-0.5 shrink-0" />
              <span><span className="font-semibold text-[var(--ink)]">Demo sign-in.</span> This creates a profile in this tab only. No account is made and nothing is sent.</span>
            </DialogDescription>
            <div className="mt-5 space-y-3">
              <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Display name</span><input required autoFocus className={field} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" autoComplete="off" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Role</span><input className={field} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Head of IT" autoComplete="off" /></label>
                <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Company</span><input className={field} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Optional" autoComplete="off" /></label>
              </div>
              <fieldset>
                <legend className="mb-2 text-[13px] font-medium">What are you looking for? <span className="font-normal text-[var(--ink-3)]">Optional</span></legend>
                <div className="flex flex-wrap gap-1.5">
                  {categories.slice(0, 8).map((c) => {
                    const on = interests.includes(c.name);
                    return (
                      <button type="button" key={c.name} aria-pressed={on} onClick={() => setInterests(on ? interests.filter((x) => x !== c.name) : [...interests, c.name])}
                        className={`min-h-9 rounded-full border px-3 text-[12.5px] transition-colors ${on ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[#c9c3b5]"}`}>
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
            <button className="btn btn-primary mt-6 w-full !h-12">Continue as demo member</button>
            <button type="button" className="mt-2 w-full py-2 text-center text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)]" onClick={close}>Keep exploring as a guest</button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ProfileDialog() {
  const open = useNav((s) => s.panel === "profile");
  const member = useNav((s) => s.member);
  const count = useNav((s) => s.shortlist.length);
  const close = () => useNav.getState().set({ panel: null });
  if (!member) return null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="rounded-2xl border-[var(--line)] bg-[var(--paper)] p-7 sm:max-w-[420px]">
        <p className="eyebrow">Member profile · Demo</p>
        <DialogTitle className="text-[24px] font-semibold tracking-tight">{member.name}</DialogTitle>
        <DialogDescription className="text-[14px] text-[var(--ink-2)]">{[member.role, member.company].filter(Boolean).join(" · ") || "No role or company added"}</DialogDescription>
        <dl className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)] text-[14px]">
          <div className="flex justify-between py-3"><dt className="text-[var(--ink-2)]">Interests</dt><dd className="max-w-[60%] text-right">{member.interests.join(", ") || "None selected"}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-[var(--ink-2)]">Shortlisted</dt><dd>{count} exhibitor{count === 1 ? "" : "s"}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-[var(--ink-2)]">Shared with exhibitors</dt><dd>Nothing</dd></div>
        </dl>
        <button className="btn btn-quiet mt-2 w-full" onClick={async () => { await DemoAuth.signOut(); useNav.getState().set({ member: null, avatar: DEFAULT_AVATAR, shortlist: [], accepted: {}, panel: null, guide: null }); }}>End demo session</button>
      </DialogContent>
    </Dialog>
  );
}

export function ClaimDialog() {
  const open = useNav((s) => s.panel === "claim");
  const id = useNav((s) => s.selectedId);
  const pending = useNav((s) => (id ? s.claims[id] : undefined));
  const e = exhibitorById(id);
  const [form, setForm] = useState({ email: "", role: "" });
  const close = () => useNav.getState().set({ panel: null });
  if (!e) return null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="rounded-2xl border-[var(--line)] bg-[var(--paper)] p-7 sm:max-w-[460px]">
        <p className="eyebrow">Profile claim · Demo</p>
        {pending ? (
          <>
            <DialogTitle className="text-[23px] font-semibold leading-tight tracking-tight">Request recorded for {e.shortName}.</DialogTitle>
            <DialogDescription className="text-[14.5px] leading-[1.55] text-[var(--ink)]">Status: <span className="font-semibold">pending review</span>. In production a JazzHQ reviewer confirms that you represent the company before anything changes. The profile stays marked as unclaimed until then.</DialogDescription>
            <p className="text-[12.5px] text-[var(--ink-2)]">This demo kept the request in this tab. Nothing was sent.</p>
            <button className="btn btn-primary mt-1 w-full" onClick={close}>Done</button>
          </>
        ) : (
          <form onSubmit={(ev) => { ev.preventDefault(); useNav.getState().set({ claims: { ...useNav.getState().claims, [e.id]: "pending-review" } }); }}>
            <DialogTitle className="text-[23px] font-semibold leading-tight tracking-tight">Claim the {e.shortName} profile</DialogTitle>
            <DialogDescription className="mt-2 text-[14.5px] leading-[1.55] text-[var(--ink-2)]">Verified representatives can correct their profile and manage their guide. Every claim is reviewed by a person — submitting does not verify the profile.</DialogDescription>
            <div className="mt-5 space-y-3">
              <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Work email</span><input required type="email" className={field} value={form.email} onChange={(ev) => setForm({ ...form, email: ev.target.value })} placeholder={`you@${(e.website ?? "company.com").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "")}`} autoComplete="off" /></label>
              <label className="block"><span className="mb-1.5 block text-[13px] font-medium">Your role</span><input required className={field} value={form.role} onChange={(ev) => setForm({ ...form, role: ev.target.value })} placeholder="e.g. Marketing lead" autoComplete="off" /></label>
            </div>
            <button className="btn btn-primary mt-5 w-full !h-12">Request verification</button>
            <p className="mt-3 text-center text-[12.5px] text-[var(--ink-2)]">Demo only — the request stays in this tab.</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
