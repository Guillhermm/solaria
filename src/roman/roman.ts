import { newJourney } from "@/content/journey";
import type { Content, ImageManifest, Source } from "@/content/types";
import { frameReadout, frameSidePx, hasHubbleFrame, type FrameReadout } from "@/viewer/hubble-frame";

export interface RomanTarget {
  title: string;
  // Set once the target has a Journey and an image record; planned targets carry the title only.
  journeySlug?: string;
  imageId?: string;
  // Sky area with data of the whole image, in Hubble frames: the black no-data blocks of the
  // mosaic's edge left out (mathematician, 2026-12-16; scripts/coverage.ts agrees within 0.2).
  // The build has no tiles, so the count is kept here, not read from coverage.png.
  dataFrames?: number;
}

// The six first images from Roman's Wide Field Instrument, in the order the /roman page lists them.
export const ROMAN_TARGETS: readonly RomanTarget[] = [
  { title: "Carina Nebula Complex", journeySlug: "carina", imageId: "carina-roman-2026", dataFrames: 357.0 },
  { title: "Orion Nebula", journeySlug: "orion", imageId: "orion-roman-2026", dataFrames: 880.65 },
  { title: "Milky Way Core", journeySlug: "milky-way-core", imageId: "milky-way-core-roman-2026", dataFrames: 2941.9 },
  { title: "Large Magellanic Cloud Core", journeySlug: "lmc", imageId: "lmc-roman-2026", dataFrames: 401.7 },
  { title: "Fornax A", journeySlug: "fornax-a", imageId: "fornax-a-roman-2026", dataFrames: 153.4 },
  { title: "Abell 3128", journeySlug: "abell-3128", imageId: "abell-3128-roman-2026", dataFrames: 155.3 },
];

// Images that get the Hubble frame toggle in the viewer.
export const ROMAN_IMAGE_IDS: readonly string[] = ROMAN_TARGETS.flatMap((t) => (t.imageId ? [t.imageId] : []));

// Journeys of the collection: Home shows them in the Roman band, not in its Journeys list, and their
// last stop links to /roman.
export const ROMAN_JOURNEY_SLUGS: readonly string[] = ROMAN_TARGETS.flatMap((t) => (t.journeySlug ? [t.journeySlug] : []));

export const isRomanJourney = (slug: string) => ROMAN_JOURNEY_SLUGS.includes(slug);

// Release date of the first images (docs/science/carina.md).
export const ROMAN_RELEASED_AT = "2026-12-07";

const approved = (r: { validation: { status: string }; mock: boolean } | undefined) =>
  r !== undefined && !r.mock && r.validation.status === "approved";

export interface RomanRow {
  no: string; // "01"
  title: string;
  live: boolean;
  href?: string; // the Journey, when live
  image?: ImageManifest; // shown as the row's frame, when live
  frame?: FrameGrid; // when live and the image scale is angular
}

export interface FrameGrid {
  // One Hubble ACS frame as a fraction of the image's width and height.
  cell: { u: number; v: number };
  columns: number;
  rows: number;
  sidePx: number;
  // Sky area with data of the whole image in Hubble frames.
  frames: FrameReadout;
}

export const frameGrid = (image: ImageManifest): FrameGrid | undefined => {
  if (!image.pixelScale || !hasHubbleFrame(image, ROMAN_IMAGE_IDS)) return undefined;
  const { width, height } = image.tiles;
  const side = frameSidePx(image.pixelScale.value.value);
  const data = ROMAN_TARGETS.find((t) => t.imageId === image.id)?.dataFrames;
  if (data === undefined) return undefined;
  return {
    cell: { u: side / width, v: side / height },
    columns: Math.ceil(width / side),
    rows: Math.ceil(height / side),
    sidePx: side,
    frames: frameReadout(data),
  };
};

// A target is live only when the content holds its approved Journey on its approved image; the
// production build loads content behind the publish gate, so that is what ships.
export const romanRows = (content: Content): RomanRow[] =>
  ROMAN_TARGETS.map((t, i) => {
    const no = String(i + 1).padStart(2, "0");
    const journey = content.journeys.find((j) => j.slug === t.journeySlug);
    const image = content.images.find((im) => im.id === t.imageId);
    if (!(approved(journey) && approved(image) && journey!.imageId === t.imageId)) return { no, title: t.title, live: false };
    return { no, title: t.title, live: true, href: `/${t.journeySlug}/`, image, frame: frameGrid(image!) };
  });

// The Home band's New tag: for NEW_WINDOW_DAYS from the latest live Roman Journey's publishedOn.
export const romanIsNew = (content: Content, buildDate: string): boolean => {
  const live = new Set(romanRows(content).flatMap((r, i) => (r.live ? [ROMAN_TARGETS[i].journeySlug] : [])));
  return newJourney(content.journeys.filter((j) => live.has(j.slug)), buildDate) !== undefined;
};

export interface RomanHero {
  title: string;
  image: ImageManifest;
  source: Source;
  grid: FrameGrid;
}

// The first target with an image whose scale is angular and whose source is known. The content
// decides what is there: in production only approved records reach this page.
export const romanHero = (content: Content): RomanHero | undefined => {
  for (const t of ROMAN_TARGETS) {
    const image = content.images.find((im) => im.id === t.imageId);
    const grid = image && !image.mock ? frameGrid(image) : undefined;
    const source = image && content.sources.find((s) => s.id === image.sourceId);
    if (image && grid && source) return { title: t.title, image, source, grid };
  }
  return undefined;
};
