import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

// The Hubble frame (Roman mockup, section 01): one ACS/WFC field (202 arcsec) to scale on a
// Roman image, toggled with its button or H, movable in Explore, its readout counting the view
// in frames.
const ID = "carina-roman-2026";
const record = JSON.parse(readFileSync(`data/images/${ID}.json`, "utf8"));
const SIDE = 202 / record.pixelScale.value.value; // image pixels
const PAGE = `/${ID}/`;

test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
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

// One toggle whose name carries its state (no aria-pressed): off, square, grid, off.
const toggle = (page: Page) => page.getByRole("button", { name: /^Hubble frames: (off|square|grid)$/ });
const box = (page: Page) => page.getByTestId("hubble-frame");
const center = (page: Page) => box(page).evaluate((el) => ({ x: Number((el as HTMLElement).dataset.cx), y: Number((el as HTMLElement).dataset.cy) }));
const pressOnCanvas = async (page: Page, key: string) => {
  await page.locator(".openseadragon-canvas").first().focus();
  await page.keyboard.press(key);
};

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("H and the button toggle a frame drawn to scale at the view center", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await expect(toggle(page)).toHaveAccessibleName("Hubble frames: off");
    await expect(toggle(page)).not.toHaveAttribute("aria-pressed");
    await expect(box(page)).toHaveCount(0);

    await pressOnCanvas(page, "h");
    await expect(toggle(page)).toHaveAccessibleName("Hubble frames: square");
    await expect(toggle(page)).toHaveAttribute("title", "Hubble frames: square (H)");
    await expect(box(page)).toBeVisible();
    const s = await scale(page);
    const b = (await box(page).boundingBox())!;
    expect(Math.abs(b.width - SIDE * s)).toBeLessThan(1.5);
    expect(Math.abs(b.height - b.width)).toBeLessThan(0.5);
    // Opened at the view's center, which at the fit is the image's center.
    const c = await center(page);
    expect(Math.abs(c.x - record.tiles.width / 2)).toBeLessThan(2 / s);
    expect(Math.abs(c.y - record.tiles.height / 2)).toBeLessThan(2 / s);

    // The whole image in view: 45 680 x 28 406 px over 1 836² px a frame, 385 to two figures,
    // black no-data edges included, and the readout says so.
    const readout = page.getByTestId("hubble-readout");
    await expect(readout).toHaveAttribute("data-value", "380");
    await expect(readout).toHaveAttribute("data-edges", "");
    await expect(readout.locator("[aria-live=polite]")).toHaveText("This view covers the sky area of about 380 Hubble (ACS) frames (incl. black edges).");

    // Then the grid: the square, its tag and grip leave; the legend joins the card.
    await toggle(page).click();
    await expect(toggle(page)).toHaveAccessibleName("Hubble frames: grid");
    await expect(box(page)).toHaveCount(0);
    await expect(page.getByTestId("hubble-grip")).toHaveCount(0);
    const grid = page.getByTestId("hubble-grid");
    await expect(grid).toBeVisible();
    // At the fit a Carina cell is about 1 836 x s px on screen; the path carries its 24 + 15 lines.
    const d = (await page.getByTestId("hubble-grid-lines").getAttribute("d"))!;
    expect(d.match(/V/g)).toHaveLength(24);
    expect(d.match(/H/g)).toHaveLength(15);
    await expect(readout.getByTestId("hubble-legend")).toHaveText("= 1 Hubble (ACS) frame");
    await expect(readout).toHaveAttribute("data-value", "380");

    await pressOnCanvas(page, "h");
    await expect(toggle(page)).toHaveAccessibleName("Hubble frames: off");
    await expect(grid).toHaveCount(0);
    await expect(readout).toHaveCount(0);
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

  test("the grip drags the frame and arrow keys nudge it; zooming keeps its sky size", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await toggle(page).click();
    const s = await scale(page);
    const start = await center(page);
    const grip = page.getByRole("button", { name: "Move the Hubble frame" });
    const g = (await grip.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2 - 60, g.y + g.height / 2 + 40, { steps: 4 });
    await page.mouse.up();
    const dragged = await center(page);
    expect(Math.abs(dragged.x - (start.x - 60 / s))).toBeLessThan(2 / s);
    expect(Math.abs(dragged.y - (start.y + 40 / s))).toBeLessThan(2 / s);

    await grip.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowDown");
    const nudged = await center(page);
    expect(Math.abs(nudged.x - (dragged.x + 10 / s))).toBeLessThan(2 / s);
    expect(Math.abs(nudged.y - (dragged.y + 100 / s))).toBeLessThan(2 / s);

    await pressOnCanvas(page, "+");
    await pressOnCanvas(page, "+");
    const s2 = await scale(page);
    expect(s2).toBeGreaterThan(s * 3);
    expect(Math.abs((await box(page).boundingBox())!.width - SIDE * s2)).toBeLessThan(1.5);
    expect(await center(page)).toEqual(nudged);
    // A view of a few frames reads with two figures; away from the image's edges, unqualified.
    const readout = page.getByTestId("hubble-readout");
    await expect(readout).toHaveAttribute("data-value", /^\d+(\.\d)?$/);
    await expect(readout).not.toHaveAttribute("data-edges");
    await expect(readout.locator("[data-part=sentence]")).not.toContainText("black edges");

    // Round the cycle (grid, off, square): the square comes back where the user left it.
    for (let i = 0; i < 3; i++) await toggle(page).click();
    await expect(toggle(page)).toHaveAccessibleName("Hubble frames: square");
    // The square mounts again and is placed on the next frame.
    await expect.poll(() => center(page)).toEqual(nudged);
  });

  test("in Story the frame holds on the stop and has no grip", async ({ page }) => {
    const stop = JSON.parse(readFileSync("data/journeys/carina.json", "utf8")).stops[2];
    await page.goto("/carina/?stop=3");
    await ready(page);
    await toggle(page).click();
    await expect(box(page)).toBeVisible();
    const target = stop.marker ?? stop.viewport;
    const s = await scale(page);
    const c = await center(page);
    expect(Math.abs(c.x - target.x)).toBeLessThan(2 / s + 1);
    expect(Math.abs(c.y - target.y)).toBeLessThan(2 / s + 1);
    await expect(page.getByTestId("hubble-grip")).toHaveCount(0);
    // Its tag never covers the stop's chip.
    const tag = (await box(page).locator("[data-part=tag]").boundingBox())!;
    const chip = (await page.locator("[data-current] [data-frame-avoid]:not([data-frame-ticks])").boundingBox())!;
    const overlap = tag.x < chip.x + chip.width && tag.x + tag.width > chip.x && tag.y < chip.y + chip.height && tag.y + tag.height > chip.y;
    expect(overlap).toBe(false);
  });

  test("an image outside the Roman list has no frame", async ({ page }) => {
    await page.goto("/andromeda-phat-phast-2025/");
    await ready(page);
    await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
    await expect(toggle(page)).toHaveCount(0);
    await pressOnCanvas(page, "h");
    await expect(box(page)).toHaveCount(0);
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
      // The square's tag stays off every visible stop chip.
      const tag = (await box(page).locator("[data-part=tag]").boundingBox())!;
      for (const chip of await page.locator("[data-frame-avoid]").all()) {
        if (!(await chip.isVisible())) continue;
        expect(overlaps(tag, (await chip.boundingBox())!)).toBe(false);
      }
    });
  }
}

