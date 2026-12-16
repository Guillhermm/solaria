"use client";

import { type KeyboardEvent, type PointerEvent, type Ref, useCallback, useEffect, useId, useMemo, useRef } from "react";
import { LuMove } from "react-icons/lu";
import { type FrameReadout, HUBBLE_ACS_SIDE_ARCSEC, type Rect, frameCount, frameReadout, visibleAreaPx } from "@/viewer/hubble-frame";
import type { Projection } from "./FeatureLabels";
import styles from "./HubbleFrame.module.css";

// The Hubble frame (Roman mockup, section 01): one ACS/WFC field drawn to scale on the image,
// and a readout of how much sky the view covers in those frames. Explore's paint() calls the
// painter every frame; everything is written to the DOM, so a pan never re-renders React.

export interface FrameProjection extends Projection {
  view: Rect; // the view inside the margins, in image pixels
  anchor?: { x: number; y: number }; // Story: the stop the camera aims at, in image pixels
}

export type FramePainter = (p: FrameProjection) => void;

const isFraction = (r: FrameReadout) => r.value.includes("/");

// Copy fixed by the mathematician (mockup notes): two figures, "about 1/k of a Hubble frame" below one.
export const readoutSentence = (r: FrameReadout) =>
  isFraction(r)
    ? `This view covers the sky area of about ${r.value} of a Hubble frame.`
    : `This view covers the sky area of about ${r.value} Hubble (ACS) ${r.singular ? "frame" : "frames"}.`;

export const readoutUnit = (r: FrameReadout, short = false) =>
  isFraction(r) ? "of a Hubble frame" : `Hubble${short ? "" : " (ACS)"} ${r.singular ? "frame" : "frames"}`;

// Screen pixels per arrow press on the grip; Shift moves ten times as far.
export const STEP_PX = 10;
const LIVE_MS = 700;
// What the square's tag keeps clear of: the top bar, the stop chips, the credit and the readout card.
const TAG_AVOID = "main > header > *, [data-frame-avoid], [data-credit], [data-variant=card], [data-testid=overview]";
const TAG_GAP = 6; // px between the square and its tag
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

