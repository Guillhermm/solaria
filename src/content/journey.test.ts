import { describe, expect, it } from "vitest";
import { homeOrder, isNew, newJourney, NEW_WINDOW_DAYS } from "./journey";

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
