import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

// The Hubble frame grid (Roman mockup, section 01): ACS/WFC fields (202 arcsec) to scale on a
// Roman image, toggled with its button or H, its readout counting the view in frames.
const ID = "carina-roman-2026";
const record = JSON.parse(readFileSync(`data/images/${ID}.json`, "utf8"));
const SIDE = 202 / record.pixelScale.value.value; // image pixels
const PAGE = `/${ID}/`;

// CI has no Roman tiles (they are cut from the NASA originals and synced to R2, never committed),
// so the spec serves its own: each image's coverage map as the cut writes it (scripts/coverage.ts,
// copied into tests/e2e/fixtures) and one opaque tracked tile for every pyramid tile, which is all
// the canvas checks need.
const FIXTURE_IDS = [ID, "milky-way-core-roman-2026", "orion-roman-2026"];
const COVERAGE = new Map(FIXTURE_IDS.map((id) => [id, readFileSync(`tests/e2e/fixtures/${id}-coverage.png`)]));
const TILE = readFileSync("public/tiles/mock-light-a/0/0/0.jpg");

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
  for (const [id, body] of COVERAGE) {
    await page.route(`**/tiles/${id}/coverage.png`, (route) => route.fulfill({ contentType: "image/png", body }));
    await page.route(new RegExp(`/tiles/${id}/\\d+/\\d+/\\d+\\.jpg$`), (route) => route.fulfill({ contentType: "image/jpeg", body: TILE }));
  }
});

const ready = async (page: Page) => {
  await page.locator('[data-testid="viewer"][data-open]').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-testid="viewer"] .openseadragon-canvas canvas'));
};

// Screen pixels per image pixel, once the camera has stopped moving.
const scale = async (page: Page) => {
  const read = () => page.getByTestId("viewer").evaluate((el) => Number((el as HTMLElement).dataset.scale));
  let last = -1;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(150);
    const now = await read();
    if (Math.abs(now - last) < 1e-4) return now;
    last = now;
  }
  return last;
};

