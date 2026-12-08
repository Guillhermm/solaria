import { existsSync, readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { dayNumber, gaps } from "../../src/viewer/timeline";

// J-05: the Timeline bar's geometry. The rail keeps the bar's width with or without Play, its
// labels never touch, the zoom cap readouts stay clear of the bar, and a phone bar stays a strip.
const read = (kind: string, id: string) => {
  const path = [`data/${kind}/${id}.json`, `data/staging/${kind}/${id}.json`].find((p) => existsSync(p))!;
  return JSON.parse(readFileSync(path, "utf8"));
};
const journey = read("journeys", "jupiter");
const set = read("band-sets", journey.bandSetId);
const first = set.imageIds[0];
// The stop that shows a pair, and the first stop after it (1-based, as the URL has them).
const pairStop = journey.stops.findIndex((s: { compare?: unknown }) => s.compare) + 1;

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
});

type B = { x: number; y: number; width: number; height: number };
const overlaps = (a: B, b: B) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const geometry = (page: Page) =>
  page.getByTestId("light-bar").evaluate((bar) => {
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    const shown = (el: Element) => getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden" && el.getBoundingClientRect().width > 0;
    const cap = [...document.querySelectorAll("[data-zoom-cap] p")].filter(shown).map(box);
    return {
      bar: box(bar),
      rail: box(bar.querySelector("[data-testid='light-rail']")!),
      labels: [...bar.querySelectorAll("[data-rail-label]")].filter(shown).map(box),
      cap,
    };
  });

const check = async (page: Page, phone: boolean, withCap: boolean) => {
  const bar = page.getByTestId("light-bar");
  await expect(bar).toHaveAttribute("data-timeline");
  await page.waitForTimeout(500);
  const g = await geometry(page);
  expect(g.rail.width).toBeGreaterThan(g.bar.width * 0.6);
  expect(g.labels.length).toBeGreaterThan(1);
  for (let i = 0; i < g.labels.length; i++)
    for (let j = i + 1; j < g.labels.length; j++) expect(overlaps(g.labels[i], g.labels[j]), `labels ${i} and ${j} overlap`).toBe(false);
  if (withCap && !phone) {
    expect(g.cap.length).toBeGreaterThan(0);
    for (const c of g.cap) expect(overlaps(c, g.bar), "a zoom cap readout covers the bar").toBe(false);
  }
  if (phone) expect(g.bar.height).toBeLessThanOrEqual(5.5 * 16 + 0.5);
};

for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  for (const colorScheme of ["dark", "light"] as const) {
    test.describe(`${viewport.width}x${viewport.height}, ${colorScheme}`, () => {
      test.use({ viewport, colorScheme });
      const phone = viewport.width < 640;

      test("Timeline mode, first and caveat frames", async ({ page }) => {
        await page.goto(`/${first}/?mode=timeline`);
        await check(page, phone, true);
        const noted = set.frames.findIndex((f: { caveat?: string }) => f.caveat);
        if (noted >= 0) {
          await page.goto(`/${first}/?mode=timeline&frame=${set.imageIds[noted]}`);
          await check(page, phone, true);
        }
      });

      test("Story, where Play is absent", async ({ page }) => {
        await page.goto(`/${journey.slug}/`);
        await check(page, phone, false);
      });
    });
  }
}

const box = async (page: Page, selector: string) => {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`${selector} has no box`);
  return b;
};
const rem = 16;

