import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("vc.country.v1", JSON.stringify({ code: "US", confirmedAt: new Date().toISOString() })));
});

test("core pages render with one h1, canonical and no console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of ["/", "/about", "/founder-philosophy", "/how-it-works", "/services", "/find-an-opportunity", "/resources", "/contact", "/privacy", "/apply", "/network", "/calculator", "/services/category/business-growth"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.locator("h1"), path).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]'), path).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test("unknown routes return 404", async ({ page }) => {
  const res = await page.goto("/services/not-a-real-service");
  expect(res?.status()).toBe(404);
});

test("apply requires a confirmed country", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/apply");
  await expect(page.getByTestId("country-required")).toBeVisible();
  await ctx.close();
});

test("calculator: server illustration for a standard service, gated for a regulated one", async ({ page }) => {
  await page.goto("/calculator");
  await page.getByLabel("Gross annual revenue").fill("90000");
  await page.getByLabel("Opportunity amount sought").fill("300000");
  await page.getByTestId("calculate").click();
  const result = page.getByTestId("calculator-result");
  await expect(result).toContainText("46.85%");
  await expect(result).toContainText("11.975%");
  await page.locator("select[name=serviceSlug]").selectOption("joint-venture-development");
  await page.getByTestId("calculate").click();
  await expect(result).toContainText("Review required");
  await expect(result).not.toContainText("46.85%");
});

test("calculator API rejects client-supplied policy values and cross-origin posts", async ({ request, baseURL }) => {
  const body = { serviceSlug: "business-growth-consulting", grossAnnualRevenue: "90000", annualNetProfit: "1", amountSought: "300000", currency: "USD", priority: false };
  const bad = await request.post("/api/calculate", { headers: { origin: baseURL! }, data: { ...body, verifiedProfit: true } });
  expect(bad.status()).toBe(422);
  const xo = await request.post("/api/calculate", { headers: { origin: "https://evil.example" }, data: body });
  expect(xo.status()).toBe(403);
});

test("private routes are noindex by header and redirect without a session", async ({ request, page }) => {
  for (const p of ["/admin/login", "/sign/invalid-token"]) {
    const r = await request.get(p);
    expect(r.headers()["x-robots-tag"], p).toContain("noindex");
  }
  await page.goto("/admin/applications");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const sign = await page.goto("/sign/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  expect(sign?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.locator("h1")).toContainText("not available");
});

test("sitemap lists only indexable pages; robots blocks private areas", async ({ request }) => {
  const sm = await (await request.get("/sitemap.xml")).text();
  expect(sm).toContain("<loc>");
  expect(sm).not.toContain("/admin");
  expect(sm).not.toContain("/sign");
  expect(sm).not.toContain("/terms");
  expect(sm).not.toMatch(/\/services\/(?!category)[a-z-]+<\/loc>/); // no draft service pages
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \/admin/);
});

test("security headers are present", async ({ request }) => {
  const r = await request.get("/");
  const h = r.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});
