import { describe, expect, it } from "vitest";
import * as fx from "./__fixtures__/content";
import { validateBandSet, validateContent, validateImage, validateJourney, validateLabels, validatePair, validateSource } from "./validate";

const clone = <T>(v: T): T => structuredClone(v);

const errorsOf = (r: { ok: boolean; errors?: string[] }) => (r.ok ? [] : r.errors!);

describe("valid fixtures", () => {
  it("pass", () => {
    expect(validateSource(fx.source(), "data/sources/demo.json").ok).toBe(true);
    expect(validateImage(fx.image(), "data/images/demo.json").ok).toBe(true);
    expect(validateJourney(fx.journey(), "data/journeys/demo-tour.json").ok).toBe(true);
    expect(validateContent(fx.files()).ok).toBe(true);
  });

  it("accept optional fields and every color mapping kind", () => {
    const img = fx.image() as unknown as Record<string, unknown>;
    img.caveats = ["Not natural color."];
    img.fieldOfView = { value: "140 x 33 arcmin", source: "https://example.org/x", status: "verified" };
    img.colorMapping = { value: { kind: "grayscale" }, source: "https://example.org/x", status: "verified" };
    expect(validateImage(img, "data/images/demo.json").ok).toBe(true);
    img.colorMapping = { value: { kind: "standard-colortable", name: "viridis" }, source: "https://example.org/x", status: "verified" };
    expect(validateImage(img, "data/images/demo.json").ok).toBe(true);
  });
});

describe("footprint", () => {
  const withFootprint = (footprint: unknown) => {
    const f = fx.files();
    (f[1].raw as Record<string, unknown>).footprint = footprint;
    return errorsOf(validateContent(f));
  };
  it("accepts polygons inside the image", () => {
    expect(withFootprint([[{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 300 }, { x: 0, y: 300 }]])).toEqual([]);
  });
  it("rejects a vertex outside the image, with its path", () => {
    expect(withFootprint([[{ x: 0, y: 0 }, { x: 1001, y: 0 }, { x: 0, y: 300 }]])).toEqual([
      "data/images/demo.json: footprint[0][1]: (1001, 0) lies outside the image (1000 x 300)",
    ]);
  });
  it("rejects a polygon of fewer than 3 points and an empty list", () => {
    expect(withFootprint([[{ x: 0, y: 0 }, { x: 1, y: 0 }]])[0]).toContain("footprint[0]: expected a polygon of at least 3 points");
    expect(withFootprint([])[0]).toContain("footprint: expected a non-empty array");
  });
});

describe("bands", () => {
  it("accept a filter id with no wavelength or kind", () => {
    const img = clone(fx.image()) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    img.bands.value = [{ id: "F475W" }];
    const r = validateImage(img, "data/images/demo.json");
    expect(r.ok && r.value.bands.value).toEqual([{ id: "F475W" }]);
  });
});

