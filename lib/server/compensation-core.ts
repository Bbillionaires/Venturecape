/**
 * Deterministic compensation engine (pure, no I/O).
 *
 * This module is the arithmetic core only — it is NOT the compliance gate.
 * Use `lib/server/compensation.ts`, which validates input with Zod, loads the
 * approved policy from the database, applies regulated-service gating and
 * never accepts policy values from a public request.
 *
 * All arithmetic uses decimal.js; results are exact decimal strings. Display
 * rounding is applied only by `formatRate` and never to stored values.
 */
import Decimal from "decimal.js";

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export interface Tier {
  /** Upper bound in USD; null = unbounded. */
  max: string | null;
  /** Whether `max` itself belongs to this tier. */
  inclusive: boolean;
  score: number;
}

export interface FormulaConfig {
  version: string;
  minimumOpportunityUsd: string;
  weights: { revenue: string; amount: string };
  revenueTiers: Tier[];
  amountTiers: Tier[];
  equity: { base: string; span: string };
  upfront: { base: string; span: string };
  backend: {
    cap: string;
    standardFloor: string;
    reducedFloor: string;
    reducedFloorNetProfitThresholdUsd: string;
    /** Revenue share = backend × fraction; profit share = backend × (1 − fraction). */
    revenueShareFraction: string;
    maxRevenueShare: string;
    maxProfitShare: string;
  };
  priority: { equity: string; upfront: string };
}

/** Formula v1 exactly as specified. Standard floor 20% is the owner's working assumption. */
export const FORMULA_V1: FormulaConfig = {
  version: "v1",
  minimumOpportunityUsd: "250000",
  weights: { revenue: "0.6", amount: "0.4" },
  revenueTiers: [
    { max: "50000", inclusive: true, score: 100 },
    { max: "100000", inclusive: false, score: 95 },
    { max: "250000", inclusive: true, score: 80 },
    { max: "500000", inclusive: true, score: 65 },
    { max: "1000000", inclusive: true, score: 50 },
    { max: "2500000", inclusive: true, score: 35 },
    { max: "5000000", inclusive: true, score: 20 },
    { max: "10000000", inclusive: true, score: 10 },
    { max: null, inclusive: true, score: 0 },
  ],
  amountTiers: [
    { max: "250000", inclusive: true, score: 100 },
    { max: "500000", inclusive: true, score: 90 },
    { max: "1000000", inclusive: true, score: 75 },
    { max: "2500000", inclusive: true, score: 60 },
    { max: "5000000", inclusive: true, score: 40 },
    { max: "10000000", inclusive: true, score: 20 },
    { max: null, inclusive: true, score: 0 },
  ],
  equity: { base: "5", span: "45" },
  upfront: { base: "15", span: "35" },
  backend: {
    cap: "50",
    standardFloor: "20",
    reducedFloor: "5",
    reducedFloorNetProfitThresholdUsd: "500000",
    revenueShareFraction: "0.25",
    maxRevenueShare: "12.5",
    maxProfitShare: "37.5",
  },
  priority: { equity: "50", upfront: "50" },
};

export interface CompensationInput {
  /** Gross annual revenue in USD (already converted). */
  revenueUsd: Decimal.Value;
  /** Annual net profit in USD (may be negative). */
  netProfitUsd: Decimal.Value;
  /** Opportunity amount sought in USD. */
  amountUsd: Decimal.Value;
  priority: boolean;
}

export interface CompensationPolicy {
  /** Set only by an admin after verifying the client's net profit. Never from the client. */
  verifiedProfit: boolean;
  /** Set only by the owner on an approved formula version. Never from the client. */
  reducedFloorApproved: boolean;
}

export interface CompensationResult {
  formulaVersion: string;
  revenueScore: string;
  amountScore: string;
  score: string;
  equity: string;
  upfront: string;
  backend: string;
  backendFloor: string;
  reducedFloorApplied: boolean;
  revenueShare: string;
  profitShare: string;
  priority: boolean;
  illustrative: {
    annualRevenuePaymentUsd: string;
    annualProfitPaymentUsd: string;
  };
}

export class CompensationInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CompensationInputError";
  }
}

function toDecimal(v: Decimal.Value, field: string): Decimal {
  let d: Decimal;
  try {
    d = new Decimal(v);
  } catch {
    throw new CompensationInputError(`${field} is not a number`);
  }
  if (!d.isFinite() || d.isNaN()) throw new CompensationInputError(`${field} must be finite`);
  return d;
}

export function tierScore(value: Decimal, tiers: Tier[]): number {
  for (const t of tiers) {
    if (t.max === null) return t.score;
    const max = new Decimal(t.max);
    if (t.inclusive ? value.lte(max) : value.lt(max)) return t.score;
  }
  throw new Error("Tier table has no unbounded final tier");
}

