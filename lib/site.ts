export const SITE = {
  name: "VentureCape",
  url: (process.env.APP_URL ?? "https://theventurecape.com").replace(/\/$/, ""),
  slogan: "Every Venture Needs a Cape",
  secondarySlogan: "Opportunity Has No Borders",
  parent: "One United Enterprise LLC",
  representative: "De'Aris Henry",
  representativeTitle: "Network Capitalist",
  description:
    "VentureCape is a relationship-driven strategic commercial development firm: opportunity sourcing, authorized introductions and placement of client-approved proposals.",
  minimumOpportunityUsd: 250_000,
  /** Public contact email is only shown once configured (spec: do not advertise unconfigured address). */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
  proposalsEmail: process.env.NEXT_PUBLIC_PROPOSALS_EMAIL || null,
  /** Staging/preview: SITE_NOINDEX=1 makes every page noindex and robots.txt disallow all. */
  noindex: process.env.SITE_NOINDEX === "1",
} as const;

export const NAV = [
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/founder-philosophy", label: "Philosophy" },
  { href: "/resources", label: "Resources" },
  { href: "/calculator", label: "Calculator" },
  { href: "/contact", label: "Contact" },
] as const;

export const DISCLAIMER =
  "VentureCape is not a registered broker-dealer, funding portal, investment adviser, lender, talent or employment agency, law firm or accounting firm, and does not guarantee any result, introduction, funding or counterparty. Nothing on this website is legal, tax, investment or accounting advice.";