// One on/off toggle (aria-pressed).
const toggle = (page: Page) => page.getByRole("button", { name: "Hubble frames", exact: true });
const grid = (page: Page) => page.getByTestId("hubble-grid");
const pressOnCanvas = async (page: Page, key: string) => {
  await page.locator(".openseadragon-canvas").first().focus();
  await page.keyboard.press(key);
};

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("H and the button toggle the grid drawn to scale", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(toggle(page)).toHaveAttribute("title", "Hubble frames (H)");
    await expect(grid(page)).toHaveCount(0);
    await expect(page.getByTestId("hubble-frame")).toHaveCount(0);
    await expect(page.getByTestId("hubble-grip")).toHaveCount(0);

    await pressOnCanvas(page, "h");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(grid(page)).toBeVisible();
    await expect(page.locator("main > p[aria-live]")).toHaveText("Hubble frame grid shown");
    // At the fit a Carina cell is about 1 836 x s px on screen; the path carries its 24 + 15 lines.
    const d = (await page.getByTestId("hubble-grid-lines").getAttribute("d"))!;
    expect(d.match(/V/g)).toHaveLength(24);
    expect(d.match(/H/g)).toHaveLength(15);

    // The whole image in view: its sky with data (coverage.png) is 357 frames to three figures;
    // the black areas with no data are left out, so no note.
    const readout = page.getByTestId("hubble-readout");
    await expect(readout).toHaveAttribute("data-count", "data");
    await expect(readout).toHaveAttribute("data-value", "357");
    await expect(readout).not.toHaveAttribute("data-edges");
    await expect(readout.locator("[aria-live=polite]")).toHaveText("This view covers the sky area of about 357 Hubble (ACS) frames.");
    await expect(readout.getByTestId("hubble-legend")).toHaveText("= 1 Hubble (ACS) frame");

    // Zoomed in, the cells keep their sky size and the count has three figures, unqualified.
    const s = await scale(page);
    await pressOnCanvas(page, "+");
    await pressOnCanvas(page, "+");
    const s2 = await scale(page);
    expect(s2).toBeGreaterThan(s * 3);
    const d2 = (await page.getByTestId("hubble-grid-lines").getAttribute("d"))!;
    const xs = [...d2.matchAll(/M([\d.-]+) [\d.-]+V/g)].map((m) => Number(m[1]));
    if (xs.length > 1) expect(Math.abs(xs[1] - xs[0] - SIDE * s2)).toBeLessThan(1.5);
    await expect(readout).toHaveAttribute("data-value", /^(\d{3}|\d{2}\.\d|\d\.\d\d?|\d)$/);
    await expect(readout).not.toHaveAttribute("data-edges");

    await toggle(page).click();
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("main > p[aria-live]")).toHaveText("Hubble frame grid hidden");
    await expect(grid(page)).toHaveCount(0);
    await expect(readout).toHaveCount(0);
  });

  test("without coverage.png the readout counts the full rectangle and says it includes the black edges", async ({ page }) => {
    await page.route("**/coverage.png", (route) => route.fulfill({ status: 404, body: "" }));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(PAGE);
    await ready(page);
    const asked = page.waitForRequest("**/coverage.png");
    await toggle(page).click();
    await asked;
    const readout = page.getByTestId("hubble-readout");
    await expect(readout).toHaveAttribute("data-value", "385");
    await expect(readout).toHaveAttribute("data-count", "rectangle");
    await expect(readout).toHaveAttribute("data-edges", "");
    // A short screen keeps the validated qualifier with the unit when the sentence goes.
    await expect(readout.locator("[data-part=sentence]")).toBeHidden();
    await expect(readout).toContainText("(incl. black edges)");
  });

  test("in Story the overview card hides on a stop that fits the whole image, and shows on a zoomed one", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const stops = JSON.parse(readFileSync("data/journeys/milky-way-core.json", "utf8")).stops;
    expect(stops[0].viewport.z).toBeLessThanOrEqual(1);
    await page.goto("/milky-way-core/?stop=1");
    await ready(page);
    await expect(page.getByTestId("overview")).toBeHidden();
    await page.goto("/milky-way-core/?stop=2");
    await ready(page);
    await expect(page.getByTestId("overview")).toBeVisible();
  });

  test("an image outside the Roman list has no frame", async ({ page }) => {
    await page.goto("/andromeda-phat-phast-2025/");
    await ready(page);
    await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
    await expect(toggle(page)).toHaveCount(0);
    await pressOnCanvas(page, "h");
    await expect(grid(page)).toHaveCount(0);
  });
});

interface B {
  x: number;
  y: number;
  width: number;
  height: number;
}
const overlaps = (a: B, b: B) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

