import "server-only";
import Decimal from "decimal.js";
import { q, q1, tx } from "./db";
import { audit } from "./audit";
import { newReference } from "./reference";
import { getFx, toUsd } from "./fx";
import { getService, REGULATED_FLAGS } from "@/lib/content/services";
import type { ApplicationInput, NetworkInput } from "@/lib/validation/forms";
import { HttpError } from "./http";

const MIN_USD = new Decimal(250000);

export async function createApplication(input: ApplicationInput, ipHash: string | null): Promise<{ reference: string }> {
  const fx = await getFx(input.currency); // throws FxUnavailableError → blocked
  const amountUsd = toUsd(input.amountSought, fx);
  if (new Decimal(amountUsd).lt(MIN_USD)) {
    throw new HttpError(422, "The minimum opportunity is USD 250,000", [{ path: "amountSought", message: "Minimum USD 250,000 equivalent" }]);
  }
  const service = input.serviceSlug ? getService(input.serviceSlug) : undefined;
  const flags = service?.complianceFlags ?? [];
  const regulated = flags.some((f) => REGULATED_FLAGS.has(f));

  for (let attempt = 0; attempt < 3; attempt++) {
    const reference = newReference("VC");
    try {
      await tx(async (c) => {
        const app = await q1<{ id: string }>(
          `insert into applications (reference, selected_country, legal_name, company_name, registration_number, registration_jurisdiction,
             operating_country, transaction_jurisdictions, address_line1, address_line2, city, region, postal_code, email, phone,
             capacity_authority, industry, sector, service_slug, opportunity_description, desired_relationships, priority_requested,
             consent_privacy, consent_contact, source_ip_hash)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) returning id`,
          [reference, input.selectedCountry, input.legalName, input.companyName, input.registrationNumber ?? null, input.registrationJurisdiction,
            input.operatingCountry, input.transactionJurisdictions, input.addressLine1, input.addressLine2 ?? null, input.city, input.region ?? null,
            input.postalCode ?? null, input.email, input.phone, input.capacityAuthority, input.industry, input.sector ?? null, input.serviceSlug ?? null,
            input.opportunityDescription, input.desiredRelationships, input.priority, input.consentPrivacy, input.consentContact, ipHash],
          c,
        );
        await q(
          `insert into financial_inputs (application_id, currency, gross_annual_revenue, annual_net_profit, amount_sought, fx_rate_id,
             revenue_usd, net_profit_usd, amount_usd) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [app!.id, input.currency, input.grossAnnualRevenue, input.annualNetProfit, input.amountSought, fx.fxRateId ?? null,
            toUsd(input.grossAnnualRevenue, fx), toUsd(input.annualNetProfit, fx), amountUsd],
          c,
        );
        await q("insert into compliance_assessments (application_id, flags, regulated) values ($1,$2,$3)", [app!.id, flags, regulated], c);
        await audit(c, { actorType: "public", action: "application.submitted", entityType: "application", entityId: app!.id, details: { reference, regulated, currency: input.currency } });
        await q("insert into analytics_events (event, path, country) values ('application_submitted', '/apply', $1)", [input.selectedCountry], c);
      });
      return { reference };
    } catch (e) {
      if ((e as { code?: string }).code === "23505" && attempt < 2) continue; // reference collision → retry
      throw e;
    }
  }
  throw new Error("Could not allocate a reference");
}

export async function createNetworkMember(input: NetworkInput, ipHash: string | null): Promise<{ reference: string }> {
  const reference = newReference("VN");
  await tx(async (c) => {
    const row = await q1<{ id: string }>(
      `insert into network_members (reference, full_name, company, country, industry, role_title, email, phone, relationship_types,
         resources, geographic_reach, experience, consent_contact, consent_privacy, source_ip_hash)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`,
      [reference, input.fullName, input.company ?? null, input.country, input.industry, input.roleTitle, input.email, input.phone ?? null,
        input.relationshipTypes, input.resources, input.geographicReach, input.experience, input.consentContact, input.consentPrivacy, ipHash],
      c,
    );
    await audit(c, { actorType: "public", action: "network.submitted", entityType: "network_member", entityId: row!.id, details: { reference } });
  });
  return { reference };
}
