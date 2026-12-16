import * as fx from "@/content/__fixtures__/content";
import type { Content, ImageManifest, Journey } from "@/content/types";

// Carina at the size and scale of the Roman file (science gate pending).
export const carinaImage = (over: Partial<ImageManifest> = {}): ImageManifest => ({
  ...fx.image(),
  id: "carina-roman-2026",
  sourceId: "carina-roman-2026",
  title: "Carina Nebula complex",
  pixelScale: { value: { value: 0.11, unit: "arcsec/px" }, source: "docs/science/sources.md#carina", status: "supported" },
  tiles: { ...fx.image().tiles, width: 45680, height: 28406, maxLevel: 16 },
  ...over,
});

export const carinaJourney = (over: Partial<Journey> = {}): Journey => ({ ...fx.journey(), slug: "carina", imageId: "carina-roman-2026", ...over });

export const romanContent = (over: Partial<Content> = {}) =>
  ({
    sources: [{ ...fx.source(), id: "carina-roman-2026", credit: "NASA, STScI, Caltech/IPAC" }],
    images: [carinaImage()],
    journeys: [carinaJourney()],
    pairs: [],
    bandSets: [],
    labels: [],
    weekly: [],
    ...over,
  }) as unknown as Content;
