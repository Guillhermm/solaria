import type { Content, ImageManifest, Source } from "@/content/types";
import { frameCount, frameReadout, frameSidePx, hasHubbleFrame, type FrameReadout } from "@/viewer/hubble-frame";

export interface RomanTarget {
  title: string;
  // Set once the target has a Journey and an image record; planned targets carry the title only.
  journeySlug?: string;
  imageId?: string;
}

// The six first images from Roman's Wide Field Instrument, in the order the /roman page lists them.
export const ROMAN_TARGETS: readonly RomanTarget[] = [
  { title: "Carina Nebula Complex", journeySlug: "carina", imageId: "carina-roman-2026" },
  { title: "Orion Nebula" },
  { title: "Milky Way Core" },
  { title: "Large Magellanic Cloud Core" },
  { title: "Fornax A" },
  { title: "Abell 3128" },
];

// Images that get the Hubble frame toggle in the viewer.
export const ROMAN_IMAGE_IDS: readonly string[] = ROMAN_TARGETS.flatMap((t) => (t.imageId ? [t.imageId] : []));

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
  // Sky area of the whole image in Hubble frames.
  frames: FrameReadout;
}

export const frameGrid = (image: ImageManifest): FrameGrid | undefined => {
  if (!image.pixelScale || !hasHubbleFrame(image, ROMAN_IMAGE_IDS)) return undefined;
  const { width, height } = image.tiles;
  const side = frameSidePx(image.pixelScale.value.value);
  return {
    cell: { u: side / width, v: side / height },
    columns: Math.ceil(width / side),
    rows: Math.ceil(height / side),
    sidePx: side,
    frames: frameReadout(frameCount(width * height, side)),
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
