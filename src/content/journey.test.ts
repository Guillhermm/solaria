import { describe, expect, it } from "vitest";
import { isNew } from "./journey";

describe("isNew", () => {
  const journey = { newUntil: "2026-12-31" };
  it("is true up to and including newUntil", () => {
    expect(isNew(journey, "2026-11-30")).toBe(true);
    expect(isNew(journey, "2026-12-31")).toBe(true);
  });
  it("is false after newUntil", () => {
    expect(isNew(journey, "2027-01-01")).toBe(false);
  });
  it("is false without newUntil", () => {
    expect(isNew({}, "2026-01-01")).toBe(false);
  });
  it("compares across months and years as dates", () => {
    expect(isNew({ newUntil: "2026-02-03" }, "2026-02-04")).toBe(false);
    expect(isNew({ newUntil: "2026-10-01" }, "2026-09-30")).toBe(true);
  });
});
