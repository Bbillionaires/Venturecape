import { NextResponse, type NextRequest } from "next/server";
import { CalculatorSchema } from "@/lib/validation/forms";
import { assertSameOrigin, clientIp, handleError, HttpError, noStore, readJson } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";
import { hashIp } from "@/lib/server/crypto";
import { publicIllustration } from "@/lib/server/compensation";
import { CompensationInputError, formatRate, formatUsd } from "@/lib/server/compensation-core";
import { FxUnavailableError } from "@/lib/server/fx";
import { isDbConfigured, q } from "@/lib/server/db";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const rl = await rateLimit(`calc:${hashIp(clientIp(req)) ?? "unknown"}`, 60, 600);
    if (!rl.ok) throw new HttpError(429, "Too many requests");
    // .strict(): any attempt to pass policy fields (verifiedProfit, floor, formula) is rejected.
    const input = CalculatorSchema.parse(await readJson(req, 4000));
    const out = await publicIllustration(input);
    if (isDbConfigured()) {
      // Store input, currency, FX, formula version and outputs (no personal data in this context).
      await q(
        `insert into compensation_results (formula_version, formula_provisional, context, input, output, gated, gate_reason)
         values ($1,$2,'public_illustration',$3,$4,$5,$6)`,
        [out.gated ? "n/a" : out.result.formulaVersion, out.gated ? false : out.provisional, { ...input, fx: out.gated ? null : out.fx },
          out.gated ? {} : out.result, out.gated, out.gated ? out.reason : null],
      ).catch(() => {});
    }
    if (out.gated) return NextResponse.json({ gated: true, reason: out.reason, flags: out.flags }, { headers: noStore });
    const r = out.result;
    return NextResponse.json(
      {
        gated: false,
        provisional: out.provisional,
        formulaVersion: r.formulaVersion,
        exact: r,
        rates: {
          score: r.score, equity: formatRate(r.equity), upfront: formatRate(r.upfront), backend: formatRate(r.backend),
          revenueShare: formatRate(r.revenueShare), profitShare: formatRate(r.profitShare),
        },
        illustrative: { revenue: formatUsd(r.illustrative.annualRevenuePaymentUsd), profit: formatUsd(r.illustrative.annualProfitPaymentUsd) },
        fx: out.fx,
      },
      { headers: noStore },
    );
  } catch (e) {
    if (e instanceof CompensationInputError || e instanceof FxUnavailableError) {
      return NextResponse.json({ error: e.message }, { status: 422, headers: noStore });
    }
    return handleError(e, "api.calculate");
  }
}
