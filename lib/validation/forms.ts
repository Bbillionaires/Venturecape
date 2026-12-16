import { z } from "zod";
import { countryCode, currencyCode, money, nonNegativeMoney, optionalText, text } from "./common";
import { getService } from "@/lib/content/services";

export const ApplicationSchema = z.object({
  selectedCountry: countryCode,
  legalName: text(2, 160),
  companyName: text(2, 200),
  registrationNumber: optionalText(80),
  registrationJurisdiction: text(2, 120),
  operatingCountry: countryCode,
  transactionJurisdictions: z.array(text(2, 120)).max(20).default([]),
  addressLine1: text(3, 200),
  addressLine2: optionalText(200),
  city: text(1, 120),
  region: optionalText(120),
  postalCode: optionalText(32),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: text(5, 40).refine((p) => /^[+\d][\d\s().-]{4,}$/.test(p), "Enter a valid phone number"),
  capacityAuthority: text(3, 300),
  industry: text(2, 120),
  sector: optionalText(120),
  serviceSlug: z.string().optional().refine((s) => !s || !!getService(s), "Unknown service"),
  grossAnnualRevenue: nonNegativeMoney,
  annualNetProfit: money,
  amountSought: nonNegativeMoney,
  currency: currencyCode,
  opportunityDescription: text(50, 5000),
  desiredRelationships: text(10, 3000),
  priority: z.boolean().default(false),
  consentPrivacy: z.literal(true, { message: "You must accept the privacy notice" }),
  consentContact: z.boolean().default(false),
  /** Honeypot: must be empty. */
  website: z.string().max(0).optional(),
});
export type ApplicationInput = z.infer<typeof ApplicationSchema>;

export const RELATIONSHIP_TYPES = [
  "Customers / buyers", "Distribution", "Strategic partners", "Suppliers / manufacturing", "Licensing",
  "Media / entertainment", "Government / institutional", "Advisors / executives", "Capital-related (subject to compliance)",
] as const;

export const NetworkSchema = z.object({
  fullName: text(2, 160),
  company: optionalText(200),
  country: countryCode,
  industry: text(2, 120),
  roleTitle: text(2, 120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: optionalText(40),
  relationshipTypes: z.array(z.enum(RELATIONSHIP_TYPES)).min(1, "Choose at least one").max(RELATIONSHIP_TYPES.length),
  resources: text(10, 3000),
  geographicReach: text(2, 1000),
  experience: text(10, 3000),
  consentContact: z.literal(true, { message: "Consent is required to join the network" }),
  consentPrivacy: z.literal(true, { message: "You must accept the privacy notice" }),
  website: z.string().max(0).optional(),
});
export type NetworkInput = z.infer<typeof NetworkSchema>;

/** Public calculator: never accepts policy fields (verifiedProfit, reducedFloorApproved, formula). */
export const CalculatorSchema = z
  .object({
    grossAnnualRevenue: nonNegativeMoney,
    annualNetProfit: money,
    amountSought: nonNegativeMoney,
    currency: currencyCode,
    priority: z.boolean().default(false),
    serviceSlug: z.string().refine((s) => !!getService(s), "Select a service"),
  })
  .strict();
export type CalculatorInput = z.infer<typeof CalculatorSchema>;
