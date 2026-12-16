// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as fx from "@/content/__fixtures__/content";
import StoryPanel from "./StoryPanel";

const kiosk = vi.hoisted(() => ({ on: false }));
vi.mock("@/kiosk/useKiosk", () => ({ useKiosk: () => kiosk.on }));

afterEach(() => {
  cleanup();
  kiosk.on = false;
});

const related = { label: "Fire history of this area in Prime Radiant", url: "https://primeradiant.zenus.systems", note: "A separate app." };

const draw = (index: number) => {
  const journey = fx.journey();
  journey.stops[1].related = related;
  render(<StoryPanel journey={journey} index={index} seen={new Set()} mission={[]} onGo={vi.fn()} onExplore={vi.fn()} collapsed={false} />);
};

describe("StoryPanel related link", () => {
  it("shows the stop's related app as a link that opens in a new tab", () => {
    draw(1);
    const link = screen.getByRole("link", { name: /Fire history of this area in Prime Radiant/ });
    expect(link.getAttribute("href")).toBe(related.url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.textContent).toContain("A separate app.");
    expect(link.textContent).toContain("(opens in a new tab)");
  });

  it("draws nothing for a stop without one", () => {
    draw(0);
    expect(screen.queryByRole("link", { name: /Prime Radiant/ })).toBeNull();
    expect(screen.queryByText("A separate app.")).toBeNull();
  });

  it("is plain text in a kiosk, with no way out of the app", () => {
    kiosk.on = true;
    draw(1);
    expect(screen.queryByRole("link", { name: /Prime Radiant/ })).toBeNull();
    expect(screen.getByText(related.label)).toBeTruthy();
    expect(screen.getByText(related.note)).toBeTruthy();
  });
});

describe("StoryPanel collection link", () => {
  const collection = { href: "/roman/", label: "See all of Roman’s first images" };
  const drawAt = (index: number, withCollection = true) => {
    const journey = fx.journey();
    render(
      <StoryPanel journey={journey} index={index} seen={new Set()} mission={[]} onGo={vi.fn()} onExplore={vi.fn()} collapsed={false} collection={withCollection ? collection : undefined} />,
    );
  };

  it("links the last stop to the collection", () => {
    drawAt(fx.journey().stops.length - 1);
    expect(screen.getByRole("link", { name: collection.label }).getAttribute("href")).toMatch(/^\/roman\/?$/);
  });

  it("shows it on no other stop, and not for a Journey outside a collection", () => {
    drawAt(0);
    expect(screen.queryByRole("link", { name: collection.label })).toBeNull();
    cleanup();
    drawAt(fx.journey().stops.length - 1, false);
    expect(screen.queryByRole("link", { name: collection.label })).toBeNull();
  });
});
