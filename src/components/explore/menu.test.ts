import { describe, expect, it } from "vitest";
import { menuKey, openKey } from "./menu";

describe("menuKey", () => {
  it("moves down and up, wrapping at the ends", () => {
    expect(menuKey("ArrowDown", 0, 3)).toBe(1);
    expect(menuKey("ArrowDown", 2, 3)).toBe(0);
    expect(menuKey("ArrowUp", 0, 3)).toBe(2);
  });

  it("jumps to the first and last items", () => {
    expect(menuKey("Home", 2, 3)).toBe(0);
    expect(menuKey("End", 0, 3)).toBe(2);
  });

  it("closes on Escape and Tab, and leaves other keys alone", () => {
    expect(menuKey("Escape", 1, 3)).toBe("close");
    expect(menuKey("Tab", 1, 3)).toBe("close");
    expect(menuKey("a", 1, 3)).toBeNull();
  });
});

describe("openKey", () => {
  it("opens on the first item with ArrowDown and the last with ArrowUp", () => {
    expect(openKey("ArrowDown", 3)).toBe(0);
    expect(openKey("ArrowUp", 3)).toBe(2);
    expect(openKey("Enter", 3)).toBeNull();
  });
});