// Desktop: the card stands at the top right unless the credit reaches under it; then it joins
// the top-left stack under the credit (its place in the DOM). Reads only: paint writes the answer.
const cardAside = (el: HTMLElement, main: HTMLElement, edge: number, r: number) => {
  const credit = el.parentElement?.querySelector("[data-credit]")?.getBoundingClientRect();
  return !credit || credit.width === 0 || credit.right + 0.5 * r <= main.clientWidth - edge - el.offsetWidth;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Options {
  width: number; // image pixels
  height: number;
  sidePx: number; // one frame's side in image pixels
  movable: boolean; // Explore: grip and arrow keys; Story: fixed on the stop
}

export const useHubbleFrame = ({ width, height, sidePx, movable }: Options) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const gripRef = useRef<HTMLButtonElement>(null);
  const readouts = useRef(new Set<HTMLElement>());
  const center = useRef<{ x: number; y: number } | null>(null);
  const last = useRef<FrameProjection | null>(null);
  const spoken = useRef("");
  const liveTimer = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number } | null>(null);
  const movableRef = useRef(movable);
  useEffect(() => {
    movableRef.current = movable;
  }, [movable]);
  useEffect(() => () => window.clearTimeout(liveTimer.current), []);

  const paint = useCallback(
    (p: FrameProjection) => {
      last.current = p;
      const { view, scale } = p;
      // Story holds it on the stop the camera aims at (the view's center when the stop has no
      // target); Explore opens it there and then leaves it where the user puts it.
      if (!movableRef.current || !center.current) center.current = p.anchor ? { ...p.anchor } : { x: view.x + view.width / 2, y: view.y + view.height / 2 };
      const c = center.current;
      const half = sidePx / 2;
      const side = sidePx * scale;
      const tl = p.toScreen(c.x - half, c.y - half);
      const box = boxRef.current;
      const grip = gripRef.current;
      const main = (box ?? grip ?? [...readouts.current][0])?.closest("main") ?? null;

      // Every read first, then every write, so a frame forces one layout at most.
      const r = rem();
      const edge = main ? parseFloat(getComputedStyle(main).getPropertyValue("--edge")) * r || 12 : 12;

      // The tag sits above the square at its left; where the top bar or a stop's chip is in the
      // way it tries below, then flush with the right edge, above and below.
      let place = "";
      let push = 0;
      const tag = box?.querySelector<HTMLElement>("[data-part=tag]");
      if (tag && main) {
        const avoid = [...main.querySelectorAll<HTMLElement>(TAG_AVOID)]
          .filter((el) => getComputedStyle(el).visibility !== "hidden")
          .map((el) => el.getBoundingClientRect())
          .filter((b) => b.width > 0);
        const w = tag.offsetWidth;
        const h = tag.offsetHeight;
        // Covered area in px²; where every spot is covered the tag takes the least covered one.
        const hits = (x: number, y: number) =>
          avoid.reduce((sum, b) => sum + Math.max(0, Math.min(x + w, b.right) - Math.max(x, b.left)) * Math.max(0, Math.min(y + h, b.bottom) - Math.max(y, b.top)), 0);
        const above = tl.y - h - TAG_GAP;
        const under = tl.y + side + TAG_GAP;
        const end = tl.x + side - w;
        // Then inside a large square's top corners; a square smaller than the current stop's ticks
        // puts the tag beyond them as a last resort.
        const ticks = main.querySelector<HTMLElement>("[data-frame-ticks]")?.getBoundingClientRect();
        const upBy = ticks ? Math.max(0, above + h + TAG_GAP - ticks.top) : 0;
        const downBy = ticks ? Math.max(0, ticks.bottom + TAG_GAP - under) : 0;
        const options: [string, number, number, number][] = [
          ["", tl.x, above, 0],
          ["below", tl.x, under, 0],
          ["end", end, above, 0],
          ["below end", end, under, 0],
          ...(side > w + 2 * TAG_GAP + 2 * h ? ([["inside end", end - TAG_GAP, tl.y + TAG_GAP, 0], ["inside", tl.x + TAG_GAP, tl.y + TAG_GAP, 0]] as [string, number, number, number][]) : []),
          ["", tl.x, above - upBy, upBy],
          ["below", tl.x, under + downBy, downBy],
          ["end", end, above - upBy, upBy],
          ["below end", end, under + downBy, downBy],
        ];
        let least = Infinity;
        for (const [name, x, y, by] of options) {
          const covered = hits(x, y);
          if (covered < least) [least, place, push] = [covered, name, by];
          if (covered === 0) break;
        }
      }

      const aside = new Map<HTMLElement, boolean>();
      if (main) for (const el of readouts.current) if (el.dataset.variant === "card") aside.set(el, cardAside(el, main, edge, r));

      // On the frame's bottom-right corner; a square smaller than the grip gets it beside the
      // corner instead, so the square stays in sight. Kept inside the view and one gutter clear
      // of the view controls.
      let gripAt: { x: number; y: number } | null = null;
      if (grip) {
        const size = grip.offsetWidth;
        const face = grip.firstElementChild instanceof HTMLElement ? grip.firstElementChild.offsetWidth : size;
        const pad = (size - face) / 2;
        const corner = p.toScreen(c.x + half, c.y + half);
        const out = side < 2 * face ? face / 2 + TAG_GAP : 0;
        const a = p.toScreen(view.x, view.y);
        const b = p.toScreen(view.x + view.width, view.y + view.height);
        let x = clamp(corner.x + out - size / 2, a.x, b.x - size);
        const y = clamp(corner.y + out - size / 2, a.y, b.y - size);
        const controls = main?.querySelector("[role=group][aria-label='View controls']")?.getBoundingClientRect();
        if (controls && controls.width > 0 && x + size - pad + edge > controls.left && x < controls.right && y + size > controls.top && y < controls.bottom)
          x = controls.left - edge - size + pad;
        gripAt = { x, y };
      }

      if (box) {
        box.style.translate = `${tl.x.toFixed(1)}px ${tl.y.toFixed(1)}px`;
        box.style.width = box.style.height = `${side.toFixed(1)}px`;
        box.style.visibility = "visible";
        box.dataset.cx = c.x.toFixed(0);
        box.dataset.cy = c.y.toFixed(0);
        if (place) box.dataset.tag = place;
        else delete box.dataset.tag;
        box.style.setProperty("--tag-push", `${push.toFixed(1)}px`);
      }
      const inside =
        view.x >= c.x - half && view.y >= c.y - half && view.x + view.width <= c.x + half && view.y + view.height <= c.y + half;
      const fr = frameReadout(frameCount(visibleAreaPx(view, width, height), sidePx));
      const sentence = readoutSentence(fr);
      for (const el of readouts.current) {
        const short = el.dataset.variant === "grip";
        const n = el.querySelector<HTMLElement>("[data-part=n]");
        const unit = el.querySelector<HTMLElement>("[data-part=unit]");
        const note = el.querySelector<HTMLElement>("[data-part=inside]");
        const shown = el.querySelector<HTMLElement>("[data-part=sentence]");
        if (shown) shown.textContent = sentence;
        if (n) n.textContent = `≈ ${fr.value}`;
        if (unit) unit.textContent = readoutUnit(fr, short);
        if (note) note.hidden = !inside;
        el.dataset.value = fr.value;
        if (aside.has(el)) el.toggleAttribute("data-aside", aside.get(el));
      }
      if (sentence !== spoken.current) {
        window.clearTimeout(liveTimer.current);
        // Polite and only once the view settles: a pan must not read out every figure it passes.
        liveTimer.current = window.setTimeout(() => {
          spoken.current = sentence;
          for (const el of readouts.current) {
            const live = el.querySelector<HTMLElement>("[data-part=live]");
            if (live) live.textContent = sentence;
          }
        }, LIVE_MS);
      }
      if (grip && gripAt) {
        grip.style.translate = `${gripAt.x.toFixed(1)}px ${gripAt.y.toFixed(1)}px`;
        grip.style.visibility = "visible";
      }
    },
    [width, height, sidePx],
  );

  // Moves the frame by screen pixels and repaints at once from the last projection.
  const nudge = useCallback(
    (dx: number, dy: number, from = center.current) => {
      const p = last.current;
      if (!p || !from) return;
      center.current = { x: clamp(from.x + dx / p.scale, 0, width), y: clamp(from.y + dy / p.scale, 0, height) };
      paint(p);
    },
    [paint, width, height],
  );

  const reset = useCallback(() => {
    center.current = null;
    spoken.current = "";
    window.clearTimeout(liveTimer.current);
  }, []);

  const readoutRef = useCallback((el: HTMLElement | null) => {
    // React 19 calls the cleanup this returns when the element leaves.
    if (!el) return;
    readouts.current.add(el);
    return () => {
      readouts.current.delete(el);
    };
  }, []);

  const gripHandlers = useMemo(
    () => ({
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        if (!center.current) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: center.current.x, cy: center.current.y };
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        nudge(e.clientX - d.x, e.clientY - d.y, { x: d.cx, y: d.cy });
      },
      onPointerUp: () => {
        drag.current = null;
      },
      onPointerCancel: () => {
        drag.current = null;
      },
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
        const step = e.shiftKey ? STEP_PX * 10 : STEP_PX;
        const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!d || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        e.stopPropagation();
        nudge(d[0], d[1]);
      },
    }),
    [nudge],
  );

  return { paint, reset, boxRef, gripRef, readoutRef, gripHandlers };
};

