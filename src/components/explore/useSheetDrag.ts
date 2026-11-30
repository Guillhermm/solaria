import { type PointerEvent, useEffect, useRef } from "react";
import { dragDirection } from "@/viewer/sheet";

// Vertical drag on the sheet's grip. The sheet follows the finger downward only (a bottom
// sheet moved up would open a gap under it); on release a long enough drag becomes a step.
// The move and release are followed on the window, not with pointer capture: a capture would
// retarget the click of a tap on a button inside the grip (Expand, What differs?) to the grip.
export const useSheetDrag = (sheet: () => HTMLElement | null, onStep: (direction: "up" | "down") => void) => {
  const dragged = useRef(false);
  const stop = useRef<() => void>(() => {});

  useEffect(() => () => stop.current(), []);

  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      stop.current();
      const start = e.clientY;
      const id = e.pointerId;
      dragged.current = false;
      // Follow the finger without the sheet's easing.
      const el = sheet();
      if (el) el.style.transition = "none";

      const move = (m: globalThis.PointerEvent) => {
        if (m.pointerId !== id) return;
        const dy = m.clientY - start;
        if (Math.abs(dy) > 6) dragged.current = true;
        const s = sheet();
        if (s) s.style.transform = `translateY(${Math.max(0, dy)}px)`;
      };
      const end = (u: globalThis.PointerEvent) => {
        if (u.pointerId !== id) return;
        stop.current();
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const direction = dragDirection(u.clientY - start, 2.5 * rem);
        const s = sheet();
        if (s) {
          s.style.transform = "";
          s.style.transition = "";
        }
        if (direction) onStep(direction);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      stop.current = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
        stop.current = () => {};
      };
    },
    // A click that ends a drag is not a tap.
    wasDrag: () => {
      const was = dragged.current;
      dragged.current = false;
      return was;
    },
  };
};
