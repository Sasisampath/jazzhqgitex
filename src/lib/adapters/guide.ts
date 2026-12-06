import { event, type Exhibitor } from "@/data/event";

/**
 * Guide adapter boundary. SimulatedGuide answers only from the public directory record and
 * abstains otherwise. A real agent service implements the same interface server-side
 * (validated identity, disclaimer check, permission-filtered retrieval, citations).
 */
export type Citation = { label: string; url: string };
export type GuideAnswer = { text: string; citations: Citation[]; abstained?: boolean };

export interface GuideAdapter {
  readonly label: string;
  suggestions(e: Exhibitor): string[];
  ask(e: Exhibitor, question: string): Promise<GuideAnswer>;
}

export const DISCLAIMER = {
  version: "scope-mvp-01",
  text: "This AI guide is independently created by JazzHQ using available company and product information. It is not an official representative of the exhibitor unless explicitly indicated. Responses may be incomplete or inaccurate; verify important details directly with the exhibitor.",
};

const cite = (e: Exhibitor): Citation[] => [{ label: `German Pavilion directory — ${e.name}`, url: e.sourceUrl }];

export const SimulatedGuide: GuideAdapter = {
  label: "Simulated guide",
  suggestions: (e) => [`What does ${e.shortName} do?`, "Which product areas do they list?", "Where is the booth?", "How can I follow up with them?"],
  async ask(e, q) {
    await new Promise((r) => setTimeout(r, 650));
    const t = q.toLowerCase();
    const unknown: GuideAnswer = {
      text: `I don't have a sourced answer to that. This simulated guide only knows the public directory entry for ${e.shortName} — pricing, roadmaps, customers and anything else are best asked at booth ${e.booth}.`,
      citations: cite(e),
      abstained: true,
    };
    if (/(cost|pric|budget|discount|licen|customer|client|roadmap|revenue|employee|compet|integrat|certif|support|deliver|deploy)/.test(t)) return unknown;
    if (/(where|booth|stand|hall|find|locat)/.test(t))
      return {
        text: `${e.name} is listed at booth ${e.booth} in the ${event.section}, ${event.hall.label} (${event.hall.zone} zone), ${event.venue}. Booth assignments can change — check the official map on the day.`,
        citations: [...cite(e), { label: "GITEX Global 2026 venue map", url: event.sources.venueMap }],
      };
    if (/(categor|product|area|solution|offer|sell|list)/.test(t))
      return { text: `In the directory, ${e.shortName} is listed under: ${e.categories.join(", ")}.`, citations: cite(e) };
    if (/(contact|follow|website|reach|meet|email|talk)/.test(t))
      return e.website
        ? { text: `The directory links to ${e.website.replace(/^https?:\/\//, "")}. The simplest follow-up is to add them to your shortlist and visit booth ${e.booth}.`, citations: [...cite(e), { label: "Company website", url: e.website }] }
        : { text: `I don't have a sourced contact route for ${e.shortName}. Visit booth ${e.booth} or check their directory page.`, citations: cite(e), abstained: true };
    if (/(what (does|do|is|are)|who (is|are)|about|overview|summar|tell me|describe|company)/.test(t))
      return { text: `From their directory entry: “${e.description}”`, citations: cite(e) };
    return unknown;
  },
};
