import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";

test("robots.txt and sitemap.xml are served, and a viewer page heads with its canonical and card image", async ({ page, request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Sitemap: https://solaria.zenus.systems/sitemap.xml");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain("<loc>https://solaria.zenus.systems/andromeda/</loc>");
  // The end-to-end build carries the mock pages; the sitemap still leaves them out.
  expect(xml).not.toContain("mock-");

  await page.goto("/andromeda-phat-phast-2025/?mode=explore&x=1000&y=500&z=4");
  const head = page.locator("head");
  await expect(head.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://solaria.zenus.systems/andromeda-phat-phast-2025/");
  await expect(head.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://solaria.zenus.systems/tiles/andromeda-phat-phast-2025/thumbnail.jpg",
  );
});

test("the built Home head carries the Search Console verification tag", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const head = html.slice(0, html.indexOf("</head>"));
  expect(head).toContain('<meta name="google-site-verification" content="rkg6DyBZ44QyNpVlFY7fIc9RAp6hZkBTdyDLKzNcZQI"/>');
});

const jsonLd = async (page: Page) => {
  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);
  return JSON.parse((await scripts.textContent())!);
};

test("Home carries a WebSite and a Journey page an ImageObject from its records", async ({ page }) => {
  await page.goto("/");
  expect(await jsonLd(page)).toMatchObject({ "@type": "WebSite", name: "Solaria", url: "https://solaria.zenus.systems/" });

  const journey = JSON.parse(readFileSync("data/journeys/andromeda.json", "utf8"));
  const source = JSON.parse(readFileSync("data/sources/andromeda-phat-phast-2025.json", "utf8"));
  await page.goto("/andromeda/");
  expect(await jsonLd(page)).toMatchObject({
    "@type": "ImageObject",
    url: "https://solaria.zenus.systems/andromeda/",
    name: journey.title,
    description: journey.summary,
    thumbnailUrl: "https://solaria.zenus.systems/tiles/andromeda-phat-phast-2025/thumbnail.jpg",
    creditText: source.credit,
    license: source.terms.url,
    isBasedOn: source.pageUrl,
  });
});

test("/roman carries a CollectionPage that lists the six Roman Journeys in page order", async ({ page }) => {
  await page.goto("/roman/");
  const data = await jsonLd(page);
  expect(data).toMatchObject({ "@type": "CollectionPage", url: "https://solaria.zenus.systems/roman/", mainEntity: { "@type": "ItemList", numberOfItems: 6 } });
  const slugs = ["carina", "orion", "milky-way-core", "lmc", "fornax-a", "abell-3128"];
  expect(data.mainEntity.itemListElement.map((i: { url: string }) => i.url)).toEqual(slugs.map((s) => `https://solaria.zenus.systems/${s}/`));
  await expect(page.locator("h1")).toHaveCount(1);
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`a Journey page has one h1 in Story and in Explore at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const journey = JSON.parse(readFileSync("data/journeys/andromeda.json", "utf8"));
    await page.goto("/andromeda/");
    await expect(page.getByTestId("story")).toBeAttached();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(journey.title);
    await page.goto("/andromeda/?mode=explore");
    await expect(page.getByTestId("story")).toHaveCount(0);
    await expect(page.locator("h1")).toHaveCount(1);
  });
}
