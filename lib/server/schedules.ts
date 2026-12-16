import { z } from "zod";
import type { CompensationResult } from "./compensation-core";

/** Admin-supplied engagement terms. Governing law etc. are always explicit — never derived from country. */
export const ScheduleInputSchema = z.object({
  module: z.enum(["domestic", "international"]),
  roleTitle: z.string().trim().min(3).max(120),
  roleDuties: z.string().trim().min(20).max(4000),
  roleApprovals: z.string().trim().min(3).max(1000),
  serviceTerm: z.string().trim().min(3).max(300),
  governingLaw: z.string().trim().min(3).max(120),
  arbitrationSeat: z.string().trim().min(2).max(120),
  arbitrationInstitution: z.string().trim().min(2).max(160),
  arbitrationRules: z.string().trim().min(2).max(160),
  arbitrationLanguage: z.string().trim().min(2).max(60),
  coveredSector: z.string().trim().min(2).max(300),
  coveredAssets: z.string().trim().min(10).max(6000),
  antiCircumventionPeriod: z.string().trim().min(2).max(120),
  liabilityCap: z.string().trim().min(2).max(200),
  reportingFrequency: z.enum(["monthly", "quarterly", "annually"]),
  paymentTermsDays: z.coerce.number().int().min(1).max(120),
  growthMilestones: z.string().trim().max(3000).optional().default(""),
});
export type ScheduleInput = z.infer<typeof ScheduleInputSchema>;

export interface ScheduleContext {
  reference: string;
  companyName: string;
  legalName: string;
  capacityAuthority: string;
  email: string;
  registrationJurisdiction: string;
  operatingCountryName: string;
  formulaVersion: string;
  formulaProvisional: boolean;
  result: CompensationResult;
}

/** Renders the personalized schedules (exact rates, never rounded). */
export function renderSchedules(ctx: ScheduleContext, s: ScheduleInput): string {
  const r = ctx.result;
  return `
## Schedule A — Economic Schedule

| Item | Value |
|---|---|
| Client | ${ctx.companyName} (registered in ${ctx.registrationJurisdiction}; operating in ${ctx.operatingCountryName}) |
| Signatory | ${ctx.legalName} — ${ctx.capacityAuthority} |
| Reference | ${ctx.reference} |
| Notices email (Client) | ${ctx.email} |
| Formula version | ${ctx.formulaVersion}${ctx.formulaProvisional ? " (provisional working assumption)" : ""} |
| Score | ${r.score} |
| Equity participation | ${r.equity}% |
| Eligible upfront portion | ${r.upfront}% |
| Combined perpetual backend | ${r.backend}% (floor ${r.backendFloor}%${r.reducedFloorApplied ? ", reduced floor applied on verified net profit" : ""}) |
| Revenue participation rate | ${r.revenueShare}% of defined gross revenue |
| Profit participation rate | ${r.profitShare}% of the greater of zero and defined net profit |
| Priority option | ${r.priority ? "Elected (equity and eligible upfront at 50%)" : "Not elected"} |
| Covered sector | ${s.coveredSector} |
| Anti-circumvention period | ${s.antiCircumventionPeriod} |
| Liability cap (section 8.5) | ${s.liabilityCap} |

Backend participation under section 4.2 is mandatory and may not be deselected. The sum of the revenue and profit rates is not a cap on cash paid relative to profit.

${s.growthMilestones ? `**Operational growth milestones** (independently defined; not tied to capital raised):\n\n${s.growthMilestones}\n` : ""}
## Schedule B — Role and Jurisdiction Schedule

| Item | Value |
|---|---|
| Module | ${s.module === "domestic" ? "[Domestic]" : "[International]"} |
| Appointed role | ${s.roleTitle} |
| Required approvals | ${s.roleApprovals} |
| Service term / sunset | ${s.serviceTerm} |
| Governing law | ${s.governingLaw} |
| Arbitration seat | ${s.arbitrationSeat} |
| Institution | ${s.arbitrationInstitution} |
| Rules | ${s.arbitrationRules} |
| Language | ${s.arbitrationLanguage} |

**Duties:** ${s.roleDuties}

Governing law and dispute terms were agreed for this engagement and were not selected automatically from the Client's country.

## Schedule C — Covered Assets Schedule

${s.coveredAssets}

No ownership of any asset is transferred by this Schedule. Any interest requires a separate conveyance, license or assignment with all required approvals.

## Schedule D — Payment Schedule

| Item | Value |
|---|---|
| Reporting frequency | ${s.reportingFrequency} |
| Payment due | ${s.paymentTermsDays} days after each reporting period |
| Revenue payment | defined gross revenue × ${r.revenueShare}% |
| Profit payment | max(0, defined net profit) × ${r.profitShare}% |

Accounting definitions, payment waterfall and overlap rules are as approved by legal and accounting review and attached to this Schedule before execution.
`.trim();
}