// Story frames its stop below the card when the card stacks under the credit.
for (const stop of [4, 6]) {
  test(`at 1024 px Story stop ${stop} keeps the square's corner clear of the stacked readout card`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto(`/carina/?stop=${stop}`);
    await ready(page);
    await toggle(page).click();
    const card = page.getByTestId("hubble-readout");
    await expect(card).toHaveAttribute("data-value", /\d/);
    await scale(page);
    const c = (await card.boundingBox())!;
    const b = (await box(page).boundingBox())!;
    const inside = b.x >= c.x && b.x <= c.x + c.width && b.y >= c.y && b.y <= c.y + c.height;
    expect(inside).toBe(false);
  });
}

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });

  test("the readout rides in the sheet header, and nothing animates under reduced motion", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await toggle(page).click();
    await expect(box(page)).toBeVisible();
    await expect(page.getByTestId("hubble-readout")).toBeHidden();
    const grip = page.getByTestId("hubble-readout-grip");
    await expect(grip).toBeVisible();
    await expect(grip).toContainText(/≈ \d+ Hubble frames \(incl\. black edges\)/);
    // Inside the sheet's header row, above the sheet's body.
    const row = (await page.getByTestId("sheet-grip").boundingBox())!;
    const r = (await grip.boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(row.y);
    expect(r.y + r.height).toBeLessThanOrEqual(row.y + row.height + 0.5);
    expect(await box(page).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    expect(await box(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  });
});

// Design gate (r2): at short and mid heights the card keeps 8 px from the credit, the overview
// card and the view controls, in the square and the grid states.
const clearOf = (a: B, b: B, gap = 8) => a.x >= b.x + b.width + gap || b.x >= a.x + a.width + gap || a.y >= b.y + b.height + gap || b.y >= a.y + a.height + gap;
for (const [width, height] of [[844, 390], [740, 360], [667, 375], [932, 430], [641, 600], [768, 600], [880, 600]] as const) {
  test(`at ${width}x${height} the readout card clears the credit, the overview and the view controls`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const id of ["carina-roman-2026", "milky-way-core-roman-2026", "orion-roman-2026"]) {
      await page.goto(`/${id}/`);
      await ready(page);
      for (const state of ["square", "grid"]) {
        await toggle(page).click();
        await expect(toggle(page)).toHaveAccessibleName(`Hubble frames: ${state}`);
        const card = page.getByTestId("hubble-readout");
        await expect(card).toHaveAttribute("data-value", /\d/);
        await page.waitForTimeout(300);
        const c = (await card.boundingBox())!;
        for (const other of [page.getByTestId("credit"), page.getByTestId("overview"), page.getByRole("group", { name: "View controls" })]) {
          if (!(await other.isVisible())) continue;
          expect(clearOf(c, (await other.boundingBox())!), `${id} ${state}`).toBe(true);
        }
        // Short screens keep the validated qualifier with the unit when the sentence goes.
        if (height <= 640) {
          await expect(card.locator("[data-part=sentence]")).toBeHidden();
          await expect(card).toContainText("(incl. black edges)");
        }
      }
    }
  });
}

