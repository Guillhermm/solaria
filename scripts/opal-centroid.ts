import { readFileSync } from "node:fs";
import Vips from "wasm-vips";

// Finds the Great Red Spot in an OPAL Jupiter global map (3600 x 1800, 10 px per degree, wrapped
// in longitude) and the roll that puts it on the middle column. The spot is the dark blob in the
// F395N map once each row is divided by its own median; a mean shift with an elliptical window
// finds its center. The color TIF is a cross-check: its blue over red ratio (the spot is red)
// must put the center column within CROSS_CHECK_PX of the F395N one.

export const BOX = 41; // the dark search box, in pixels
export const ROWS: [number, number] = [1050, 1350]; // rows searched: the spot's latitudes, about 15 S to 45 S
export const WINDOW = { hx: 80, hy: 50 }; // half axes of the mean-shift ellipse
export const CROSS_CHECK_PX = 5;

export interface Grid {
  width: number;
  height: number;
  data: Float64Array;
  valid: Uint8Array;
}

export interface Fits {
  width: number;
  height: number;
  header: Record<string, string>;
  data: Float32Array;
}

// Reads a 2-D, 32-bit float primary HDU, the form of the OPAL maps.
export const parseFits = (buf: Buffer): Fits => {
  const header: Record<string, string> = {};
  let offset = 0;
  for (let done = false; !done; offset += 2880) {
    if (offset + 2880 > buf.length) throw new Error("FITS: header has no END card");
    for (let k = 0; k < 2880; k += 80) {
      const card = buf.toString("latin1", offset + k, offset + k + 80);
      if (card.slice(0, 8).trimEnd() === "END") {
        done = true;
        break;
      }
      if (card[8] === "=") header[card.slice(0, 8).trimEnd()] = card.slice(10).split(" /")[0].trim().replace(/^'|'$/g, "").trimEnd();
    }
  }
  if (header.BITPIX !== "-32" || header.NAXIS !== "2") throw new Error(`FITS: expected BITPIX -32 and NAXIS 2, got ${header.BITPIX} and ${header.NAXIS}`);
  const width = Number(header.NAXIS1);
  const height = Number(header.NAXIS2);
  if (buf.length < offset + width * height * 4) throw new Error("FITS: the data is shorter than NAXIS1 x NAXIS2");
  const data = new Float32Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = buf.readFloatBE(offset + i * 4);
  return { width, height, header, data };
};

// A positive F395N map: no-data pixels are NaN or zero.
export const fitsGrid = (f: Fits): Grid => {
  const valid = new Uint8Array(f.data.length);
  const data = new Float64Array(f.data.length);
  f.data.forEach((v, i) => {
    if (Number.isFinite(v) && v > 0) {
      valid[i] = 1;
      data[i] = v;
    }
  });
  return { width: f.width, height: f.height, data, valid };
};

// Blue over red of an 8-bit RGB(A) color map; a pixel with no color at all is no data.
export const ratioGrid = (rgb: Uint8Array, width: number, height: number, bands: number): Grid => {
  const data = new Float64Array(width * height);
  const valid = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) {
    const o = i * bands;
    if (rgb[o] + rgb[o + 1] + rgb[o + 2] > 0) {
      valid[i] = 1;
      data[i] = (rgb[o + 2] + 1) / (rgb[o] + 1);
    }
  }
  return { width, height, data, valid };
};

export const readColorMap = async (path: string): Promise<Grid> => {
  const image = (await Vips()).Image.newFromFile(path);
  if (image.format !== "uchar") throw new Error(`${path}: expected an 8-bit TIF, got ${image.format}`);
  return ratioGrid(image.writeToMemory(), image.width, image.height, image.bands);
};

// Each row divided by its median over valid pixels, so latitude bands (the belts and zones) drop
// out and only longitude structure stays. No-data pixels and rows with 100 or fewer valid ones read 1.
export const zonalNormalize = (g: Grid): Float64Array => {
  const out = new Float64Array(g.data.length);
  for (let y = 0; y < g.height; y++) {
    const row: number[] = [];
    for (let x = 0; x < g.width; x++) if (g.valid[y * g.width + x]) row.push(g.data[y * g.width + x]);
    let med = 1;
    if (row.length > 100) {
      row.sort((a, b) => a - b);
      const m = row.length >> 1;
      med = row.length % 2 ? row[m] : (row[m - 1] + row[m]) / 2;
    }
    for (let x = 0; x < g.width; x++) {
      const i = y * g.width + x;
      out[i] = g.valid[i] ? g.data[i] / med : 1;
    }
  }
  return out;
};

