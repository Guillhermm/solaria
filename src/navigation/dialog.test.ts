// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { dialogOpen } from "./dialog";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

const drawn = (count: number) =>
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue({ length: count } as DOMRectList);

describe("dialogOpen", () => {
  it("is false on a page with no dialog, or with a closed one", () => {
    expect(dialogOpen()).toBe(false);
    document.body.innerHTML = "<dialog></dialog>";
    expect(dialogOpen()).toBe(false);
  });

  it("is true with an open modal", () => {
    document.body.innerHTML = "<dialog open></dialog>";
    expect(dialogOpen()).toBe(true);
  });

  it("counts a popover note only while it is drawn", () => {
    document.body.innerHTML = '<div popover="auto" role="dialog"></div>';
    drawn(0);
    expect(dialogOpen()).toBe(false);
    drawn(1);
    expect(dialogOpen()).toBe(true);
  });
});
