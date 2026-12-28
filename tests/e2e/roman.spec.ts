import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { homeJourneys } from "./content";
import { mainNav, openMenu } from "./nav";
import { newJourney } from "../../src/content/journey";
import { isRomanJourney, ROMAN_JOURNEY_SLUGS, ROMAN_TARGETS } from "../../src/roman/roman";
import { buildDate } from "../../src/weekly/pick";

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
      await expect(page).toHaveTitle("Roman’s first images | Solaria");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roman’s first images");
      await expect(page.locator("time[datetime='2026-12-07']")).toBeVisible();

      const rows = page.getByRole("region", { name: "The six journeys" }).getByRole("listitem");
      await expect(rows.getByRole("heading", { level: 3 })).toHaveText(TITLES);
      // All six have a Journey: each row is live and its Begin link goes to it.
      for (const [i, t] of ROMAN_TARGETS.entries()) {
        await expect(rows.nth(i)).toHaveAttribute("data-status", "live");
        await expect(rows.nth(i).getByRole("link", { name: `Begin the ${t.title} Journey` })).toHaveAttribute("href", `/${t.journeySlug}/`);
      }
      await expect(page.getByTestId("hubble-grid")).toHaveCount(1);
      // Counts of sky with data only: no black-edges note anywhere.
      await expect(rows.nth(0)).toContainText("≈ 357 Hubble frames");
      await expect(page.locator("main")).not.toContainText("incl. black edges");

      // No sideways scroll at either width.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
}

test("About names the collection and links /roman", async ({ page }) => {
  await page.goto("/about/");
  const link = page.getByRole("article").getByRole("link", { name: "Nancy Grace Roman’s Collection" });
  await expect(link).toHaveAttribute("href", "/roman/");
  await expect(page.getByText("Nancy Grace Roman Space Telescope", { exact: false })).toBeVisible();
});

test("/roman is in the sitemap", async ({ request }) => {
  expect(await (await request.get("/sitemap.xml")).text()).toContain("<loc>https://solaria.zenus.systems/roman/</loc>");
});

test.describe("ways into /roman", () => {
  for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]] as const) {
    test(`the header links /roman, at ${name} width`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/about/");
      // The long name never widens the page: on a phone it is in the menu.
      await openMenu(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await mainNav(page).getByRole("link", { name: "Nancy Grace Roman’s Collection", exact: true }).click();
      await expect(page).toHaveURL(/\/roman\/$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Roman’s first images");
    });

    test(`Home's Roman band shows every target, keeps Roman out of the Journeys list and links /roman, at ${name} width`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      const band = page.getByRole("region", { name: "Roman’s first images" });
      const cards = band.getByRole("listitem");
      await expect(cards.getByRole("heading", { level: 3 })).toHaveText(TITLES);
      await expect(cards.nth(0)).toHaveAttribute("data-status", "live");
      for (const [i, t] of ROMAN_TARGETS.entries()) {
        await expect(cards.nth(i)).toHaveAttribute("data-status", "live");
        await expect(cards.nth(i).getByRole("link")).toHaveAttribute("href", `/${t.journeySlug}/`);
        await expect(cards.nth(i).getByTestId("hubble-square")).toBeVisible();
      }
      await expect(cards.nth(0)).toContainText("≈ 357 Hubble frames");
      await expect(band).not.toContainText("black edges");
      // The band sits between the hero and the Journeys list, and the list holds no Roman Journey.
      const journeys = page.getByRole("region", { name: "Journeys" });
      expect((await band.boundingBox())!.y).toBeLessThan((await journeys.boundingBox())!.y);
      await expect(journeys.getByRole("link", { name: /Carina/ })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

      // "Collections", with the New tag while the latest Roman Journey is 30 days old or less.
      const roman = homeJourneys().filter((j) => ROMAN_JOURNEY_SLUGS.includes(j.slug));
      const fresh = newJourney(roman, buildDate(process.env, new Date())) !== undefined;
      await expect(band.getByText("Collections", { exact: false }).first()).toBeVisible();
      await expect(band.getByTestId("collection-new-tag")).toHaveCount(fresh ? 1 : 0);

      await band.getByRole("link", { name: "See all of Roman’s first images" }).click();
      await expect(page).toHaveURL(/\/roman\/$/);
    });
  }

  test("the last stop of a Roman Journey links /roman", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/carina/?mode=story&stop=7");
    const link = page.getByTestId("story").getByRole("link", { name: "See all of Roman’s first images" });
    await expect(link).toHaveAttribute("href", "/roman/");
    await page.goto("/carina/?mode=story&stop=1");
    await expect(page.getByTestId("story").getByRole("link", { name: "See all of Roman’s first images" })).toHaveCount(0);
  });

  test("every Roman Journey links /roman at its last stop, and no other Journey does", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const j of homeJourneys()) {
      await page.goto(`/${j.slug}/?mode=story&stop=${j.stops.length}`);
      const link = page.getByTestId("story").getByRole("link", { name: "See all of Roman’s first images" });
      if (isRomanJourney(j.slug)) await expect(link).toHaveAttribute("href", "/roman/");
      else await expect(link).toHaveCount(0);
    }
  });
});
