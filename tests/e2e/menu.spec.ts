import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mainNav, menuButton } from "./nav";

// The header's menu below 48rem (design.md 7.5).
test.beforeEach(async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  await page.route((url) => url.origin !== origin, (route) => route.abort());
});

const link = (page: Page, name: string) => mainNav(page).getByRole("link", { name, exact: true });
const ROMAN = "Nancy Grace Roman’s Collection";
const journeysHeading = (page: Page) => page.getByRole("heading", { name: "Journeys", level: 2, exact: true });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const open = async (page: Page) => {
  await menuButton(page).click();
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(link(page, "About")).toBeVisible();
};

const expectClosed = async (page: Page) => {
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(link(page, "About")).toBeHidden();
};

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the header shows icons only; the button controls the panel and closed links take no focus", async ({ page }) => {
    await page.goto("/");
    await expectClosed(page);
    const id = (await menuButton(page).getAttribute("aria-controls"))!;
    expect(await page.evaluate((i) => document.getElementById(i)!.querySelectorAll("a").length, id)).toBe(3);
    await expect(mainNav(page).locator("button:visible")).toHaveCount(3);
    await menuButton(page).focus();
    await page.keyboard.press("Tab");
    // Past the closed panel, straight into the page.
    expect(await page.evaluate(() => !!document.activeElement!.closest("main"))).toBe(true);
    await expectClosed(page);
  });

  test("Enter opens it, Tab walks the links in order, and Escape returns focus to the button", async ({ page }) => {
    await page.goto("/");
    await menuButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
    for (const name of ["Journeys", ROMAN, "About"]) {
      await page.keyboard.press("Tab");
      await expect(link(page, name)).toBeFocused();
    }
    await page.keyboard.press("Escape");
    await expectClosed(page);
    await expect(menuButton(page)).toBeFocused();
  });

  test("the button, a press outside and focus leaving each close it; the last two leave focus alone", async ({ page }) => {
    await page.goto("/about/");
    await open(page);
    await menuButton(page).click();
    await expectClosed(page);

    await open(page);
    await page.mouse.click(195, 700);
    await expectClosed(page);
    await expect(menuButton(page)).not.toBeFocused();

    await open(page);
    await link(page, "About").focus();
    await page.keyboard.press("Tab");
    await expectClosed(page);
    expect(await page.evaluate(() => !!document.activeElement!.closest("nav[aria-label=Main]"))).toBe(false);
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  });

  test("Roman and About close it, focus the button and are marked as the current page", async ({ page }) => {
    await page.goto("/");
    for (const [name, path] of [[ROMAN, "/roman/"], ["About", "/about/"]] as const) {
      await open(page);
      await link(page, name).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expectClosed(page);
      await expect(menuButton(page)).toBeFocused();
      await open(page);
      await expect(mainNav(page).locator("[aria-current=page]")).toHaveText([name]);
      const bar = await link(page, name).evaluate((el) => {
        const s = getComputedStyle(el, "::before");
        return { width: s.width, x: el.getBoundingClientRect().x, weight: getComputedStyle(el).fontWeight };
      });
      expect(bar).toEqual({ width: "2px", x: 0, weight: "600" });
      await page.keyboard.press("Escape");
    }
  });

  for (const start of ["/", "/about/"]) {
    test(`Journeys from ${start} closes it and lands focus on the heading`, async ({ page }) => {
      await page.goto(start);
      await open(page);
      await link(page, "Journeys").click();
      await expect(page).toHaveURL(/\/#journeys$/);
      await expectClosed(page);
      await expect(journeysHeading(page)).toBeFocused();
      await expect(journeysHeading(page)).toBeInViewport();
    });
  }

  test("a modified click leaves it open, and the browser's Back closes it", async ({ page, context }) => {
    await page.goto("/");
    await open(page);
    await link(page, "About").click();
    await expect(page).toHaveURL(/\/about\/$/);
    await open(page);
    const tab = context.waitForEvent("page");
    await link(page, ROMAN).click({ modifiers: ["ControlOrMeta"] });
    await (await tab).close();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expectClosed(page);
  });

  test("the panel fades and slides, and only swaps under reduced motion", async ({ page }) => {
    await page.goto("/");
    const panel = link(page, "About").locator("..");
    const durations = () => panel.evaluate((el) => getComputedStyle(el).transitionDuration.split(", "));
    // Closed links are out of the accessibility tree, so reach the panel by its id.
    const id = (await menuButton(page).getAttribute("aria-controls"))!;
    const closed = await page.evaluate((i) => getComputedStyle(document.getElementById(i)!).transitionDuration.split(", "), id);
    expect(new Set(closed)).toEqual(new Set(["0.12s"]));
    await open(page);
    expect(new Set(await durations())).toEqual(new Set(["0.2s"]));
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(new Set(await durations())).toEqual(new Set(["0s"]));
  });

  for (const colorScheme of ["dark", "light"] as const) {
    test(`axe finds no violation with it open (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto("/roman/");
      await open(page);
      const result = await new AxeBuilder({ page }).include("header").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(result.violations.map((v) => v.id)).toEqual([]);
    });
  }
});

test("on a short screen the open panel scrolls inside the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 160 });
  await page.goto("/");
  await open(page);
  const box = (await link(page, "About").locator("..").boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(161);
  await link(page, "About").focus();
  await expect(link(page, "About")).toBeInViewport({ ratio: 1 });
});

for (const kiosk of [false, true]) {
  test(`at 320 px nothing overflows and targets keep their size${kiosk ? ", in a kiosk" : ""}`, async ({ page }) => {
    const size = kiosk ? 56 : 44;
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(kiosk ? "/?kiosk=1" : "/");
    // The first input only ends the kiosk's attract loop (K8).
    if (kiosk) {
      await expect(page.locator("html")).toHaveAttribute("data-kiosk", /.*/);
      await expect(mainNav(page).getByRole("button", { name: /theme/ })).toHaveCount(0);
      await page.keyboard.press("Shift");
    }
    expect(await overflow(page)).toBe(0);
    await open(page);
    await page.waitForTimeout(300);
    expect(await overflow(page)).toBe(0);
    const boxes = await page.locator("header a:visible, header nav > button:visible").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }),
    );
    expect(boxes).toHaveLength(kiosk ? 6 : 7);
    for (const b of boxes) {
      expect(b.right - b.left).toBeGreaterThanOrEqual(size);
      expect(b.bottom - b.top).toBeGreaterThanOrEqual(size);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(320);
    }
    const gap = kiosk ? 8 : 0;
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1)) {
        const dx = Math.max(a.left - b.right, b.left - a.right);
        const dy = Math.max(a.top - b.bottom, b.top - a.bottom);
        expect(Math.max(dx, dy)).toBeGreaterThanOrEqual(gap - 0.5);
      }
  });
}

test("from 48rem up there is no menu: the links are a row and one theme button ends it", async ({ page }) => {
  for (const width of [768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(mainNav(page).getByRole("button", { name: "Menu" })).toHaveCount(0);
    await expect(mainNav(page).getByRole("button", { name: /theme/ })).toHaveCount(1);
    const x = await mainNav(page).locator("> button:visible, a:visible").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x));
    expect(x).toHaveLength(5);
    expect(x).toEqual([...x].sort((a, b) => a - b));
    expect(new Set(await mainNav(page).getByRole("link").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().y)))).size).toBe(1);
  }
});