describe("source rules", () => {
  const run = (edit: (s: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const s = clone(fx.source()) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    edit(s);
    return errorsOf(validateSource(s, "data/sources/demo.json"));
  };

  it("names the path of a missing field", () => {
    expect(run((s) => delete s.credit)).toEqual(["data/sources/demo.json: credit: missing"]);
  });
  it("rejects an unknown key", () => {
    expect(run((s) => (s.crdit = "x"))).toEqual(["data/sources/demo.json: crdit: unknown key"]);
  });
  it("rejects a bad date", () => {
    expect(run((s) => (s.releasedAt = "2025-02-30"))).toEqual([
      'data/sources/demo.json: releasedAt: expected a date as YYYY-MM-DD, got "2025-02-30"',
    ]);
  });
  it("rejects a non-https URL", () => {
    expect(run((s) => (s.fileUrl = "http://example.org/x.tif"))[0]).toContain("fileUrl: expected an https URL");
    expect(run((s) => (s.pageUrl = "javascript:alert(1)"))[0]).toContain("pageUrl: expected an https URL");
  });
  it("rejects a bad hash", () => {
    expect(run((s) => (s.file.sha256 = "ABC"))[0]).toContain("file.sha256: expected 64 lowercase hex characters");
  });
  it("rejects a negative size", () => {
    expect(run((s) => (s.file.width = -3))).toEqual([
      "data/sources/demo.json: file.width: expected a positive integer, got -3",
    ]);
  });
  it("requires a date on an approved validation", () => {
    expect(run((s) => (s.validation.date = null))[0]).toContain("validation.date");
  });
  it("accepts a null date on a draft", () => {
    expect(run((s) => (s.validation = { status: "draft", date: null, notes: "" }))).toEqual([]);
  });
  it("rejects a non-object", () => {
    expect(errorsOf(validateSource(5, "x.json"))).toEqual(["x.json: expected an object, got 5"]);
  });
});

describe("image rules", () => {
  const run = (edit: (s: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const s = clone(fx.image()) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    edit(s);
    return errorsOf(validateImage(s, "data/images/demo.json"));
  };

  it("keeps a maxPixelRatio of 1 or more and rejects anything else", () => {
    const s = { ...clone(fx.image()), maxPixelRatio: 2 };
    const r = validateImage(s, "data/images/demo.json");
    expect(r.ok && r.value.maxPixelRatio).toBe(2);
    const plain = validateImage(clone(fx.image()), "data/images/demo.json");
    expect(plain.ok && "maxPixelRatio" in plain.value).toBe(false);
    for (const bad of [0.5, 0, -2, "2", null, Infinity]) {
      expect(run((x) => (x.maxPixelRatio = bad))).toEqual([`data/images/demo.json: maxPixelRatio: expected a number of 1 or more, got ${JSON.stringify(bad) ?? String(bad)}`]);
    }
  });
  it("rejects an empty color mapping", () => {
    expect(run((s) => (s.colorMapping.value = { kind: "per-band", entries: [] }))[0]).toContain(
      "colorMapping.value.entries: expected a non-empty array",
    );
  });
  it("rejects a color mapping with no kind", () => {
    expect(run((s) => (s.colorMapping.value = {}))).toEqual(["data/images/demo.json: colorMapping.value.kind: missing"]);
  });
  it("accepts an observation range in days or in months", () => {
    const at = (start: string, end: string) => ({ value: { start, end }, source: "https://example.org/x", status: "verified" });
    expect(run((s) => (s.observedAt = at("2010-07-01", "2022-12-31")))).toEqual([]);
    expect(run((s) => (s.observedAt = at("2010-07", "2022-12")))).toEqual([]);
  });
  it("rejects an observation range with mixed precision, a bad month or start after end", () => {
    const at = (start: string, end: string) => ({ value: { start, end }, source: "https://example.org/x", status: "verified" });
    expect(run((s) => (s.observedAt = at("2010-07", "2022-12-31")))[0]).toContain("observedAt.value.end: expected a month as YYYY-MM");
    expect(run((s) => (s.observedAt = at("2010-13", "2022-12")))[0]).toContain("observedAt.value.start: expected a month as YYYY-MM");
    expect(run((s) => (s.observedAt = at("2022-12", "2010-07")))).toEqual([
      "data/images/demo.json: observedAt.value: start 2022-12 is after end 2010-07",
    ]);
  });
  it("rejects a claim without a source", () => {
    expect(run((s) => delete s.observatory.source)).toEqual(["data/images/demo.json: observatory.source: missing"]);
  });
  it("rejects a claim source that is neither a URL nor a repo path", () => {
    expect(run((s) => (s.observatory.source = "trust me"))[0]).toContain("observatory.source");
  });
  it("rejects an unknown claim status", () => {
    expect(run((s) => (s.observatory.status = "sure"))[0]).toContain("observatory.status: expected one of");
  });
  it("rejects an unknown product type", () => {
    expect(run((s) => (s.productType.value = "poster"))[0]).toContain("productType.value");
  });
  it("rejects overlap other than 0", () => {
    expect(run((s) => (s.tiles.overlap = 1))[0]).toContain("tiles.overlap");
  });
  it("rejects a key typo inside tiles", () => {
    expect(run((s) => (s.tiles.maxLevl = 1))).toContain("data/images/demo.json: tiles.maxLevl: unknown key");
  });
  it("rejects a non-positive wavelength", () => {
    expect(run((s) => (s.bands.value[0].wavelength.value = 0))[0]).toContain("wavelength.value");
  });
});

describe("journey rules", () => {
  const run = (edit: (s: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const s = clone(fx.journey()) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    edit(s);
    return errorsOf(validateJourney(s, "data/journeys/demo-tour.json"));
  };

  it("accepts a real publishedOn date and keeps it", () => {
    expect(run((s) => (s.publishedOn = "2026-12-31"))).toEqual([]);
    expect(run((s) => (s.publishedOn = "2028-02-29"))).toEqual([]);
    const r = validateJourney({ ...fx.journey(), publishedOn: "2026-12-31" }, "data/journeys/demo-tour.json");
    expect(r.ok && r.value.publishedOn).toBe("2026-12-31");
    const plain = validateJourney(fx.journey(), "data/journeys/demo-tour.json");
    expect(plain.ok && "publishedOn" in plain.value).toBe(false);
  });
  it("rejects a publishedOn that is not a real YYYY-MM-DD date", () => {
    for (const bad of ["2026-12", "2026-02-30", "2026-13-01", "31/12/2026", "2026-12-31T00:00:00Z", "", 20261231, null]) {
      expect(run((s) => (s.publishedOn = bad))[0]).toContain("publishedOn: expected a date as YYYY-MM-DD");
    }
  });
  it("rejects a stop without sources", () => {
    expect(run((s) => (s.stops[1].sources = []))[0]).toContain("stops[1].sources: expected a non-empty array");
  });
  it("rejects a malformed marker", () => {
    expect(run((s) => (s.stops[0].marker = { x: 1, y: 2 }))).toEqual(["data/journeys/demo-tour.json: stops[0].marker.r: missing"]);
  });
  it("keeps a stop's related link and checks its fields", () => {
    const related = { label: "Fire history in Prime Radiant", url: "https://primeradiant.zenus.systems", note: "A separate app." };
    const s = clone(fx.journey());
    (s.stops[1] as unknown as Record<string, unknown>).related = related;
    const r = validateJourney(s, "data/journeys/demo-tour.json");
    expect(r.ok && r.value.stops[1].related).toEqual(related);
    expect(r.ok && "related" in r.value.stops[0]).toBe(false);
    expect(run((j) => (j.stops[1].related = { ...related, url: "http://primeradiant.zenus.systems" }))[0]).toContain("stops[1].related.url");
    expect(run((j) => (j.stops[1].related = { ...related, label: "" }))[0]).toContain("stops[1].related.label: expected a non-empty string");
    expect(run((j) => (j.stops[1].related = { ...related, note: "" }))[0]).toContain("stops[1].related.note: expected a non-empty string");
    expect(run((j) => (j.stops[1].related = { label: related.label, url: related.url }))).toEqual(["data/journeys/demo-tour.json: stops[1].related.note: missing"]);
    expect(run((j) => (j.stops[1].related = { ...related, icon: "x" }))[0]).toContain("stops[1].related.icon: unknown key");
  });
  it("keeps a stop's compare and checks its split is an integer from 0 to 100", () => {
    const s = clone(fx.journey());
    (s.stops[1] as unknown as Record<string, unknown>).compare = { pairId: "demo-pair", split: 0 };
    (s.stops[2] as unknown as Record<string, unknown>).compare = { pairId: "demo-pair", split: 100 };
    const r = validateJourney(s, "data/journeys/demo-tour.json");
    expect(r.ok && r.value.stops.map((x) => x.compare ?? null)).toEqual([null, { pairId: "demo-pair", split: 0 }, { pairId: "demo-pair", split: 100 }, null, null]);
    for (const split of [-1, 101, 37.5, "50", null]) {
      expect(run((j) => (j.stops[1].compare = { pairId: "demo-pair", split }))).toEqual([
        `data/journeys/demo-tour.json: stops[1].compare.split: expected an integer from 0 to 100, got ${JSON.stringify(split)}`,
      ]);
    }
    expect(run((j) => (j.stops[1].compare = { pairId: "demo-pair" }))).toEqual(["data/journeys/demo-tour.json: stops[1].compare.split: missing"]);
    expect(run((j) => (j.stops[1].compare = { pairId: "", split: 50 }))).toEqual(['data/journeys/demo-tour.json: stops[1].compare.pairId: expected a non-empty string, got ""']);
    expect(run((j) => (j.stops[1].compare = { pairId: "demo-pair", split: 50, layout: "side" }))[0]).toContain("stops[1].compare.layout: unknown key");
  });
});

describe("cross-file rules", () => {
  const run = (edit: (f: ReturnType<typeof fx.files>) => void) => {
    const f = clone(fx.files());
    edit(f);
    return errorsOf(validateContent(f));
  };

  it("rejects a viewport outside the image", () => {
    const e = run((f) => ((f[2].raw as ReturnType<typeof fx.journey>).stops[0].viewport.x = 1001));
    expect(e).toEqual(["data/journeys/demo-tour.json: stops[0].viewport: (1001, 150) lies outside the image (1000 x 300)"]);
  });
  it("rejects a marker outside the image", () => {
    const e = run((f) => ((f[2].raw as ReturnType<typeof fx.journey>).stops[2].marker = { x: 5, y: 301, r: 4 }));
    expect(e[0]).toContain("stops[2].marker");
  });
  it("rejects a dangling sourceId", () => {
    const e = run((f) => ((f[1].raw as ReturnType<typeof fx.image>).sourceId = "nope"));
    expect(e).toEqual(['data/images/demo.json: sourceId: no source "nope" in data/sources/']);
  });
  it("rejects a dangling imageId", () => {
    const e = run((f) => ((f[2].raw as ReturnType<typeof fx.journey>).imageId = "nope"));
    expect(e).toEqual(['data/journeys/demo-tour.json: imageId: no image "nope" in data/images/']);
  });
  it("rejects a Journey slug that is also an image id", () => {
    const e = run((f) => {
      (f[2].raw as ReturnType<typeof fx.journey>).slug = "demo";
      f[2].path = "data/journeys/demo.json";
    });
    expect(e).toEqual(['data/journeys/demo.json: slug: "demo" is also an image id; the two share one URL space']);
  });
  it("rejects a size that differs from the source", () => {
    const e = run((f) => ((f[1].raw as ReturnType<typeof fx.image>).tiles.width = 999));
    expect(e).toEqual(["data/images/demo.json: tiles.width: expected 1000 (the source file), got 999"]);
  });
  it("measures tiles against the crop when the image has one", () => {
    const withCrop = (crop: unknown, width = 800) =>
      run((f) => {
        const img = f[1].raw as ReturnType<typeof fx.image>;
        (img as unknown as Record<string, unknown>).crop = crop;
        img.tiles.width = width;
      });
    expect(withCrop({ x: 100, y: 0, width: 800, height: 300 })).toEqual([]);
    expect(withCrop({ x: 100, y: 0, width: 800, height: 300 }, 1000)).toEqual(["data/images/demo.json: tiles.width: expected 800 (the crop), got 1000"]);
    expect(withCrop({ x: 700, y: 0, width: 800, height: 300 })).toEqual([
      "data/images/demo.json: crop: (700, 0) + 800 x 300 lies outside the source file (1000 x 300)",
    ]);
    expect(withCrop({ x: -1, y: 0, width: 400, height: 300 })[0]).toContain("crop.x");
    expect(withCrop({ x: 0, y: 0, width: 400 })[0]).toContain("crop.height: missing");
  });
  it("bounds rollX by the crop width, or the file width without a crop", () => {
    const withRoll = (rollX: unknown, crop?: unknown, width = 1000) =>
      run((f) => {
        const img = f[1].raw as unknown as Record<string, unknown>;
        img.rollX = rollX;
        if (crop) img.crop = crop;
        (img as unknown as ReturnType<typeof fx.image>).tiles.width = width;
      });
    expect(withRoll(0)).toEqual([]);
    expect(withRoll(999)).toEqual([]);
    expect(withRoll(1000)).toEqual(["data/images/demo.json: rollX: 1000 is not below the width of the source file (1000)"]);
    expect(withRoll(799, { x: 100, y: 0, width: 800, height: 300 }, 800)).toEqual([]);
    expect(withRoll(800, { x: 100, y: 0, width: 800, height: 300 }, 800)).toEqual(["data/images/demo.json: rollX: 800 is not below the width of the crop (800)"]);
  });
  it("accepts only an integer of zero or more as rollX", () => {
    const roll = (rollX: unknown) => errorsOf(validateImage({ ...fx.image(), rollX }, "data/images/demo.json"));
    expect(roll(12)).toEqual([]);
    expect(roll(-1)[0]).toContain("rollX: expected a non-negative integer");
    expect(roll(1.5)[0]).toContain("rollX: expected a non-negative integer");
    expect(roll("3")[0]).toContain("rollX: expected a non-negative integer");
  });
  it("rejects an id that differs from the file name", () => {
    const e = run((f) => (f[0].path = "data/sources/other.json"));
    expect(e.some((m) => m.includes('id: expected the file name "other"'))).toBe(true);
  });
  it("rejects mock true outside data/mock/", () => {
    const e = run((f) => ((f[0].raw as ReturnType<typeof fx.source>).mock = true));
    expect(e).toEqual(["data/sources/demo.json: mock: expected false for a file outside data/mock/, got true"]);
  });
  it("rejects mock false under data/mock/", () => {
    const e = run((f) => (f[0].path = "data/mock/sources/demo.json"));
    expect(e).toEqual(["data/mock/sources/demo.json: mock: expected true for a file under data/mock/, got false"]);
  });
  it("rejects a file in an unknown place", () => {
    expect(run((f) => f.push({ path: "data/other/x.json", raw: {} }))[0]).toContain("not a content file");
  });
  it("collects errors from every file", () => {
    const e = run((f) => {
      delete (f[0].raw as Partial<ReturnType<typeof fx.source>>).credit;
      delete (f[1].raw as Partial<ReturnType<typeof fx.image>>).title;
    });
    expect(e.slice(0, 2)).toEqual([
      "data/sources/demo.json: credit: missing",
      "data/images/demo.json: title: missing",
    ]);
  });
});

describe("pairs and band sets", () => {
  const run = (kind: "pair" | "set", edit: (g: Record<string, any>) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const g = clone(kind === "pair" ? fx.pair() : fx.bandSet()) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    edit(g);
    return errorsOf(kind === "pair" ? validatePair(g, "data/pairs/demo-pair.json") : validateBandSet(g, "data/band-sets/demo-bands.json"));
  };

  it("accept the fixtures", () => {
    expect(run("pair", () => {})).toEqual([]);
    expect(run("set", () => {})).toEqual([]);
  });
  it("keep a measured residual and its notes on a shared grid", () => {
    const r = validateBandSet({ ...fx.bandSet(), registration: { method: "shared grid, checked by limb fit", transform: "none", residualPx: 2.05, notes: "15 sunspots." } }, "data/band-sets/demo-bands.json");
    expect(r.ok && r.value.registration).toEqual({ method: "shared grid, checked by limb fit", transform: "none", residualPx: 2.05, notes: "15 sunspots." });
    expect(run("set", (g) => (g.registration.residualPx = -0.5))[0]).toContain("registration.residualPx: expected a number of zero or more");
    expect(run("set", (g) => (g.registration.notes = ""))[0]).toContain("registration.notes: expected a non-empty string");
  });
  it("accept an empty note while the record is a draft (the gate refuses to publish it)", () => {
    expect(run("set", (g) => (g.whatDiffers = ""))).toEqual([]);
  });
  it("accept a zero residual", () => {
    expect(run("pair", (g) => (g.registration.residualPx = 0))).toEqual([]);
  });
  it("reject a negative residual", () => {
    expect(run("pair", (g) => (g.registration.residualPx = -1))[0]).toContain("registration.residualPx: expected a number of zero or more");
  });
  it("reject a missing differs flag and an unknown transform", () => {
    expect(run("pair", (g) => delete g.differs.geometry)).toEqual(["data/pairs/demo-pair.json: differs.geometry: missing"]);
    expect(run("pair", (g) => (g.registration.transform = "warp"))[0]).toContain("registration.transform: expected one of none, similarity");
    expect(run("pair", (g) => (g.registration.transform = "affine"))[0]).toContain("registration.transform: expected one of none, similarity");
  });
  it("need at least 6 control points", () => {
    const e = run("pair", (g) => {
      g.registration = fx.similarityRegistration(fx.controlPoints().slice(0, 5));
    });
    expect(e).toEqual(['data/pairs/demo-pair.json: registration.controlPoints: expected at least 6 control points, got "5 points"']);
  });
  it("reject a stored transform or residual that the points do not give", () => {
    expect(run("pair", (g) => (g.registration.similarity.rotationDeg += 1e-6))[0]).toMatch(
      /registration\.similarity\.rotationDeg: .* does not match the refit .*; run scripts\/register-pair\.ts/,
    );
    expect(run("pair", (g) => (g.registration.residualPx = 0.01))[0]).toContain("registration.residualPx: 0.01 does not match the refit");
    expect(run("pair", (g) => (g.registration.maxResidualPx = 0.01))[0]).toContain("registration.maxResidualPx: 0.01 does not match the refit");
  });
  it("accept a refit that differs only by rounding", () => {
    expect(run("pair", (g) => (g.registration.similarity.tx *= 1 + 1e-12))).toEqual([]);
  });
  it("need a reference among the pair's images and a headline", () => {
    expect(run("pair", (g) => (g.reference = "other"))).toEqual([
      'data/pairs/demo-pair.json: reference: expected one of imageIds (demo, demo-b), got "other"',
    ]);
    expect(run("pair", (g) => delete g.headline)).toEqual(["data/pairs/demo-pair.json: headline: missing"]);
  });
  it("accept pair caveats and an alignment line, and refuse empty ones", () => {
    expect(run("pair", (g) => {
      g.caveats = ["Aligned to about 0.1 arcsecond."];
      g.alignment = "Alignment: about 0.1 arcsecond.";
    })).toEqual([]);
    expect(run("pair", (g) => (g.alignment = ""))[0]).toContain("alignment: expected a non-empty string");
    expect(run("pair", (g) => (g.caveats = [""]))[0]).toContain("caveats[0]: expected a non-empty string");
  });
  it("need a full and a short label for each image", () => {
    expect(run("pair", (g) => g.labels.pop())[0]).toContain("labels: expected two labels, in imageIds order");
    expect(run("pair", (g) => (g.labels[1].short = "")))
      .toEqual(['data/pairs/demo-pair.json: labels[1].short: expected a non-empty string, got ""']);
  });
  it("reject a missing note", () => {
    expect(run("pair", (g) => delete g.whatDiffers)).toEqual(["data/pairs/demo-pair.json: whatDiffers: missing"]);
    expect(run("set", (g) => delete g.whatDiffers)).toEqual(["data/band-sets/demo-bands.json: whatDiffers: missing"]);
  });
  it("need exactly two distinct images in a pair", () => {
    expect(run("pair", (g) => (g.imageIds = ["demo"]))[0]).toContain("imageIds: expected exactly two image ids");
    expect(run("pair", (g) => (g.imageIds = ["demo", "demo"]))[0]).toContain("imageIds: expected distinct image ids");
  });
  it("need at least two distinct images in a band set", () => {
    expect(run("set", (g) => (g.imageIds = ["demo"]))[0]).toContain("imageIds: expected at least two image ids");
    expect(run("set", (g) => (g.imageIds = ["demo", "demo"]))[0]).toContain("expected distinct image ids");
  });
  describe("band set date axis", () => {
    const dated = (g: Record<string, any>) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      g.axis = "date";
      g.frames = g.imageIds.map((_: string, i: number) => ({ label: `Frame ${i + 1}` }));
    };
    const date = (edit: (g: Record<string, any>) => void = () => {}) => run("set", (g) => { dated(g); edit(g); }); // eslint-disable-line @typescript-eslint/no-explicit-any
    it("accepts a date axis with its frames, and a band axis without", () => {
      expect(date()).toEqual([]);
      expect(date((g) => (g.frames[1].caveat = "Cloud edge."))).toEqual([]);
      expect(run("set", (g) => (g.axis = "band"))).toEqual([]);
      const r = validateBandSet((() => { const g = clone(fx.bandSet()) as unknown as Record<string, any>; dated(g); return g; })(), "data/band-sets/demo-bands.json"); // eslint-disable-line @typescript-eslint/no-explicit-any
      expect(r.ok && [r.value.axis, r.value.frames?.length]).toEqual(["date", 3]);
    });
    it("leaves axis and frames out of a plain band set", () => {
      const r = validateBandSet(fx.bandSet(), "data/band-sets/demo-bands.json");
      expect(r.ok && Object.keys(r.value)).not.toContain("axis");
      expect(r.ok && Object.keys(r.value)).not.toContain("frames");
    });
    it("rejects an unknown axis", () => {
      expect(date((g) => (g.axis = "time"))[0]).toContain("axis: expected one of band, date");
    });
    it("needs one frame per image", () => {
      expect(date((g) => g.frames.pop())).toEqual(["data/band-sets/demo-bands.json: frames: expected one frame per image (3), got \"2 frames\""]);
      expect(date((g) => (g.frames = []))[0]).toContain("frames: expected a non-empty array");
    });
    it("needs frames on a date axis", () => {
      expect(date((g) => delete g.frames)).toEqual(["data/band-sets/demo-bands.json: frames: missing (a date axis names each frame)"]);
    });
    it("accepts a trend and a scale note, and keeps them", () => {
      const g = clone(fx.bandSet()) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
      dated(g);
      g.trend = "Read the decade as a whole.";
      g.scaleNote = "0.1° per pixel";
      const r = validateBandSet(g, "data/band-sets/demo-bands.json");
      expect(r.ok && [r.value.trend, r.value.scaleNote]).toEqual(["Read the decade as a whole.", "0.1° per pixel"]);
    });
    it("rejects a trend on a band axis, and an empty trend or scale note", () => {
      expect(run("set", (g) => (g.trend = "A trend."))[0]).toContain("trend: expected absent on a band axis");
      expect(date((g) => (g.trend = ""))[0]).toContain("trend: expected a non-empty string");
      expect(date((g) => (g.scaleNote = ""))[0]).toContain("scaleNote: expected a non-empty string");
      expect(date((g) => (g.scaleNote = 5))[0]).toContain("scaleNote");
    });
    it("allows a scale note on a band axis", () => {
      expect(run("set", (g) => (g.scaleNote = "1 km per pixel"))).toEqual([]);
    });
    it("needs a label on every frame", () => {
      expect(date((g) => delete g.frames[0].label)).toEqual(["data/band-sets/demo-bands.json: frames[0].label: missing"]);
      expect(date((g) => (g.frames[0].extra = 1))[0]).toContain("frames[0].extra: unknown key");
    });
    it("rejects frames on a band axis", () => {
      expect(run("set", (g) => (g.frames = [{ label: "a" }, { label: "b" }, { label: "c" }]))[0]).toContain("frames: expected absent on a band axis");
      expect(date((g) => (g.axis = "band"))[0]).toContain("frames: expected absent on a band axis");
    });
    it("needs differs.date to be true", () => {
      expect(date((g) => (g.differs.date = false))[0]).toContain("differs.date: expected true on a date axis, got false");
      expect(run("set", (g) => (g.differs.date = false))).toEqual([]);
    });
    it("needs registration none", () => {
      expect(date((g) => (g.registration = fx.similarityRegistration()))[0]).toContain("registration.transform: expected none on a date axis");
    });
  });
  it("reject an unknown key", () => {
    expect(run("set", (g) => (g.bands = []))).toEqual(["data/band-sets/demo-bands.json: bands: unknown key"]);
  });

  describe("in validateContent", () => {
    const withGroups = () => {
      const second = { ...fx.image(), id: "demo-b" };
      return [
        ...fx.files(),
        { path: "data/images/demo-b.json", raw: second },
        { path: "data/pairs/demo-pair.json", raw: fx.pair() },
      ];
    };
    // demo, demo-b and demo-c at 475 nm, 6000 Å and 1 µm: rail order is wavelength order.
    const withSet = () => {
      const f = withGroups();
      const at = (id: string, value: number, unit: "Å" | "nm" | "µm") => {
        const img = { ...fx.image(), id };
        img.bands = { ...img.bands, value: [{ id: `band ${id}`, wavelength: { value, unit } }] };
        return img;
      };
      (f[3].raw as ReturnType<typeof fx.image>).bands.value = [{ id: "band demo-b", wavelength: { value: 6000, unit: "Å" } }];
      return [...f, { path: "data/images/demo-c.json", raw: at("demo-c", 1, "µm") }, { path: "data/band-sets/demo-bands.json", raw: fx.bandSet() }];
    };
    const imageIn = (f: ReturnType<typeof withSet>, id: string) => f.find((x) => x.path === `data/images/${id}.json`)!.raw as ReturnType<typeof fx.image>;
    it("collect pairs and band sets", () => {
      const r = validateContent(withSet());
      expect(errorsOf(r)).toEqual([]);
      expect(r.ok && [r.value.pairs.length, r.value.bandSets.length]).toEqual([1, 1]);
    });
    it("order a band set's rail by wavelength, across units", () => {
      const f = withSet();
      imageIn(f, "demo-c").bands.value = [{ id: "band demo-c", wavelength: { value: 500, unit: "Å" } }];
      expect(errorsOf(validateContent(f))).toEqual([
        "data/band-sets/demo-bands.json: imageIds[2]: 500 Å does not come after 6000 Å; the rail is ordered by wavelength",
      ]);
    });
    it("skip the order check while a band has no stated wavelength", () => {
      const f = withSet();
      imageIn(f, "demo-c").bands.value = [{ id: "band demo-c" }];
      expect(errorsOf(validateContent(f))).toEqual([]);
    });
    it("need one band per image of a band set", () => {
      const f = withSet();
      imageIn(f, "demo-c").bands.value = [{ id: "a" }, { id: "b" }];
      expect(errorsOf(validateContent(f))).toEqual([
        'data/band-sets/demo-bands.json: imageIds[2]: image "demo-c" has 2 bands, expected one per rail stop',
      ]);
    });
    it("need one pixel grid when a band set has no transform", () => {
      const f = withSet();
      const c = imageIn(f, "demo-c");
      c.sourceId = "demo-c";
      c.tiles = { ...c.tiles, width: 500, height: 150 };
      const src = { ...fx.source(), id: "demo-c", file: { ...fx.source().file, width: 500, height: 150 } };
      f.push({ path: "data/sources/demo-c.json", raw: src });
      expect(errorsOf(validateContent(f))).toEqual([
        'data/band-sets/demo-bands.json: imageIds[2]: image "demo-c" is 500 x 150, expected 1000 x 300 like "demo" (registration "none" means one pixel grid)',
      ]);
    });
    describe("a date-axis band set", () => {
      const dateSet = () => {
        const f = withSet();
        const set = f.find((x) => x.path === "data/band-sets/demo-bands.json")!.raw as unknown as Record<string, unknown>;
        set.axis = "date";
        set.frames = [{ label: "a" }, { label: "b" }, { label: "c" }];
        // Wavelengths out of order and two bands each: the band-axis checks must not apply.
        imageIn(f, "demo-c").bands.value = [{ id: "x" }, { id: "y" }];
        const days = { demo: "2020-01-01", "demo-b": "2020-03-01", "demo-c": "2020-06-01" };
        for (const [id, d] of Object.entries(days)) imageIn(f, id).observedAt = { value: { start: d, end: d }, source: "docs/science/sources.md#1", status: "supported" };
        return f;
      };
      it("accepts images in observation order, without the band rail checks", () => {
        expect(errorsOf(validateContent(dateSet()))).toEqual([]);
      });
      it("accepts months mixed with days when they still order", () => {
        const f = dateSet();
        imageIn(f, "demo-b").observedAt = { value: { start: "2020-02", end: "2020-02" }, source: "docs/science/sources.md#1", status: "supported" };
        expect(errorsOf(validateContent(f))).toEqual([]);
      });
      it("rejects an image that is not later than the previous one", () => {
        const f = dateSet();
        imageIn(f, "demo-c").observedAt!.value = { start: "2020-03-01", end: "2020-03-01" };
        expect(errorsOf(validateContent(f))).toEqual([
          "data/band-sets/demo-bands.json: imageIds[2]: 2020-03-01 does not come after 2020-03-01; a date axis is ordered by observation",
        ]);
        imageIn(f, "demo-c").observedAt!.value = { start: "2020-02-01", end: "2020-02-01" };
        expect(errorsOf(validateContent(f))[0]).toContain("imageIds[2]: 2020-02-01 does not come after 2020-03-01");
      });
      it("rejects an image with no observedAt", () => {
        const f = dateSet();
        delete imageIn(f, "demo-b").observedAt;
        expect(errorsOf(validateContent(f))[0]).toContain('imageIds[1]: image "demo-b" has no observedAt');
      });
      it("rejects images of different sizes", () => {
        const f = dateSet();
        const c = imageIn(f, "demo-c");
        c.sourceId = "demo-c";
        c.tiles = { ...c.tiles, width: 500, height: 150 };
        f.push({ path: "data/sources/demo-c.json", raw: { ...fx.source(), id: "demo-c", file: { ...fx.source().file, width: 500, height: 150 } } });
        expect(errorsOf(validateContent(f))).toEqual([
          'data/band-sets/demo-bands.json: imageIds[2]: image "demo-c" is 500 x 150, expected 1000 x 300 like "demo" (a date axis is one pixel grid)',
        ]);
      });
    });
    describe("a Journey stop that compares", () => {
      const tour = (f: ReturnType<typeof withGroups>) => f.find((x) => x.path === "data/journeys/demo-tour.json")!.raw as ReturnType<typeof fx.journey>;
      const comparing = (pairId: string) => {
        const f = withGroups();
        tour(f).stops[2].compare = { pairId, split: 40 };
        return f;
      };
      it("accepts a pair whose reference is the Journey's image", () => {
        const r = validateContent(comparing("demo-pair"));
        expect(errorsOf(r)).toEqual([]);
        expect(r.ok && r.value.journeys[0].stops[2].compare).toEqual({ pairId: "demo-pair", split: 40 });
      });
      it("refuses an unknown pair", () => {
        expect(errorsOf(validateContent(comparing("nope")))).toEqual(['data/journeys/demo-tour.json: stops[2].compare.pairId: no pair "nope" in data/pairs/']);
      });
      it("refuses a pair whose reference is another image", () => {
        const f = comparing("demo-pair");
        (f.find((x) => x.path === "data/pairs/demo-pair.json")!.raw as ReturnType<typeof fx.pair>).reference = "demo-b";
        expect(errorsOf(validateContent(f))).toEqual([
          'data/journeys/demo-tour.json: stops[2].compare.pairId: pair "demo-pair" has reference "demo-b", expected the Journey\'s image "demo"',
        ]);
      });
    });
    describe("a Journey through a band set", () => {
      const tour = (f: ReturnType<typeof withSet>) => f.find((x) => x.path === "data/journeys/demo-tour.json")!.raw as ReturnType<typeof fx.journey>;
      const banded = () => {
        const f = withSet();
        const j = tour(f);
        j.bandSetId = "demo-bands";
        j.stops[1].band = "demo-c";
        j.stops[3].band = "demo-b";
        return f;
      };
      it("keeps the set and each stop's band", () => {
        const r = validateContent(banded());
        expect(errorsOf(r)).toEqual([]);
        const j = r.ok ? r.value.journeys[0] : undefined;
        expect([j?.bandSetId, j?.stops.map((s) => s.band ?? null)]).toEqual(["demo-bands", [null, "demo-c", null, "demo-b", null]]);
      });
      it("refuses a band that is not in the set", () => {
        const f = banded();
        tour(f).stops[1].band = "demo-x";
        expect(errorsOf(validateContent(f))).toEqual(['data/journeys/demo-tour.json: stops[1].band: "demo-x" is not an image of band set "demo-bands"']);
      });
      it("refuses an unknown set, and a Journey whose image is not the set's first", () => {
        const f = banded();
        tour(f).bandSetId = "nope";
        expect(errorsOf(validateContent(f))).toEqual(['data/journeys/demo-tour.json: bandSetId: no band set "nope" in data/band-sets/']);
        const g = banded();
        tour(g).imageId = "demo-b";
        expect(errorsOf(validateContent(g))).toEqual(['data/journeys/demo-tour.json: imageId: expected "demo", the first image of band set "demo-bands", got "demo-b"']);
      });
      it("refuses a stop band in a Journey without a set", () => {
        const f = banded();
        delete tour(f).bandSetId;
        expect(errorsOf(validateContent(f))).toEqual(["data/journeys/demo-tour.json: stops[1].band: a stop can pick a band only in a Journey with a bandSetId", "data/journeys/demo-tour.json: stops[3].band: a stop can pick a band only in a Journey with a bandSetId"]);
      });
    });
    it("read a band's region and note, and an image or source without a release", () => {
      const f = withSet();
      const c = imageIn(f, "demo-c");
      c.bands.value = [{ id: "c", region: "infrared", shows: "Mostly dust." }];
      delete c.releasedAt;
      (f[0].raw as ReturnType<typeof fx.source>).releasedAt = null;
      const r = validateContent(f);
      expect(errorsOf(r)).toEqual([]);
      const img = r.ok ? r.value.images.find((i) => i.id === "demo-c") : undefined;
      expect([img?.bands.value[0].shows, img && "releasedAt" in img]).toEqual(["Mostly dust.", false]);
      expect(r.ok && r.value.sources[0].releasedAt).toBeNull();
    });
    it("read a band's region", () => {
      const f = withSet();
      imageIn(f, "demo-c").bands.value = [{ id: "c", wavelength: { value: 1, unit: "µm" }, region: "infrared" }];
      const r = validateContent(f);
      expect(r.ok && r.value.images.find((i) => i.id === "demo-c")!.bands.value[0].region).toBe("infrared");
      imageIn(f, "demo-c").bands.value = [{ id: "c", region: "" }];
      expect(errorsOf(validateContent(f))[0]).toContain("bands.value[0].region: expected a non-empty string");
    });
    it("reject an image id that does not resolve", () => {
      const f = withGroups();
      (f[4].raw as ReturnType<typeof fx.pair>).imageIds = ["demo", "nope"];
      expect(errorsOf(validateContent(f))).toEqual(['data/pairs/demo-pair.json: imageIds[1]: no image "nope" in data/images/']);
    });
    it("keep control points inside their images", () => {
      const f = withGroups();
      const pair = f[4].raw as ReturnType<typeof fx.pair>;
      const points = fx.controlPoints();
      points[2] = { ...points[2], moving: { x: 1200, y: 10 } };
      pair.registration = fx.similarityRegistration(points);
      expect(errorsOf(validateContent(f))).toEqual([
        'data/pairs/demo-pair.json: registration.controlPoints[2].moving: (1200, 10) lies outside image "demo-b"',
      ]);
    });
    it("keep registration notes and refuse an empty one", () => {
      const f = withGroups();
      const pair = f[4].raw as ReturnType<typeof fx.pair>;
      pair.registration = { ...fx.similarityRegistration(), notes: "Per-chip offsets up to 0.3 arcsec." } as typeof pair.registration;
      const r = validateContent(f);
      expect(r.ok && r.value.pairs[0].registration).toMatchObject({ notes: "Per-chip offsets up to 0.3 arcsec." });
      (pair.registration as { notes?: string }).notes = "";
      expect(errorsOf(validateContent(f))[0]).toContain("registration.notes: expected a non-empty string");
    });
    it("accept staged content as real, not mock", () => {
      const f = withGroups();
      f[4].path = "data/staging/pairs/demo-pair.json";
      expect(errorsOf(validateContent(f))).toEqual([]);
    });
    it("tie mock to data/mock/", () => {
      const f = withGroups();
      f[4].path = "data/mock/pairs/demo-pair.json";
      expect(errorsOf(validateContent(f))).toEqual([
        "data/mock/pairs/demo-pair.json: mock: expected true for a file under data/mock/, got false",
      ]);
    });
  });
});

describe("labels", () => {
  const PATH = "data/labels/demo-labels.json";
  const withLabels = (edit: (l: Record<string, unknown>) => void = () => {}) => {
    const raw = clone(fx.labelSet()) as unknown as Record<string, unknown>;
    edit(raw);
    return errorsOf(validateContent([...fx.files(), { path: PATH, raw }]));
  };
  it("accept a set with a point and a circle", () => {
    expect(validateLabels(fx.labelSet(), PATH).ok).toBe(true);
    expect(withLabels()).toEqual([]);
  });
  it("load into content", () => {
    const r = validateContent([...fx.files(), { path: PATH, raw: fx.labelSet() }]);
    expect(r.ok && r.value.labels.map((l) => l.id)).toEqual(["demo-labels"]);
  });
  it("reject a missing text, a zero radius and an unknown key", () => {
    const raw = clone(fx.labelSet()) as unknown as { labels: Record<string, unknown>[] };
    delete raw.labels[0].text;
    raw.labels[1].r = 0;
    raw.labels[1].size = 3;
    expect(errorsOf(validateLabels(raw, PATH))).toEqual([
      `${PATH}: labels[0].text: missing`,
      `${PATH}: labels[1].size: unknown key`,
      `${PATH}: labels[1].r: expected a positive number, got 0`,
    ]);
  });
  it("reject duplicate label ids", () => {
    const raw = clone(fx.labelSet());
    raw.labels[1].id = "a";
    expect(errorsOf(validateLabels(raw, PATH))).toEqual([`${PATH}: labels: expected distinct label ids, got ["a","a"]`]);
  });
  it("reject an unknown image and a label outside the image", () => {
    expect(withLabels((l) => (l.imageIds = ["nope"]))).toEqual([`${PATH}: imageIds[0]: no image "nope" in data/images/`]);
    expect(withLabels((l) => ((l.labels as { x: number }[])[0].x = 1001))).toEqual([
      `${PATH}: labels[0]: (1001, 50) lies outside image "demo" (1000 x 300)`,
    ]);
  });
  it("reject an image labeled by two sets", () => {
    const second = { ...clone(fx.labelSet()), id: "other" };
    expect(errorsOf(validateContent([...fx.files(), { path: PATH, raw: fx.labelSet() }, { path: "data/labels/other.json", raw: second }]))).toEqual([
      `data/labels/other.json: imageIds[0]: image "demo" already has labels in ${PATH}`,
    ]);
  });
  it("reject a file name that differs from the id", () => {
    expect(errorsOf(validateContent([...fx.files(), { path: "data/labels/x.json", raw: fx.labelSet() }]))).toEqual([
      'data/labels/x.json: id: expected the file name "x", got "demo-labels"',
    ]);
  });
});

describe("weekly pool (design.md 15.3, W1)", () => {
  const PATH = "data/weekly.json";
  const LABELS = "data/labels/demo-labels.json";
  const approved = { status: "approved", date: "2026-11-17", notes: "fixture" };
  const item = (extra: Record<string, unknown> = {}) => ({ kind: "stop", journey: "demo-tour", stop: "b", validation: approved, ...extra });
  const run = (pool: unknown, more: { path: string; raw: unknown }[] = []) =>
    errorsOf(validateContent([...fx.files(), { path: LABELS, raw: fx.labelSet() }, ...more, { path: PATH, raw: pool }]));

  it("accepts stop and label references and loads them in order", () => {
    const pool = [item(), { kind: "label", labels: "demo-labels", label: "b", validation: approved }];
    expect(run(pool)).toEqual([]);
    const r = validateContent([...fx.files(), { path: LABELS, raw: fx.labelSet() }, { path: PATH, raw: pool }]);
    expect(r.ok && r.value.weekly.map((w) => w.kind)).toEqual(["stop", "label"]);
  });

  it("accepts an empty list, and content without the file has an empty pool", () => {
    expect(run([])).toEqual([]);
    const r = validateContent(fx.files());
    expect(r.ok && r.value.weekly).toEqual([]);
  });

  it("names the entry whose reference does not resolve", () => {
    expect(run([item(), item({ journey: "nope" })])).toEqual([`${PATH}: [1].journey: no Journey "nope" in data/journeys/`]);
    expect(run([item({ stop: "zz" })])).toEqual([`${PATH}: [0].stop: no stop "zz" in Journey "demo-tour"`]);
    expect(run([{ kind: "label", labels: "demo-labels", label: "zz", validation: approved }])).toEqual([
      `${PATH}: [0].label: no label "zz" in data/labels/demo-labels.json`,
    ]);
    expect(run([{ kind: "label", labels: "nope", label: "a", validation: approved }])).toEqual([`${PATH}: [0].labels: no label set "nope" in data/labels/`]);
  });

  it("rejects a reference to an unapproved or mock item", () => {
    const tour = clone(fx.journey());
    tour.stops[1].validation = { status: "in-review", date: null, notes: "" };
    const files = fx.files().map((f) => (f.path.includes("journeys") ? { ...f, raw: tour } : f));
    expect(errorsOf(validateContent([...files, { path: PATH, raw: [item()] }]))).toEqual([`${PATH}: [0]: stop "b" of Journey "demo-tour" is not approved`]);
    const mock = { ...clone(fx.journey()), slug: "mock-tour", mock: true };
    expect(run([item({ journey: "mock-tour" })], [{ path: "data/mock/journeys/mock-tour.json", raw: mock }])).toEqual([
      `${PATH}: [0]: Journey "mock-tour" is mock content`,
    ]);
  });

  it("rejects a stop at the fit view, which has no single place (W2)", () => {
    const tour = clone(fx.journey());
    tour.stops[1].viewport.z = 1;
    const files = fx.files().map((f) => (f.path.includes("journeys") ? { ...f, raw: tour } : f));
    expect(errorsOf(validateContent([...files, { path: PATH, raw: [item()] }]))).toEqual([
      `${PATH}: [0].stop: stop "b" shows the whole image and has no single place`,
    ]);
  });

  it("takes a text override, a caveat quoted from the record and a field side", () => {
    const tour = clone(fx.journey());
    tour.stops[0].body = "Intro. The colors are assigned. More.";
    const files = fx.files().map((f) => (f.path.includes("journeys") ? { ...f, raw: tour } : f));
    const ok = [item({ body: "New opening. Text.", caveat: "The colors are assigned.", side: 200 })];
    expect(errorsOf(validateContent([...files, { path: PATH, raw: ok }]))).toEqual([]);
    expect(errorsOf(validateContent([...files, { path: PATH, raw: [item({ caveat: "Invented line." })] }]))).toEqual([
      `${PATH}: [0].caveat: expected a line quoted from image "demo" (its caveats or a stop text on it), got "Invented line."`,
    ]);
    expect(errorsOf(validateContent([...files, { path: PATH, raw: [item({ side: 2000 })] }]))).toEqual([
      `${PATH}: [0].side: expected at most 300 (the image's shorter side), got 2000`,
    ]);
  });

  it("rejects malformed entries and unknown keys", () => {
    expect(run({})).toEqual([`${PATH}: expected an array, got {}`]);
    expect(run([{ kind: "image", validation: approved }])).toEqual([`${PATH}: [0].kind: expected one of stop, label, got "image"`]);
    expect(run([item({ note: "x" })])).toEqual([`${PATH}: [0].note: unknown key`]);
    expect(run([item({ body: "" })])).toEqual([`${PATH}: [0].body: expected a non-empty string, got ""`]);
    const bare: Record<string, unknown> = item();
    delete bare.validation;
    expect(run([bare])).toEqual([`${PATH}: [0].validation: missing`]);
  });
});

describe("weekly pool entry without a kind", () => {
  it("is reported, not dropped", () => {
    expect(errorsOf(validateContent([...fx.files(), { path: "data/weekly.json", raw: [{ journey: "demo-tour", stop: "b" }] }]))).toEqual([
      "data/weekly.json: [0].kind: missing",
    ]);
  });
});
