import type { Metadata, MetadataRoute } from "next";
import type { Content, ImageManifest, Journey, Source } from "@/content/types";

export const SITE_URL = "https://solaria.zenus.systems";
export const SITE_NAME = "Solaria";
export const SITE_DESCRIPTION = "Explore very large NASA images in the browser, one guided zoom at a time.";

// Viewer URLs carry ?mode, x, y, z and stop; every one of them is the same page to a search
// engine, so the canonical keeps the path only, with the trailing slash the export serves.
export const canonicalUrl = (path: string) => {
  const url = new URL(path, SITE_URL);
  const pathname = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  return `${SITE_URL}${pathname}`;
};

// The tile base is a root-relative path or an https URL (resolveTileBase); either way the
// card image has to be absolute.
export const thumbnailFor = (tileBaseUrl: string, image: ImageManifest) => ({
  url: new URL(`${tileBaseUrl}/${encodeURIComponent(image.id)}/thumbnail.jpg`, SITE_URL).href,
  width: image.tiles.thumbnail.width,
  height: image.tiles.thumbnail.height,
});

// The image a Journey card shows: the band it opens on, as on Home.
export const journeyImage = (content: Content, journey: Journey) =>
  content.images.find((i) => i.id === (journey.stops[0]?.band ?? journey.imageId));

export const pageMetadata = (page: {
  path: string;
  title: string;
  description: string;
  image?: { url: string; width: number; height: number };
}): Metadata => {
  const url = canonicalUrl(page.path);
  const images = page.image ? [page.image] : undefined;
  return {
    description: page.description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: SITE_NAME, url, title: page.title, description: page.description, images },
    twitter: {
      card: page.image ? "summary_large_image" : "summary",
      title: page.title,
      description: page.description,
      images: page.image ? [page.image.url] : undefined,
    },
  };
};

export const robotsFor = (): MetadataRoute.Robots => ({
  rules: { userAgent: "*", allow: "/" },
  sitemap: `${SITE_URL}/sitemap.xml`,
});

// Expects production content: the caller loads it behind the publish gate.
export const sitemapEntries = (content: Content): MetadataRoute.Sitemap => {
  const entry = (path: string, record?: { validation: { date: string | null } }) => {
    const date = record?.validation.date;
    return date ? { url: canonicalUrl(path), lastModified: date } : { url: canonicalUrl(path) };
  };
  return [
    entry("/"),
    entry("/about/"),
    entry("/roman/"),
    ...content.images.filter((i) => !i.mock).map((i) => entry(`/${i.id}/`, i)),
    ...content.journeys.filter((j) => !j.mock).map((j) => entry(`/${j.slug}/`, j)),
  ];
};

// The makers, as About names them; About renders this list.
export const MAKERS = ["Kauê Melo", "Guilherme Almeida Zeni"] as const;

const WEBSITE_ID = `${SITE_URL}/#website`;

type JsonLd = Record<string, unknown>;

// schema.org WebSite for Home and About. No SearchAction: search is a dialog, with no URL a
// crawler could fill in.
export const websiteJsonLd = (): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  description: SITE_DESCRIPTION,
  creator: MAKERS.map((name) => ({ "@type": "Person", name })),
});

// schema.org ImageObject for a viewer page: the image a Journey opens on (the card image), or the
// image of an image page. Every value is copied from a content record; an absent record field
// leaves its property out. The credit line goes to creditText only: it is not a copyright notice.
export const imageJsonLd = (page: {
  path: string;
  name: string;
  description?: string;
  datePublished?: string;
  image: ImageManifest;
  source: Source;
  tileBaseUrl: string;
}): JsonLd => {
  const file = (name: string) =>
    new URL(`${page.tileBaseUrl}/${encodeURIComponent(page.image.id)}/${name}`, SITE_URL).href;
  return {
    "@context": "https://schema.org",
    "@type": "ImageObject",
    url: canonicalUrl(page.path),
    name: page.name,
    ...(page.description ? { description: page.description } : {}),
    contentUrl: file("preview.jpg"),
    thumbnailUrl: file("thumbnail.jpg"),
    creditText: page.source.credit,
    license: page.source.terms.url,
    isBasedOn: page.source.pageUrl,
    ...(page.datePublished ? { datePublished: page.datePublished } : {}),
    isPartOf: { "@id": WEBSITE_ID },
  };
};

// schema.org CollectionPage for a collection page (/roman): its name and description as the page
// shows them, and an ItemList of the live Journeys it links, in page order. Planned entries have no
// page, so they are left out.
export const collectionJsonLd = (page: {
  path: string;
  name: string;
  description: string;
  items: readonly { path: string; name: string }[];
}): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  url: canonicalUrl(page.path),
  name: page.name,
  description: page.description,
  isPartOf: { "@id": WEBSITE_ID },
  mainEntity: {
    "@type": "ItemList",
    numberOfItems: page.items.length,
    itemListElement: page.items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: canonicalUrl(item.path),
      name: item.name,
    })),
  },
});

// The text of a JSON-LD script. Every "<" becomes <, so no data can close the script or
// open a comment; JSON parsers read the escape back as "<".
export const serializeJsonLd = (data: JsonLd) => JSON.stringify(data).replace(/</g, "\\u003c");

// A Journey page describes the image its card shows, with the Journey's title, summary and
// publication day; an image page has its title and the image's release date, and no description
// (the page's meta description is the site's, not the image's).
export const viewerJsonLd = (
  content: Content,
  page: { image: ImageManifest; journey?: Journey },
  tileBaseUrl: string,
): JsonLd | undefined => {
  const { journey } = page;
  const image = (journey && journeyImage(content, journey)) ?? page.image;
  const source = content.sources.find((s) => s.id === image.sourceId);
  if (!source) return undefined;
  return imageJsonLd({
    path: `/${journey?.slug ?? image.id}/`,
    name: journey?.title ?? image.title,
    description: journey?.summary,
    datePublished: journey ? journey.publishedOn : image.releasedAt?.value,
    image,
    source,
    tileBaseUrl,
  });
};
