import { describe, expect, it } from "vitest";
import { HUBBLE_ACS_SIDE_ARCSEC, frameCount, frameReadout, frameSidePx, hasHubbleFrame, visibleAreaPx } from "./hubble-frame";

const NB = " ";
const side = frameSidePx(0.11);

describe("hubble frame", () => {
  it("uses the ACS/WFC 202 arcsec field", () => {
    expect(HUBBLE_ACS_SIDE_ARCSEC).toBe(202);
    expect(side).toBeCloseTo(1836.36, 2);
  });

  it("clips the view to the image", () => {
    expect(visibleAreaPx({ x: 0, y: 0, width: 10, height: 10 }, 100, 100)).toBe(100);
    expect(visibleAreaPx({ x: -5, y: 90, width: 10, height: 20 }, 100, 100)).toBe(5 * 10);
    expect(visibleAreaPx({ x: -50, y: -50, width: 500, height: 500 }, 100, 80)).toBe(8000);
    expect(visibleAreaPx({ x: 100, y: 0, width: 10, height: 10 }, 100, 100)).toBe(0);
    expect(visibleAreaPx({ x: -20, y: 0, width: 10, height: 10 }, 100, 100)).toBe(0);
  });

  it("counts the whole Carina image as about 380 frames (384.8 to 2 figures)", () => {
    const n = frameCount(visibleAreaPx({ x: 0, y: 0, width: 45680, height: 28406 }, 45680, 28406), side);
    expect(n).toBeGreaterThan(384);
    expect(n).toBeLessThan(386);
    expect(frameReadout(n)).toEqual({ value: "380", singular: false });
  });

  it("rounds to two significant figures", () => {
    expect(frameReadout(7.24)).toEqual({ value: "7.2", singular: false });
    expect(frameReadout(1.96)).toEqual({ value: "2", singular: false });
    expect(frameReadout(10.4)).toEqual({ value: "10", singular: false });
    expect(frameReadout(386)).toEqual({ value: "390", singular: false });
    expect(frameReadout(1140)).toEqual({ value: `1${NB}100`, singular: false });
  });

  it("reads 'about 1' near one frame", () => {
    expect(frameReadout(1)).toEqual({ value: "1", singular: true });
    expect(frameReadout(1.04)).toEqual({ value: "1", singular: true });
    expect(frameReadout(0.99)).toEqual({ value: "1", singular: true });
    expect(frameReadout(0.7)).toEqual({ value: "1", singular: true }); // k = round(1.43) = 1
  });

  it("reads 1/k below one frame", () => {
    expect(frameReadout(0.25)).toEqual({ value: "1/4", singular: true });
    expect(frameReadout(0.5)).toEqual({ value: "1/2", singular: true });
    expect(frameReadout(1 / 1234)).toEqual({ value: `1/1${NB}234`, singular: true });
  });

  it("is zero when nothing is visible", () => {
    expect(frameReadout(0)).toEqual({ value: "0", singular: true });
  });

  it("applies only to Roman-list images scaled in arcsec/px", () => {
    const scale = (unit: "arcsec/px" | "m/px") => ({ value: { value: 0.11, unit }, source: "x", status: "verified" as const });
    const ids = ["carina"];
    expect(hasHubbleFrame({ id: "carina", pixelScale: scale("arcsec/px") }, ids)).toBe(true);
    expect(hasHubbleFrame({ id: "carina", pixelScale: scale("m/px") }, ids)).toBe(false);
    expect(hasHubbleFrame({ id: "carina" }, ids)).toBe(false);
    expect(hasHubbleFrame({ id: "other", pixelScale: scale("arcsec/px") }, ids)).toBe(false);
  });
});
