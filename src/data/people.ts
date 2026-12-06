/**
 * People behind the products: public professional profiles, one per exhibitor.
 *
 * Rules for this file:
 *  - Name and designation are public. Everything under `member` is shown to JazzHQ members only.
 *  - A member field stays null until there is a source for it. Nothing here may be invented.
 *  - The character in the hall is a generic guide model, never a likeness. No exhibitor has yet
 *    permitted an individual avatar; the profile is labelled as virtual, not as a live attendee.
 *  - `basis` records where the name and designation came from. "supplied" means the JazzHQ team
 *    provided it for this internal prototype; `review` lists what should be re-checked before release.
 */
export type PersonKind = "founder" | "executive" | "contact";

export type PersonRecord = {
  exhibitorId: string;
  name: string;
  designation: string;
  kind: PersonKind;
  basis: "company-source" | "supplied";
  sourceUrl: string | null;
  review?: string;
  member: { linkedin: string | null; background: string | null; story: string | null; insights: string | null };
};

const none = { linkedin: null, background: null, story: null, insights: null };

export const people: PersonRecord[] = [
  {
    exhibitorId: "H35-C40", name: "Tom Stanton", designation: "CEO", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.adtran.com/en/newsroom/spokespeople/tom-stanton",
    member: {
      ...none,
      linkedin: "https://www.linkedin.com/in/tom-stanton-b95a6811a",
      background: "Named Adtran's CEO in 2005 and chairman of the board in 2007, after leading its carrier networks division. Earlier roles were at Transcrypt International and E. F. Johnson Company. He holds a degree in computer engineering from Auburn University.",
    },
  },
  {
    exhibitorId: "H35-C41", name: "Timur Özcan", designation: "Founder & CEO", kind: "founder", basis: "company-source",
    sourceUrl: "https://www.neox-networks.com/downloads/NEOX-NETWORKS_Unternehmensprofil_DE.pdf",
    member: {
      ...none,
      linkedin: "https://de.linkedin.com/in/timur-%C3%B6zcan-17a8677",
      insights: "Founded in 2013 and based in Langen near Frankfurt am Main, NEOX NETWORKS specialises in network visibility, monitoring, performance analysis and security.",
    },
  },
  {
    exhibitorId: "H35-C42", name: "Christoph Gulich", designation: "CEO", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.lm-semi.com/about-us/",
    member: {
      ...none,
      story: "The company was founded in Dresden in 2022 by a team with decades of semiconductor and wireless experience, on the belief that next-generation connected devices need a different approach to silicon.",
      insights: "Independent fabless semiconductor company founded in 2022 and headquartered in Dresden, Germany.",
    },
  },
  {
    exhibitorId: "H35-C43", name: "Dr. Khaled Nabbout", designation: "Company contact", kind: "contact", basis: "supplied",
    sourceUrl: "https://gitex.german-pavilion.com/en/sites/exhibitors/146765",
    review: "Listed as a contact on the pavilion page; no company page states a leadership title.",
    member: { ...none, insights: "Headquartered in Regensburg, Germany, with offices in the Middle East and North Africa; the company gives 2013 as its founding year." },
  },
  {
    exhibitorId: "H35-C44", name: "Jamie Dunn", designation: "CEO", kind: "executive", basis: "company-source",
    sourceUrl: "https://lawo.com/company/about-us/",
    member: {
      ...none,
      background: "Joined Lawo in 2011, became a management board member and Deputy CEO in 2024, and was appointed CEO in March 2026.",
      story: "Engineer Peter Lawo founded the company in 1970, initially focused on electronic music and audio devices; his son Philipp Lawo led it from 1999.",
      insights: "Founded in 1970 and headquartered in Rastatt, Germany, where its products are manufactured.",
    },
  },
  {
    exhibitorId: "H35-C45", name: "Veronika Žalica", designation: "Founder & CEO", kind: "founder", basis: "company-source",
    sourceUrl: "https://quadro-consulting.com/about/",
    member: { ...none, insights: "Quadro describes itself as a German-founded software development company, with offices in Bonn, Germany and Belgrade, Serbia." },
  },
  {
    exhibitorId: "H35-C46", name: "Robert Grischany", designation: "Managing Director", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.premiumline-cabling.com/imprint/",
    member: { ...none, insights: "Premium-Line Systems GmbH is based in Raubling, Germany." },
  },
  {
    exhibitorId: "H35-B60", name: "Frank Karlitschek", designation: "Founder & CEO", kind: "founder", basis: "company-source",
    sourceUrl: "https://nextcloud.com/team/",
    member: {
      linkedin: "https://de.linkedin.com/in/frankkarlitschek",
      background: "A long-time open-source developer who began contributing to KDE in 2001. He started the ownCloud project in 2010 and left ownCloud Inc. in April 2016.",
      story: "Nextcloud was started in June 2016 by Frank Karlitschek and Niels Mache with a dozen open-source entrepreneurs and engineers, to help users regain control over their data and communication.",
      insights: "Nextcloud was started in June 2016 and has offices in Berlin and Stuttgart.",
    },
  },
  {
    exhibitorId: "H35-B61", name: "Olaf Scale", designation: "CEO", kind: "executive", basis: "supplied",
    sourceUrl: "https://www.rosenberger.com/company/history/",
    review: "The only page opened names him President of Rosenberger Asia Pacific in a 2022 entry; current title not confirmed.",
    member: {
      ...none,
      story: "The entity was set up in 1997 as Beijing Rosenberger and became Rosenberger Asia Pacific in 2004. The parent group traces back to 1958, when Hans Rosenberger founded the company in Tittmoning, Upper Bavaria.",
      insights: "The Rosenberger Group has more than 15,500 employees worldwide and is headquartered in Fridolfing, Upper Bavaria.",
    },
  },
  {
    exhibitorId: "H35-B62", name: "Ralph Kosztovits", designation: "Partner & Managing Director", kind: "executive", basis: "company-source",
    sourceUrl: "https://josoftware.de/en/company/",
    member: {
      ...none,
      background: "Holds a business administration degree and is one of the three owner-managers of the company.",
      story: "Founded in 1982 and initially an IBM authorised dealer, the company began developing its own industrial software in 1988 and launched cableScout in 1998.",
      insights: "Owner-managed software maker based in Schwäbisch Gmünd, Germany; it says more than 450 network operators in over 20 countries use cableScout.",
    },
  },
  {
    exhibitorId: "H35-B63", name: "Christoph Stulz", designation: "Director", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.stulz.com/en-de/company/imprint/",
    member: {
      ...none,
      story: "STULZ sold its first product in 1947 under founder Albert Stulz. It launched its first climate control unit in 1964 and specialised in precision air conditioning for IT from 1970.",
      insights: "Founded in Hamburg in 1947, the STULZ Group has approximately 8,200 employees worldwide and 35 subsidiaries, including 10 production sites.",
    },
  },
  {
    exhibitorId: "H35-B64", name: "Frank Herold", designation: "CEO", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.beegfs.io/c/thinkparq",
    member: {
      ...none,
      story: "ThinkParQ was established in 2014 as a spin-off from the Fraunhofer Center for High-Performance Computing to bring its technology to practical applications.",
      insights: "ThinkParQ GmbH is headquartered in Kaiserslautern, Germany, and develops the BeeGFS parallel file system.",
    },
  },
  {
    exhibitorId: "H35-B65", name: "Joerg Scholz", designation: "Co-founder & CEO", kind: "founder", basis: "company-source",
    sourceUrl: "https://www.asttecs.com/about-us/",
    member: {
      ...none,
      background: "Has a background in secure communication and has held product, interoperability and solution architect roles; he leads astTECS's European business.",
      story: "astTECS was established in 2007 with the aim of changing the unified communications market using open source technology; its products are built on the Asterisk telephony platform.",
      insights: "The parent company is headquartered in Bengaluru, India; the German entity astTECS GmbH is in Berlin.",
    },
  },
  {
    exhibitorId: "H35-B66-1", name: "Werner Neubauer", designation: "CEO", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.aconnic.com/management/",
    member: {
      ...none,
      background: "Has worked in telecommunications for over 30 years across software development, product management, sales and business development, including international assignments for Ericsson. He joined aconnic in 2006.",
      story: "aconnic is the brand created in 2023 by merging the units of the UET Group. Its roots are ELCON Systemtechnik, founded in 1990, and Albis Technologies, founded in 2008.",
      insights: "aconnic AG is headquartered in Munich and has over 250 employees; its main production site is in Hartmannsdorf, Saxony.",
    },
  },
  {
    exhibitorId: "H35-B66-2", name: "Martin Christoph Plücker", designation: "Managing Director", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.algominds.de/imprint",
    member: { ...none, insights: "AlgoMinds GmbH is based in Mönchengladbach, Germany, and describes itself as an R&D firm that also offers the DevSpells product line." },
  },
  {
    exhibitorId: "H35-B66-3", name: "Adam Sulaiman", designation: "Managing Director", kind: "executive", basis: "company-source",
    sourceUrl: "https://www.dastn.com/imprint",
    member: {
      ...none,
      story: "DastN GmbH was founded in Berlin in 2021; the company says its team knows both sides of the route to Germany because they went through it themselves.",
      insights: "Based in Berlin, DastN places international skilled workers with employers in Germany.",
    },
  },
  {
    exhibitorId: "H35-B66-4", name: "Ahmed Sharaf", designation: "Managing Director", kind: "executive", basis: "company-source",
    sourceUrl: "https://gitex-africa.german-pavilion.com/en/sites/exhibitors/116791",
    member: {
      ...none,
      story: "DeepSource was founded in August 2020 to meet growing demand for high-quality IT services from businesses that struggle to build those capabilities in-house.",
      insights: "DeepSource lists offices in Sharjah, Berlin, Riyadh, Cairo and Fes.",
    },
  },
  {
    exhibitorId: "H35-B66-5", name: "Heiko Tegtmeyer", designation: "Managing Director", kind: "executive", basis: "supplied",
    sourceUrl: "https://www.fame-online.de/de/impressum",
    review: "The imprint names him as the company's legal representative without stating a title.",
    member: {
      ...none,
      story: "FaMe describes itself as an independent software development company focused mainly on building-management solutions since it was founded in 1989.",
      insights: "FaMe Facilities Management Software GmbH is based in Oyten, Germany.",
    },
  },
  {
    exhibitorId: "H35-B67", name: "Robert Hermann", designation: "Managing Director", kind: "executive", basis: "supplied",
    sourceUrl: null,
    review: "A government-portal interview dated August 2026 names Julia Braune as GTAI's CEO since February 2023. Confirm who holds this role today.",
    member: {
      ...none,
      linkedin: "https://de.linkedin.com/in/robert-hermann",
      insights: "GTAI is Germany's economic development agency, with over 50 offices worldwide and main offices in Berlin and Bonn.",
    },
  },
];

export const personFor = (exhibitorId: string | null) => people.find((p) => p.exhibitorId === exhibitorId) ?? null;

/** "Founder profile" for founders and co-founders, "Leadership profile" for executives. */
export const profileTitle = (p: PersonRecord | null) => (!p ? "Founder profile" : p.kind === "founder" ? "Founder profile" : p.kind === "contact" ? "Company contact" : "Leadership profile");

/** True when there is something for members to unlock. */
export const hasMemberDetails = (p: PersonRecord | null) => !!p && Object.values(p.member).some(Boolean);

/** What every guide character says. It speaks for JazzHQ, never for the exhibitor or the named person. */
export const GUIDE_WELCOME = "Meet the people behind the products.";
