import { describe, expect, it } from "vitest";
import { checkCoverage, COVERAGE_BLOCK, coverageSize, dataAreaPx } from "./coverage";

const B = COVERAGE_BLOCK;
// A 3 x 2 block image, 700 x 400 px: the last column 188 px wide, the last row 144 px tall.
const W = 700;
const H = 400;
const cov = { columns: 3, rows: 2, values: Uint8Array.from([0, 255, 255, 255, 255, 51]) };

describe("coverage", () => {
  it("sizes the grid by 256 px blocks, partial blocks included", () => {
    expect(coverageSize(W, H)).toEqual({ columns: 3, rows: 2 });
    expect(checkCoverage(cov, W, H)).toBe(true);
    expect(checkCoverage({ ...cov, columns: 2 }, W, H)).toBe(false);
  });

  it("counts the whole image as the sum of each block's share times its area", () => {
    const whole = 255 * (B * B + 188 * B + B * 144 + B * 144) + 51 * (188 * 144);
    expect(dataAreaPx({ x: -50, y: -50, width: 900, height: 600 }, W, H, cov)).toBeCloseTo(whole / 255, 6);
  });

  it("weighs a block by its overlap with the view", () => {
    // Half of the empty block and half of its full neighbour.
    expect(dataAreaPx({ x: 128, y: 0, width: 256, height: 100 }, W, H, cov)).toBeCloseTo(128 * 100, 6);
    // Inside the 20% block only.
    expect(dataAreaPx({ x: 600, y: 300, width: 50, height: 50 }, W, H, cov)).toBeCloseTo(50 * 50 * 0.2, 6);
  });

  it("counts nothing off the image or in a block with no data", () => {
    expect(dataAreaPx({ x: 800, y: 0, width: 100, height: 100 }, W, H, cov)).toBe(0);
    expect(dataAreaPx({ x: 10, y: 10, width: 100, height: 100 }, W, H, cov)).toBe(0);
  });

  it("stops at block edges exactly", () => {
    expect(dataAreaPx({ x: B, y: 0, width: B, height: B }, W, H, cov)).toBeCloseTo(B * B, 6);
  });
});
