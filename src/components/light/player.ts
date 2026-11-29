import { DWELL_MS } from "@/viewer/timeline";

export type PlayState = "paused" | "playing" | "ended";

interface PlayerOptions {
  count: number;
  fades: readonly number[]; // ms from frame i to frame i + 1
  reduced: () => boolean; // a cut instead of a crossfade
  onPosition: (position: number) => void;
  onState: (state: PlayState) => void;
}

// Timeline playback: from the frame it starts on it crossfades to the next, holds each frame for
// DWELL_MS, and ends on the last one. Started there, it replays from the first frame, which it
// holds first. Pausing settles on the nearest frame.
export const createPlayer = ({ count, fades, reduced, onPosition, onState }: PlayerOptions) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let at = 0;
  let state: PlayState = "paused";

  const set = (next: PlayState) => {
    state = next;
    onState(next);
  };
  const move = (p: number) => {
    at = p;
    onPosition(p);
  };
  const halt = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };

  const hold = (index: number) => {
    if (index >= count - 1) return set("ended");
    timer = setTimeout(() => advance(index), DWELL_MS);
  };

  const advance = (from: number) => {
    const to = from + 1;
    const ms = fades[from] ?? 0;
    if (reduced() || ms <= 0) {
      move(to);
      return hold(to);
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      move(t === 1 ? to : from + t);
      if (t < 1) frame = requestAnimationFrame(step);
      else hold(to);
    };
    frame = requestAnimationFrame(step);
  };

  return {
    play(position: number) {
      halt();
      set("playing");
      const index = Math.round(position);
      if (index >= count - 1) {
        move(0);
        hold(0);
      } else {
        at = index;
        advance(index);
      }
    },
    pause() {
      if (state !== "playing") return;
      halt();
      move(Math.round(at));
      set("paused");
    },
    state: () => state,
    destroy: halt,
  };
};

export type Player = ReturnType<typeof createPlayer>;

const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

// Whether an input event pauses playback: any pointer press or key, except a modifier held on
// its own, and a press, Enter or Space on the Play button, which toggles playback itself.
export const pausesPlayback = ({ type, key, inButton }: { type: string; key?: string; inButton: boolean }) => {
  if (type === "pointerdown") return !inButton;
  if (type !== "keydown" || MODIFIERS.has(key ?? "")) return false;
  return !(inButton && (key === "Enter" || key === " "));
};
