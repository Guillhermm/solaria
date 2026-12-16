"use client";

import { type KeyboardEvent, type PointerEvent, type Ref, useCallback, useEffect, useId, useMemo, useRef } from "react";
import { LuMove } from "react-icons/lu";
import { type FrameReadout, HUBBLE_ACS_SIDE_ARCSEC, type Rect, cellAt, frameCount, frameReadout, gridOpacity, gridPath, hoverOn, reachesEdge, visibleAreaPx } from "@/viewer/hubble-frame";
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

// Validated qualifier (as on /roman and Home): the count includes the mosaics' no-data blocks.
export const EDGES = "(incl. black edges)";

// Copy fixed by the mathematician (mockup notes): two figures, "about 1/k of a Hubble frame" below one.
// edges: the view reaches the image's outer edge, so the count includes the black no-data blocks.
export const readoutSentence = (r: FrameReadout, edges = false) =>
  `This view covers the sky area of about ${r.value} ${isFraction(r) ? "of a Hubble frame" : `Hubble (ACS) ${r.singular ? "frame" : "frames"}`}${edges ? ` ${EDGES}` : ""}.`;

export const readoutUnit = (r: FrameReadout, short = false) =>
  isFraction(r) ? "of a Hubble frame" : `Hubble${short ? "" : " (ACS)"} ${r.singular ? "frame" : "frames"}`;

// Screen pixels per arrow press on the grip; Shift moves ten times as far.
export const STEP_PX = 10;
const LIVE_MS = 700;
// What the square's tag keeps clear of: the top bar, the stop chips, the credit and the readout card.
const TAG_AVOID = "main > header > *, [data-frame-avoid], [data-credit], [data-variant=card], [data-testid=overview]";
const TAG_GAP = 6; // px between the square and its tag
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

// Desktop: the card stands at the top right, else in the top-left stack under the credit (its
// place in the DOM), else at the right under the credit's foot, whichever first keeps
// CARD_CLEAR px from the credit, the overview card and the view controls; where none does, the
// one that covers least. Reads only: paint writes the answer.
const CARD_CLEAR = 8;
const CARD_AVOID = "[data-credit], [data-testid=overview], [role=group][aria-label='View controls']";
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export const coveredArea = (card: Box, obstacles: readonly Box[], clear = CARD_CLEAR) =>
  obstacles.reduce(
    (sum, b) =>
      sum +
      Math.max(0, Math.min(card.right, b.right + clear) - Math.max(card.left, b.left - clear)) *
        Math.max(0, Math.min(card.bottom, b.bottom + clear) - Math.max(card.top, b.top - clear)),
    0,
  );
