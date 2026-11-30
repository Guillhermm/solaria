// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { rememberedStop, rememberStop, tabsFor } from "./tabs";

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("tabsFor", () => {
  it("offers the same modes in the same order on a Journey page and on its image's page", () => {
    const journey = tabsFor(["story", "explore"], ["timeline", "compare"]);
    const image = tabsFor(["explore", "compare", "timeline"], ["story"]);
    expect(journey).toEqual(["story", "explore", "compare", "timeline"]);
    expect(image).toEqual(journey);
  });

  it("leaves out the modes neither the page nor a link offers", () => {
    expect(tabsFor(["explore"], [])).toEqual(["explore"]);
  });
});

describe("the remembered stop", () => {
  it("is kept per Journey and starts at the first", () => {
    rememberStop("jupiter", 4);
    expect(rememberedStop("jupiter")).toBe(4);
    expect(rememberedStop("sun")).toBe(0);
  });

  it("is the first stop when the stored value is malformed or storage is blocked", () => {
    sessionStorage.setItem("solaria:stop:jupiter", "x");
    expect(rememberedStop("jupiter")).toBe(0);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => rememberStop("jupiter", 2)).not.toThrow();
    expect(rememberedStop("jupiter")).toBe(0);
  });
});
