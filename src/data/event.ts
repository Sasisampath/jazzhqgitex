import raw from "./gitex-2026-german-pavilion.json";

/**
 * Event data model. Three provenance tiers are kept apart on purpose:
 *  - VERIFIED EVENT DATA   : read from the organiser's public venue map.
 *  - VERIFIED BOOTH DATA   : read from the German Pavilion public directory and its floor-plan markers.
 *  - ILLUSTRATIVE GEOMETRY : everything the engine invents to make a walkable hall (scale, heights, fit-out, neighbours).
 * A future event is added by supplying another file with this shape.
 */

export type Provenance = "verified-event" | "verified-booth" | "illustrative";

export const event = {
  id: "gitex-global-2026",
  name: "GITEX Global 2026",
  dates: "8–11 December 2026",
  venue: "Expo City Dubai",
  hall: { id: "35", label: "Hall 35", zone: "Industry 5.0" },
  section: "German Pavilion",
  sources: {
    venueMap: "https://www.gitex.com/pdf/gitex-global-2026-venue-map-08-10.pdf",
    officialMap: "https://map.gitex.com/",
    directory: "https://gitex.german-pavilion.com/en/sites/exhibitors",
    floorPlan: "https://gitex.german-pavilion.com/en/sites/floorplan",
    checked: "6 December 2026",
  },
  rights: "unconfirmed" as const,
} as const;

export type PlanRect = { x: number; y: number; w: number; h: number };

export type Exhibitor = {
  id: string;
  sourceId: string;
  name: string;
  shortName: string;
  booth: string;
  description: string;
  categories: string[];
  website: string | null;
  sourceUrl: string;
  plan: PlanRect;
  verification: "unclaimed";
};

// Display-only shortening for signage. The full legal name stays on the profile.
const short = (n: string) =>
  n
    .replace(/\s*\|.*$/, "")
    .replace(/\s*\((.*?)\)\s*$/, "")
    .replace(/,?\s+(GmbH|SE|AG|Co\., Ltd\.)$/i, "")
    .replace(/ Asia Pacific Electronic$/, "")
    .replace(/^Germany Trade & Invest$/, "GTAI")
    .trim();

export const exhibitors: Exhibitor[] = (raw as Array<Omit<Exhibitor, "id" | "shortName" | "sourceUrl" | "verification">>).map((e) => ({
  ...e,
  id: e.booth,
  shortName: short(e.name),
  sourceUrl: `https://gitex.german-pavilion.com/en/sites/exhibitors/${e.sourceId}`,
  verification: "unclaimed",
}));

export const exhibitorById = (id: string | null) => exhibitors.find((e) => e.id === id) ?? null;

export const categories = Array.from(new Set(exhibitors.flatMap((e) => e.categories)))
  .map((c) => ({ name: c, count: exhibitors.filter((e) => e.categories.includes(c)).length }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