for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  for (const colorScheme of ["dark", "light"] as const) {
    test.describe(`gate, ${viewport.width}x${viewport.height}, ${colorScheme}`, () => {
      test.use({ viewport, colorScheme });
      const phone = viewport.width < 640;

      test("a stop with a pair puts the compare bar in the rail's slot, and the next stop brings the rail back", async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(`/${journey.slug}/?mode=story&stop=${pairStop}`);
        const bar = page.getByTestId("compare-bar");
        await expect(bar).toBeVisible();
        await expect(page.getByTestId("light-bar")).toHaveCount(0);
        if (phone) await expect(bar.getByRole("button", { name: "What differs?" })).toBeVisible();
        await page.waitForTimeout(1500);
        expect(errors).toEqual([]);
        await page.getByRole("button", { name: /^Next/ }).click();
        await expect(page.getByTestId("light-bar")).toBeVisible();
        await expect(page.locator("[data-stop-compare] [data-testid=compare-bar]")).toHaveCount(0);
      });

      test("credits are one line each, with a Full credit button that opens About at the credit", async ({ page }) => {
        await page.goto(`/${first}/?mode=timeline`);
        await expect(page.getByTestId("light-bar")).toBeVisible();
        if (phone) {
          // Timeline's peek is the header row; the credit opens with About.
          await page.getByRole("button", { name: "Expand the panel" }).click();
          await expect(page.getByTestId("info").getByText("Credit", { exact: true })).toBeVisible();
          return;
        }
        const line = await box(page, "[data-testid=light-bar] ul[aria-label=Credits] li");
        expect(line.height).toBeLessThan(1.5 * 0.75 * rem);
        const full = page.getByTestId("light-bar").getByTestId("full-credit");
        expect((await full.boundingBox())!.height).toBeGreaterThanOrEqual(2.75 * rem - 0.5);
        // The credit row is one line; the bar's height follows the Note and Trend text, so what
        // holds is geometry: the fitted map ends above the bar, and the bar misses the zoom controls.
        const row = await box(page, "[data-testid=light-bar] [data-credit]");
        expect(row.height).toBeLessThan(1.5 * 0.75 * rem);
        const bar = await box(page, "[data-testid=light-bar]");
        const controls = await box(page, "[role=group][aria-label='View controls']");
        expect(bar.x + bar.width <= controls.x || controls.y + controls.height <= bar.y).toBe(true);
        // At the fit the map sits centered between the top ruler and the bar: its bottom is that
        // middle plus the image pixels below the center, at the viewer's scale.
        const ruler = await box(page, "canvas[data-ruler=top]");
        const scale = Number(await page.getByTestId("viewer").getAttribute("data-scale"));
        const centerY = Number((await page.getByTestId("readout").locator("span").nth(3).textContent())!.replace(/\D/g, ""));
        const mapBottom = (ruler.y + ruler.height + bar.y) / 2 + (read("images", first).tiles.height - centerY) * scale;
        expect(mapBottom).toBeLessThanOrEqual(bar.y + 1);
        await full.click();
        await expect(page.getByTestId("info")).toBeVisible();
        await expect.poll(() => page.evaluate(() => document.activeElement?.id ?? "")).toMatch(/-credit$/);
      });

      test("Story's credit is one line in the sheet and Next stays whole", async ({ page }) => {
        await page.goto(`/${journey.slug}/?mode=story&stop=1`);
        const next = page.getByRole("button", { name: /^Next/ });
        await expect(next).toBeVisible();
        const n = (await next.boundingBox())!;
        expect(n.y + n.height).toBeLessThanOrEqual(viewport.height);
        if (!phone) return;
        const credit = await box(page, "[data-testid=sheet-credit]");
        expect(credit.height).toBeLessThan(3 * rem);
        expect(n.y + n.height).toBeLessThanOrEqual(credit.y + 0.5);
        // The stop text scrolls inside the card, over a fade stuck to its bottom.
        const fade = await page.getByTestId("story").locator("ol:not([aria-hidden])").evaluate((el) => getComputedStyle(el, "::after").backgroundImage);
        expect(fade).toContain("gradient");
      });

      test("rail labels keep the years either side of a gap and the gap itself", async ({ page }) => {
        test.skip(phone, "a phone names only the ends, the current frame and the gap");
        await page.goto(`/${first}/?mode=timeline`);
        await expect(page.getByTestId("light-bar")).toBeVisible();
        await page.waitForTimeout(500);
        const shown = await page.locator("[data-rail-label]").evaluateAll((els) =>
          els.filter((el) => getComputedStyle(el).visibility !== "hidden" && getComputedStyle(el).display !== "none").map((el) => el.textContent?.trim() ?? ""),
        );
        const days = set.imageIds.map((id: string) => dayNumber(read("images", id).observedAt.value.start));
        const found = gaps(days);
        expect(found.length).toBeGreaterThan(0);
        expect(shown.some((t) => /\d+ d$/i.test(t))).toBe(true);
        const two = (t: string) => t.slice(-2);
        const ends = [set.imageIds[0], set.imageIds[set.imageIds.length - 1]].map((id: string) => read("images", id).observedAt.value.start.slice(2, 4));
        for (const y of ends) expect(shown.map(two)).toContain(y);
        for (const g of found)
          for (const i of [g.from, g.from + 1]) expect(shown.map(two)).toContain(read("images", set.imageIds[i]).observedAt.value.start.slice(2, 4));
      });

      test("a phone keeps both ends on the rail, every label 0.25rem clear of the next", async ({ page }) => {
        test.skip(!phone, "phone priority");
        const years = set.imageIds.map((id: string) => read("images", id).observedAt.value.start.slice(2, 4));
        for (const frame of [0, Math.floor(set.imageIds.length / 2), set.imageIds.length - 1]) {
          await page.goto(`/${first}/?mode=timeline&frame=${frame + 1}`);
          await expect(page.getByTestId("light-bar")).toBeVisible();
          await page.waitForTimeout(400);
          const shown = await page.locator("[data-rail-label]").evaluateAll((els) =>
            els
              .filter((el) => getComputedStyle(el).visibility !== "hidden" && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0)
              .map((el) => ({ text: el.textContent?.trim() ?? "", left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right }))
              .sort((a, b) => a.left - b.left),
          );
          const texts = shown.map((l) => l.text.slice(-2));
          expect(texts, `frame ${frame + 1}`).toContain(years[0]);
          expect(texts, `frame ${frame + 1}`).toContain(years[years.length - 1]);
          for (let i = 1; i < shown.length; i++) expect(shown[i].left - shown[i - 1].right).toBeGreaterThanOrEqual(0.25 * rem - 0.5);
        }
      });

      test("the stop compare bar keeps its width, its headline and What differs on one row", async ({ page }) => {
        test.skip(phone, "desktop bar");
        await page.goto(`/${journey.slug}/?mode=story&stop=${pairStop}`);
        const bar = page.getByTestId("compare-bar");
        await expect(bar).toBeVisible();
        const slot = await bar.evaluate((el) => el.parentElement!.getBoundingClientRect().width);
        const b = (await bar.boundingBox())!;
        expect(b.width).toBeGreaterThanOrEqual(Math.min(46 * rem, slot) - 1);
        const head = (await bar.locator("p").first().boundingBox())!;
        const what = (await bar.getByRole("button", { name: "What differs?" }).boundingBox())!;
        expect(what.y).toBeLessThan(head.y + head.height);
        expect(what.y + what.height).toBeGreaterThan(head.y);
      });

      test("Full credit on a pair opens both credits in a popover that Escape closes", async ({ page }) => {
        test.skip(phone, "the phone's bar has no credit row");
        await page.goto(`/${journey.slug}/?mode=story&stop=${pairStop}`);
        const full = page.getByTestId("compare-bar").getByTestId("full-credit");
        await full.click();
        const note = page.getByTestId("credit-note");
        await expect(note).toBeVisible();
        await expect(note.getByRole("heading", { name: "Credits" })).toBeVisible();
        await expect(note.locator("p")).toHaveCount(2);
        await expect(note.locator("p").first()).toContainText(/^Left/);
        await expect(note.locator("p").last()).toContainText(/^Right/);
        const n = (await note.boundingBox())!;
        const b = (await page.getByTestId("compare-bar").boundingBox())!;
        expect(n.y + n.height).toBeLessThanOrEqual(b.y);
        expect(n.height).toBeLessThanOrEqual(viewport.height / 2 + 1);
        await page.keyboard.press("Escape");
        await expect(note).toBeHidden();
        await expect(full).toBeFocused();
      });

      test("About open on a wide screen leaves Play clear", async ({ page }) => {
        test.skip(phone || viewport.width < 1280, "desktop");
        await page.goto(`/${first}/?mode=timeline`);
        await page.locator("main header").getByRole("button", { name: "About this image" }).click();
        await expect(page.getByTestId("info")).toBeVisible();
        await page.waitForTimeout(600);
        const play = await box(page, "[data-testid=timeline-play]");
        const panel = await box(page, "[data-testid=info]");
        const meets = play.x < panel.x + panel.width && panel.x < play.x + play.width && play.y < panel.y + panel.height && panel.y < play.y + play.height;
        expect(meets, JSON.stringify({ play, panel })).toBe(false);
      });

      if (phone) {
        test("Full credit focuses the whole credit row, 1rem below the sheet header", async ({ page }) => {
          await page.goto(`/${journey.slug}/?mode=story&stop=1`);
          await page.getByTestId("sheet-credit").click();
          const row = page.locator("[id$='-credit']");
          await expect(row).toBeFocused();
          await expect(row.locator("dt")).toHaveText("Credit");
          await page.waitForTimeout(500);
          const grip = await box(page, "[data-testid=sheet-grip]");
          const r = (await row.boundingBox())!;
          expect(Math.abs(r.y - (grip.y + grip.height + rem))).toBeLessThanOrEqual(2);
        });

        test("the expanded Timeline sheet puts the credit before the Trend", async ({ page }) => {
          await page.goto(`/${first}/?mode=timeline`);
          await page.getByRole("button", { name: "Expand the panel" }).click();
          const credit = (await box(page, "[data-testid=sheet-credit]"));
          const trend = (await box(page, "[data-testid=sheet-trend]"));
          expect(credit.y + credit.height).toBeLessThanOrEqual(trend.y + 0.5);
          await expect(page.getByTestId("sheet-credit")).toContainText("Full credit");
        });

        test("a phone opens Timeline on the subject, filling the free height; Home returns to the fit", async ({ page }) => {
          const spot = journey.stops.find((s: { viewport: { z: number } }) => s.viewport.z > 1).viewport;
          await page.goto(`/${first}/?mode=timeline`);
          await expect(page.getByTestId("light-bar")).toBeVisible();
          await expect.poll(() => Number(new URL(page.url()).searchParams.get("z") ?? 1), { timeout: 8000 }).toBeGreaterThan(1.5);
          const at = new URL(page.url()).searchParams;
          expect(Math.abs(Number(at.get("x")) - spot.x)).toBeLessThanOrEqual(5);
          // The map fills the height, so only the spot's x can be centered; y is the map's middle.
          expect(Math.abs(Number(at.get("y")) - read("images", first).tiles.height / 2)).toBeLessThanOrEqual(5);
          await page.getByRole("button", { name: "Reset view" }).first().click();
          await expect.poll(() => Number(new URL(page.url()).searchParams.get("z") ?? 1), { timeout: 8000 }).toBe(1);
        });

        test("phone top bar: Back, every mode and a More menu that follows the menu button pattern", async ({ page }) => {
          for (const url of [`/${journey.slug}/`, `/${first}/?mode=timeline`]) {
            await page.goto(url);
            const header = page.locator("main > header");
            const kids = await header.locator("a, button").evaluateAll((els) =>
              els.filter((el) => (el as HTMLElement).offsetParent).map((el) => {
                const r = el.getBoundingClientRect();
                return { left: r.left, right: r.right };
              }),
            );
            for (const k of kids) {
              expect(k.left).toBeGreaterThanOrEqual(0);
              expect(k.right).toBeLessThanOrEqual(viewport.width);
            }
            await expect(header.getByRole("link", { name: /^Back to home/ })).toBeVisible();
            const more = header.getByRole("button", { name: "More" });
            await expect(more).toHaveAttribute("aria-haspopup", "menu");
            await more.focus();
            await page.keyboard.press("Enter");
            const menu = page.getByRole("menu", { name: "More" });
            await expect(menu).toBeVisible();
            await expect(menu.getByRole("menuitem").first()).toBeFocused();
            await page.keyboard.press("ArrowUp");
            await expect(menu.getByRole("menuitem").last()).toBeFocused();
            await page.keyboard.press("Escape");
            await expect(menu).toBeHidden();
            await expect(more).toBeFocused();
            await expect(more).toHaveAttribute("aria-expanded", "false");
          }
        });

        test("Timeline sheet peek is the header row, and the zoom buttons float clear of bar and sheet", async ({ page }) => {
          await page.goto(`/${first}/?mode=timeline`);
          await expect(page.getByTestId("light-bar")).toBeVisible();
          await page.waitForTimeout(500);
          const sheet = await box(page, "[data-testid=sheet]");
          expect(sheet.height).toBeLessThanOrEqual(4.5 * rem);
          await expect(page.getByTestId("sheet").getByRole("button", { name: "What differs?" })).toBeVisible();
          const bar = await box(page, "[data-testid=light-bar]");
          const controls = await box(page, "[role=group][aria-label='View controls']");
          expect(controls.y).toBeGreaterThanOrEqual(bar.y + bar.height + 0.5 * rem - 0.5);
          expect(controls.y + controls.height).toBeLessThanOrEqual(sheet.y - 0.5 * rem + 0.5);
        });
      }
    });
  }
}

