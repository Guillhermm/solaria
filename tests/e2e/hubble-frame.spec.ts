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

const toggle = (page: Page) => page.getByRole("button", { name: "Hubble frame", exact: true });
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
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "false");
    await expect(box(page)).toHaveCount(0);

    await pressOnCanvas(page, "h");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    await expect(box(page)).toBeVisible();
    const s = await scale(page);
    const b = (await box(page).boundingBox())!;
    expect(Math.abs(b.width - SIDE * s)).toBeLessThan(1.5);
    expect(Math.abs(b.height - b.width)).toBeLessThan(0.5);
    // Opened at the view's center, which at the fit is the image's center.
    const c = await center(page);
    expect(Math.abs(c.x - record.tiles.width / 2)).toBeLessThan(2 / s);
    expect(Math.abs(c.y - record.tiles.height / 2)).toBeLessThan(2 / s);

    // The whole image in view: 45 680 x 28 406 px over 1 836² px a frame, 385 to two figures.
    const readout = page.getByTestId("hubble-readout");
    await expect(readout).toHaveAttribute("data-value", "380");
    await expect(readout.locator("[aria-live=polite]")).toHaveText("This view covers the sky area of about 380 Hubble (ACS) frames.");

    await toggle(page).click();
    await expect(box(page)).toHaveCount(0);
    await expect(readout).toHaveCount(0);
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
    // A view of a few frames reads with two figures.
    await expect(page.getByTestId("hubble-readout")).toHaveAttribute("data-value", /^\d+(\.\d)?$/);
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
      if (c.y > credit.y) expect(Math.abs(c.x - credit.x)).toBeLessThan(1);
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
    await expect(grip).toContainText(/≈ \d+ Hubble frames/);
    // Inside the sheet's header row, above the sheet's body.
    const row = (await page.getByTestId("sheet-grip").boundingBox())!;
    const r = (await grip.boundingBox())!;
    expect(r.y).toBeGreaterThanOrEqual(row.y);
    expect(r.y + r.height).toBeLessThanOrEqual(row.y + row.height + 0.5);
    expect(await box(page).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    expect(await box(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  });
});
