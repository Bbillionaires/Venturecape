import { describe, expect, it } from "vitest";
import {
  calculate,
  FORMULA_V1,
  formatRate,
  tierScore,
  validateFormulaConfig,
  CompensationInputError,
} from "@/lib/server/compensation-core";
import Decimal from "decimal.js";

const std = { verifiedProfit: false, reducedFloorApproved: false };
const calc = (revenue: number | string, amount: number | string, opts: Partial<{ netProfit: number | string; priority: boolean }> = {}, policy = std) =>
  calculate({ revenueUsd: revenue, amountUsd: amount, netProfitUsd: opts.netProfit ?? 0, priority: opts.priority ?? false }, policy);

describe("revenue tiers (continuous)", () => {
  const cases: [string, number][] = [
    ["0", 100], ["50000", 100], ["50000.01", 95], ["75000", 95], ["99999.99", 95], ["100000", 80],
    ["249999", 80], ["250000", 80], ["250000.01", 65], ["500000", 65], ["500000.01", 50], ["1000000", 50],
    ["1000000.01", 35], ["2500000", 35], ["2500000.01", 20], ["5000000", 20], ["5000000.01", 10],
    ["10000000", 10], ["10000000.01", 0], ["20000000", 0],
  ];
  it.each(cases)("revenue %s → %i", (r, score) => {
    expect(tierScore(new Decimal(r), FORMULA_V1.revenueTiers)).toBe(score);
  });
});

describe("amount tiers", () => {
  const cases: [string, number][] = [
    ["250000", 100], ["250000.01", 90], ["500000", 90], ["500000.01", 75], ["1000000", 75], ["1000000.01", 60],
    ["2500000", 60], ["2500000.01", 40], ["5000000", 40], ["5000000.01", 20], ["10000000", 20], ["10000000.01", 0],
  ];
  it.each(cases)("amount %s → %i", (a, score) => {
    expect(tierScore(new Decimal(a), FORMULA_V1.amountTiers)).toBe(score);
  });
});

describe("specification examples", () => {
  it("$50k revenue / $250k sought → 50/50/12.5/37.5", () => {
    const r = calc(50000, 250000);
    expect(r.score).toBe("100");
    expect(r.equity).toBe("50");
    expect(r.upfront).toBe("50");
    expect(r.backend).toBe("50");
    expect(r.revenueShare).toBe("12.5");
    expect(r.profitShare).toBe("37.5");
  });
  it("$75k / $250k → 48.65 / 48.95 / 49.1 / 12.275 / 36.825", () => {
    const r = calc(75000, 250000);
    expect(r.score).toBe("97");
    expect(r.equity).toBe("48.65");
    expect(r.upfront).toBe("48.95");
    expect(r.backend).toBe("49.1");
    expect(r.revenueShare).toBe("12.275");
    expect(r.profitShare).toBe("36.825");
  });
  it("$20m / $25m standard → 5/15/5/15", () => {
    const r = calc(20_000_000, 25_000_000);
    expect(r.equity).toBe("5");
    expect(r.upfront).toBe("15");
    expect(r.backend).toBe("20");
    expect(r.revenueShare).toBe("5");
    expect(r.profitShare).toBe("15");
  });
});

describe("boundaries and exactness", () => {
  it("50,000.01 drops into the 95 bracket with exact decimals", () => {
    const r = calc("50000.01", 250000);
    expect(r.score).toBe("97");
  });
  it("99,999.99 is still 95; 100,000 is 80", () => {
    expect(calc("99999.99", 250000).revenueScore).toBe("95");
    expect(calc(100000, 250000).revenueScore).toBe("80");
  });
  it("249,999 revenue is 80", () => {
    expect(calc(249999, 250000).revenueScore).toBe("80");
  });
  it("does not silently round contractual rates", () => {
    const r = calc(300000, 600000); // rs 65, as 75 → s 69
    expect(r.score).toBe("69");
    expect(r.equity).toBe("36.05");
    expect(r.upfront).toBe("39.15");
    expect(r.backend).toBe("40.7");
    expect(r.revenueShare).toBe("10.175");
    expect(r.profitShare).toBe("30.525");
  });
  it("rates always satisfy 1:3, sum <= 50, rev <= 12.5, profit <= 37.5", () => {
    for (const rev of [0, 60000, 150000, 400000, 900000, 2e6, 4e6, 8e6, 2e7]) {
      for (const amt of [250000, 400000, 900000, 2e6, 4e6, 8e6, 2e7]) {
        const r = calc(rev, amt);
        const rs = new Decimal(r.revenueShare), ps = new Decimal(r.profitShare);
        expect(rs.mul(3).eq(ps)).toBe(true);
        expect(rs.plus(ps).lte(50)).toBe(true);
        expect(rs.lte(12.5)).toBe(true);
        expect(ps.lte(37.5)).toBe(true);
        expect(new Decimal(r.equity).gte(5) && new Decimal(r.equity).lte(50)).toBe(true);
        expect(new Decimal(r.upfront).gte(15) && new Decimal(r.upfront).lte(50)).toBe(true);
      }
    }
  });
});

