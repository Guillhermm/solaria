import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { levelSize } from "../src/content/pyramid";
import type { ImageManifest } from "../src/content/types";
import { COVERAGE_BLOCK, coverageSize } from "../src/viewer/coverage";
import { frameSidePx } from "../src/viewer/hubble-frame";

// Writes public/tiles/<id>/coverage.png from the image's own tiles: per 256 x 256 full-resolution
// block, the share of pixels that hold sky (src/viewer/coverage.ts). The mathematician's method
// (2026-12-16): at a quarter of full resolution, no-data is a pixel whose brightest channel is at
// most 1 (the mosaics' fill is pure black, JPEG 0-1), after a binary opening with a disk of
// 4 px (16 full-resolution px) and kept only where connected to the image border, so dark sky
// inside the image never counts as no-data.

export const THRESHOLD = 1;
export const RADIUS = 4;
export const DOWN = 4; // the mask's level is maxLevel - 2

// 1 where the brightest channel is at most `threshold`.
export const darkMask = (maxChannel: Uint8Array, threshold = THRESHOLD) => maxChannel.map((v) => (v <= threshold ? 1 : 0));

// Half-widths of a disk of radius r, row by row: dx*dx + dy*dy <= r*r.
const halfWidths = (r: number) => Array.from({ length: 2 * r + 1 }, (_, i) => Math.floor(Math.sqrt(r * r - (i - r) ** 2)));

// Binary opening (erosion, then dilation) with a disk, outside the image counting as 0 (scipy's
// binary_opening). Each row keeps how far a run reaches, so a pixel costs 2r + 1 reads, not r².
export const openDisk = (mask: Uint8Array, w: number, h: number, r: number): Uint8Array => {
  if (r <= 0) return mask.slice();
  const half = halfWidths(r);
  const cap = 255;
  // reach[i]: for a 1 pixel, min(run to its left, run to its right), both counting itself.
  const reach = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let run = 0;
    for (let x = 0; x < w; x++) reach[o + x] = mask[o + x] ? (run = Math.min(cap, run + 1)) : (run = 0);
    run = 0;
    for (let x = w - 1; x >= 0; x--) {
      run = mask[o + x] ? Math.min(cap, run + 1) : 0;
      if (run < reach[o + x]) reach[o + x] = run;
    }
  }
  const eroded = new Uint8Array(w * h);
  for (let y = r; y < h - r; y++) {
    for (let x = 0; x < w; x++) {
      let all = 1;
      for (let k = 0; k <= 2 * r && all; k++) if (reach[(y + k - r) * w + x] < half[k] + 1) all = 0;
      eroded[y * w + x] = all;
    }
  }
  // near[i]: horizontal distance to the nearest eroded pixel in the row, capped.
  const near = reach;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let d = cap;
    for (let x = 0; x < w; x++) near[o + x] = d = eroded[o + x] ? 0 : Math.min(cap, d + 1);
    d = cap;
    for (let x = w - 1; x >= 0; x--) {
      d = eroded[o + x] ? 0 : Math.min(cap, d + 1);
      if (d < near[o + x]) near[o + x] = d;
    }
  }
  const out = eroded;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let any = 0;
      for (let k = 0; k <= 2 * r && !any; k++) {
        const yy = y + k - r;
        if (yy >= 0 && yy < h && near[yy * w + x] <= half[k]) any = 1;
      }
      out[y * w + x] = any;
    }
  }
  return out;
};