// Design gate: from 641 px up the readout card never covers the credit, beside it or under it.
for (const width of [768, 1024]) {
  for (const [name, path] of [["Explore", PAGE], ["Story", "/carina/?stop=2"]] as const) {
    test(`at ${width} px in ${name} the readout card and the credit do not overlap`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1024 });
      await page.goto(path);
      await ready(page);
      await toggle(page).click();
      const card = page.getByTestId("hubble-readout");
      await expect(card).toHaveAttribute("data-value", /\d/);
      await page.waitForTimeout(400);
      const c = (await card.boundingBox())!;
      const credit = (await page.getByTestId("credit").boundingBox())!;
      expect(overlaps(c, credit)).toBe(false);
      // In the stack it keeps the credit's gutter.
      if ((await card.getAttribute("data-aside")) === null) expect(Math.abs(c.x - credit.x)).toBeLessThan(1);
    });
  }
}

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  test("Story hides the view controls, so the toggle comes up in the top bar", async ({ page }) => {
    await page.goto("/carina/?stop=2");
    await ready(page);
    await expect(page.getByRole("group", { name: "View controls" })).toBeHidden();
    const t = toggle(page);
    await expect(t).toHaveCount(1);
    await t.click();
    await expect(t).toHaveAttribute("aria-pressed", "true");
    await expect(grid(page)).toBeVisible();
  });

  test("the readout rides in the sheet header, and nothing animates under reduced motion", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await toggle(page).click();
    await expect(grid(page)).toBeVisible();
    await expect(page.getByTestId("hubble-readout")).toBeHidden();
    const grip = page.getByTestId("hubble-readout-grip");
    await expect(grip).toBeVisible();
    await expect(grip).toHaveAttribute("data-count", "data");
    await expect(grip).toContainText(/≈ \d+ Hubble frames/);
    // The qualifier stays in the DOM, hidden: what shows has no note.
    await expect(grip).not.toContainText("black edges", { useInnerText: true });
    await expect(grip.getByTestId("hubble-cell-glyph")).toBeVisible();
    // Inside the sheet's header row, above the sheet's body.
    const row = (await page.getByTestId("sheet-grip").boundingBox())!;
    const r = (await grip.boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(row.y);
    expect(r.y + r.height).toBeLessThanOrEqual(row.y + row.height + 0.5);
    expect(await grid(page).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    expect(await grid(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  });
});

// Design gate (r2): at short and mid heights the card keeps 8 px from the credit, the overview
// card and the view controls.
const clearOf = (a: B, b: B, gap = 8) => a.x >= b.x + b.width + gap || b.x >= a.x + a.width + gap || a.y >= b.y + b.height + gap || b.y >= a.y + a.height + gap;
for (const [width, height] of [[844, 390], [740, 360], [667, 375], [932, 430], [641, 600], [768, 600], [880, 600]] as const) {
  test(`at ${width}x${height} the readout card clears the credit, the overview and the view controls`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const id of ["carina-roman-2026", "milky-way-core-roman-2026", "orion-roman-2026"]) {
      await page.goto(`/${id}/`);
      await ready(page);
      await toggle(page).click();
      await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
      const card = page.getByTestId("hubble-readout");
      await expect(card).toHaveAttribute("data-count", "data");
      await page.waitForTimeout(300);
      const c = (await card.boundingBox())!;
      for (const other of [page.getByTestId("credit"), page.getByTestId("overview"), page.getByRole("group", { name: "View controls" })]) {
        if (!(await other.isVisible())) continue;
        expect(clearOf(c, (await other.boundingBox())!), id).toBe(true);
      }
      // Short screens drop the sentence; the count has no black-edges note to keep.
      if (height <= 640) await expect(card.locator("[data-part=sentence]")).toBeHidden();
    }
  });
}

test.describe("the Hubble frames button and the grid hover", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("is an icon button in the view controls, not beside the Mode tabs, amber when pressed", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    const controls = page.getByRole("group", { name: "View controls" });
    const t = controls.getByRole("button", { name: "Hubble frames", exact: true });
    await expect(t).toBeVisible();
    await expect(page.getByRole("button", { name: "Hubble frames", exact: true })).toHaveCount(1);
    await expect(page.getByRole("group", { name: "Mode" }).getByRole("button", { name: /Hubble/ })).toHaveCount(0);
    await expect(t).toHaveText("");
    await expect(t).toHaveAttribute("title", "Hubble frames (H)");
    await expect(t).toHaveAttribute("aria-keyshortcuts", "H");
    const fill = () => t.evaluate((el) => getComputedStyle(el).backgroundColor);
    const off = await fill();
    await t.click();
    await expect(t).toHaveAttribute("aria-pressed", "true");
    // The pressed fill is the Feature labels toggle's: the accent.
    const accent = await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "var(--accent)";
      document.querySelector("main")!.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    await expect.poll(fill).toBe(accent);
    expect(off).not.toBe(accent);
  });

  test("a mouse over the image outlines the cell under it and dims the rest; a press or leaving turns it off", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await toggle(page).click();
    const grid = page.getByTestId("hubble-grid");
    await expect(grid).toBeVisible();
    await scale(page);
    const v = (await page.getByTestId("viewer").boundingBox())!;
    await page.mouse.move(v.x + v.width / 2, v.y + v.height / 2);
    await expect(grid).toHaveAttribute("data-hover", "");
    await expect(page.getByTestId("hubble-hover-cell")).toBeVisible();
    const first = await grid.getAttribute("data-cell");
    await page.mouse.move(v.x + v.width / 2 + 150, v.y + v.height / 2);
    await expect(grid).not.toHaveAttribute("data-cell", first!);
    // Over a control: off.
    await page.getByRole("button", { name: "Zoom in" }).hover();
    await expect(grid).not.toHaveAttribute("data-hover");
  });
});

