import type { Rect } from "./hubble-frame";

// Where a Roman mosaic has data (mathematician, 2026-12-16): one cell per COVERAGE_BLOCK x
// COVERAGE_BLOCK block of full-resolution pixels (one tile of the deepest level), its value the
// share of the block's in-image pixels that hold sky, 0 to 255. scripts/coverage.ts writes it as
// public/tiles/<id>/coverage.png. The no-data blocks of a mosaic's outer edge count 0.
export const COVERAGE_BLOCK = 256;

export interface Coverage {
  columns: number;
  rows: number;
  values: Uint8Array; // row-major, columns x rows
}

export const coverageSize = (imageW: number, imageH: number) => ({
  columns: Math.ceil(imageW / COVERAGE_BLOCK),
  rows: Math.ceil(imageH / COVERAGE_BLOCK),
});

// Image pixels with data inside the view: each block's data share times its overlap with the
// view (clipped to the image). 0.1% at p95 against the exact mask, 1.6% at worst.
export const dataAreaPx = (view: Rect, imageW: number, imageH: number, cov: Coverage) => {
  const x0 = Math.max(view.x, 0);
  const y0 = Math.max(view.y, 0);
  const x1 = Math.min(view.x + view.width, imageW);
  const y1 = Math.min(view.y + view.height, imageH);
  if (!(x1 > x0 && y1 > y0)) return 0;
  const B = COVERAGE_BLOCK;
  const c1 = Math.min(cov.columns - 1, Math.floor((x1 - 1e-9) / B));
  const r1 = Math.min(cov.rows - 1, Math.floor((y1 - 1e-9) / B));
  let sum = 0;
  for (let r = Math.floor(y0 / B); r <= r1; r++) {
    const h = Math.min(y1, (r + 1) * B) - Math.max(y0, r * B);
    if (h <= 0) continue;
    let row = 0;
    for (let c = Math.floor(x0 / B); c <= c1; c++) {
      const w = Math.min(x1, (c + 1) * B) - Math.max(x0, c * B);
      if (w > 0) row += cov.values[r * cov.columns + c] * w;
    }
    sum += row * h;
  }
  return sum / 255;
};

// The grid must match the image's blocks, or the file belongs to another cut.
export const checkCoverage = (cov: Coverage, imageW: number, imageH: number) => {
  const want = coverageSize(imageW, imageH);
  return cov.columns === want.columns && cov.rows === want.rows && cov.values.length === want.columns * want.rows;
};

// Browser: the PNG's first channel, read raw (no color conversion). Rejects on any failure, and
// the readout then falls back to the full rectangle.
export const loadCoverage = async (url: string, imageW: number, imageH: number): Promise<Coverage> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`coverage: ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("coverage: no 2d context");
  ctx.drawImage(bitmap, 0, 0);
  const rgba = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
  const values = new Uint8Array(bitmap.width * bitmap.height);
  for (let i = 0; i < values.length; i++) values[i] = rgba[i * 4];
  // Read the size before close(): a closed bitmap reports 0 x 0.
  const cov = { columns: bitmap.width, rows: bitmap.height, values };
  bitmap.close();
  if (!checkCoverage(cov, imageW, imageH)) throw new Error("coverage: grid does not match the image");
  return cov;
};
