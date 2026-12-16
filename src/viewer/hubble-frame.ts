import type { ImageManifest } from "@/content/types";
import { formatInt } from "./view";

// ACS/WFC nominal field of view, about 202 x 202 arcsec (ACS Instrument Handbook, section 3.3).
export const HUBBLE_ACS_SIDE_ARCSEC = 202;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Side of one ACS frame in image pixels, for an image scaled in arcsec per pixel.
export const frameSidePx = (scaleArcsecPerPx: number) => HUBBLE_ACS_SIDE_ARCSEC / scaleArcsecPerPx;

// Area of the view rectangle (image pixels) that lies inside the image; 0 when it lies outside.
export const visibleAreaPx = (view: Rect, imageW: number, imageH: number) => {
  const w = Math.min(view.x + view.width, imageW) - Math.max(view.x, 0);
  const h = Math.min(view.y + view.height, imageH) - Math.max(view.y, 0);
  return w > 0 && h > 0 ? w * h : 0;
};

export const frameCount = (areaPx: number, sidePx: number) => areaPx / (sidePx * sidePx);

export interface FrameReadout {
  // "7.2", "390", "1 100" (U+202F grouping), or "1/4" when the view is smaller than a frame.
  value: string;
  // True when it reads "about 1" or "about 1/k of a": the sentence takes the singular "frame".
  singular: boolean;
}

// Two significant figures. Below one frame: "1/k", k = round(1/n); k = 1 reads "1".
export const frameReadout = (n: number): FrameReadout => {
  if (!(n > 0)) return { value: "0", singular: true };
  if (n < 1) {
    const k = Math.round(1 / n);
    return k <= 1 ? { value: "1", singular: true } : { value: `1/${formatInt(k)}`, singular: true };
  }
  const p = Number(n.toPrecision(2));
  if (p === 1) return { value: "1", singular: true };
  const text = p < 10 ? String(p) : formatInt(p);
  return { value: text, singular: false };
};

// Hubble frame readout only for images in the Roman list whose scale is angular.
export const hasHubbleFrame = (image: Pick<ImageManifest, "id" | "pixelScale">, romanIds: readonly string[]) =>
  romanIds.includes(image.id) && image.pixelScale?.value.unit === "arcsec/px";
