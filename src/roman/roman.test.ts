import { describe, expect, it } from "vitest";
import type { Content } from "@/content/types";
import { frameReadout, frameSidePx } from "@/viewer/hubble-frame";
import { carinaImage, carinaJourney, romanContent } from "./__fixtures__/roman";
import { ROMAN_IMAGE_IDS, ROMAN_TARGETS, frameGrid, romanHero, romanIsNew, romanRows } from "./roman";

const inReview = { status: "in-review", date: null, notes: "" } as const;

describe("ROMAN_TARGETS", () => {
  it("lists the six first images in order, each wired to a Journey and an image", () => {
    expect(ROMAN_TARGETS.map((t) => t.title)).toEqual([
      "Carina Nebula Complex",
      "Orion Nebula",
      "Milky Way Core",
      "Large Magellanic Cloud Core",
      "Fornax A",
      "Abell 3128",
    ]);
    expect(ROMAN_TARGETS[0]).toEqual({ title: "Carina Nebula Complex", journeySlug: "carina", imageId: "carina-roman-2026", dataFrames: 357.0 });
    expect(ROMAN_TARGETS.map((t) => [t.journeySlug, t.imageId])).toEqual([
      ["carina", "carina-roman-2026"],
      ["orion", "orion-roman-2026"],
      ["milky-way-core", "milky-way-core-roman-2026"],
      ["lmc", "lmc-roman-2026"],
      ["fornax-a", "fornax-a-roman-2026"],
      ["abell-3128", "abell-3128-roman-2026"],
    ]);
    expect(ROMAN_IMAGE_IDS).toHaveLength(6);
  });
});

describe("romanIsNew", () => {
  it("is New from the latest live Roman Journey's publishedOn through day 30, then not", () => {
    const content = romanContent({ journeys: [carinaJourney({ publishedOn: "2026-12-16" })] });
    expect(romanIsNew(content, "2026-12-16")).toBe(true);
    expect(romanIsNew(content, "2027-01-15")).toBe(true);
    expect(romanIsNew(content, "2027-01-16")).toBe(false);
    expect(romanIsNew(content, "2026-12-15")).toBe(false);
  });

  it("ignores a Journey that is not live, and one without a date", () => {
    expect(romanIsNew(romanContent({ journeys: [carinaJourney({ publishedOn: "2026-12-16", validation: inReview })] }), "2026-12-16")).toBe(false);
    expect(romanIsNew(romanContent({ journeys: [carinaJourney({ publishedOn: undefined })] }), "2026-12-16")).toBe(false);
  });
});

describe("romanRows", () => {
  it("makes Carina live when its approved Journey runs on its approved image", () => {
    const rows = romanRows(romanContent());
    expect(rows.map((r) => [r.no, r.live])).toEqual([["01", true], ["02", false], ["03", false], ["04", false], ["05", false], ["06", false]]);
    expect(rows[0]).toMatchObject({ href: "/carina/", image: { id: "carina-roman-2026" } });
    expect(rows[0].frame?.frames.value).toBe("357");
  });

  it("keeps planned rows to the title alone", () => {
    for (const row of romanRows(romanContent()).slice(1)) expect(Object.keys(row).sort()).toEqual(["live", "no", "title"]);
  });

  it("keeps Carina planned while its Journey or image waits for review, is mock or is missing", () => {
    const planned = (over: Partial<Content>) => romanRows(romanContent(over))[0];
    expect(planned({ journeys: [carinaJourney({ validation: inReview })] })).toEqual({ no: "01", title: "Carina Nebula Complex", live: false });
    expect(planned({ images: [carinaImage({ validation: inReview })] }).live).toBe(false);
    expect(planned({ journeys: [carinaJourney({ mock: true })] }).live).toBe(false);
    expect(planned({ journeys: [carinaJourney({ imageId: "demo" })] }).live).toBe(false);
    expect(planned({ journeys: [] }).live).toBe(false);
    expect(planned({ images: [] }).live).toBe(false);
  });
});

describe("frameGrid", () => {
  it("cuts the image into Hubble ACS cells from its own pixel scale", () => {
    const g = frameGrid(carinaImage())!;
    expect(g.sidePx).toBeCloseTo(1836.36, 1);
    expect(g.sidePx).toBe(frameSidePx(0.11));
    expect(g.cell.u).toBeCloseTo(1836.36 / 45680, 6);
    expect(g.cell.v).toBeCloseTo(1836.36 / 28406, 6);
    expect([g.columns, g.rows]).toEqual([25, 16]);
    // Sky with data only: 357.0 frames, not the full rectangle's 384.8.
    expect(g.frames).toEqual({ value: "357", singular: false });
  });

  it("counts every Roman image's sky with data, three figures", () => {
    const shown = ROMAN_TARGETS.map((t) => frameReadout(t.dataFrames!).value);
    expect(shown).toEqual(["357", "881", "2\u202f940", "402", "153", "155"]);
  });

  it("draws no grid without an angular scale or outside the Roman list", () => {
    expect(frameGrid(carinaImage({ pixelScale: undefined }))).toBeUndefined();
    expect(frameGrid(carinaImage({ pixelScale: { value: { value: 0.25, unit: "m/px" }, source: "x", status: "supported" } }))).toBeUndefined();
    expect(frameGrid(carinaImage({ id: "andromeda" }))).toBeUndefined();
  });
});

describe("romanHero", () => {
  it("shows the Carina image with its source, whatever the Journey's state", () => {
    const hero = romanHero(romanContent({ journeys: [] }))!;
    expect(hero.title).toBe("Carina Nebula Complex");
    expect(hero.source.credit).toBe("NASA, STScI, Caltech/IPAC");
    expect(hero.grid.columns).toBe(25);
  });

  it("has nothing to show without the image, its source, or with a mock image", () => {
    expect(romanHero(romanContent({ images: [] }))).toBeUndefined();
    expect(romanHero(romanContent({ sources: [] }))).toBeUndefined();
    expect(romanHero(romanContent({ images: [carinaImage({ mock: true })] }))).toBeUndefined();
  });
});