const slider = (page: Page) => page.getByRole("slider", { name: "Date" });
const play = (page: Page) => page.getByTestId("timeline-play");
const frameNow = async (page: Page) => Number(await slider(page).getAttribute("aria-valuenow"));
const noted = set.frames.findIndex((f: { caveat?: string }) => f.caveat);

test.describe("Timeline behavior, 1440x900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the compare stop is the journey's only pair stop, and loads without a page error", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const pairs = journey.stops.flatMap((s: { compare?: unknown }, i: number) => (s.compare ? [i + 1] : []));
    expect(pairs).toEqual([pairStop]);
    await page.goto(`/${journey.slug}/?mode=story&stop=${pairStop}`);
    await expect(page.getByTestId("compare-bar")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  test("Play never starts on its own, advances on click, pauses on a key and on a pointer press, and ends as Replay", async ({ page }) => {
    await page.clock.install();
    await page.goto(`/${first}/?mode=timeline`);
    await expect(play(page)).toHaveAttribute("aria-label", "Play timeline");
    await page.clock.runFor(3000);
    expect(await frameNow(page)).toBe(0);
    await expect(play(page)).toHaveAttribute("aria-label", "Play timeline");

    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause timeline");
    await page.clock.runFor(3500);
    const moved = await frameNow(page);
    expect(moved).toBeGreaterThan(0);

    await page.keyboard.press("ArrowRight");
    await expect(play(page)).toHaveAttribute("aria-label", "Play timeline");
    const held = await frameNow(page);
    await page.clock.runFor(5000);
    expect(await frameNow(page)).toBe(held);

    await play(page).click();
    await expect(play(page)).toHaveAttribute("aria-label", "Pause timeline");
    const map = (await page.locator("main").boundingBox()) ?? { x: 0, y: 0, width: 800, height: 400 };
    await page.mouse.move(map.x + map.width / 2, map.y + map.height / 3);
    await page.mouse.down();
    await expect(play(page)).toHaveAttribute("aria-label", "Play timeline");
    await page.mouse.up();

    await play(page).click();
    await page.clock.runFor(60_000);
    expect(await frameNow(page)).toBe(set.imageIds.length - 1);
    await expect(play(page)).toHaveAttribute("aria-label", "Replay timeline");
  });

  test("under reduced motion Play cuts from frame to frame, finishing sooner than the crossfading run", async ({ page, baseURL }) => {
    // A fresh page per run: installing the clock twice on one page and navigating again aborted
    // the second load now and then.
    const runTo = async (reduce: boolean) => {
      const tab = await page.context().newPage();
      const origin = new URL(baseURL!).origin;
      await tab.route((url) => url.origin !== origin, (route) => route.abort());
      await tab.emulateMedia({ reducedMotion: reduce ? "reduce" : "no-preference" });
      await tab.clock.install();
      await tab.goto(`/${first}/?mode=timeline`);
      await play(tab).click();
      // Holds are 2 s each; the crossfades add 0.8 s per year of real time on top.
      await tab.clock.runFor(2000 * (set.imageIds.length - 1) + 1500);
      const label = await play(tab).getAttribute("aria-label");
      await tab.close();
      return label;
    };
    expect(await runTo(true)).toBe("Replay timeline");
    expect(await runTo(false)).toBe("Pause timeline");
  });

  test("T opens Timeline from Explore, and the frame in the URL survives a reload", async ({ page }) => {
    await page.goto(`/${first}/`);
    await expect(page.getByRole("group", { name: "Mode" }).getByRole("button", { name: "Timeline" })).toBeVisible();
    await expect(page.getByTestId("light-bar")).toHaveCount(0);
    await page.keyboard.press("t");
    await expect(page.getByTestId("light-bar")).toHaveAttribute("data-timeline");
    await expect(page).toHaveURL(/mode=timeline/);

    await page.goto(`/${first}/?mode=timeline&frame=${set.imageIds[noted]}`);
    await expect(slider(page)).toHaveAttribute("aria-valuenow", String(noted));
    await page.reload();
    await expect(slider(page)).toHaveAttribute("aria-valuenow", String(noted));
    expect(new URL(page.url()).searchParams.get("frame")).toBe(set.imageIds[noted]);
  });

  test("the noted frame shows the caveat ring and the band set's own Note, and a plain frame shows neither", async ({ page }) => {
    await page.goto(`/${first}/?mode=timeline&frame=${set.imageIds[noted]}`);
    const note = page.getByTestId("timeline-note");
    await expect(note).toBeVisible();
    await expect(note).toContainText(set.frames[noted].caveat);
    await expect(slider(page)).toHaveAttribute("data-note", "true");
    expect(await note.locator("[class*=ring]").count()).toBe(1);
    await page.goto(`/${first}/?mode=timeline`);
    await expect(page.getByTestId("timeline-note")).toHaveCount(0);
    await expect(slider(page)).not.toHaveAttribute("data-note");
  });
});
