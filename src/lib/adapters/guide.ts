import { event, type Exhibitor } from "@/data/event";

/**
 * Guide adapter boundary. SimulatedGuide answers only from the public directory record and
 * abstains otherwise. A real agent service implements the same interface server-side
 * (validated identity, disclaimer check, permission-filtered retrieval, citations).
 */
export type Citation = { label: string; url: string };
export type GuideAnswer = { text: string; citations: Citation[]; abstained?: boolean };

export type Contact = { label: string; url: string };

export interface GuideAdapter {
  readonly label: string;
  /** opening line for an exhibitor; states what the guide can and cannot answer */
  intro(e: Exhibitor): string;
  /** questions this guide can answer from its sources for this exhibitor */
  suggestions(e: Exhibitor): string[];
  /** a way to reach the exhibitor, only when the sources give one */
  contact(e: Exhibitor): Contact | null;
  ask(e: Exhibitor, question: string): Promise<GuideAnswer>;
}

export const DISCLAIMER = {
  version: "scope-mvp-01",
  text: "This AI guide is independently created by JazzHQ using available company and product information. It is not an official representative of the exhibitor unless explicitly indicated. Responses may be incomplete or inaccurate; verify important details directly with the exhibitor.",
};

const cite = (e: Exhibitor): Citation[] => [{ label: `German Pavilion directory — ${e.name}`, url: e.sourceUrl }];

const boothNo = (e: Exhibitor) => e.booth.replace(/^H\d+-/, "");
const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

/**
 * The simulated guide's whole knowledge: the public directory record. Pure and synchronous so it
 * can be tested; `SimulatedGuide.ask` adds a short delay to stand in for a network call.
 */
export function answer(e: Exhibitor, q: string): GuideAnswer {
  const t = q.toLowerCase();
  const unknown: GuideAnswer = {
    text: `I don't know, and I won't guess. The public directory entry for ${e.shortName} doesn't cover that. It is a good question to ask at booth ${boothNo(e)}.`,
    citations: cite(e),
    abstained: true,
  };
  // a listed category named in the question can be confirmed, but nothing beyond the listing
  const listed = e.categories.find((c) => t.includes(c.toLowerCase()));
  if (listed)
    return { text: `Yes. The directory lists ${e.shortName} under ${listed}. It gives no detail beyond the listing, so ask at booth ${boothNo(e)} for specifics.`, citations: cite(e) };
  if (/(cost|pric|budget|discount|licen|customer|client|roadmap|revenue|employee|compet|integrat|certif|support|deliver|deploy)/.test(t)) return unknown;
  if (/(where|booth|stand|hall|find|locat)/.test(t))
    return {
      text: `${e.name} is listed at booth ${boothNo(e)} in the ${event.section}, ${event.hall.label} (${event.hall.zone} zone), ${event.venue}. Booth assignments can change, so check the official map on the day.`,
      citations: [...cite(e), { label: "GITEX Global 2026 venue map", url: event.sources.venueMap }],
    };
  if (/(categor|product|area|solution|offer|sell|list)/.test(t))
    return e.categories.length
      ? { text: `In the directory, ${e.shortName} is listed under: ${e.categories.join(", ")}.`, citations: cite(e) }
      : unknown;
  if (/(contact|follow|website|reach|meet|email|talk|connect)/.test(t))
    return e.website
      ? { text: `The directory gives one contact route: their website, ${host(e.website)}. You can also shortlist them and visit booth ${boothNo(e)}.`, citations: [...cite(e), { label: "Company website", url: e.website }] }
      : { text: `I don't have a sourced contact route for ${e.shortName}. Visit booth ${boothNo(e)} or check their directory page.`, citations: cite(e), abstained: true };
  // "what is…" counts only when it is about this company, so an unrelated question is declined
  if (/(what (does|do)\b|who (is|are) (they|this)|what (is|are) (they|this)|about (them|this|the company)|overview|summar|tell me about|describe|company)/.test(t) || t.includes(e.shortName.toLowerCase()))
    return { text: `From their directory entry: “${e.description}”`, citations: cite(e) };
  return unknown;
}

export const SimulatedGuide: GuideAdapter = {
  label: "Simulated guide",
  intro: (e) => `You're at ${e.name}, booth ${boothNo(e)}. I can tell you what they do, what they list and where to find them. I answer only from their public directory entry, and I say so when I don't know.`,
  suggestions: (e) => [
    `What does ${e.shortName} do?`,
    ...(e.categories.length ? ["Which products and solutions do they list?"] : []),
    `Where is booth ${boothNo(e)}?`,
    ...(e.categories.length > 1 ? [`Do they cover ${e.categories[1]}?`] : []),
    ...(e.website ? [`How can I contact ${e.shortName}?`] : []),
  ],
  contact: (e) => (e.website ? { label: `Visit ${host(e.website)}`, url: e.website } : null),
  async ask(e, q) {
    await new Promise((r) => setTimeout(r, 650));
    return answer(e, q);
  },
};