// Mean over a k x k box centered on each pixel, wrapping at every edge.
export const boxMean = (a: Float64Array, w: number, h: number, k: number): Float64Array => {
  const half = k >> 1;
  const wrap = (i: number, n: number) => ((i % n) + n) % n;
  const tmp = new Float64Array(a.length);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let dx = -half; dx <= half; dx++) s += a[y * w + wrap(dx, w)];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = s;
      s += a[y * w + wrap(x + half + 1, w)] - a[y * w + wrap(x - half, w)];
    }
  }
  const out = new Float64Array(a.length);
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let dy = -half; dy <= half; dy++) s += tmp[wrap(dy, h) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = s / (k * k);
      s += tmp[wrap(y + half + 1, h) * w + x] - tmp[wrap(y - half, h) * w + x];
    }
  }
  return out;
};

export interface Centroid {
  col: number; // pixel-center coordinate, 0 up to the width
  row: number;
  nodata: number; // share of the final window without data
}

// The darkest 41 x 41 box inside ROWS seeds a mean shift over the rolled map, weighted by how far
// below the row median each pixel is, inside an ellipse of half axes hx and hy.
export const findSpot = (rel: Float64Array, valid: Uint8Array, w: number, h: number, win = WINDOW): Centroid => {
  const s = boxMean(rel, w, h, BOX);
  let best = Infinity;
  let r0 = 0;
  let c0 = 0;
  for (let y = ROWS[0]; y < ROWS[1]; y++) {
    for (let x = 0; x < w; x++) {
      if (s[y * w + x] < best) {
        best = s[y * w + x];
        r0 = y;
        c0 = x;
      }
    }
  }
  const mid = w / 2;
  const at = (y: number, x: number) => {
    const i = y * w + (((x - mid + c0) % w) + w) % w;
    return { v: rel[i], ok: valid[i] };
  };
  let cy = r0;
  let cx = mid;
  for (let iter = 0; iter < 50; iter++) {
    let sw = 0;
    let sy = 0;
    let sx = 0;
    for (let y = Math.round(cy - win.hy); y <= Math.round(cy + win.hy); y++) {
      for (let x = Math.round(cx - win.hx); x <= Math.round(cx + win.hx); x++) {
        if (((x - cx) / win.hx) ** 2 + ((y - cy) / win.hy) ** 2 > 1) continue;
        const p = at(y, x);
        const wt = p.ok ? Math.max(1 - p.v, 0) : 0;
        sw += wt;
        sy += wt * y;
        sx += wt * x;
      }
    }
    if (sw === 0) throw new Error("no dark spot in the search window");
    const ny = sy / sw;
    const nx = sx / sw;
    const settled = Math.abs(ny - cy) < 0.01 && Math.abs(nx - cx) < 0.01;
    cy = ny;
    cx = nx;
    if (settled) break;
  }
  let n = 0;
  let missing = 0;
  for (let y = Math.trunc(cy - win.hy); y <= Math.trunc(cy + win.hy); y++) {
    for (let x = Math.trunc(cx - win.hx); x <= Math.trunc(cx + win.hx); x++) {
      n++;
      if (!at(y, x).ok) missing++;
    }
  }
  return { col: (((cx - mid + c0 + 0.5) % w) + w) % w, row: cy + 0.5, nodata: missing / n };
};

// The rollX that puts column `col` on the middle column (scripts/generate-tiles.ts, rollTo), as a
// non-negative integer because the manifest allows 0 up to the width.
export const rollFor = (col: number, width: number) => (((width / 2 - Math.round(col)) % width) + width) % width;

// Distance on the wrapped axis.
export const wrapDiff = (a: number, b: number, width: number) => {
  const d = Math.abs(a - b) % width;
  return Math.min(d, width - d);
};

export interface Result {
  col: number;
  row: number;
  rollX: number;
  colorCol: number;
  colorRow: number;
  agreementPx: number; // between the two columns, the only coordinate the roll uses
  flagged: boolean; // F395N and the color map disagree by more than CROSS_CHECK_PX
  nodata: number;
}

export const locate = (f395n: Grid, color: Grid): Result => {
  const a = findSpot(zonalNormalize(f395n), f395n.valid, f395n.width, f395n.height);
  const b = findSpot(zonalNormalize(color), color.valid, color.width, color.height);
  const agreementPx = wrapDiff(a.col, b.col, f395n.width);
  return {
    col: a.col,
    row: a.row,
    rollX: rollFor(a.col, f395n.width),
    colorCol: b.col,
    colorRow: b.row,
    agreementPx,
    flagged: agreementPx > CROSS_CHECK_PX,
    nodata: a.nodata,
  };
};

const main = async () => {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.length % 2) {
    console.error("Usage: tsx scripts/opal-centroid.ts <f395n.fits> <color.tif> [<f395n.fits> <color.tif> ...]");
    process.exit(1);
  }
  for (let i = 0; i < args.length; i += 2) {
    const fits = parseFits(readFileSync(args[i]));
    const r = locate(fitsGrid(fits), await readColorMap(args[i + 1]));
    console.log(JSON.stringify({ file: args[i], dateObs: fits.header["DATE-OBS"], ...r, flagged: r.flagged || undefined }));
  }
};

if (process.argv[1]?.endsWith("opal-centroid.ts")) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
