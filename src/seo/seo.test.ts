import { describe, expect, it } from "vitest";
import * as fx from "@/content/__fixtures__/content";
import type { Content } from "@/content/types";
import { canonicalUrl, collectionJsonLd, MAKERS, pageMetadata, robotsFor, serializeJsonLd, sitemapEntries, thumbnailFor, viewerJsonLd, websiteJsonLd } from "./seo";

const content = (over: Partial<Content> = {}) =>
  ({ sources: [fx.source()], images: [fx.image()], journeys: [{ ...fx.journey(), slug: "demo-journey" }], pairs: [], bandSets: [], labels: [], ...over }) as unknown as Content;

describe("canonicalUrl", () => {
  it("drops the viewer's query and hash and keeps the trailing slash", () => {
    expect(canonicalUrl("/andromeda/?mode=story&x=10&y=20&z=3&stop=2")).toBe("https://solaria.zenus.systems/andromeda/");
    expect(canonicalUrl("/andromeda?z=3#top")).toBe("https://solaria.zenus.systems/andromeda/");
    expect(canonicalUrl("/")).toBe("https://solaria.zenus.systems/");
  });
});

describe("thumbnailFor", () => {
  it("makes a root-relative tile base absolute on the site", () => {
    expect(thumbnailFor("/tiles", fx.image())).toEqual({ url: "https://solaria.zenus.systems/tiles/demo/thumbnail.jpg", width: 512, height: 154 });
  });

  it("keeps an https tile base", () => {
    expect(thumbnailFor("https://tiles.example.com", fx.image()).url).toBe("https://tiles.example.com/demo/thumbnail.jpg");
  });
});

describe("pageMetadata", () => {
  it("gives the canonical, Open Graph and Twitter fields one URL and one image", () => {
    const image = thumbnailFor("/tiles", fx.image());
    const m = pageMetadata({ path: "/demo/?x=1", title: "Demo image", description: "D", image });
    expect(m.alternates?.canonical).toBe("https://solaria.zenus.systems/demo/");
    expect(m.openGraph).toMatchObject({ url: "https://solaria.zenus.systems/demo/", siteName: "Solaria", title: "Demo image", description: "D", images: [{ url: image.url }] });
    expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "Demo image", description: "D", images: [image.url] });
  });
});

describe("robotsFor", () => {
  it("allows every crawler everywhere and points to the sitemap", () => {
    expect(robotsFor()).toEqual({ rules: { userAgent: "*", allow: "/" }, sitemap: "https://solaria.zenus.systems/sitemap.xml" });
  });
});

describe("sitemapEntries", () => {
  it("lists Home, About, Roman, each image and each Journey, absolute and with a trailing slash", () => {
    expect(sitemapEntries(content())).toEqual([
      { url: "https://solaria.zenus.systems/" },
      { url: "https://solaria.zenus.systems/about/" },
      { url: "https://solaria.zenus.systems/roman/" },
      { url: "https://solaria.zenus.systems/demo/", lastModified: "2026-11-17" },
      { url: "https://solaria.zenus.systems/demo-journey/", lastModified: "2026-11-17" },
    ]);
  });

  it("leaves out lastModified when a record has no validation date, and skips mock records", () => {
    const undated = { ...fx.image(), id: "undated", validation: { status: "draft", date: null, notes: "" } };
    const mock = { ...fx.image(), id: "mock-x", mock: true };
    const urls = sitemapEntries(content({ images: [undated, mock] as Content["images"], journeys: [] }));
    expect(urls.at(-1)).toEqual({ url: "https://solaria.zenus.systems/undated/" });
    expect(urls.map((u) => u.url)).not.toContain("https://solaria.zenus.systems/mock-x/");
  });
});

describe("websiteJsonLd", () => {
  it("is a schema.org WebSite with the makers as Person creators and no SearchAction", () => {
    expect(websiteJsonLd()).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": "https://solaria.zenus.systems/#website",
      name: "Solaria",
      url: "https://solaria.zenus.systems/",
      description: "Explore very large NASA images in the browser, one guided zoom at a time.",
      creator: MAKERS.map((name) => ({ "@type": "Person", name })),
    });
  });
});

