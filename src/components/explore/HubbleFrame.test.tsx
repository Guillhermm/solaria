// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Coverage, coverageSize } from "@/viewer/coverage";
import { frameSidePx } from "@/viewer/hubble-frame";
import { coveredArea, type FrameProjection, HubbleGrid, pickPlace, HubbleReadout, readoutSentence, readoutUnit, useHubbleFrame } from "./HubbleFrame";

// Carina: 45 680 x 28 406 px at 0.110 arcsec/px, so one frame is 1 836 px on a side.
const W = 45680;
const H = 28406;
const SIDE = frameSidePx(0.11);

const projection = (view: FrameProjection["view"], scale: number): FrameProjection => ({
  view,
  scale,
  toScreen: (x, y) => ({ x: (x - view.x) * scale, y: (y - view.y) * scale }),
});

const painter: { paint?: (p: FrameProjection) => void } = {};
const Harness = ({ load }: { load?: (url: string, w: number, h: number) => Promise<Coverage> }) => {
  const { paint, gridRef, dimRef, cellRef, readoutRef } = useHubbleFrame({ width: W, height: H, sidePx: SIDE, shown: true, coverageUrl: load && "/tiles/x/coverage.png", load });
  useEffect(() => {
    painter.paint = paint;
  }, [paint]);
  return (
    <main>
      <HubbleGrid gridRef={gridRef} dimRef={dimRef} cellRef={cellRef} />
      <HubbleReadout readoutRef={readoutRef} variant="card" />
      <HubbleReadout readoutRef={readoutRef} variant="grip" />
    </main>
  );
};

const card = () => screen.getByTestId("hubble-readout");
const paint = (p: FrameProjection) => act(() => painter.paint!(p));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("readout copy", () => {
  it("reads frames, one frame, and fractions of a frame", () => {
    expect(readoutSentence({ value: "7.2", singular: false })).toBe("This view covers the sky area of about 7.2 Hubble (ACS) frames.");
    expect(readoutSentence({ value: "1", singular: true })).toBe("This view covers the sky area of about 1 Hubble (ACS) frame.");
    expect(readoutSentence({ value: "1/4", singular: true })).toBe("This view covers the sky area of about 1/4 of a Hubble frame.");
    expect(readoutSentence({ value: "385", singular: false }, true)).toBe(
      "This view covers the sky area of about 385 Hubble (ACS) frames (incl. black edges).",
    );
    expect(readoutSentence({ value: "1/4", singular: true }, true)).toBe("This view covers the sky area of about 1/4 of a Hubble frame (incl. black edges).");
    expect(readoutUnit({ value: "2.9", singular: false }, true)).toBe("Hubble frames");
    expect(readoutSentence({ value: "0", singular: false })).toBe("This view covers no sky area with data.");
    expect(readoutUnit({ value: "0", singular: false })).toBe("Hubble (ACS) frames");
    expect(readoutUnit({ value: "1/4", singular: true }, true)).toBe("of a Hubble frame");
  });
});

describe("HubbleFrame", () => {
  const view = { x: 10000, y: 10000, width: 5000, height: 3000 };

  it("counts the view in frames", () => {
    render(<Harness />);
    paint(projection(view, 0.1));
    // 5 000 x 3 000 px / 1 836.36² = 4.448 frames.
    expect(card().dataset.value).toBe("4.45");
    expect(card().textContent).toContain("≈ 4.45");
    expect(card().textContent).toContain("Hubble (ACS) frames");
    expect(screen.getByTestId("hubble-readout-grip").textContent).toContain("Hubble frames");
  });

  it("speaks the sentence politely once the view settles", () => {
    render(<Harness />);
    const live = card().querySelector("[aria-live=polite]")!;
    paint(projection(view, 0.1));
    expect(live.textContent).toBe("");
    expect(card().querySelector("[data-part=sentence]")!.textContent).toBe("This view covers the sky area of about 4.45 Hubble (ACS) frames.");
    paint(projection({ ...view, width: 10000, height: 6000 }, 0.05));
    act(() => vi.advanceTimersByTime(700));
    expect(live.textContent).toBe("This view covers the sky area of about 17.8 Hubble (ACS) frames.");
  });

  it("counts only the part of the view inside the image", () => {
    render(<Harness />);
    // Half of this view hangs off the left edge.
    paint(projection({ x: -2500, y: 0, width: 5000, height: 3000 }, 0.1));
    expect(card().dataset.value).toBe("2.22");
  });

  it("qualifies the count with the black edges only while the view reaches the image's outer edge", () => {
    render(<Harness />);
    const grip = screen.getByTestId("hubble-readout-grip");
    const edges = grip.querySelector<HTMLElement>("[data-part=edges]")!;
    const live = card().querySelector("[aria-live=polite]")!;
    paint(projection(view, 0.1));
    expect(card().querySelector("[data-part=sentence]")!.textContent).not.toContain("black edges");
    expect(edges.hidden).toBe(true);
    expect(card().hasAttribute("data-edges")).toBe(false);
    // The whole image, with margins around it.
    paint(projection({ x: -1000, y: -1000, width: W + 2000, height: H + 2000 }, 0.02));
    expect(card().querySelector("[data-part=sentence]")!.textContent).toBe(
      "This view covers the sky area of about 385 Hubble (ACS) frames (incl. black edges).",
    );
    expect(edges.hidden).toBe(false);
    expect(grip.textContent).toContain("Hubble frames (incl. black edges)");
    act(() => vi.advanceTimersByTime(700));
    expect(live.textContent).toBe("This view covers the sky area of about 385 Hubble (ACS) frames (incl. black edges).");
    // Touching one edge is enough; a view wholly off the image counts nothing to qualify.
    paint(projection({ x: W - 5000, y: 10000, width: 5000, height: 3000 }, 0.1));
    expect(card().hasAttribute("data-edges")).toBe(true);
    paint(projection({ x: W + 10, y: 0, width: 5000, height: 3000 }, 0.1));
    expect(card().hasAttribute("data-edges")).toBe(false);
  });

  it("reads a fraction of a frame", () => {
    render(<Harness />);
    paint(projection({ x: 12000, y: 11000, width: 500, height: 300 }, 2));
    expect(card().dataset.value).toBe("1/22");
    expect(card().textContent).toContain("of a Hubble frame");
  });
});