test.describe("touch", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });

  test("a tap on the image never highlights a cell", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await toggle(page).tap();
    const grid = page.getByTestId("hubble-grid");
    await expect(grid).toBeVisible();
    const v = (await page.getByTestId("viewer").boundingBox())!;
    await page.touchscreen.tap(v.x + v.width / 2, v.y + v.height / 2);
    await page.waitForTimeout(300);
    await expect(grid).not.toHaveAttribute("data-hover");
  });
});

// Gate r3: turning the frame on in Story stacks the card under the credit and reframes the stop
// at once; the tiles must move with the rulers and the grid, not wait for the next drag.
for (const [width, height] of [[1024, 768], [768, 900]] as const) {
  test(`at ${width}x${height} Story stop 1 draws the image where the grid says it is, frame on and off`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/carina/?mode=story&stop=1");
    await ready(page);
    await scale(page);
    // Every tile of the fit loaded first, so no late tile load hides a missed redraw.
    await page.waitForTimeout(1500);
    // The first drawn row down the canvas's middle column, and where the grid's vertical lines
    // start (the image's top row, while it is in view), both in CSS px from the canvas's top.
    const measure = () =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('[data-testid="viewer"] .openseadragon-canvas canvas')!;
        const cr = c.getBoundingClientRect();
        const k = c.width / cr.width;
        const d = c.getContext("2d")!.getImageData(Math.round(c.width / 2), 0, 1, c.height).data;
        let drawn = -1;
        for (let y = 0; y < c.height; y++)
          if (d[y * 4 + 3] > 0) {
            drawn = y / k;
            break;
          }
        const lines = document.querySelector<SVGPathElement>('[data-testid="hubble-grid-lines"]')!;
        const top = Number(/M[\d.-]+ ([\d.-]+)V/.exec(lines.getAttribute("d") ?? "")?.[1]);
        return { drawn, expected: lines.ownerSVGElement!.getBoundingClientRect().top + top - cr.top };
      });
    const drawnTop = () =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('[data-testid="viewer"] .openseadragon-canvas canvas')!;
        const k = c.width / c.getBoundingClientRect().width;
        const d = c.getContext("2d")!.getImageData(Math.round(c.width / 2), 0, 1, c.height).data;
        for (let y = 0; y < c.height; y++) if (d[y * 4 + 3] > 0) return y / k;
        return -1;
      });
    const off = await drawnTop();
    await toggle(page).click();
    await expect(page.getByTestId("hubble-readout")).toHaveAttribute("data-value", /\d/);
    await scale(page);
    await page.waitForTimeout(500);
    const on = await measure();
    expect(on.drawn).toBeGreaterThan(off + 50); // the stop was reframed below the stacked card
    expect(Math.abs(on.drawn - on.expected), JSON.stringify(on)).toBeLessThan(3);
    // Off again: the card leaves, the stop is framed as before, and the tiles follow.
    await toggle(page).click();
    await expect(page.getByTestId("hubble-readout")).toHaveCount(0);
    await scale(page);
    await page.waitForTimeout(500);
    expect(Math.abs((await drawnTop()) - off)).toBeLessThan(3);
  });
}
