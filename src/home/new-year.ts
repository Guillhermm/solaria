import type { Content, ImageManifest } from "@/content/types";

// design.md 17: the New Year band on Home, for the anniversary of Webb's launch (2021-12-25).
export const NEW_YEAR_JOURNEY_SLUG = "deep-field";
export const NEW_YEAR_IMAGE_ID = "smacs-0723-webb-2022";

// Build dates the band shows on, both included.
export const NEW_YEAR_FROM = "2026-12-27";
export const NEW_YEAR_TO = "2027-01-10";

const approved = (r: { validation: { status: string }; mock: boolean } | undefined) =>
  r !== undefined && !r.mock && r.validation.status === "approved";

// The band's image, or undefined when the band must not show: out of season, or the Journey or its
// image is not approved. buildDate is YYYY-MM-DD (weekly/pick.ts), so strings compare as dates.
export const newYearImage = (content: Content, buildDate: string): ImageManifest | undefined => {
  if (buildDate < NEW_YEAR_FROM || buildDate > NEW_YEAR_TO) return undefined;
  const journey = content.journeys.find((j) => j.slug === NEW_YEAR_JOURNEY_SLUG);
  const image = content.images.find((i) => i.id === NEW_YEAR_IMAGE_ID);
  return approved(journey) && approved(image) && journey!.imageId === NEW_YEAR_IMAGE_ID ? image : undefined;
};