// The first candidate clear of every obstacle, else the least covered; ties keep the first.
export const pickPlace = (candidates: readonly Box[], obstacles: readonly Box[]) => {
  let best = 0;
  let least = Infinity;
  candidates.forEach((c, i) => {
    const a = coveredArea(c, obstacles);
    if (a < least) [least, best] = [a, i];
  });
  return best;
};
const cardAside = (el: HTMLElement, main: HTMLElement, edge: number, r: number) => {
  const stack = el.parentElement;
  if (!stack) return { aside: true, top: null };
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const top = stack.getBoundingClientRect().top;
  const right = main.getBoundingClientRect().right - edge;
  // In the stack the card follows the last shown item before it, 0.5rem below.
  let prev = el.previousElementSibling;
  while (prev && prev.getBoundingClientRect().height === 0) prev = prev.previousElementSibling;
  const p = prev?.getBoundingClientRect();
  const stackTop = p ? p.bottom + 0.5 * r : top;
  const left = (p ?? stack.getBoundingClientRect()).left;
  const obstacles = [...main.querySelectorAll<HTMLElement>(CARD_AVOID)]
    .filter((o) => o !== el && !o.contains(el))
    .map((o) => o.getBoundingClientRect())
    .filter((b) => b.width > 0 && b.height > 0);
  const aside = { left: right - w, top, right, bottom: top + h };
  const stacked = { left, top: stackTop, right: left + w, bottom: stackTop + h };
  const under = { left: right - w, top: stackTop, right, bottom: stackTop + h };
  const place = pickPlace([aside, stacked, under], obstacles);
  return { aside: place !== 1, top: place === 2 ? stackTop : null };
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Options {
  width: number; // image pixels
  height: number;
  sidePx: number; // one frame's side in image pixels
  movable: boolean; // Explore: grip and arrow keys; Story: fixed on the stop
  grid?: boolean; // the grid state: every cell is one frame; no square, tag or grip
  hover?: boolean; // grid hover for a desktop pointer (never in a kiosk)
}

interface Pointer {
  x: number; // client px
  y: number;
  type: string;
  buttons: number;
  overCanvas: boolean;
}

const rectPath = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  `M${a.x.toFixed(1)} ${a.y.toFixed(1)}H${b.x.toFixed(1)}V${b.y.toFixed(1)}H${a.x.toFixed(1)}Z`;

export const useHubbleFrame = ({ width, height, sidePx, movable, grid = false, hover = false }: Options) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<SVGPathElement>(null);
  const dimRef = useRef<SVGPathElement>(null);
  const cellRef = useRef<SVGPathElement>(null);
  const pointer = useRef<Pointer | null>(null);
  const hoverFrame = useRef(0);
  const gripRef = useRef<HTMLButtonElement>(null);
  const readouts = useRef(new Set<HTMLElement>());
  const center = useRef<{ x: number; y: number } | null>(null);
  const last = useRef<FrameProjection | null>(null);
  const spoken = useRef("");
  const liveTimer = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cy: number } | null>(null);
  const movableRef = useRef(movable);
  const gridOn = useRef(grid);
  useEffect(() => {
    movableRef.current = movable;
    gridOn.current = grid;
  }, [movable, grid]);
  useEffect(() => () => window.clearTimeout(liveTimer.current), []);

  // Grid hover: the cell under the pointer gets the tagged cell's outline, the rest of the image
  // dims. Decorative; it reads the last projection, so the image can move under a still pointer.
  const paintHover = useCallback(
    (p: FrameProjection | null, rect?: DOMRect) => {
      const lines = gridRef.current;
      const svg = lines?.ownerSVGElement;
      const dim = dimRef.current;
      const out = cellRef.current;
      if (!svg || !dim || !out) return;
      const pt = pointer.current;
      const box = pt && p ? (rect ?? svg.getBoundingClientRect()) : null;
      const cellPx = p ? sidePx * p.scale : 0;
      const on =
        !!pt && !!p && !!box &&
        hoverOn({ canHover: window.matchMedia("(hover: hover)").matches, pointerType: pt.type, buttons: pt.buttons, overCanvas: pt.overCanvas, cellPx });
      const cell = on ? cellAt(pt!.x - box!.left, pt!.y - box!.top, p!.toScreen(0, 0), p!.scale, width, height, sidePx) : null;
      if (!cell || !p) {
        svg.removeAttribute("data-hover");
        return;
      }
      const { view } = p;
      const x0 = Math.max(view.x, 0);
      const y0 = Math.max(view.y, 0);
      const x1 = Math.min(view.x + view.width, width);
      const y1 = Math.min(view.y + view.height, height);
      const cx0 = Math.max(cell.x, x0);
      const cy0 = Math.max(cell.y, y0);
      const cx1 = Math.min(cell.x + cell.width, x1);
      const cy1 = Math.min(cell.y + cell.height, y1);
      if (!(cx1 > cx0 && cy1 > cy0)) {
        svg.removeAttribute("data-hover");
        return;
      }
      const hole = rectPath(p.toScreen(cx0, cy0), p.toScreen(cx1, cy1));
      dim.setAttribute("d", rectPath(p.toScreen(x0, y0), p.toScreen(x1, y1)) + hole);
      out.setAttribute("d", rectPath(p.toScreen(cell.x, cell.y), p.toScreen(cell.x + cell.width, cell.y + cell.height)));
      svg.dataset.cell = `${cell.x / sidePx},${cell.y / sidePx}`;
      svg.setAttribute("data-hover", "");
    },
    [width, height, sidePx],
  );

  useEffect(() => {
    if (!grid || !hover) {
      pointer.current = null;
      return;
    }
    const main = gridRef.current?.closest("main");
    if (!main) return;
    const track = (e: globalThis.PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      // Over the image itself only: its canvas, not a marker, label, chip, panel or control.
      const overCanvas = !!t && (t.tagName === "CANVAS" || t.classList.contains("openseadragon-canvas"));
      pointer.current = { x: e.clientX, y: e.clientY, type: e.pointerType, buttons: e.buttons, overCanvas };
      if (!hoverFrame.current)
        hoverFrame.current = requestAnimationFrame(() => {
          hoverFrame.current = 0;
          paintHover(last.current);
        });
    };
    const leave = () => {
      pointer.current = null;
      paintHover(last.current);
    };
    const opts = { passive: true } as const;
    main.addEventListener("pointermove", track, opts);
    main.addEventListener("pointerdown", track, opts);
    main.addEventListener("pointerup", track, opts);
    main.addEventListener("pointerleave", leave, opts);
    return () => {
      main.removeEventListener("pointermove", track);
      main.removeEventListener("pointerdown", track);
      main.removeEventListener("pointerup", track);
      main.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(hoverFrame.current);
      hoverFrame.current = 0;
      pointer.current = null;
    };
  }, [grid, hover, paintHover]);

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
      const lines = gridRef.current;
      const main = (box ?? grip ?? lines ?? [...readouts.current][0])?.closest("main") ?? null;

      // Every read first, then every write, so a frame forces one layout at most.
      const r = rem();
      const hoverRect = lines && pointer.current ? lines.ownerSVGElement?.getBoundingClientRect() : undefined;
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

      const aside = new Map<HTMLElement, { aside: boolean; top: number | null }>();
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

      // The grid: locked to the image's pixels, clipped to the image, faded by its cell's size.
      if (lines) {
        lines.setAttribute("d", gridPath(view, width, height, sidePx, p.toScreen, window.devicePixelRatio || 1));
        lines.style.strokeOpacity = gridOpacity(side).toFixed(3);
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
      const edges = reachesEdge(view, width, height);
      const sentence = readoutSentence(fr, edges);
      for (const el of readouts.current) {
        const short = el.dataset.variant === "grip";
        const n = el.querySelector<HTMLElement>("[data-part=n]");
        const unit = el.querySelector<HTMLElement>("[data-part=unit]");
        const note = el.querySelector<HTMLElement>("[data-part=inside]");
        const shown = el.querySelector<HTMLElement>("[data-part=sentence]");
        if (shown) shown.textContent = sentence;
        if (n) n.textContent = `≈ ${fr.value}`;
        if (unit) unit.textContent = readoutUnit(fr, short);
        if (note) note.hidden = !inside || gridOn.current;
        const qualifier = el.querySelector<HTMLElement>("[data-part=edges]");
        if (qualifier) qualifier.hidden = !edges;
        el.toggleAttribute("data-edges", edges);
        el.dataset.value = fr.value;
        const at = aside.get(el);
        if (at) {
          el.toggleAttribute("data-aside", at.aside);
          if (at.top === null) el.style.removeProperty("--card-top");
          else el.style.setProperty("--card-top", `${at.top.toFixed(0)}px`);
        }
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
      if (lines) paintHover(p, hoverRect);
    },
    [width, height, sidePx, paintHover],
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

  // Hidden: the next showing speaks again. The square keeps its place for when the cycle comes
  // back round (grid spec); another image starts it at the view center.
  const reset = useCallback(() => {
    spoken.current = "";
    window.clearTimeout(liveTimer.current);
  }, []);
  useEffect(() => {
    center.current = null;
  }, [width, height, sidePx]);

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

  return { paint, reset, boxRef, gridRef, dimRef, cellRef, gripRef, readoutRef, gripHandlers };
};

