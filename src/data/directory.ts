/**
 * People of GITEX: an internal candidate directory, read from `gitex-2026-people.json`.
 *
 * Rules for this file (they restate the notes inside the JSON):
 *  - The JSON is the source of truth. Nothing here adds a name, role or LinkedIn URL.
 *  - A directory profile is not live attendee tracking. It never states that someone is at the
 *    event, where they are, or that they endorse or are affiliated with JazzHQ.
 *  - `physicalBooth` is the company's event listing. These companies are in other halls, so they
 *    are never placed in a German Pavilion booth; the Hall 35 roster stays in `people.ts`.
 *  - Name, designation and company are public. Other fields are for members, and a field that is
 *    null is not shown at all, locked or otherwise.
 *  - A named character walks the hall only when `publicAvatarEnabled` is true for that person.
 *    Until then the hall uses generic guides and the profiles live in the directory.
 */
import raw from "./gitex-2026-people.json";
import { people as exhibitorPeople } from "./people";
import { exhibitorById } from "./event";

/** Announced participants and proposed JazzHQ hosts are kept apart; exhibitor executives are a third group in people.ts. */
export type DirectoryKind = "participant" | "host";

export type DirectoryPerson = {
  id: string;
  name: string;
  designation: string | null;
  company: string | null;
  kind: DirectoryKind;
  status: string;
  /** the company's event listing, not a location for the person */
  companyListing: string | null;
  attendanceNote: string;
  sourceUrl: string | null;
  checked: string;
  publicAvatarEnabled: boolean;
  member: { linkedin: string | null; background: string | null; story: string | null };
};

const STATUS: Record<string, string> = {
  company_announced: "Announced by their company",
  company_announced_indexed: "Announced by their company",
  company_announcement_indexed_on_profile: "Announced by their company",
  self_announced: "Self-announced",
  self_announced_indexed: "Self-announced",
  virtual_host_proposed: "Proposed JazzHQ virtual host",
};

export const directory: DirectoryPerson[] = raw.people.map((p) => ({
  id: p.id,
  name: p.name,
  designation: p.designation,
  company: p.company,
  kind: p.participationStatus === "virtual_host_proposed" ? "host" : "participant",
  status: STATUS[p.participationStatus] ?? "Announced participant",
  companyListing: p.physicalBooth,
  attendanceNote: p.attendanceNote,
  sourceUrl: p.sourceUrl,
  checked: p.sourceCheckedDate ?? raw.checkedDate,
  publicAvatarEnabled: p.publicAvatarEnabled === true && p.avatarConsent === "confirmed",
  member: { linkedin: p.linkedinUrl, background: p.background, story: p.founderStory },
}));

export const directoryById = (id: string | null) => directory.find((p) => p.id === id) ?? null;
export const directoryHasMemberDetails = (p: DirectoryPerson | null) => !!p && Object.values(p.member).some(Boolean);
export const directoryTitle = (p: DirectoryPerson) => (p.kind === "host" ? "Virtual host profile" : "Participant profile");
export const directoryTag = (p: DirectoryPerson) => (p.kind === "host" ? "Proposed virtual host" : "Directory profile");
/** "Designation · Company", leaving out whatever the source does not give. */
export const roleLine = (p: { designation: string | null; company: string | null }) => [p.designation, p.company].filter(Boolean).join(" · ");

/**
 * Local review switch. With NEXT_PUBLIC_PREVIEW_NAMED_AVATARS=1 the four proposed hosts and a few
 * participants walk the hall with name labels so the feature can be checked. It is off by default
 * and must stay off in any public build until each person has agreed to be represented.
 */
export const PREVIEW_NAMED_AVATARS = process.env.NEXT_PUBLIC_PREVIEW_NAMED_AVATARS === "1";
const MAX_NAMED = 8;

/** People who get a named roaming character. Empty unless someone is approved or the preview switch is on. */
export const namedRoamers: DirectoryPerson[] = (PREVIEW_NAMED_AVATARS
  ? [...directory.filter((p) => p.kind === "host"), ...directory.filter((p) => p.kind === "participant")]
  : directory.filter((p) => p.publicAvatarEnabled)
).slice(0, MAX_NAMED);

/** One searchable list across the directory and the Hall 35 exhibitor profiles. */
export type PersonEntry = {
  key: string;
  name: string;
  designation: string | null;
  company: string | null;
  group: "participant" | "host" | "exhibitor";
  /** set for exhibitor profiles: opens the stand's profile */
  exhibitorId: string | null;
  /** set for directory profiles */
  directoryId: string | null;
  locked: boolean;
};

export const personEntries: PersonEntry[] = [
  ...directory.map((p): PersonEntry => ({ key: p.id, name: p.name, designation: p.designation, company: p.company, group: p.kind, exhibitorId: null, directoryId: p.id, locked: directoryHasMemberDetails(p) })),
  ...exhibitorPeople.map((p): PersonEntry => ({ key: p.exhibitorId, name: p.name, designation: p.designation, company: exhibitorById(p.exhibitorId)?.name ?? null, group: "exhibitor", exhibitorId: p.exhibitorId, directoryId: null, locked: Object.values(p.member).some(Boolean) })),
];

/** What the generic roaming guides say. They speak for JazzHQ and never for a listed person. */
export const ROAMER_WELCOME = [
  "Looking for someone? Browse People of GITEX.",
  "Meet the people behind the products.",
  "Find founders and leaders by name.",
];
