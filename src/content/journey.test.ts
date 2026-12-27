import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ROMAN_JOURNEY_SLUGS } from "@/roman/roman";
import { heroJourney, homeOrder, isNew, listedOnHome, newJourney, NEW_WINDOW_DAYS } from "./journey";

const a = { slug: "a", publishedOn: "2026-12-01" };
const b = { slug: "b", publishedOn: "2026-12-10" };
const c = { slug: "c" };

describe("newJourney", () => {
  it("picks the latest publishedOn", () => {
    expect(newJourney([a, b, c], "2026-12-15")).toBe(b);
    expect(newJourney([b, a], "2026-12-15")).toBe(b);
  });
  it("loses the tag of the older one as soon as a newer one appears", () => {
    expect(newJourney([a], "2026-12-15")).toBe(a);
    expect(newJourney([a, b], "2026-12-15")).toBe(b);
  });
  it("gives a tie to the first in the list", () => {
    const x = { slug: "x", publishedOn: "2026-12-10" };
    expect(newJourney([b, x], "2026-12-15")).toBe(b);
    expect(newJourney([x, b], "2026-12-15")).toBe(x);
  });
  it("lasts through day 30 and ends on day 31", () => {
    expect(NEW_WINDOW_DAYS).toBe(30);
    expect(newJourney([b], "2026-12-10")).toBe(b);
    expect(newJourney([b], "2027-01-09")).toBe(b);
    expect(newJourney([b], "2027-01-10")).toBeUndefined();
  });
  it("does not fall back to an older Journey when the latest has expired", () => {
    expect(newJourney([a, b], "2027-01-10")).toBeUndefined();
  });
  it("is not new before its publish date", () => {
    expect(newJourney([b], "2026-12-09")).toBeUndefined();
  });
  it("is none when nothing is published", () => {
    expect(newJourney([c], "2026-12-15")).toBeUndefined();
    expect(newJourney([], "2026-12-15")).toBeUndefined();
  });
  it("counts days across months, years and leap days", () => {
    expect(newJourney([{ slug: "l", publishedOn: "2028-02-01" }], "2028-03-02")).toBeDefined();
    expect(newJourney([{ slug: "l", publishedOn: "2028-02-01" }], "2028-03-03")).toBeUndefined();
    expect(newJourney([{ slug: "y", publishedOn: "2026-12-20" }], "2027-01-19")).toBeDefined();
  });
});

describe("isNew", () => {
  it("is true only for the New Journey", () => {
    expect(isNew(b, [a, b, c], "2026-12-15")).toBe(true);
    expect(isNew(a, [a, b, c], "2026-12-15")).toBe(false);
    expect(isNew(c, [a, b, c], "2026-12-15")).toBe(false);
  });
});

describe("homeOrder", () => {
  it("puts the New Journey first and keeps the rest in order", () => {
    const d = { slug: "d" };
    expect(homeOrder([c, a, b, d], "2026-12-15").map((j) => j.slug)).toEqual(["b", "c", "a", "d"]);
  });
  it("leaves the order alone when none is new", () => {
    expect(homeOrder([c, a, b], "2027-03-01").map((j) => j.slug)).toEqual(["c", "a", "b"]);
  });
  it("does not change its input", () => {
    const list = [c, b];
    homeOrder(list, "2026-12-15");
    expect(list).toEqual([c, b]);
  });
});

describe("listedOnHome", () => {
  it("leaves out the Journeys shown elsewhere and keeps the order of the rest", () => {
    expect(listedOnHome([c, a, b], ["b"]).map((j) => j.slug)).toEqual(["c", "a"]);
    expect(listedOnHome([c, a], [])).toEqual([c, a]);
  });

  it("picks the New Journey among the listed ones only", () => {
    // b is the latest; once it is shown elsewhere, the latest listed one inside the window is New.
    const listed = listedOnHome([a, b, c], ["b"]);
    expect(newJourney(listed, "2026-12-15")).toBe(a);
    expect(isNew(b, listed, "2026-12-15")).toBe(false);
    expect(homeOrder(listed, "2026-12-15")).not.toContain(b);
  });
});

describe("heroJourney", () => {
  it("keeps Andromeda as the hero when a larger image leads Home's order", () => {
    expect(heroJourney([{ slug: "carina" }, { slug: "andromeda" }, { slug: "sun" }])?.slug).toBe("andromeda");
  });

  it("falls back to the first Journey without Andromeda, and to nothing without Journeys", () => {
    expect(heroJourney([{ slug: "carina" }, { slug: "sun" }])?.slug).toBe("carina");
    expect(heroJourney([])).toBeUndefined();
  });
});

describe("published Journeys (real data)", () => {
  const dir = "data/journeys";
  const all = readdirSync(dir).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(`${dir}/${n}`, "utf8")) as { slug: string; publishedOn?: string; stops: unknown[] });
  const day = (offset: number) => new Date(Date.parse("2026-12-16") + offset * 86400000).toISOString().slice(0, 10);

  it("has Carina with seven stops", () => {
    expect(all.find((j) => j.slug === "carina")!.stops).toHaveLength(7);
  });

  it("tags New among the Journeys listed on Home only: the deep field (2026-12-27), first there through day 30", () => {
    const listed = listedOnHome(all, ROMAN_JOURNEY_SLUGS);
    const published = Date.parse("2026-12-27");
    const at = (offset: number) => new Date(published + offset * 86400000).toISOString().slice(0, 10);
    for (const d of [at(0), at(30)]) {
      expect(listed.filter((j) => isNew(j, listed, d)).map((j) => j.slug)).toEqual(["deep-field"]);
      expect(homeOrder(listed, d)[0].slug).toBe("deep-field");
    }
    expect(newJourney(listed, at(31))).toBeUndefined();
  });

  it("lists none of the six Roman Journeys on Home, so none is ever Home's New Journey", () => {
    const roman = ["abell-3128", "carina", "fornax-a", "lmc", "milky-way-core", "orion"];
    expect([...ROMAN_JOURNEY_SLUGS].sort()).toEqual(roman);
    expect(roman.every((slug) => all.some((j) => j.slug === slug))).toBe(true);
    const listed = listedOnHome(all, ROMAN_JOURNEY_SLUGS);
    expect(listed.some((j) => roman.includes(j.slug))).toBe(false);
    for (const d of [day(0), day(30)]) expect(roman).not.toContain(newJourney(listed, d)?.slug);
  });
});
