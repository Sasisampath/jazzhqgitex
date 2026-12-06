import Fuse from "fuse.js";
import { exhibitors, type Exhibitor } from "@/data/event";
import { personEntries, type PersonEntry } from "@/data/directory";

/** Search adapter boundary. Keyword ranking with Fuse.js — not semantic retrieval. */
const byName = new Fuse(exhibitors, { keys: ["name", "booth"], threshold: 0.35, ignoreLocation: true });
const byNeed = new Fuse(exhibitors, {
  keys: [{ name: "name", weight: 2 }, { name: "categories", weight: 1.5 }, { name: "description", weight: 1 }, "booth"],
  threshold: 0.42,
  ignoreLocation: true,
  useExtendedSearch: false,
});

export function searchExhibitors(query: string, opts: { member: boolean; category: string | null }): Exhibitor[] {
  const q = query.trim();
  let list = exhibitors;
  if (q) {
    const fuse = opts.member ? byNeed : byName;
    const STOP = new Set(["for", "the", "and", "with", "that", "who", "can", "need", "want", "looking", "help", "our", "from", "into", "are", "data"]);
    const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    const hits = new Map<string, { e: Exhibitor; s: number }>();
    for (const term of opts.member && words.length > 1 ? [q, ...words] : [q])
      for (const r of fuse.search(term)) {
        const prev = hits.get(r.item.id);
        const s = 1 - (r.score ?? 1);
        hits.set(r.item.id, { e: r.item, s: (prev?.s ?? 0) + s });
      }
    const ranked = [...hits.values()].sort((a, b) => b.s - a.s);
    // keep the clear matches rather than every stand that shares one loose word
    list = ranked.filter((h) => h.s >= (ranked[0]?.s ?? 0) * 0.55).map((h) => h.e);
  } else list = [...exhibitors].sort((a, b) => a.name.localeCompare(b.name));
  return opts.category ? list.filter((e) => e.categories.includes(opts.category!)) : list;
}

/** People search: public fields only (name, designation, company). Member-only fields are never indexed. */
const byPerson = new Fuse(personEntries, { keys: [{ name: "name", weight: 2 }, "designation", "company"], threshold: 0.3, ignoreLocation: true });

export function searchPeople(query: string): PersonEntry[] {
  const q = query.trim();
  return q.length < 2 ? [] : byPerson.search(q).map((r) => r.item);
}
