// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { frameSidePx } from "@/viewer/hubble-frame";
import { type FrameProjection, HubbleBox, HubbleGrip, HubbleReadout, readoutSentence, readoutUnit, useHubbleFrame } from "./HubbleFrame";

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
const Harness = ({ movable }: { movable: boolean }) => {
  const { paint, boxRef, gripRef, readoutRef, gripHandlers } = useHubbleFrame({ width: W, height: H, sidePx: SIDE, movable });
  useEffect(() => {
    painter.paint = paint;
  }, [paint]);
  return (
    <main>
      <HubbleBox boxRef={boxRef} />
      <HubbleReadout readoutRef={readoutRef} variant="card" />
      <HubbleReadout readoutRef={readoutRef} variant="grip" />
      {movable && <HubbleGrip gripRef={gripRef} handlers={gripHandlers} />}
    </main>
  );
};

const box = () => screen.getByTestId("hubble-frame");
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
    expect(readoutUnit({ value: "2.9", singular: false }, true)).toBe("Hubble frames");
    expect(readoutUnit({ value: "1/4", singular: true }, true)).toBe("of a Hubble frame");
  });
});

describe("HubbleFrame", () => {
  const view = { x: 10000, y: 10000, width: 5000, height: 3000 };

  it("draws one frame to scale at the view center and counts the view in frames", () => {
    render(<Harness movable />);
    paint(projection(view, 0.1));
    expect(box().style.width).toBe(`${(SIDE * 0.1).toFixed(1)}px`);
    expect(box().style.height).toBe(box().style.width);
    expect(box().dataset.cx).toBe("12500");
    expect(box().dataset.cy).toBe("11500");
    const left = (2500 - SIDE / 2) * 0.1;
    expect(box().style.translate).toBe(`${left.toFixed(1)}px ${((1500 - SIDE / 2) * 0.1).toFixed(1)}px`);
    // 5 000 x 3 000 px / 1 836.36² = 4.45 frames.
    expect(card().dataset.value).toBe("4.4");
    expect(card().textContent).toContain("≈ 4.4");
    expect(card().textContent).toContain("Hubble (ACS) frames");
    expect(screen.getByTestId("hubble-readout-grip").textContent).toContain("Hubble frames");
  });

  it("speaks the sentence politely once the view settles", () => {
    render(<Harness movable />);
    const live = card().querySelector("[aria-live=polite]")!;
    paint(projection(view, 0.1));
    expect(live.textContent).toBe("");
    expect(card().querySelector("[data-part=sentence]")!.textContent).toBe("This view covers the sky area of about 4.4 Hubble (ACS) frames.");
    paint(projection({ ...view, width: 10000, height: 6000 }, 0.05));
    act(() => vi.advanceTimersByTime(700));
    expect(live.textContent).toBe("This view covers the sky area of about 18 Hubble (ACS) frames.");
  });

  it("counts only the part of the view inside the image", () => {
    render(<Harness movable />);
    // Half of this view hangs off the left edge.
    paint(projection({ x: -2500, y: 0, width: 5000, height: 3000 }, 0.1));
    expect(card().dataset.value).toBe("2.2");
  });

  it("reads a fraction of a frame and says when the view is inside it", () => {
    render(<Harness movable />);
    const note = card().querySelector<HTMLElement>("[data-part=inside]")!;
    paint(projection(view, 0.1));
    expect(note.hidden).toBe(true);
    paint(projection({ x: 12000, y: 11000, width: 500, height: 300 }, 2));
    expect(card().dataset.value).toBe("1/22");
    expect(card().textContent).toContain("of a Hubble frame");
    expect(note.hidden).toBe(false);
  });

  it("moves with the arrow keys in Explore, Shift ten times as far, and stays put while the view pans", () => {
    render(<Harness movable />);
    paint(projection(view, 0.1));
    const grip = screen.getByRole("button", { name: "Move the Hubble frame" });
    fireEvent.keyDown(grip, { key: "ArrowRight" });
    expect(box().dataset.cx).toBe("12600");
    fireEvent.keyDown(grip, { key: "ArrowUp", shiftKey: true });
    expect(box().dataset.cy).toBe("10500");
    paint(projection({ ...view, x: 14000 }, 0.1));
    expect(box().dataset.cx).toBe("12600");
  });

  it("never leaves the image", () => {
    render(<Harness movable />);
    paint(projection({ x: 0, y: 0, width: 400, height: 300 }, 1));
    const grip = screen.getByRole("button", { name: "Move the Hubble frame" });
    for (let i = 0; i < 5; i++) fireEvent.keyDown(grip, { key: "ArrowLeft", shiftKey: true });
    expect(box().dataset.cx).toBe("0");
  });

  it("stays at the view center in Story, with no grip", () => {
    render(<Harness movable={false} />);
    paint(projection(view, 0.1));
    paint(projection({ ...view, x: 20000 }, 0.1));
    expect(box().dataset.cx).toBe("22500");
    expect(screen.queryByRole("button", { name: "Move the Hubble frame" })).toBeNull();
  });

  it("holds on the stop the Story camera aims at, wherever the view's center falls", () => {
    render(<Harness movable={false} />);
    paint({ ...projection(view, 0.1), anchor: { x: 12000, y: 12000 } });
    expect(box().dataset.cx).toBe("12000");
    expect(box().dataset.cy).toBe("12000");
  });
});
