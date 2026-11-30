import { describe, expect, it } from "vitest";
import { capZoom, numberRuns, sheetScaleText, zoomScaleText } from "./ZoomCap";

describe("ZoomCap text", () => {
  it("reads the scale into the readout and the sheet line", () => {
    expect(zoomScaleText("Demo global map, 0.1° per pixel")).toBe("Demo global map, 0.1° per pixel: zoom is shallow");
    expect(sheetScaleText("Demo global map, 0.1° per pixel")).toBe("Demo global map, 0.1° per pixel · zoom is shallow");
  });
  it("shows the zoom with two decimals", () => {
    expect(capZoom(1)).toBe("1.00×");
  });
});

describe("numberRuns", () => {
  it("cuts the numbers out of the words, keeping every character", () => {
    const runs = numberRuns("Hubble map, 0.1° per pixel (about 115 km)");
    expect(runs.filter((r) => r.number).map((r) => r.text)).toEqual(["0.1°", "115"]);
    expect(runs.map((r) => r.text).join("")).toBe("Hubble map, 0.1° per pixel (about 115 km)");
  });

  it("has no number run in plain words", () => {
    expect(numberRuns("zoom is shallow")).toEqual([{ text: "zoom is shallow", number: false }]);
  });
});
