/**
 * Canonical service catalog (54 proposed services across 5 categories).
 *
 * Every service is PROPOSED and subject to capability and compliance approval
 * by the owner. Keywords are seeds only — no search volume / difficulty data
 * has been verified (see `keywordMetrics` in each content file).
 *
 * `complianceFlags` drive gating: services carrying a regulated flag are never
 * given an automated compensation illustration and require human review.
 */

export type CategorySlug =
  | "business-growth"
  | "capital-readiness"
  | "ip-and-assets"
  | "entertainment"
  | "corporate-and-global";

export type ComplianceFlag =
  | "securities" // capital raising / investor introductions / M&A — broker-dealer risk
  | "lending" // loans, advances, financing arrangements
  | "debt_recovery" // recovery of funds, collections, claims
  | "talent_employment" // talent agency / employment agency / executive search licensing
  | "publicity_rights" // name, image, likeness, voice
  | "cross_border" // export controls, sanctions, foreign law
  | "government_procurement" // public contracting rules, lobbying, anti-corruption
  | "digital_assets" // tokens / crypto / NFTs — securities & money transmission risk
  | "ip_legal"; // patent / trademark / copyright — requires licensed counsel

/** Flags that block any automated compensation illustration. */
export const REGULATED_FLAGS: ReadonlySet<ComplianceFlag> = new Set<ComplianceFlag>([
  "securities",
  "lending",
  "debt_recovery",
  "talent_employment",
  "cross_border",
  "government_procurement",
  "digital_assets",
]);

export interface Category {
  slug: CategorySlug;
  name: string;
  shortDescription: string;
}

export interface Service {
  slug: string;
  name: string;
  category: CategorySlug;
  primaryKeyword: string;
  complianceFlags: ComplianceFlag[];
}

export const CATEGORIES: Category[] = [
  {
    slug: "business-growth",
    name: "Business Growth",
    shortDescription:
      "Relationships, partnerships, distribution and commercial opportunities that help a business grow.",
  },
  {
    slug: "capital-readiness",
    name: "Capital Readiness",
    shortDescription:
      "Preparing a business to be understood by capital providers — readiness, not brokerage or lending.",
  },
  {
    slug: "ip-and-assets",
    name: "IP & Assets",
    shortDescription:
      "Commercializing intellectual property and income-producing assets through licensing and partnerships.",
  },
  {
    slug: "entertainment",
    name: "Entertainment",
    shortDescription:
      "Business development for music, film, media, sponsorship and creator-led brands.",
  },
  {
    slug: "corporate-and-global",
    name: "Corporate & Global",
    shortDescription:
      "Executive relationships, alliances, distribution and international commercial development.",
  },
];

const s = (
  category: CategorySlug,
  name: string,
  complianceFlags: ComplianceFlag[] = [],
): Service => {
  const slug = name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return {
    slug,
    name,
    category,
    primaryKeyword: `${name.toLowerCase()} services`,
    complianceFlags,
  };
};

export const SERVICES: Service[] = [
  // Business growth (13)
  s("business-growth", "Business Growth Consulting"),
  s("business-growth", "Strategic Business Development"),
  s("business-growth", "Startup Advisory"),
  s("business-growth", "Business Scaling"),
  s("business-growth", "Strategic Partnerships"),
  s("business-growth", "Joint Venture Development", ["securities"]),
  s("business-growth", "Business Networking"),
  s("business-growth", "Opportunity Sourcing"),
  s("business-growth", "Corporate Development", ["securities"]),
  s("business-growth", "Business Expansion"),
  s("business-growth", "Market Entry", ["cross_border"]),
  s("business-growth", "Revenue Growth"),
  s("business-growth", "Commercial Proposal Placement"),
  // Capital readiness (9)
  s("capital-readiness", "Capital Readiness", ["securities"]),
  s("capital-readiness", "Venture Capital Connections", ["securities"]),
  s("capital-readiness", "Angel Investor Connections", ["securities"]),
  s("capital-readiness", "Private Equity Readiness", ["securities"]),
  s("capital-readiness", "Business Financing Readiness", ["lending"]),
  s("capital-readiness", "Strategic Investment Partnerships", ["securities"]),
  s("capital-readiness", "Financial Recovery Opportunities", ["debt_recovery"]),
  s("capital-readiness", "Alternative Funding Strategies", ["lending", "securities"]),
  s("capital-readiness", "Acquisition Financing Readiness", ["lending", "securities"]),
  // IP and assets (12)
  s("ip-and-assets", "Intellectual Property Commercialization", ["ip_legal"]),
  s("ip-and-assets", "Invention Commercialization", ["ip_legal"]),
  s("ip-and-assets", "Patent Licensing", ["ip_legal"]),
  s("ip-and-assets", "Trademark Commercialization", ["ip_legal"]),
  s("ip-and-assets", "Copyright Monetization", ["ip_legal"]),
  s("ip-and-assets", "Royalty Development", ["ip_legal"]),
  s("ip-and-assets", "Likeness Monetization", ["publicity_rights"]),
  s("ip-and-assets", "Digital Asset Commercialization", ["digital_assets", "ip_legal"]),
  s("ip-and-assets", "Software Commercialization", ["ip_legal"]),
  s("ip-and-assets", "Product Licensing", ["ip_legal"]),
  s("ip-and-assets", "Brand Licensing", ["ip_legal"]),
  s("ip-and-assets", "Asset Monetization"),
  // Entertainment (10)
  s("entertainment", "Music Business Development"),
  s("entertainment", "Record Label Connections", ["talent_employment"]),
  s("entertainment", "Music Advance Readiness", ["lending"]),
  s("entertainment", "Music Publishing Development", ["ip_legal"]),
  s("entertainment", "Entertainment Partnerships"),
  s("entertainment", "Film Business Development", ["securities"]),
  s("entertainment", "Sponsorship Development"),
  s("entertainment", "Celebrity Brand Development", ["publicity_rights", "talent_employment"]),
  s("entertainment", "Influencer Business Development", ["publicity_rights", "talent_employment"]),
  s("entertainment", "Media Commercialization"),
  // Corporate and global (10)
  s("corporate-and-global", "Executive Connections", ["talent_employment"]),
  s("corporate-and-global", "Strategic Talent Development", ["talent_employment"]),
  s("corporate-and-global", "Advisory Board Development"),
  s("corporate-and-global", "Business Acquisitions", ["securities"]),
  s("corporate-and-global", "Mergers and Strategic Alliances", ["securities"]),
  s("corporate-and-global", "International Business Development", ["cross_border"]),
  s("corporate-and-global", "Global Strategic Partnerships", ["cross_border"]),
  s("corporate-and-global", "Distribution Partnerships"),
  s("corporate-and-global", "Government Contracting Readiness", ["government_procurement"]),
  s("corporate-and-global", "Commercial Contract Opportunities"),
];

export function getService(slug: string): Service | undefined {
  return SERVICES.find((x) => x.slug === slug);
}

export function getCategory(slug: string): Category | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function servicesInCategory(slug: CategorySlug): Service[] {
  return SERVICES.filter((x) => x.category === slug);
}

export function isRegulated(service: Service): boolean {
  return service.complianceFlags.some((f) => REGULATED_FLAGS.has(f));
}
