import { expect, type Page, test } from "@playwright/test";
import { homeJourneys } from "./content";

// The top bar holds one row at every width and item count: a kiosk's larger targets stay in the
// kiosk, and Story below 64rem takes the compact bar (tabs and More) rather than run off screen.
const journeys = homeJourneys() as { slug: string; title: string; imageId: string }[];
// About 1.2 s a Journey alone on an M1; the budget grows with the content.
const BUDGET_MS = journeys.length * 5_000;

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
    test.setTimeout(BUDGET_MS);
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
    test.setTimeout(BUDGET_MS);
    await page.setViewportSize({ width, height: 900 });
    for (const j of journeys)
      for (const mode of ["Story", "Explore"] as const) {
        await open(page, j.slug, mode);
        const b = (await modeBar(page).boundingBox())!;
        expect(b.x + b.width, `${j.slug} ${mode}`).toBeLessThanOrEqual(width - 12);
      }
  });
}

test("no card covers a control in Story or Explore, at any width with a floating overview", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [641, 768, 1024, 1279, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [slug, mode] of [["andromeda", "story"], ["nili-patera", "story"], ["jupiter", "story"], ["jupiter", "explore"]]) {
      await page.goto(`/${slug}/?mode=${mode}`);
      await expect(page.getByTestId("viewer")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
      const overlaps = () =>
        page.evaluate(() => {
          const box = (s: string) => document.querySelector(s)?.getBoundingClientRect();
          const meet = (a?: DOMRect, b?: DOMRect) =>
            !!a && !!b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
          const [overview, controls, cap, bar, credit] = ["[data-testid=overview]", "[aria-label='View controls']", "[data-zoom-cap]", "[data-testid=light-bar]", "[data-testid=credit]"].map(box);
          return [meet(overview, controls), meet(overview, cap), meet(bar, cap), meet(bar, controls), meet(overview, credit), meet(overview, bar)];
        });
      await expect.poll(overlaps, { message: `${slug} ${mode} at ${width}` }).toEqual([false, false, false, false, false, false]);
    }
  }
});

for (const width of [320, 360, 390, 640, 641, 768, 1024, 1279, 1280, 1440]) {
  test(`at ${width} a Journey and its image's page offer the same modes, named and on screen`, async ({ page }) => {
    // Two page loads per Journey; the budget grows with the content (13 Journeys since the Roman collection).
    test.setTimeout(journeys.length * 2 * 5_000);
    await page.setViewportSize({ width, height: 844 });
    for (const j of journeys) {
      const read = async (url: string) => {
        await page.goto(url);
        const group = page.locator("main > header").getByRole("group", { name: "Mode" });
        await expect(group).toBeVisible();
        await expect(page.getByTestId("viewer")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
        const items = group.locator("a, button");
        for (const b of await page.locator("main > header").locator("a, button").all()) {
          if (!(await b.isVisible())) continue;
          const box = (await b.boundingBox())!;
          expect(box.x, `${url} ${await b.textContent()}`).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, `${url} ${await b.textContent()}`).toBeLessThanOrEqual(width);
        }
        const boxes = await Promise.all((await items.all()).map(async (i) => (await i.boundingBox())!));
        boxes.slice(1).forEach((b, i) => expect(b.x - boxes[i].x - boxes[i].width, `${url} gap ${i}`).toBeGreaterThanOrEqual(3.5));
        return items.allTextContents();
      };
      const story = await read(`/${j.slug}/`);
      expect(await read(`/${j.imageId}/`), j.slug).toEqual(story);
    }
  });
}

test("from Timeline, Story returns to the stop it was left at", async ({ page }) => {
  const modes = page.locator("main > header").getByRole("group", { name: "Mode" });
  await page.goto("/jupiter/?mode=story&stop=4");
  await expect(page.locator(".openseadragon-canvas").first()).toBeVisible();
  await modes.getByRole("link", { name: "Timeline" }).click();
  await expect(page).toHaveURL(/jupiter-opal-2015a\/\?mode=timeline.*frame=jupiter-opal-2019a/);
  await modes.getByRole("link", { name: "Story" }).click();
  await expect(page).toHaveURL(/\/jupiter\/\?mode=story&stop=4/);
});

test("Story's compact bar puts About first in More", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(`/${journeys[0].slug}/`);
  const more = page.locator("main > header").getByRole("button", { name: "More" });
  await more.click();
  await expect(page.getByRole("menu", { name: "More" }).getByRole("menuitem").first()).toHaveText("About this image");
  await page.getByRole("menuitem", { name: "About this image" }).click();
  await expect(page.getByTestId("info")).toBeVisible();
  await page.getByRole("button", { name: "Close details" }).click();
  await expect(more).toBeFocused();
});

test("a mode's first letter opens it from a Journey, and / opens search there without switching", async ({ page }) => {
  const viewer = page.getByTestId("viewer");
  for (const [url, key, to] of [
    ["/jupiter/", "c", /jupiter-opal-2015a\/\?mode=compare/],
    ["/jupiter/", "t", /jupiter-opal-2015a\/\?mode=timeline/],
    ["/jupiter-opal-2015a/", "s", /\/jupiter\/\?mode=story/],
  ] as const) {
    await page.goto(url);
    await expect(viewer).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
    await page.keyboard.press(key);
    await expect(page).toHaveURL(to);
  }
  await page.goto("/jupiter/");
  await expect(viewer).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible();
  await page.keyboard.type("compact");
  await expect(page).toHaveURL(/\/jupiter\/$/);
});

for (const width of [320, 390]) {
  test(`at ${width} the sheet's grip bar stays centered with and without buttons beside the handle`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const center = () =>
      page.getByTestId("sheet-grip").locator("span[aria-hidden]").first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2;
      });
    for (const url of ["/andromeda/", "/jupiter/?mode=explore", "/jupiter-opal-2015a/?mode=timeline"]) {
      await page.goto(url);
      await expect(page.getByTestId("viewer")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
      await expect.poll(async () => Math.abs((await center()) - width / 2), { message: url }).toBeLessThanOrEqual(0.5);
      const minimize = page.getByRole("button", { name: "Minimize the panel" });
      if (!(await minimize.isVisible())) continue;
      await minimize.click();
      await expect(minimize).toBeHidden();
      await expect.poll(async () => Math.abs((await center()) - width / 2), { message: `${url} minimized` }).toBeLessThanOrEqual(0.5);
    }
  });
}