export type GripHandlers = ReturnType<typeof useHubbleFrame>["gripHandlers"];

// The square or the grid, under the top bar and the panels; placed every frame, never takes a gesture.
export const HubbleBox = ({
  boxRef,
  gridRef,
  dimRef,
  cellRef,
  grid = false,
}: {
  boxRef: Ref<HTMLDivElement>;
  gridRef?: Ref<SVGPathElement>;
  dimRef?: Ref<SVGPathElement>;
  cellRef?: Ref<SVGPathElement>;
  grid?: boolean;
}) => (
  <div className={styles.layer} data-theme="dark" aria-hidden>
    {grid ? (
      <svg className={styles.grid} data-testid="hubble-grid">
        <path ref={dimRef} className={styles.dim} fillRule="evenodd" />
        <path ref={gridRef} className={styles.lines} data-testid="hubble-grid-lines" />
        <path ref={cellRef} className={styles.hoverCell} data-testid="hubble-hover-cell" />
      </svg>
    ) : (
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
    )}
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
// grid: the card adds the legend line; the phone row puts a cell glyph before the figure.
export const HubbleReadout = ({
  readoutRef,
  variant,
  className = "",
  grid = false,
}: {
  readoutRef: Ref<HTMLElement>;
  variant: "card" | "grip";
  className?: string;
  grid?: boolean;
}) =>
  variant === "card" ? (
    <section ref={readoutRef} className={`${styles.card} ${className}`} data-variant="card" data-testid="hubble-readout" aria-label="Hubble frame readout">
      <p className={styles.eyebrow}>This view</p>
      <p className={styles.big} aria-hidden>
        <span className={styles.n} data-part="n" />
        <span data-part="unit" />
        {/* Short screens drop the sentence; the qualifier then rides with the unit. */}
        <span className={styles.unitEdges} data-part="edges" hidden>
          {EDGES}
        </span>
      </p>
      <p className={styles.sentence} data-part="sentence" aria-hidden />
      <p className={styles.visuallyHidden} data-part="live" aria-live="polite" />
      {grid && (
        <p className={styles.legend} data-testid="hubble-legend">
          <i aria-hidden />= 1 Hubble (ACS) frame
        </p>
      )}
      <p className={styles.inside} data-part="inside" hidden>
        The view is inside one Hubble frame.
      </p>
    </section>
  ) : (
    <span ref={readoutRef} className={styles.gripReadout} data-variant="grip" data-testid="hubble-readout-grip">
      <span aria-hidden>
        {grid && <i className={styles.cell} data-testid="hubble-cell-glyph" />}
        <span className={styles.n} data-part="n" /> <span className={styles.gripUnit} data-part="unit" />
        <span className={`${styles.gripUnit} ${styles.gripEdges}`} data-part="edges" hidden>
          {" "}
          {EDGES}
        </span>
      </span>
      <span className={styles.visuallyHidden} data-part="live" aria-live="polite" />
    </span>
  );