// Keeps the 4-connected parts of the mask that touch the image border (scanline fill).
export const borderConnected = (mask: Uint8Array, w: number, h: number): Uint8Array => {
  const m = mask.slice(); // 1 = candidate, 2 = kept
  const stack: number[] = [];
  const fill = (sx: number, sy: number) => {
    stack.push(sx, sy);
    while (stack.length) {
      const y = stack.pop()!;
      const x = stack.pop()!;
      const o = y * w;
      if (m[o + x] !== 1) continue;
      let l = x;
      while (l > 0 && m[o + l - 1] === 1) l--;
      let r = x;
      while (r < w - 1 && m[o + r + 1] === 1) r++;
      m.fill(2, o + l, o + r + 1);
      for (const ny of [y - 1, y + 1]) {
        if (ny < 0 || ny >= h) continue;
        const no = ny * w;
        for (let k = l; k <= r; k++) if (m[no + k] === 1 && (k === l || m[no + k - 1] !== 1)) stack.push(k, ny);
      }
    }
  };
  for (let x = 0; x < w; x++) {
    fill(x, 0);
    fill(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    fill(0, y);
    fill(w - 1, y);
  }
  return m.map((v) => (v === 2 ? 1 : 0));
};

export const noDataMask = (maxChannel: Uint8Array, w: number, h: number, threshold = THRESHOLD, radius = RADIUS) =>
  borderConnected(openDisk(darkMask(maxChannel, threshold), w, h, radius), w, h);

// Per block of `block` mask pixels: the share of its pixels with data, 0 to 255.
export const blockValues = (noData: Uint8Array, w: number, h: number, block: number) => {
  const columns = Math.ceil(w / block);
  const rows = Math.ceil(h / block);
  const nodata = new Float64Array(columns * rows);
  const total = new Float64Array(columns * rows);
  for (let y = 0; y < h; y++) {
    const r = Math.floor(y / block) * columns;
    for (let x = 0; x < w; x++) {
      const i = r + Math.floor(x / block);
      total[i]++;
      nodata[i] += noData[y * w + x];
    }
  }
  const values = new Uint8Array(columns * rows);
  for (let i = 0; i < values.length; i++) values[i] = total[i] ? Math.round((255 * (total[i] - nodata[i])) / total[i]) : 0;
  return { columns, rows, values };
};

// The brightest channel of one pyramid level, stitched from its tiles.
export const readLevel = async (dir: string, width: number, height: number, tileSize: number) => {
  const out = new Uint8Array(width * height);
  const cols = Math.ceil(width / tileSize);
  const rows = Math.ceil(height / tileSize);
  const jobs: [number, number][] = [];
  for (let tx = 0; tx < cols; tx++) for (let ty = 0; ty < rows; ty++) jobs.push([tx, ty]);
  const one = async ([tx, ty]: [number, number]) => {
    const { data, info } = await sharp(join(dir, String(tx), `${ty}.jpg`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const c = info.channels;
    for (let y = 0; y < info.height; y++) {
      const o = (ty * tileSize + y) * width + tx * tileSize;
      for (let x = 0; x < info.width; x++) {
        const p = (y * info.width + x) * c;
        let v = data[p];
        for (let k = 1; k < c; k++) if (data[p + k] > v) v = data[p + k];
        out[o + x] = v;
      }
    }
  };
  for (let i = 0; i < jobs.length; i += 32) await Promise.all(jobs.slice(i, i + 32).map(one));
  return out;
};

export const writeCoverage = async (tilesDir: string, tiles: ImageManifest["tiles"]) => {
  const level = tiles.maxLevel - Math.log2(DOWN);
  const { width, height } = levelSize(tiles.width, tiles.height, tiles.maxLevel, level);
  const levelDir = join(tilesDir, String(level));
  if (!existsSync(levelDir)) throw new Error(`coverage: no level ${level} tiles in ${tilesDir}`);
  const noData = noDataMask(await readLevel(levelDir, width, height, tiles.tileSize), width, height);
  const cov = blockValues(noData, width, height, COVERAGE_BLOCK / DOWN);
  const want = coverageSize(tiles.width, tiles.height);
  if (cov.columns !== want.columns || cov.rows !== want.rows) throw new Error(`coverage: ${cov.columns} x ${cov.rows} blocks, expected ${want.columns} x ${want.rows}`);
  const file = join(tilesDir, "coverage.png");
  await sharp(Buffer.from(cov.values), { raw: { width: cov.columns, height: cov.rows, channels: 1 } }).toColourspace("b-w").png({ compressionLevel: 9 }).toFile(file);
  return { file, ...cov };
};

// Sky area with data of the whole image in frames, for the record (src/roman/roman.ts).
export const dataFrames = (cov: { values: Uint8Array; columns: number }, tiles: ImageManifest["tiles"], sidePx: number) => {
  let sum = 0;
  for (let i = 0; i < cov.values.length; i++) {
    const c = i % cov.columns;
    const r = Math.floor(i / cov.columns);
    const w = Math.min(COVERAGE_BLOCK, tiles.width - c * COVERAGE_BLOCK);
    const h = Math.min(COVERAGE_BLOCK, tiles.height - r * COVERAGE_BLOCK);
    sum += (cov.values[i] / 255) * w * h;
  }
  return sum / (sidePx * sidePx);
};

const main = async () => {
  const ids = process.argv.slice(2);
  if (ids.length === 0) {
    console.error("Usage: tsx scripts/coverage.ts <image id ...>");
    process.exit(1);
  }
  const root = process.cwd();
  for (const id of ids) {
    const manifest = JSON.parse(readFileSync(join(root, "data", "images", `${id}.json`), "utf8")) as ImageManifest;
    const { file, ...cov } = await writeCoverage(join(root, "public", "tiles", id), manifest.tiles);
    const scale = manifest.pixelScale?.value;
    const frames = scale?.unit === "arcsec/px" ? ` ${dataFrames(cov, manifest.tiles, frameSidePx(scale.value)).toFixed(1)} Hubble frames with data` : "";
    console.log(`${id}: ${file} (${cov.columns} x ${cov.rows})${frames}`);
  }
};

if (process.argv[1]?.endsWith("coverage.ts")) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
