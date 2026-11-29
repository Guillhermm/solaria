// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPlayer, pausesPlayback } from "./player";

const setup = (opts: { fades?: number[]; reduced?: boolean } = {}) => {
  const positions: number[] = [];
  const states: string[] = [];
  const fades = opts.fades ?? [800, 1600];
  const player = createPlayer({
    count: fades.length + 1,
    fades,
    reduced: () => !!opts.reduced,
    onPosition: (p) => positions.push(p),
    onState: (s) => states.push(s),
  });
  const last = () => positions[positions.length - 1];
  return { player, positions, states, last };
};

describe("createPlayer", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("never starts on its own", () => {
    const { positions, states } = setup();
    vi.advanceTimersByTime(10_000);
    expect(positions).toEqual([]);
    expect(states).toEqual([]);
  });

  it("crossfades each interval for its own length, holds each frame 2 s, and ends on the last", () => {
    const { player, states, last } = setup();
    player.play(0);
    expect(states).toEqual(["playing"]);
    vi.advanceTimersByTime(400);
    expect(last()).toBeGreaterThan(0.4);
    expect(last()).toBeLessThan(0.6);
    vi.advanceTimersByTime(420);
    expect(last()).toBe(1);
    // The hold: nothing moves for 2 s.
    vi.advanceTimersByTime(1950);
    expect(last()).toBe(1);
    vi.advanceTimersByTime(50 + 800);
    expect(last()).toBeGreaterThan(1.4);
    expect(last()).toBeLessThan(1.6);
    vi.advanceTimersByTime(820);
    expect(last()).toBe(2);
    expect(states).toEqual(["playing", "ended"]);
    vi.advanceTimersByTime(10_000);
    expect(last()).toBe(2);
  });

  it("cuts instead of crossfading under reduced motion, still holding 2 s", () => {
    const { player, positions } = setup({ reduced: true });
    player.play(0);
    expect(positions).toEqual([1]);
    vi.advanceTimersByTime(1999);
    expect(positions).toEqual([1]);
    vi.advanceTimersByTime(1);
    expect(positions).toEqual([1, 2]);
  });

  it("replays from the first frame, which it holds first", () => {
    const { player, positions, states } = setup({ reduced: true });
    player.play(2);
    expect(positions).toEqual([0]);
    expect(states).toEqual(["playing"]);
    vi.advanceTimersByTime(2000);
    expect(positions).toEqual([0, 1]);
  });

  it("pauses mid-crossfade on the nearest frame and moves no further", () => {
    const { player, states, last, positions } = setup({ fades: [1000, 1000] });
    player.play(0);
    vi.advanceTimersByTime(700);
    player.pause();
    expect(last()).toBe(1);
    expect(states).toEqual(["playing", "paused"]);
    const seen = positions.length;
    vi.advanceTimersByTime(10_000);
    expect(positions).toHaveLength(seen);
  });

  it("pauses during a hold without moving", () => {
    const { player, last, positions } = setup({ reduced: true });
    player.play(0);
    vi.advanceTimersByTime(1000);
    player.pause();
    expect(last()).toBe(1);
    vi.advanceTimersByTime(10_000);
    expect(positions).toEqual([1, 1]);
  });

  it("ignores a pause when not playing, and stops for good once destroyed", () => {
    const { player, states, positions } = setup({ reduced: true });
    player.pause();
    expect(states).toEqual([]);
    player.play(0);
    player.destroy();
    vi.advanceTimersByTime(10_000);
    expect(positions).toEqual([1]);
  });
});

describe("pausesPlayback", () => {
  it("pauses on any press or key outside the Play button", () => {
    expect(pausesPlayback({ type: "pointerdown", inButton: false })).toBe(true);
    expect(pausesPlayback({ type: "keydown", key: "ArrowRight", inButton: false })).toBe(true);
    expect(pausesPlayback({ type: "keydown", key: "t", inButton: false })).toBe(true);
  });

  it("leaves the Play button to toggle it, and ignores a modifier alone", () => {
    expect(pausesPlayback({ type: "pointerdown", inButton: true })).toBe(false);
    expect(pausesPlayback({ type: "keydown", key: " ", inButton: true })).toBe(false);
    expect(pausesPlayback({ type: "keydown", key: "Enter", inButton: true })).toBe(false);
    expect(pausesPlayback({ type: "keydown", key: "Shift", inButton: false })).toBe(false);
  });

  it("pauses when another key leaves the Play button", () => {
    expect(pausesPlayback({ type: "keydown", key: "Tab", inButton: true })).toBe(true);
  });
});
