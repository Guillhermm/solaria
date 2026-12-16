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

// True when the view reaches past the image's outer edge, where a mosaic's no-data blocks lie:
// the count then includes them, and the readout says so.
export const reachesEdge = (view: Rect, imageW: number, imageH: number) =>
  visibleAreaPx(view, imageW, imageH) > 0 &&
  (view.x <= 0 || view.y <= 0 || view.x + view.width >= imageW || view.y + view.height >= imageH);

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

// The frame toggle and H cycle off -> square -> grid -> off (Hubble grid spec, 2026-12-16).
export type FrameState = "off" | "square" | "grid";
export const nextFrameState = (s: FrameState): FrameState => (s === "off" ? "square" : s === "square" ? "grid" : "off");

// The grid's stroke opacity (0.30: the hero's 0.22 was lost over bright nebulae at the design
// gate), faded by the cell's size on screen: none at 12 px or less, full from 24 px.
export const GRID_OPACITY = 0.3;
export const gridOpacity = (cellPx: number) => GRID_OPACITY * Math.min(1, Math.max(0, (cellPx - 12) / 12));

// A coordinate where a 1 CSS px line covers whole device pixels, so it stays sharp: the middle of
// a device pixel at an odd DPR (the line is an odd number of pixels wide), a pixel edge at an even one.
export const snapPx = (v: number, dpr: number) => {
  const o = (Math.round(dpr) % 2) / 2;
  return (Math.round(v * dpr - o) + o) / dpr;
};

// The grid's interior lines at k * sidePx from the image's corner, only those crossing the part of
// the view inside the image, each clipped to it; one SVG path in screen pixels. Empty when none.
export const gridPath = (
  view: Rect,
  imageW: number,
  imageH: number,
  sidePx: number,
  toScreen: (x: number, y: number) => { x: number; y: number },
  dpr = 1,
) => {
  const x0 = Math.max(view.x, 0);
  const x1 = Math.min(view.x + view.width, imageW);
  const y0 = Math.max(view.y, 0);
  const y1 = Math.min(view.y + view.height, imageH);
  if (!(x1 > x0 && y1 > y0 && sidePx > 0)) return "";
  const r = (v: number) => Number(v.toFixed(2));
  const top = toScreen(x0, y0);
  const bottom = toScreen(x1, y1);
  const parts: string[] = [];
  for (let k = Math.max(1, Math.ceil(x0 / sidePx)); k * sidePx <= x1 && k * sidePx < imageW; k++)
    parts.push(`M${r(snapPx(toScreen(k * sidePx, 0).x, dpr))} ${r(top.y)}V${r(bottom.y)}`);
  for (let k = Math.max(1, Math.ceil(y0 / sidePx)); k * sidePx <= y1 && k * sidePx < imageH; k++)
    parts.push(`M${r(top.x)} ${r(snapPx(toScreen(0, k * sidePx).y, dpr))}H${r(bottom.x)}`);
  return parts.join("");
};

// Grid hover (spec addendum): the cell under a screen point, in image pixels, or null off the
// image. origin is where image (0, 0) lands on screen; scale is screen px per image px.
export interface Cell {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const cellAt = (
  sx: number,
  sy: number,
  origin: { x: number; y: number },
  scale: number,
  imageW: number,
  imageH: number,
  sidePx: number,
): Cell | null => {
  const ix = (sx - origin.x) / scale;
  const iy = (sy - origin.y) / scale;
  if (!(ix >= 0 && iy >= 0 && ix < imageW && iy < imageH && sidePx > 0)) return null;
  const x = Math.floor(ix / sidePx) * sidePx;
  const y = Math.floor(iy / sidePx) * sidePx;
  // The last row and column end with the image.
  return { x, y, width: Math.min(sidePx, imageW - x), height: Math.min(sidePx, imageH - y) };
};

// Hover shows only for a hovering mouse or pen with no button held, over the image itself (not
// a marker, label, chip, panel or control), where a cell is 24 px or more on screen.
export const HOVER_MIN_CELL_PX = 24;
export const hoverOn = (p: { canHover: boolean; pointerType: string; buttons: number; overCanvas: boolean; cellPx: number }) =>
  p.canHover && (p.pointerType === "mouse" || p.pointerType === "pen") && p.buttons === 0 && p.overCanvas && p.cellPx >= HOVER_MIN_CELL_PX;