export type GripHandlers = ReturnType<typeof useHubbleFrame>["gripHandlers"];

// The square, under the top bar and the panels; placed every frame, never takes a gesture.
export const HubbleBox = ({ boxRef }: { boxRef: Ref<HTMLDivElement> }) => (
  <div className={styles.layer} data-theme="dark" aria-hidden>
    <div ref={boxRef} className={styles.box} data-testid="hubble-frame">
      <span className={`${styles.corner} ${styles.c1}`} />
      <span className={`${styles.corner} ${styles.c2}`} />
      <span className={`${styles.corner} ${styles.c3}`} />
      <span className={`${styles.corner} ${styles.c4}`} />
      <span className={styles.tag} data-part="tag">
        <span className={styles.wide}>Hubble ACS/WFC field · {HUBBLE_ACS_SIDE_ARCSEC}″</span>
        <span className={styles.narrow}>Hubble ACS field</span>
      </span>
    </div>
  </div>
);

// Explore only: after the panels in the tab order, so it follows the view controls.
export const HubbleGrip = ({ gripRef, handlers }: { gripRef: Ref<HTMLButtonElement>; handlers: GripHandlers }) => {
  const hint = useId();
  return (
  <button
    ref={gripRef}
    type="button"
    className={styles.grip}
    data-theme="dark"
    data-testid="hubble-grip"
    aria-label="Move the Hubble frame"
    aria-describedby={hint}
    {...handlers}
  >
    <span className={styles.gripFace} aria-hidden>
      <LuMove />
    </span>
    <span id={hint} className={styles.visuallyHidden}>
      Drag, or use the arrow keys. Shift moves it farther.
    </span>
  </button>
  );
};

// "card": desktop, under the top bar on the right. "grip": the phone sheet's header row.
export const HubbleReadout = ({ readoutRef, variant, className = "" }: { readoutRef: Ref<HTMLElement>; variant: "card" | "grip"; className?: string }) =>
  variant === "card" ? (
    <section ref={readoutRef} className={`${styles.card} ${className}`} data-variant="card" data-testid="hubble-readout" aria-label="Hubble frame readout">
      <p className={styles.eyebrow}>This view</p>
      <p className={styles.big} aria-hidden>
        <span className={styles.n} data-part="n" />
        <span data-part="unit" />
      </p>
      <p className={styles.sentence} data-part="sentence" aria-hidden />
      <p className={styles.visuallyHidden} data-part="live" aria-live="polite" />
      <p className={styles.inside} data-part="inside" hidden>
        The view is inside one Hubble frame.
      </p>
    </section>
  ) : (
    <span ref={readoutRef} className={styles.gripReadout} data-variant="grip" data-testid="hubble-readout-grip">
      <span aria-hidden>
        <span className={styles.n} data-part="n" /> <span className={styles.gripUnit} data-part="unit" />
      </span>
      <span className={styles.visuallyHidden} data-part="live" aria-live="polite" />
    </span>
  );
