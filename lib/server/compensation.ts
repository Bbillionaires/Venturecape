import "server-only";
import { calculate, FORMULA_V1, validateFormulaConfig, type CompensationResult, type FormulaConfig } from "./compensation-core";
import { isDbConfigured, q1, type Db } from "./db";
import { getService, isRegulated, REGULATED_FLAGS } from "@/lib/content/services";
import { getFx, toUsd, type FxQuote } from "./fx";
import type { CalculatorInput } from "@/lib/validation/forms";

export interface ActiveFormula {
  config: FormulaConfig;
  reducedFloorApproved: boolean;
  /** True when no owner-approved formula exists and the built-in working assumption is used. */
  provisional: boolean;
}

/** Loads the latest owner-approved formula. Never from the request. */
export async function loadActiveFormula(db?: Db): Promise<ActiveFormula> {
  if (isDbConfigured()) {
    const row = await q1<{ config: FormulaConfig; reduced_floor_approved: boolean }>(
      "select config, reduced_floor_approved from formula_versions where status = 'approved' order by approved_at desc limit 1",
      [],
      db,
    );
    if (row) {
      validateFormulaConfig(row.config);
      return { config: row.config, reducedFloorApproved: row.reduced_floor_approved, provisional: false };
    }
  }
  return { config: FORMULA_V1, reducedFloorApproved: false, provisional: true };
}

export type PublicIllustration =
  | { gated: true; reason: string; flags: string[] }
  | {
      gated: false;
      provisional: boolean;
      fx: FxQuote;
      inputUsd: { revenue: string; netProfit: string; amount: string };
      result: CompensationResult;
    };

/**
 * Public calculator: illustration only, never a quote. Regulated services are
 * gated (no automated numbers). Profit verification is always false here —
 * the reduced floor can only ever be applied in an admin quote.
 */
export async function publicIllustration(input: CalculatorInput): Promise<PublicIllustration> {
  const service = getService(input.serviceSlug)!;
  if (isRegulated(service)) {
    return {
      gated: true,
      flags: service.complianceFlags.filter((f) => REGULATED_FLAGS.has(f)),
      reason:
        "This service involves activity that is regulated in many jurisdictions. We do not generate automated participation figures for it; any terms follow human, legal and compliance review.",
    };
  }
  const fx = await getFx(input.currency);
  const inputUsd = {
    revenue: toUsd(input.grossAnnualRevenue, fx),
    netProfit: toUsd(input.annualNetProfit, fx),
    amount: toUsd(input.amountSought, fx),
  };
  const formula = await loadActiveFormula();
  const result = calculate(
    { revenueUsd: inputUsd.revenue, netProfitUsd: inputUsd.netProfit, amountUsd: inputUsd.amount, priority: input.priority },
    { verifiedProfit: false, reducedFloorApproved: formula.reducedFloorApproved },
    formula.config,
  );
  return { gated: false, provisional: formula.provisional, fx, inputUsd, result };
}