test.describe("the Hubble frames button and the grid hover", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("sits right after the Mode tabs and names its state; it left the view controls", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    const modes = page.getByRole("group", { name: "Mode" });
    const t = toggle(page);
    const m = (await modes.boundingBox())!;
    const b = (await t.boundingBox())!;
    expect(b.x).toBeGreaterThan(m.x + m.width);
    expect(b.x - (m.x + m.width)).toBeLessThan(24);
    expect(Math.abs(b.y + b.height / 2 - (m.y + m.height / 2))).toBeLessThan(1);
    await expect(page.getByRole("group", { name: "View controls" }).getByRole("button", { name: /Hubble/ })).toHaveCount(0);
    await expect(t).toHaveText(/^Hubble frames$/i, { useInnerText: true });
    await t.click();
    await expect(t).toHaveText(/^Hubble frames\s*· Square$/i, { useInnerText: true });
    await t.click();
    await expect(t).toHaveText(/^Hubble frames\s*· Grid$/i, { useInnerText: true });
    await expect(t).toHaveAttribute("aria-keyshortcuts", "H");
  });

  test("a mouse over the image outlines the cell under it and dims the rest; a press or leaving turns it off", async ({ page }) => {
    await page.goto(PAGE);
    await ready(page);
    await toggle(page).click();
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
// at once; the tiles must move with the rulers and the square, not wait for the next drag.
for (const [width, height] of [[1024, 768], [768, 900]] as const) {
  test(`at ${width}x${height} Story stop 1 draws the image where the square says it is, frame on and off`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/carina/?mode=story&stop=1");
    await ready(page);
    await scale(page);
    // Every tile of the fit loaded first, so no late tile load hides a missed redraw.
    await page.waitForTimeout(1500);
    // The first drawn row down the canvas's middle column, and where the square's center and
    // the screen scale put the image's top row, both in CSS px from the canvas's top.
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
        const box = document.querySelector<HTMLElement>('[data-testid="hubble-frame"]')!;
        const r = box.getBoundingClientRect();
        const s = Number(document.querySelector<HTMLElement>('[data-testid="viewer"]')!.dataset.scale);
        return { drawn, expected: r.top + r.height / 2 - Number(box.dataset.cy) * s - cr.top };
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
    await toggle(page).click();
    await expect(page.getByTestId("hubble-readout")).toHaveCount(0);
    await scale(page);
    await page.waitForTimeout(500);
    expect(Math.abs((await drawnTop()) - off)).toBeLessThan(3);
  });
}