/** Validates a tier table: strictly increasing bounds, final unbounded tier. */
export function validateFormulaConfig(cfg: FormulaConfig): void {
  for (const [name, tiers] of [["revenueTiers", cfg.revenueTiers], ["amountTiers", cfg.amountTiers]] as const) {
    if (tiers.length === 0 || tiers[tiers.length - 1].max !== null) throw new Error(`${name} must end with an unbounded tier`);
    let prev = new Decimal(-1);
    for (const t of tiers.slice(0, -1)) {
      const m = new Decimal(t.max as string);
      if (!m.gt(prev)) throw new Error(`${name} bounds must increase`);
      if (t.score < 0 || t.score > 100) throw new Error(`${name} scores must be 0–100`);
      prev = m;
    }
  }
  const w = new Decimal(cfg.weights.revenue).plus(cfg.weights.amount);
  if (!w.eq(1)) throw new Error("Weights must sum to 1");
  const b = cfg.backend;
  if (new Decimal(b.reducedFloor).gt(b.standardFloor) || new Decimal(b.standardFloor).gt(b.cap)) {
    throw new Error("Backend floors must satisfy reduced <= standard <= cap");
  }
}

export function calculate(
  input: CompensationInput,
  policy: CompensationPolicy,
  cfg: FormulaConfig = FORMULA_V1,
): CompensationResult {
  const r = toDecimal(input.revenueUsd, "Gross annual revenue");
  const n = toDecimal(input.netProfitUsd, "Annual net profit");
  const a = toDecimal(input.amountUsd, "Amount sought");
  if (r.isNegative()) throw new CompensationInputError("Gross annual revenue cannot be negative");
  if (a.lt(cfg.minimumOpportunityUsd)) {
    throw new CompensationInputError(`The minimum opportunity is USD ${new Decimal(cfg.minimumOpportunityUsd).toNumber().toLocaleString("en-US")}`);
  }

  const rs = tierScore(r, cfg.revenueTiers);
  const as = tierScore(a, cfg.amountTiers);
  const s = new Decimal(rs).mul(cfg.weights.revenue).plus(new Decimal(as).mul(cfg.weights.amount));
  const sFrac = s.div(100);

  const reducedFloorApplied =
    policy.verifiedProfit === true &&
    policy.reducedFloorApproved === true &&
    n.gte(cfg.backend.reducedFloorNetProfitThresholdUsd);
  const floor = new Decimal(reducedFloorApplied ? cfg.backend.reducedFloor : cfg.backend.standardFloor);
  const backend = floor.plus(new Decimal(cfg.backend.cap).minus(floor).mul(sFrac));

  const equity = input.priority ? new Decimal(cfg.priority.equity) : new Decimal(cfg.equity.base).plus(sFrac.mul(cfg.equity.span));
  const upfront = input.priority ? new Decimal(cfg.priority.upfront) : new Decimal(cfg.upfront.base).plus(sFrac.mul(cfg.upfront.span));

  const revenueShare = backend.mul(cfg.backend.revenueShareFraction);
  const profitShare = backend.minus(revenueShare);

  // Invariants (defence in depth — a misconfigured formula must fail loudly).
  if (revenueShare.plus(profitShare).gt(cfg.backend.cap)) throw new Error("Invariant: backend exceeds cap");
  if (revenueShare.gt(cfg.backend.maxRevenueShare)) throw new Error("Invariant: revenue share exceeds maximum");
  if (profitShare.gt(cfg.backend.maxProfitShare)) throw new Error("Invariant: profit share exceeds maximum");
  if (!revenueShare.mul(3).eq(profitShare) && new Decimal(cfg.backend.revenueShareFraction).eq("0.25")) {
    throw new Error("Invariant: revenue:profit must be 1:3");
  }

  const revenuePayment = r.mul(revenueShare).div(100);
  const profitPayment = Decimal.max(0, n).mul(profitShare).div(100);

  return {
    formulaVersion: cfg.version,
    revenueScore: String(rs),
    amountScore: String(as),
    score: s.toString(),
    equity: equity.toString(),
    upfront: upfront.toString(),
    backend: backend.toString(),
    backendFloor: floor.toString(),
    reducedFloorApplied,
    revenueShare: revenueShare.toString(),
    profitShare: profitShare.toString(),
    priority: input.priority,
    illustrative: {
      annualRevenuePaymentUsd: revenuePayment.toFixed(2),
      annualProfitPaymentUsd: profitPayment.toFixed(2),
    },
  };
}

/**
 * Consistent display formatting: up to 4 decimal places, trailing zeros
 * trimmed. Contractual values are stored exactly and never silently rounded to
 * whole percentages.
 */
export function formatRate(value: string): string {
  const d = new Decimal(value);
  const fixed = d.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toFixed(4);
  const trimmed = fixed.replace(/\.?0+$/, "");
  const exact = d.toDecimalPlaces(4).eq(d);
  return exact ? `${trimmed}%` : `≈${trimmed}%`;
}

export function formatUsd(value: string): string {
  return new Decimal(value).toNumber().toLocaleString("en-US", { style: "currency", currency: "USD" });
}