describe("collectionJsonLd", () => {
  it("is a CollectionPage whose ItemList holds the given pages in order, with absolute canonical URLs", () => {
    expect(
      collectionJsonLd({
        path: "/roman",
        name: "Roman",
        description: "Six images.",
        items: [
          { path: "/carina/", name: "Carina Nebula Complex" },
          { path: "/orion", name: "Orion Nebula" },
        ],
      }),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      url: "https://solaria.zenus.systems/roman/",
      name: "Roman",
      description: "Six images.",
      isPartOf: { "@id": "https://solaria.zenus.systems/#website" },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: 2,
        itemListElement: [
          { "@type": "ListItem", position: 1, url: "https://solaria.zenus.systems/carina/", name: "Carina Nebula Complex" },
          { "@type": "ListItem", position: 2, url: "https://solaria.zenus.systems/orion/", name: "Orion Nebula" },
        ],
      },
    });
  });

  it("escapes a title that tries to close the script", () => {
    const text = serializeJsonLd(collectionJsonLd({ path: "/roman/", name: "</script><b>", description: "", items: [] }));
    expect(text).not.toContain("<");
    expect(JSON.parse(text).name).toBe("</script><b>");
  });
});

describe("viewerJsonLd", () => {
  const journey = () => ({ ...fx.journey(), slug: "demo-journey", publishedOn: "2026-11-29" }) as Content["journeys"][number];

  it("describes a Journey page's image with the Journey's title, summary and publication day", () => {
    expect(viewerJsonLd(content(), { image: fx.image(), journey: journey() }, "/tiles")).toEqual({
      "@context": "https://schema.org",
      "@type": "ImageObject",
      url: "https://solaria.zenus.systems/demo-journey/",
      name: "Demo journey",
      description: "Summary.",
      contentUrl: "https://solaria.zenus.systems/tiles/demo/preview.jpg",
      thumbnailUrl: "https://solaria.zenus.systems/tiles/demo/thumbnail.jpg",
      creditText: "Demo credit",
      license: "https://example.org/terms",
      isBasedOn: "https://example.org/demo",
      datePublished: "2026-11-29",
      isPartOf: { "@id": "https://solaria.zenus.systems/#website" },
    });
  });

  it("leaves datePublished out of a Journey with no publication day, never borrowing the image's", () => {
    const ld = viewerJsonLd(content(), { image: fx.image(), journey: { ...journey(), publishedOn: undefined } }, "/tiles")!;
    expect(ld).not.toHaveProperty("datePublished");
  });

  it("uses the band a Journey opens on, as the card does", () => {
    const band = { ...fx.image(), id: "band-b", title: "Band B" };
    const j = { ...journey(), stops: [{ ...journey().stops[0], band: "band-b" }] };
    const ld = viewerJsonLd(content({ images: [fx.image(), band] }), { image: fx.image(), journey: j }, "/tiles")!;
    expect(ld.thumbnailUrl).toBe("https://solaria.zenus.systems/tiles/band-b/thumbnail.jpg");
  });

  it("gives an image page its title and release date, and no description", () => {
    const ld = viewerJsonLd(content(), { image: fx.image() }, "https://tiles.example.com")!;
    expect(ld).toMatchObject({ url: "https://solaria.zenus.systems/demo/", name: "Demo image", datePublished: "2025-01-16" });
    expect(ld.contentUrl).toBe("https://tiles.example.com/demo/preview.jpg");
    expect(ld).not.toHaveProperty("description");
  });

  it("leaves datePublished out of an image with no release date", () => {
    const undated = { ...fx.image(), releasedAt: undefined };
    expect(viewerJsonLd(content(), { image: undated }, "/tiles")).not.toHaveProperty("datePublished");
  });

  it("returns nothing when the image's source record is missing", () => {
    expect(viewerJsonLd(content({ sources: [] }), { image: fx.image() }, "/tiles")).toBeUndefined();
  });
});

describe("serializeJsonLd", () => {
  it("escapes every < so data cannot close the script, and parses back to the same object", () => {
    const data = { name: "</script><script>alert(1)</script> <!--" };
    const text = serializeJsonLd(data);
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual(data);
  });
});