describe("HubbleFrame grid", () => {
  it("draws the image's grid as one path, and the legend in the card", () => {
    render(<Harness />);
    // 1 836 px cells at 0.02 screen px per image px are 37 px on screen: full opacity.
    paint(projection({ x: 0, y: 0, width: W, height: H }, 0.02));
    const path = screen.getByTestId("hubble-grid-lines");
    // 45 680 / 1 836.4 = 24.9: 24 vertical lines; 28 406 / 1 836.4 = 15.5: 15 horizontal ones.
    expect(path.getAttribute("d")!.match(/V/g)).toHaveLength(24);
    expect(path.getAttribute("d")!.match(/H/g)).toHaveLength(15);
    expect(path.style.strokeOpacity).toBe("0.3");
    expect(screen.getByTestId("hubble-legend").textContent).toBe("= 1 Hubble (ACS) frame");
    expect(screen.getByTestId("hubble-cell-glyph")).toBeTruthy();
    expect(card().dataset.value).toBe("385");
  });

  it("fades out where a cell is 12 px or less on screen", () => {
    render(<Harness />);
    paint(projection({ x: 0, y: 0, width: W, height: H }, 0.006));
    expect(screen.getByTestId("hubble-grid-lines").style.strokeOpacity).toBe("0");
  });
});

describe("HubbleFrame coverage", () => {
  // Carina's 179 x 111 blocks; the left 20 columns hold no data (black edge), the rest sky.
  const { columns, rows } = coverageSize(W, H);
  const values = Uint8Array.from({ length: columns * rows }, (_, i) => (i % columns < 20 ? 0 : 255));
  const whole = { x: -1000, y: -1000, width: W + 2000, height: H + 2000 };

  it("counts only the sky with data once coverage.png loads, with no black-edges note", async () => {
    const load = vi.fn(() => Promise.resolve({ columns, rows, values }));
    render(<Harness load={load} />);
    expect(load).toHaveBeenCalledWith("/tiles/x/coverage.png", W, H);
    paint(projection(whole, 0.02));
    await act(async () => {});
    // (45 680 - 20 x 256) x 28 406 / 1 836.4² = 341.7
    expect(card().dataset.value).toBe("342");
    expect(card().dataset.count).toBe("data");
    expect(card().hasAttribute("data-edges")).toBe(false);
    expect(card().querySelector("[data-part=sentence]")!.textContent).toBe("This view covers the sky area of about 342 Hubble (ACS) frames.");
    expect(screen.getByTestId("hubble-readout-grip").querySelector<HTMLElement>("[data-part=edges]")!.hidden).toBe(true);
    // A view on the black edge alone holds no sky.
    paint(projection({ x: 0, y: 0, width: 4000, height: 3000 }, 0.1));
    expect(card().dataset.value).toBe("0");
    expect(card().querySelector("[data-part=n]")!.textContent).toBe("0");
    expect(card().querySelector("[data-part=sentence]")!.textContent).toBe("This view covers no sky area with data.");
  });

  it("falls back to the full rectangle and its note when coverage.png fails", async () => {
    render(<Harness load={() => Promise.reject(new Error("404"))} />);
    paint(projection(whole, 0.02));
    await act(async () => {});
    expect(card().dataset.value).toBe("385");
    expect(card().dataset.count).toBe("rectangle");
    expect(card().hasAttribute("data-edges")).toBe(true);
  });
});

describe("readout card placement", () => {
  const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });
  it("counts the area within 8 px of each obstacle", () => {
    expect(coveredArea(box(0, 0, 100, 100), [box(200, 0, 50, 50)])).toBe(0);
    expect(coveredArea(box(0, 0, 100, 100), [box(104, 0, 50, 50)])).toBe(4 * 58);
  });

  it("takes the first place clear of every obstacle, else the least covered", () => {
    const aside = box(600, 80, 272, 120);
    const stacked = box(12, 150, 272, 120);
    const controls = box(800, 190, 44, 220);
    const overview = box(12, 260, 300, 120);
    expect(pickPlace([aside, stacked], [])).toBe(0);
    expect(pickPlace([aside, stacked], [controls])).toBe(1);
    expect(pickPlace([aside, stacked], [overview])).toBe(0);
    // Both covered: the stacked card covers 20 x 272 px of the overview, the aside 72 x 30.
    expect(pickPlace([aside, stacked], [controls, box(12, 262, 300, 120)])).toBe(0);
  });
});
