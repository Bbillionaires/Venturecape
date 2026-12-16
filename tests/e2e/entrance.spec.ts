import { expect, test, type Page } from "@playwright/test";

const KEY = "vc.country.v1";

async function chooseCountry(page: Page, query: string, code: string) {
  const search = page.getByTestId("country-search");
  await search.fill(query);
  await search.press("Enter");
  await expect(page.getByTestId("country-selected")).toContainText(new RegExp(query, "i"));
  await page.getByTestId("confirm-country").click();
  await expect(page.getByTestId("entrance")).toBeHidden();
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
  expect(stored.code).toBe(code);
  expect(Date.parse(stored.confirmedAt)).not.toBeNaN();
}

test.describe("cinematic entrance", () => {
  test("first visit: intro, skip, select by keyboard, persist, no re-show", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByTestId("entrance")).toBeVisible();
    await expect(page.getByTestId("intro")).toBeVisible();
    await page.getByTestId("skip-intro").click();
    // Skipping the animation never skips country confirmation.
    await expect(page.getByTestId("confirm-country")).toBeDisabled();
    await page.keyboard.press("Escape"); // cannot dismiss without a country
    await expect(page.getByTestId("entrance")).toBeVisible();
    await chooseCountry(page, "Nigeria", "NG");
    await expect(page.getByTestId("country-chip")).toContainText("Nigeria");
    await page.reload();
    await expect(page.getByTestId("entrance")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("arrow-key navigation in the listbox", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("skip-intro").click();
    const search = page.getByTestId("country-search");
    await search.fill("ken");
    await search.press("ArrowDown");
    await search.press("Enter");
    await expect(page.getByTestId("confirm-country")).toBeEnabled();
    await expect(search).toHaveAttribute("aria-expanded", /true|false/);
  });

  test("reduced motion skips the intro but still requires a country", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByTestId("entrance")).toBeVisible();
    await expect(page.getByTestId("intro")).toHaveCount(0);
    await expect(page.getByTestId("confirm-country")).toBeDisabled();
    await chooseCountry(page, "Kenya", "KE");
    await ctx.close();
  });

  test("absent intro video falls back to the starfield", async ({ page }) => {
    await page.route("**/media/**", (r) => r.abort());
    await page.goto("/");
    await expect(page.getByTestId("intro")).toBeVisible();
    await expect(page.getByTestId("intro-starfield")).toBeVisible();
  });

  test("failed map data shows the list fallback; selection still works", async ({ page }) => {
    await page.route("**/data/countries.geojson", (r) => r.abort());
    await page.goto("/");
    await page.getByTestId("skip-intro").click();
    await expect(page.getByTestId("globe-fallback")).toBeVisible();
    await chooseCountry(page, "Ghana", "GH");
  });

  test("no WebGL shows the list fallback", async ({ page }) => {
    await page.addInitScript(() => {
      const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...a: unknown[]) => unknown };
      const orig = proto.getContext;
      proto.getContext = function (this: unknown, ...args: unknown[]) {
        if (/webgl/i.test(String(args[0]))) return null;
        return orig.apply(this, args);
      };
    });
    await page.goto("/");
    await page.getByTestId("skip-intro").click();
    await expect(page.getByTestId("globe-fallback")).toContainText(/does not support the 3D globe/);
  });

  test("tampered storage is discarded and the entrance shows again", async ({ page }) => {
    await page.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ code: "ZZ", confirmedAt: "x" })), KEY);
    await page.goto("/");
    await expect(page.getByTestId("entrance")).toBeVisible();
  });
});
