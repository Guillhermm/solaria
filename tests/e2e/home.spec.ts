import { existsSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { isNew } from "../../src/content/journey";
import { buildDate } from "../../src/weekly/pick";
import { homePageJourneys } from "./content";

// The build date the Home page used, by the same call (SOLARIA_BUILD_DATE or today).
const TODAY = buildDate(process.env, new Date());

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const source = read("data/sources/andromeda-phat-phast-2025.json");
const journey = read("data/journeys/andromeda.json");
const W = source.file.width;

const POSTER_ALT =
  "The disk of the Andromeda Galaxy as a wide panorama, in colors assigned to two filters: blue toward the outer edge, yellowish toward the bright center, with dark dust lanes.";

// Readouts are computed from the Journey file, never typed: zoom = the stop's z, field = W / z.
const readout = (index: number) => {
  const { x, y, z } = journey.stops[index].viewport;
  const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return { zoom: `${z.toFixed(1)}×`, field: `${fmt(W / z)} × ${fmt(W / z)} px`, x: `${fmt(x)} px`, y: `${fmt(y)} px` };
};

test.beforeEach(async ({ page, baseURL }) => {
  // No live network: only the local server may answer.
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
});

const lensLabel = (page: Page) => page.getByText(/^Lens, aimed at stop \d\d of 07$/);
const strip = (page: Page) => page.getByRole("group", { name: "Whole panorama, with a close-up lens" });

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the hero states the copy, the poster and the credit", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fly into one giant image.");
    await expect(page.getByText("Andromeda · Hubble · 7 stops", { exact: true })).toBeVisible();
    await expect(page.getByText("Stops 01 and 07 show the whole image.")).toBeVisible();
    await expect(
      page.getByText("Solaria guides you through a giant Hubble image, one stop at a time, then lets you zoom anywhere."),
    ).toBeVisible();
    const poster = page.getByRole("img", { name: POSTER_ALT });
    await expect(poster).toHaveAttribute("fetchpriority", "high");
    await expect(poster).toHaveAttribute("src", "/tiles/andromeda-phat-phast-2025/preview.jpg");
    await expect(poster).toHaveAttribute("srcset", "/tiles/andromeda-phat-phast-2025/poster.jpg 1319w, /tiles/andromeda-phat-phast-2025/preview.jpg 2048w");
    expect(await page.locator('link[rel="preload"][as="image"][imagesrcset*="poster.jpg"]').count()).toBe(1);
    // Desktop at 1x takes the 2048 px preview.
    await expect.poll(() => poster.evaluate((el) => (el as HTMLImageElement).currentSrc)).toMatch(/preview\.jpg$/);
    await expect(page.locator("main section").first().getByText(source.credit, { exact: true })).toBeVisible();
    await expect(page.getByText(/NASA's largest/)).toHaveCount(0);
  });

  test("the actions open the Journey and Explore", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Begin the journey" })).toHaveAttribute("href", "/andromeda/");
    await expect(page.getByRole("link", { name: "Explore freely" })).toHaveAttribute("href", "/andromeda-phat-phast-2025/");
    await page.getByRole("link", { name: "Begin the journey" }).click();
    await expect(page).toHaveURL(/\/andromeda\/$/);
  });

  test("the lens starts on the first close stop with computed readouts and real tiles", async ({ page }) => {
    await page.goto("/");
    await expect(lensLabel(page)).toHaveText("Lens, aimed at stop 02 of 07");
    await expect(page.getByText(journey.stops[1].title, { exact: true }).first()).toBeVisible();
    const r = readout(1);
    const values = page.locator("dl").first();
    for (const [term, value] of [["Zoom", r.zoom], ["Field", r.field], ["Center x", r.x], ["Center y", r.y]]) {
      await expect(values.locator("div", { has: page.locator(`dt:text-is("${term}")`) }).locator("dd")).toHaveText(value);
    }
    await expect(page.getByRole("link", { name: "Go to stop 02" })).toHaveAttribute("href", "/andromeda/?mode=story&stop=2");
    // The lens draws from the viewer's pyramid: every tile loads.
    const tiles = page.locator('img[src*="/tiles/andromeda-phat-phast-2025/"]:not([src$="preview.jpg"]):not([src$="thumbnail.jpg"])');
    expect(await tiles.count()).toBeGreaterThan(0);
    await expect
      .poll(() => tiles.evaluateAll((els) => els.every((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
  });

  test("hovering a stop aims the lens and leaving the strip returns it", async ({ page }) => {
    await page.goto("/");
    await strip(page).getByRole("link", { name: "Open stop 04" }).hover();
    await expect(lensLabel(page)).toHaveText("Lens, aimed at stop 04 of 07");
    await expect(page.locator("dd").first()).toHaveText(readout(3).zoom);
    await page.mouse.move(700, 150);
    await expect(lensLabel(page)).toHaveText("Lens, aimed at stop 02 of 07");
  });

  test("the stops are one roving tab stop moved with the arrows, and Enter opens the stop", async ({ page }) => {
    await page.goto("/");
    const marks = strip(page).getByRole("link");
    await expect(marks).toHaveCount(5);
    expect(await marks.evaluateAll((els) => els.map((el) => el.getAttribute("tabindex")))).toEqual(["0", "-1", "-1", "-1", "-1"]);
    await page.getByRole("link", { name: "Explore freely" }).focus();
    await page.keyboard.press("Tab");
    await expect(strip(page).getByRole("link", { name: "Open stop 02" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(strip(page).getByRole("link", { name: "Open stop 03" })).toBeFocused();
    await expect(lensLabel(page)).toHaveText("Lens, aimed at stop 03 of 07");
    await expect(page.locator("[aria-live=polite]").filter({ hasText: /^Stop/ })).toHaveText(`Stop 3, zoom ${readout(2).zoom}`);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(strip(page).getByRole("link", { name: "Open stop 02" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/andromeda\/\?mode=story&stop=3$/);
  });

  test("the leader lines join the lens to its view box on the strip", async ({ page }) => {
    await page.goto("/");
    const d = () => page.getByTestId("leaders").locator("path").last().getAttribute("d");
    await expect.poll(d).toMatch(/^M.+L.+M.+L.+$/);
    const before = await d();
    await strip(page).getByRole("link", { name: "Open stop 06" }).hover();
    await expect.poll(d).not.toBe(before);
  });

  test("leaders are cut at the strip: one plain line above it in the light theme, white and halo over the image", async ({ page }) => {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/");
      const leaders = page.getByTestId("leaders");
      await expect.poll(() => leaders.locator("[data-part=over]").getAttribute("d")).toMatch(/^M.+L.+M.+L.+$/);
      const look = await leaders.evaluate((svg) =>
        [...svg.querySelectorAll("path")].map((p) => {
          const s = getComputedStyle(p);
          return { part: p.dataset.part ?? "halo", display: s.display, stroke: s.stroke, opacity: s.strokeOpacity };
        }),
      );
      const above = look.find((l) => l.part === "above")!;
      const over = look.find((l) => l.part === "over")!;
      const halos = look.filter((l) => l.part === "halo");
      expect(over.stroke).toBe("rgba(255, 255, 255, 0.7)");
      if (scheme === "light") {
        expect(halos.map((h) => h.display)).toEqual(["none", "inline"]);
        expect(above.stroke).toBe("rgb(17, 20, 26)");
        expect(above.opacity).toBe("0.6");
      } else {
        expect(halos.map((h) => h.display)).toEqual(["inline", "inline"]);
        expect(above.stroke).toBe("rgba(255, 255, 255, 0.7)");
      }
      // The cut sits on the strip's top edge.
      const edge = await page.evaluate(() => {
        const hero = document.querySelector("main section")!.getBoundingClientRect().top;
        return document.querySelector("[role=group]")!.getBoundingClientRect().top - hero;
      });
      const cutY = Number((await leaders.locator("[data-part=over]").getAttribute("d"))!.match(/^M[\d.]+ ([\d.]+)/)![1]);
      expect(cutY).toBeCloseTo(edge, 0);
    }
  });

  test("the lens on the deepest stop loads the level that gives at least 680 device pixels across", async ({ page }) => {
    await page.goto("/");
    await strip(page).getByRole("link", { name: "Open stop 06" }).hover();
    await expect(lensLabel(page)).toHaveText("Lens, aimed at stop 06 of 07");
    // Field 42 208 / 29 = 1 455 px: level 5 (half) gives 728 px across, level 4 only 364.
    const levels = await page
      .locator('img[src*="/tiles/andromeda-phat-phast-2025/"]:not([src$="preview.jpg"]):not([src$="thumbnail.jpg"]):not([src$="poster.jpg"])')
      .evaluateAll((els) => [...new Set(els.map((el) => (el as HTMLImageElement).getAttribute("src")!.split("/")[3]))]);
    expect(levels).toContain("5");
  });

  test("with reduced motion the lens swaps without fading", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await strip(page).getByRole("link", { name: "Open stop 05" }).hover();
    await expect(lensLabel(page)).toHaveText("Lens, aimed at stop 05 of 07");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });

  test("the Journeys index lists the published Journeys from their files", async ({ page }) => {
    await page.goto("/");
    const index = page.getByRole("region", { name: "Journeys" });
    const rows = index.getByRole("listitem");
    const all = homePageJourneys(TODAY);
    // The New Journey leads the index; the others keep the K5 order.
    await expect(rows.first().getByRole("heading", { level: 3 })).toContainText(all[0].title);
    await expect(rows.getByRole("heading", { level: 3 })).toHaveText(all.map((j) => j.title + (isNew(j, all, TODAY) ? "New" : "")));
    const mars = JSON.parse(readFileSync("data/journeys/nili-patera.json", "utf8"));
    const rowOf = (title: string) => rows.filter({ has: page.getByRole("heading", { level: 3, name: title, exact: true }) });
    const marsRow = rowOf(mars.title);
    await expect(marsRow.getByRole("heading", { level: 3 })).toHaveText(mars.title);
    await expect(marsRow).toContainText(mars.summary);
    await expect(marsRow).toContainText("6 stops · Story, Explore · Mars Reconnaissance Orbiter");
    await expect(marsRow).toContainText("3 934 × 5 747 px");
    await expect(marsRow.getByRole("link", { name: `Begin ${mars.title}` })).toHaveAttribute("href", "/nili-patera/");
    const sun = JSON.parse(readFileSync("data/journeys/sun.json", "utf8"));
    const second = rowOf(sun.title);
    await expect(second.getByRole("heading", { level: 3 })).toHaveText(sun.title);
    await expect(second).toContainText(sun.summary);
    await expect(second).toContainText("7 stops · Story, Explore, Light · SDO");
    // The thumbnail is the band the Journey opens on.
    await expect(second.locator("img")).toHaveAttribute("src", new RegExp(`/${sun.stops[0].band}/thumbnail\\.jpg$`));
    await expect(second).toContainText("4 096 × 4 096 px");
    await expect(second.getByRole("link", { name: `Begin ${sun.title}` })).toHaveAttribute("href", "/sun/");
    const row = rowOf(journey.title);
    await expect(row.getByRole("heading", { level: 3 })).toHaveText(journey.title);
    await expect(row).toContainText(journey.summary);
    await expect(row).toContainText("7 stops · Story, Explore · Hubble");
    await expect(row).toContainText("42 208 × 9 870 px");
    await expect(row.getByRole("link", { name: `Begin ${journey.title}` })).toHaveAttribute("href", "/andromeda/");
    await expect(index.getByRole("heading", { name: "More journeys will appear here" })).toHaveCount(0);
    await expect(index.getByText(/Planned/)).toHaveCount(0);
  });

  test("the unlabeled comparison slider and the unvalidated gallery stay gone", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("img-comparison-slider")).toHaveCount(0);
    await expect(page.getByText("Spectral Gallery")).toHaveCount(0);
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });

  for (const scheme of ["dark", "light"] as const) {
    test(`no lens, stops open the Journey, nothing overflows (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const tileRequests: string[] = [];
      page.on("request", (r) => {
        if (/\/tiles\/.+\/\d+\/\d+\/\d+\.jpg$/.test(r.url())) tileRequests.push(r.url());
      });
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(scheme);
      await expect(page.getByRole("img", { name: POSTER_ALT })).toBeVisible();
      // A phone at 3x takes the stitched poster (one pyramid level), not the 2048 px preview.
      expect(await page.getByRole("img", { name: POSTER_ALT }).evaluate((el) => (el as HTMLImageElement).currentSrc)).toMatch(/poster\.jpg$/);
      await expect(lensLabel(page)).toBeHidden();
      await expect(page.getByText("Stops 01 and 07 show the whole image.")).toBeVisible();
      await expect(page.getByText("Aim the lens at a stop", { exact: false })).toBeHidden();
      // The detail of the week draws its crop from tiles; the hero's lens loads none.
      const weekly = await page.getByTestId("weekly-crop").locator("img").evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src));
      expect(tileRequests.filter((u) => !weekly.includes(u))).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const begin = (await page.getByRole("link", { name: "Begin the journey" }).boundingBox())!;
      expect(begin.height).toBeGreaterThanOrEqual(48);
      expect(begin.width).toBeGreaterThan(390 - 2 * 16 - 1);
      await strip(page).getByRole("link", { name: "Open stop 05" }).tap();
      await expect(page).toHaveURL(/\/andromeda\/\?mode=story&stop=5$/);
    });
  }
});

test.describe("Journey cards", () => {
  for (const viewport of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    // design.md 6.4 and D15: the slot is 10.5 by 4 everywhere, and every image covers it undistorted.
    test(`every image covers its slot at its true proportions (${viewport.width})`, async ({ page }) => {
      // Not every image's files are in git (.gitignore): where one is missing, as in CI, a tracked
      // image stands in. The slot's geometry comes from the manifest, not from the file.
      await page.route(/\/tiles\/[^/]+\/(thumbnail|preview)\.jpg$/, (route) =>
        existsSync(`public${new URL(route.request().url()).pathname}`)
          ? route.fallback()
          : route.fulfill({ path: "public/tiles/andromeda-phat-phast-2025/thumbnail.jpg" }),
      );
      await page.setViewportSize(viewport);
      await page.goto("/");
      if (viewport.width < 768) expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const rows = page.getByRole("region", { name: "Journeys" }).getByRole("listitem");
      const count = await rows.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        const row = rows.nth(i);
        const img = row.locator("img");
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)).toBe(true);
        const shape = await img.evaluate((el) => {
          const file = el as HTMLImageElement;
          const box = file.getBoundingClientRect();
          const slot = file.parentElement!;
          const f = slot.getBoundingClientRect();
          const edge = slot.clientLeft;
          return {
            fit: getComputedStyle(file).objectFit,
            covers: box.left <= f.left + edge + 0.5 && box.top <= f.top + edge + 0.5 && box.right >= f.right - edge - 0.5 && box.bottom >= f.bottom - edge - 0.5,
            slot: f.width / f.height,
            width: f.width,
          };
        });
        expect(shape.fit).toBe("cover");
        expect(shape.covers).toBe(true);
        expect(shape.slot).toBeCloseTo(10.5 / 4, 1);
        if (viewport.width >= 768) expect(shape.width).toBeCloseTo(168, 0);
        else {
          // The frame, the text, the size and Begin share both edges with the row.
          const edges = await row.evaluate((el) => {
            const parts = [el, el.querySelector("img")!.parentElement!, el.querySelector("h3")!.parentElement!, el.querySelector(":scope > p")!, el.querySelector(":scope > a")!];
            return parts.map((p) => [Math.round(p.getBoundingClientRect().left), Math.round(p.getBoundingClientRect().right)].join());
          });
          expect(new Set(edges)).toEqual(new Set([`16,${viewport.width - 16}`]));
          // The number is flush in the frame's top left corner and takes no room of its own.
          const n = (await row.locator("> span").first().boundingBox())!;
          const f = (await img.locator("..").boundingBox())!;
          expect(n.x).toBeCloseTo(f.x, 1);
          expect(n.y).toBeCloseTo(f.y, 1);
          expect(n.height).toBeLessThan(f.height / 2);
        }
      }
    });
  }

  test("the number's tag looks the same in both themes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const looks: string[] = [];
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      const tag = page.getByRole("region", { name: "Journeys" }).getByRole("listitem").first().locator("> span").first();
      looks.push(await tag.evaluate((el) => `${getComputedStyle(el).color} on ${getComputedStyle(el).backgroundColor}`));
    }
    expect(looks).toEqual(["rgb(255, 255, 255) on rgb(7, 9, 13)", "rgb(255, 255, 255) on rgb(7, 9, 13)"]);
  });

  for (const [name, viewport, deviceScaleFactor, file] of [
    ["a phone at 3x", { width: 390, height: 844 }, 3, "preview"],
    ["a 1x desktop", { width: 1440, height: 900 }, 1, "thumbnail"],
  ] as const) {
    test(`${name} loads ${file}.jpg for the frames`, async ({ browser, baseURL }) => {
      const page = await browser.newPage({ viewport, deviceScaleFactor, baseURL });
      await page.goto("/");
      const img = page.getByRole("region", { name: "Journeys" }).getByRole("listitem").first().locator("img");
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).currentSrc)).toMatch(new RegExp(`/${file}\\.jpg$`));
      await page.close();
    });
  }

  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1016, height: 800 }, { width: 1440, height: 900 }]) {
    test(`Begin spans the content below 48rem and keeps its size from there (${viewport.width})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      const rows = page.getByRole("region", { name: "Journeys" }).getByRole("listitem");
      const count = await rows.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        const row = (await rows.nth(i).boundingBox())!;
        const begin = (await rows.nth(i).getByRole("link", { name: /^Begin / }).boundingBox())!;
        if (viewport.width < 768) {
          expect(Math.abs(begin.width - row.width)).toBeLessThanOrEqual(1);
          expect(Math.abs(begin.x - row.x)).toBeLessThanOrEqual(1);
        } else {
          expect(begin.width).toBeLessThan(12 * 16);
          expect(begin.x).toBeGreaterThan(row.x + row.width / 2);
        }
        // 48 to 64rem: size and Begin go under the text, so it keeps a readable measure.
        if (viewport.width >= 768 && viewport.width < 1024) expect((await rows.nth(i).locator("h3").locator("..").boundingBox())!.width).toBeGreaterThanOrEqual(20 * 16);
      }
    });
  }

  for (const colorScheme of ["dark", "light"] as const) {
    test(`a New tag sits in the title of the Journeys still new at build time, and only there (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      const rows = page.getByRole("region", { name: "Journeys" }).getByRole("listitem");
      const journeys = homePageJourneys(TODAY);
      test.skip(!journeys.some((j) => isNew(j, journeys, TODAY)), "no Journey is new at this build date");
      for (const j of journeys) {
        const heading = rows.getByRole("heading", { level: 3 }).filter({ hasText: j.title });
        if (isNew(j, journeys, TODAY)) {
          await expect(heading).toHaveAccessibleName(`${j.title}, New`);
          const tag = heading.getByTestId("new-tag");
          await expect(tag).toBeVisible();
          // Filled amber: the computed colors are the theme's accent tokens.
          const colors = await tag.evaluate((el) => {
            const probe = document.createElement("span");
            probe.style.color = "var(--accent)";
            probe.style.backgroundColor = "var(--on-accent)";
            el.parentElement!.append(probe);
            const p = getComputedStyle(probe);
            const want = { background: p.color, color: p.backgroundColor };
            probe.remove();
            const s = getComputedStyle(el);
            return { background: s.backgroundColor, color: s.color, want };
          });
          expect({ background: colors.background, color: colors.color }).toEqual(colors.want);
        } else {
          await expect(heading).toHaveAccessibleName(j.title);
          await expect(heading.getByTestId("new-tag")).toHaveCount(0);
        }
        await expect(rows.getByRole("link", { name: `Begin ${j.title}`, exact: true })).toBeVisible();
      }
    });
  }

  for (const colorScheme of ["dark", "light"] as const) {
    test(`scrollbars take the muted text token on a clear track (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");
      const { color, muted, width } = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const probe = document.createElement("span");
        probe.style.color = "var(--text-muted)";
        document.body.append(probe);
        const muted = getComputedStyle(probe).color;
        probe.remove();
        return { color: root.scrollbarColor, muted, width: getComputedStyle(document.body).scrollbarWidth };
      });
      expect(color).toBe(`${muted} rgba(0, 0, 0, 0)`);
      expect(width).toBe("thin");
    });
  }
});
