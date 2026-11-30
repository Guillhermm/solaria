import { describe, expect, it } from "vitest";
import { boxMean, findSpot, fitsGrid, locate, parseFits, ratioGrid, rollFor, wrapDiff, zonalNormalize, type Grid } from "./opal-centroid";

const W = 3600;
const H = 1800;

// Latitude bands (each row its own level) and a dark Gaussian spot at (col, row), wrapping in longitude.
const synthetic = (col: number, row: number, opts: { hole?: boolean } = {}): Grid => {
  const data = new Float64Array(W * H);
  const valid = new Uint8Array(W * H).fill(1);
  for (let y = 0; y < H; y++) {
    const level = 100 + 40 * Math.sin(y / 60);
    for (let x = 0; x < W; x++) {
      let dx = Math.abs(x + 0.5 - col);
      dx = Math.min(dx, W - dx);
      const dy = y + 0.5 - row;
      data[y * W + x] = level * (1 - 0.5 * Math.exp(-((dx / 30) ** 2 + (dy / 20) ** 2)));
    }
  }
  if (opts.hole) for (let y = 0; y < H; y++) for (let x = 1000; x < 1100; x++) valid[y * W + x] = 0;
  return { width: W, height: H, data, valid };
};

describe("rollFor", () => {
  it("puts the column on the middle one, as a non-negative integer", () => {
    expect(rollFor(1500.4, W)).toBe(300);
    expect(rollFor(2333.75, W)).toBe(3066);
    expect(rollFor(1800, W)).toBe(0);
  });
});

describe("wrapDiff", () => {
  it("measures across the seam", () => {
    expect(wrapDiff(3598, 2, W)).toBe(4);
    expect(wrapDiff(10, 40, W)).toBe(30);
  });
});

describe("boxMean", () => {
  it("averages a box and wraps at the edges", () => {
    const a = new Float64Array(5 * 5);
    a[0] = 9;
    const m = boxMean(a, 5, 5, 3);
    expect(m[0]).toBeCloseTo(1);
    expect(m[4]).toBeCloseTo(1); // left neighbor across the seam
    expect(m[4 * 5 + 4]).toBeCloseTo(1); // diagonal across both seams
    expect(m[2 * 5 + 2]).toBe(0);
  });
});

describe("zonalNormalize", () => {
  it("divides each row by its median and reads no data as 1", () => {
    const g: Grid = { width: 200, height: 2, data: new Float64Array(400).fill(4), valid: new Uint8Array(400).fill(1) };
    g.data.fill(10, 200);
    g.valid[0] = 0;
    const rel = zonalNormalize(g);
    expect(rel[1]).toBe(1);
    expect(rel[0]).toBe(1);
    expect(rel[250]).toBe(1);
  });
});

describe("findSpot", { timeout: 20_000 }, () => {
  it("finds a dark spot to a fraction of a pixel", () => {
    const g = synthetic(2333.5, 1137.5);
    const c = findSpot(zonalNormalize(g), g.valid, W, H);
    expect(c.col).toBeCloseTo(2333.5, 0);
    expect(c.row).toBeCloseTo(1137.5, 0);
    expect(c.nodata).toBe(0);
  });

  it("finds a spot across the longitude seam", () => {
    const g = synthetic(3590.5, 1200.5);
    const c = findSpot(zonalNormalize(g), g.valid, W, H);
    expect(wrapDiff(c.col, 3590.5, W)).toBeLessThan(0.5);
  });

  it("gives no weight to no-data pixels", () => {
    const g = synthetic(1040.5, 1200.5, { hole: true });
    const c = findSpot(zonalNormalize(g), g.valid, W, H);
    expect(c.col).toBeLessThan(1000); // only the part of the spot with data counts
  });
});

describe("locate", { timeout: 20_000 }, () => {
  const rgbOf = (g: Grid) => {
    // A color map whose blue over red follows the same dark spot.
    const rgb = new Uint8Array(W * H * 3);
    for (let i = 0; i < W * H; i++) {
      rgb[i * 3] = 200;
      rgb[i * 3 + 2] = Math.round((g.data[i] / 140) * 100) + 20;
    }
    return rgb;
  };

  it("rolls the spot to column 1800 and passes the cross-check when the color map agrees", () => {
    const g = synthetic(2333.5, 1137.5);
    const color = ratioGrid(rgbOf(g), W, H, 3);
    const r = locate(g, color);
    expect(r.rollX).toBe(rollFor(r.col, W));
    expect((r.col + r.rollX) % W).toBeCloseTo(1800, 0);
    expect(r.flagged).toBe(false);
  });

  it("flags a color map whose spot is more than 5 px away", () => {
    const g = synthetic(2333.5, 1137.5);
    const color = ratioGrid(rgbOf(synthetic(2345.5, 1137.5)), W, H, 3);
    const r = locate(g, color);
    expect(r.agreementPx).toBeGreaterThan(5);
    expect(r.flagged).toBe(true);
  });
});

describe("ratioGrid", () => {
  it("skips the alpha band and treats a black pixel as no data", () => {
    const rgba = new Uint8Array([10, 0, 30, 255, 0, 0, 0, 255]);
    const g = ratioGrid(rgba, 2, 1, 4);
    expect([...g.valid]).toEqual([1, 0]);
    expect(g.data[0]).toBeCloseTo(31 / 11);
  });
});

describe("parseFits", () => {
  const card = (s: string) => s.padEnd(80);
  const fits = (cards: string[], values: number[]) => {
    const head = Buffer.alloc(2880, " ");
    [...cards, "END"].forEach((c, i) => head.write(card(c), i * 80, "latin1"));
    const data = Buffer.alloc(values.length * 4);
    values.forEach((v, i) => data.writeFloatBE(v, i * 4));
    return Buffer.concat([head, data]);
  };
  const base = ["SIMPLE  =                    T", "BITPIX  =                  -32", "NAXIS   =                    2", "NAXIS1  =                    3 / columns", "NAXIS2  =                    2", "DATE-OBS= '2015-01-19T02:23:41' / start"];

  it("reads the size, the header cards and the big-endian floats", () => {
    const f = parseFits(fits(base, [1, 2, 3, 4, NaN, 6]));
    expect([f.width, f.height]).toEqual([3, 2]);
    expect(f.header["DATE-OBS"]).toBe("2015-01-19T02:23:41");
    expect(Array.from(f.data.slice(0, 4))).toEqual([1, 2, 3, 4]);
    const g = fitsGrid(f);
    expect([...g.valid]).toEqual([1, 1, 1, 1, 0, 1]);
  });

  it("refuses data that is not 32-bit float", () => {
    expect(() => parseFits(fits(base.map((c) => c.replace("-32", " 16")), [1, 2, 3, 4, 5, 6]))).toThrow(/BITPIX -32/);
  });

  it("refuses a file cut short", () => {
    expect(() => parseFits(fits(base, [1, 2, 3]))).toThrow(/shorter/);
  });
});
