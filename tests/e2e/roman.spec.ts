import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Only the local server answers; nothing leaves localhost.
test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
});

const TITLES = ["Carina Nebula Complex", "Orion Nebula", "Milky Way Core", "Large Magellanic Cloud Core", "Fornax A", "Abell 3128"];

for (const scheme of ["dark", "light"] as const) {
  for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]] as const) {
    test(`/roman lists the six images and fits the ${name} width (${scheme})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/roman/");
      await expect(page).toHaveTitle("Roman's first images | Solaria");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roman's first images");
      await expect(page.locator("time[datetime='2026-12-07']")).toBeVisible();

      const rows = page.getByRole("region", { name: "The six images" }).getByRole("listitem");
      await expect(rows.getByRole("heading", { level: 3 })).toHaveText(TITLES);
      await expect(rows.nth(0)).toHaveAttribute("data-status", "live");
      await expect(rows.nth(0).getByRole("link", { name: "Begin the Carina Nebula Complex Journey" })).toHaveAttribute("href", "/carina/");
      for (let i = 1; i < TITLES.length; i++) {
        await expect(rows.nth(i)).toHaveAttribute("data-status", "planned");
        await expect(rows.nth(i).getByRole("link")).toHaveCount(0);
      }
      await expect(page.getByTestId("hubble-grid")).toHaveCount(1);

      // No sideways scroll at either width.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
}

test("/roman is in the sitemap", async ({ request }) => {
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<loc>https://solaria.zenus.systems/roman/</loc>");
});
