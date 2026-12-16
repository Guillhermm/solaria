import { describe, expect, it } from "vitest";
import { HUBBLE_ACS_SIDE_ARCSEC, frameCount, frameReadout, frameSidePx, GRID_OPACITY, HOVER_MIN_CELL_PX, cellAt, gridOpacity, hoverOn, gridPath, hasHubbleFrame, reachesEdge, snapPx, visibleAreaPx } from "./hubble-frame";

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

  it("tells when the view reaches the image's outer edge", () => {
    expect(reachesEdge({ x: 10, y: 10, width: 80, height: 80 }, 100, 100)).toBe(false);
    expect(reachesEdge({ x: 0, y: 10, width: 50, height: 50 }, 100, 100)).toBe(true);
    expect(reachesEdge({ x: 10, y: -5, width: 50, height: 50 }, 100, 100)).toBe(true);
    expect(reachesEdge({ x: 60, y: 10, width: 40, height: 50 }, 100, 100)).toBe(true);
    expect(reachesEdge({ x: 10, y: 60, width: 50, height: 45 }, 100, 100)).toBe(true);
    expect(reachesEdge({ x: -50, y: -50, width: 500, height: 500 }, 100, 80)).toBe(true);
    expect(reachesEdge({ x: 120, y: 0, width: 10, height: 10 }, 100, 100)).toBe(false);
  });

  it("counts the whole Carina rectangle as about 385 frames (384.8 to 3 figures)", () => {
    const n = frameCount(visibleAreaPx({ x: 0, y: 0, width: 45680, height: 28406 }, 45680, 28406), side);
    expect(n).toBeGreaterThan(384);
    expect(n).toBeLessThan(386);
    expect(frameReadout(n)).toEqual({ value: "385", singular: false });
  });

  it("rounds to three significant figures", () => {
    expect(frameReadout(7.244)).toEqual({ value: "7.24", singular: false });
    expect(frameReadout(1.996)).toEqual({ value: "2", singular: false });
    expect(frameReadout(10.44)).toEqual({ value: "10.4", singular: false });
    expect(frameReadout(153.4)).toEqual({ value: "153", singular: false });
    expect(frameReadout(155.3)).toEqual({ value: "155", singular: false });
    expect(frameReadout(880.65)).toEqual({ value: "881", singular: false });
    expect(frameReadout(2941.9)).toEqual({ value: `2${NB}940`, singular: false });
  });

  it("reads 'about 1' near one frame", () => {
    expect(frameReadout(1)).toEqual({ value: "1", singular: true });
    expect(frameReadout(1.004)).toEqual({ value: "1", singular: true });
    expect(frameReadout(1.04)).toEqual({ value: "1.04", singular: false });
    expect(frameReadout(0.99)).toEqual({ value: "1", singular: true });
    expect(frameReadout(0.7)).toEqual({ value: "1", singular: true }); // k = round(1.43) = 1
  });

  it("reads 1/k below one frame", () => {
    expect(frameReadout(0.25)).toEqual({ value: "1/4", singular: true });
    expect(frameReadout(0.5)).toEqual({ value: "1/2", singular: true });
    expect(frameReadout(1 / 1234)).toEqual({ value: `1/1${NB}234`, singular: true });
  });

  it("is zero when nothing is visible", () => {
    expect(frameReadout(0)).toEqual({ value: "0", singular: false });
  });

  it("applies only to Roman-list images scaled in arcsec/px", () => {
    const scale = (unit: "arcsec/px" | "m/px") => ({ value: { value: 0.11, unit }, source: "x", status: "verified" as const });
    const ids = ["carina"];
    expect(hasHubbleFrame({ id: "carina", pixelScale: scale("arcsec/px") }, ids)).toBe(true);
    expect(hasHubbleFrame({ id: "carina", pixelScale: scale("m/px") }, ids)).toBe(false);
    expect(hasHubbleFrame({ id: "carina" }, ids)).toBe(false);
    expect(hasHubbleFrame({ id: "other", pixelScale: scale("arcsec/px") }, ids)).toBe(false);
  });

  it("fades the grid by its cell's size on screen: none to 12 px, full from 24 px", () => {
    expect(GRID_OPACITY).toBe(0.3);
    expect(gridOpacity(8)).toBe(0);
    expect(gridOpacity(12)).toBe(0);
    expect(gridOpacity(18)).toBeCloseTo(0.15, 6);
    expect(gridOpacity(24)).toBeCloseTo(0.3, 6);
    expect(gridOpacity(400)).toBeCloseTo(0.3, 6);
  });

  it("snaps a line to whole device pixels: a pixel's middle at odd DPR, a pixel edge at even DPR", () => {
    expect(snapPx(10.2, 1)).toBe(10.5);
    expect(snapPx(10.9, 1)).toBe(10.5);
    expect(snapPx(10.2, 2)).toBe(10);
    expect(snapPx(10.3, 2)).toBe(10.5);
    expect(snapPx(10.2, 3) * 3).toBeCloseTo(30.5, 9);
    expect(snapPx(10.4, 3) * 3).toBeCloseTo(31.5, 9);
  });

  describe("gridPath", () => {
    const ident = (x: number, y: number) => ({ x, y });
    it("draws the interior lines at k * side from the image corner, clipped to the image", () => {
      // A 250 x 120 image, cells of 100: vertical lines at 100 and 200, a horizontal one at 100.
      const d = gridPath({ x: -50, y: -50, width: 400, height: 300 }, 250, 120, 100, ident);
      expect(d).toBe("M100.5 0V120M200.5 0V120M0 100.5H250");
    });

    it("covers only the lines crossing the view, from its edge to its edge", () => {
      const d = gridPath({ x: 150, y: 20, width: 100, height: 50 }, 1000, 1000, 100, (x, y) => ({ x: (x - 150) * 2, y: (y - 20) * 2 }));
      expect(d).toBe("M100.5 0V100");
    });

    it("draws nothing outside the image or with no interior line in view", () => {
      expect(gridPath({ x: 300, y: 0, width: 50, height: 50 }, 250, 120, 100, ident)).toBe("");
      expect(gridPath({ x: 110, y: 10, width: 50, height: 50 }, 250, 120, 100, ident)).toBe("");
    });

    it("never draws an edge line where the image ends on a cell boundary", () => {
      expect(gridPath({ x: 0, y: 0, width: 200, height: 100 }, 200, 100, 100, ident)).toBe("M100.5 0V100");
    });
  });

  describe("grid hover", () => {
    it("finds the cell under a screen point, the last row and column ending with the image", () => {
      // Image (0, 0) at screen (10, 20), 0.5 screen px per image px, cells of 100 image px.
      expect(cellAt(10 + 75, 20 + 25, { x: 10, y: 20 }, 0.5, 250, 120, 100)).toEqual({ x: 100, y: 0, width: 100, height: 100 });
      expect(cellAt(10 + 124, 20 + 59, { x: 10, y: 20 }, 0.5, 250, 120, 100)).toEqual({ x: 200, y: 100, width: 50, height: 20 });
    });

    it("has no cell off the image", () => {
      expect(cellAt(5, 30, { x: 10, y: 20 }, 0.5, 250, 120, 100)).toBeNull();
      expect(cellAt(10 + 125, 30, { x: 10, y: 20 }, 0.5, 250, 120, 100)).toBeNull();
    });

    it("shows for a hovering mouse or pen with no button, over the image, on cells of 24 px or more", () => {
      const ok = { canHover: true, pointerType: "mouse", buttons: 0, overCanvas: true, cellPx: 24 };
      expect(HOVER_MIN_CELL_PX).toBe(24);
      expect(hoverOn(ok)).toBe(true);
      expect(hoverOn({ ...ok, pointerType: "pen" })).toBe(true);
      expect(hoverOn({ ...ok, pointerType: "touch" })).toBe(false);
      expect(hoverOn({ ...ok, canHover: false })).toBe(false);
      expect(hoverOn({ ...ok, buttons: 1 })).toBe(false);
      expect(hoverOn({ ...ok, overCanvas: false })).toBe(false);
      expect(hoverOn({ ...ok, cellPx: 23.9 })).toBe(false);
    });
  });
});