describe("priority option", () => {
  it("sets equity and upfront to 50 but does not change backend", () => {
    const base = calc(20_000_000, 25_000_000);
    const p = calc(20_000_000, 25_000_000, { priority: true });
    expect(p.equity).toBe("50");
    expect(p.upfront).toBe("50");
    expect(p.backend).toBe(base.backend);
    expect(p.revenueShare).toBe(base.revenueShare);
    expect(p.profitShare).toBe(base.profitShare);
  });
});

describe("reduced floor (500,000 verified net profit)", () => {
  const full = { verifiedProfit: true, reducedFloorApproved: true };
  it("applies only when verified AND owner-approved AND profit >= 500,000", () => {
    const r = calc(20_000_000, 25_000_000, { netProfit: 500000 }, full);
    expect(r.reducedFloorApplied).toBe(true);
    expect(r.backend).toBe("5");
    expect(r.revenueShare).toBe("1.25");
    expect(r.profitShare).toBe("3.75");
  });
  it("499,999.99 profit keeps the standard floor", () => {
    expect(calc(20_000_000, 25_000_000, { netProfit: "499999.99" }, full).backend).toBe("20");
  });
  it("unverified profit keeps the standard floor", () => {
    expect(calc(20_000_000, 25_000_000, { netProfit: 900000 }, { verifiedProfit: false, reducedFloorApproved: true }).backend).toBe("20");
  });
  it("unapproved reduced floor keeps the standard floor", () => {
    expect(calc(20_000_000, 25_000_000, { netProfit: 900000 }, { verifiedProfit: true, reducedFloorApproved: false }).backend).toBe("20");
  });
  it("reduced floor interpolates to the 50 cap at full score", () => {
    expect(calc(50000, 250000, { netProfit: 600000 }, full).backend).toBe("50");
  });
});

describe("input validation", () => {
  it("rejects below-minimum opportunities", () => {
    expect(() => calc(100000, 249999.99)).toThrow(CompensationInputError);
  });
  it("rejects negative revenue", () => {
    expect(() => calc(-1, 250000)).toThrow(/negative/);
  });
  it("rejects non-finite values", () => {
    expect(() => calc(Infinity, 250000)).toThrow(CompensationInputError);
    expect(() => calc(100, NaN)).toThrow(CompensationInputError);
    expect(() => calc("abc", 250000)).toThrow(CompensationInputError);
  });
  it("permits negative net profit; profit payment floors at zero", () => {
    const r = calc(1_000_000, 500000, { netProfit: -250000 });
    expect(r.illustrative.annualProfitPaymentUsd).toBe("0.00");
    expect(r.illustrative.annualRevenuePaymentUsd).toBe(new Decimal(1_000_000).mul(r.revenueShare).div(100).toFixed(2));
  });
});

describe("illustrative payments", () => {
  it("revenue payment = revenue × rate; profit payment = max(0, profit) × rate", () => {
    const r = calc(75000, 250000, { netProfit: 20000 });
    expect(r.illustrative.annualRevenuePaymentUsd).toBe("9206.25"); // 75,000 × 12.275%
    expect(r.illustrative.annualProfitPaymentUsd).toBe("7365.00"); // 20,000 × 36.825%
  });
});

describe("formula config validation and formatting", () => {
  it("v1 config is valid", () => {
    expect(() => validateFormulaConfig(FORMULA_V1)).not.toThrow();
  });
  it("rejects non-increasing tiers", () => {
    const bad = structuredClone(FORMULA_V1);
    bad.revenueTiers[1].max = "40000";
    expect(() => validateFormulaConfig(bad)).toThrow();
  });
  it("rejects weights not summing to 1", () => {
    const bad = structuredClone(FORMULA_V1);
    bad.weights.amount = "0.5";
    expect(() => validateFormulaConfig(bad)).toThrow();
  });
  it("formats rates consistently without hiding precision", () => {
    expect(formatRate("12.275")).toBe("12.275%");
    expect(formatRate("50")).toBe("50%");
    expect(formatRate("33.333333")).toBe("≈33.3333%");
  });
});
