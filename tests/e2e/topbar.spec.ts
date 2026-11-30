import { expect, type Page, test } from "@playwright/test";
import { homeJourneys } from "./content";

// The top bar holds one row at every width and item count: a kiosk's larger targets stay in the
// kiosk, and Story below 64rem takes the compact bar (tabs and More) rather than run off screen.
const journeys = homeJourneys() as { slug: string; title: string }[];

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
});

const modeBar = (page: Page) => page.locator("main > header").getByRole("group", { name: "Mode" }).locator("..");

const open = async (page: Page, slug: string, mode: "Story" | "Explore") => {
  await page.goto(`/${slug}/`);
  await expect(modeBar(page)).toBeVisible();
  if (mode === "Explore") {
    // A click before hydration is lost, so the click repeats until the mode takes.
    const explore = modeBar(page).getByRole("button", { name: "Explore", exact: true });
    await expect(async () => {
      await explore.click();
      await expect(explore).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
    }).toPass();
  }
};

for (const colorScheme of ["dark", "light"] as const) {
  test(`at 1440 the top bar has one height for every Journey and mode (${colorScheme})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme });
    const heights: string[] = [];
    for (const j of journeys)
      for (const mode of ["Story", "Explore"] as const) {
        await open(page, j.slug, mode);
        heights.push(`${j.slug} ${mode} ${(await modeBar(page).boundingBox())!.height}`);
      }
    const first = heights[0].split(" ").pop();
    expect(heights).toEqual(heights.map((h) => h.replace(/\S+$/, first!)));
  });
}

for (const width of [640, 768, 1024]) {
  test(`at ${width} the top bar stays on screen for every Journey in Story and Explore`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const j of journeys)
      for (const mode of ["Story", "Explore"] as const) {
        await open(page, j.slug, mode);
        const b = (await modeBar(page).boundingBox())!;
        expect(b.x + b.width, `${j.slug} ${mode}`).toBeLessThanOrEqual(width - 12);
      }
  });
}

test("Story's compact bar puts About first in More", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(`/${journeys[0].slug}/`);
  const more = page.locator("main > header").getByRole("button", { name: "More" });
  await more.click();
  await expect(page.getByRole("menu", { name: "More" }).getByRole("menuitem").first()).toHaveText("About this image");
  await page.getByRole("menuitem", { name: "About this image" }).click();
  await expect(page.getByTestId("info")).toBeVisible();
});
