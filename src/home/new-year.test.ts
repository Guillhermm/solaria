import { describe, expect, it } from "vitest";
import * as fx from "@/content/__fixtures__/content";
import type { Content } from "@/content/types";
import { NEW_YEAR_IMAGE_ID, NEW_YEAR_JOURNEY_SLUG, newYearImage } from "./new-year";

const inReview = { status: "in-review", date: null, notes: "" } as const;
const image = { ...fx.image(), id: NEW_YEAR_IMAGE_ID };
const journey = { ...fx.journey(), slug: NEW_YEAR_JOURNEY_SLUG, imageId: NEW_YEAR_IMAGE_ID };
const content = (over: Partial<Content> = {}) => ({ images: [image], journeys: [journey], ...over }) as Content;

describe("newYearImage", () => {
  it.each(["2026-12-27", "2026-12-31", "2027-01-01", "2027-01-10"])("shows on %s", (date) => {
    expect(newYearImage(content(), date)).toBe(image);
  });

  it.each(["2026-12-26", "2027-01-11", "2025-12-31", "2027-12-31"])("does not show on %s", (date) => {
    expect(newYearImage(content(), date)).toBeUndefined();
  });

  it.each<[string, Partial<Content>]>([
    ["the Journey is not approved", { journeys: [{ ...journey, validation: inReview }] }],
    ["the image is not approved", { images: [{ ...image, validation: inReview }] }],
    ["the Journey is missing", { journeys: [] }],
    ["the image is missing", { images: [] }],
    ["the image is a mock", { images: [{ ...image, mock: true }] }],
  ])("does not show in season when %s", (_, over) => {
    expect(newYearImage(content(over), "2027-01-01")).toBeUndefined();
  });
});
