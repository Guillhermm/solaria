"use client";

import { type Ref, useCallback, useEffect, useRef } from "react";
import { type FrameReadout, type Rect, cellAt, frameCount, frameReadout, gridOpacity, gridPath, hoverOn, reachesEdge, visibleAreaPx } from "@/viewer/hubble-frame";
import type { Projection } from "./FeatureLabels";
import { type Coverage, dataAreaPx, loadCoverage } from "@/viewer/coverage";
import styles from "./HubbleFrame.module.css";

// The Hubble frame grid (Roman mockup, section 01): the image cut into ACS/WFC fields drawn to
// scale, and a readout of how much sky the view covers in those frames. Explore's paint() calls the
// painter every frame; everything is written to the DOM, so a pan never re-renders React.

export interface FrameProjection extends Projection {
  view: Rect; // the view inside the margins, in image pixels
}

export type FramePainter = (p: FrameProjection) => void;

const isFraction = (r: FrameReadout) => r.value.includes("/");

// Validated qualifier, only for the fallback count of the full rectangle (coverage.png missing):
// it then includes the mosaics' no-data blocks.
export const EDGES = "(incl. black edges)";

// Copy fixed by the mathematician (mockup notes): "about 1/k of a Hubble frame" below one; three
// figures above (frameReadout).
// edges: the view reaches the image's outer edge, so the count includes the black no-data blocks.
// A view with no sky data (all no-data blocks, or off the image) says so instead of "about 0".
export const readoutSentence = (r: FrameReadout, edges = false) =>
  r.value === "0"
    ? "This view covers no sky area with data."
    : `This view covers the sky area of about ${r.value} ${isFraction(r) ? "of a Hubble frame" : `Hubble (ACS) ${r.singular ? "frame" : "frames"}`}${edges ? ` ${EDGES}` : ""}.`;

export const readoutUnit = (r: FrameReadout, short = false) =>
  isFraction(r) ? "of a Hubble frame" : `Hubble${short ? "" : " (ACS)"} ${r.singular ? "frame" : "frames"}`;

const LIVE_MS = 700;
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

interface Options {
  width: number; // image pixels
  height: number;
  sidePx: number; // one frame's side in image pixels
  shown?: boolean; // the grid is on screen
  hover?: boolean; // grid hover for a desktop pointer (never in a kiosk)
  // The image's coverage.png: fetched the first time the grid shows, so the count leaves out the
  // black areas with no data. Until it loads, or if it fails, the full rectangle is counted.
  coverageUrl?: string;
  load?: typeof loadCoverage;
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

export const useHubbleFrame = ({ width, height, sidePx, shown = false, hover = false, coverageUrl, load = loadCoverage }: Options) => {
  const gridRef = useRef<SVGPathElement>(null);
  const dimRef = useRef<SVGPathElement>(null);
  const cellRef = useRef<SVGPathElement>(null);
  const pointer = useRef<Pointer | null>(null);
  const hoverFrame = useRef(0);
  const readouts = useRef(new Set<HTMLElement>());
  const last = useRef<FrameProjection | null>(null);
  const spoken = useRef("");
  const liveTimer = useRef(0);
  // The loaded map, keyed by its URL; null when it failed.
  const coverage = useRef<{ url: string; cov: Coverage | null } | null>(null);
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
    if (!shown || !hover) {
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
  }, [shown, hover, paintHover]);

  const paint = useCallback(
    (p: FrameProjection) => {
      last.current = p;
      const { view, scale } = p;
      const lines = gridRef.current;
      const main = (lines ?? [...readouts.current][0])?.closest("main") ?? null;

      // Every read first, then every write, so a frame forces one layout at most.
      const r = rem();
      const hoverRect = lines && pointer.current ? lines.ownerSVGElement?.getBoundingClientRect() : undefined;
      const edge = main ? parseFloat(getComputedStyle(main).getPropertyValue("--edge")) * r || 12 : 12;

      const aside = new Map<HTMLElement, { aside: boolean; top: number | null }>();
      if (main) for (const el of readouts.current) if (el.dataset.variant === "card") aside.set(el, cardAside(el, main, edge, r));

      // The grid: locked to the image's pixels, clipped to the image, faded by its cell's size.
      if (lines) {
        lines.setAttribute("d", gridPath(view, width, height, sidePx, p.toScreen, window.devicePixelRatio || 1));
        lines.style.strokeOpacity = gridOpacity(sidePx * scale).toFixed(3);
      }
      const cov = coverage.current && coverage.current.url === coverageUrl ? coverage.current.cov : null;
      const fr = frameReadout(frameCount(cov ? dataAreaPx(view, width, height, cov) : visibleAreaPx(view, width, height), sidePx));
      const edges = !cov && fr.value !== "0" && reachesEdge(view, width, height);
      const sentence = readoutSentence(fr, edges);
      for (const el of readouts.current) {
        const short = el.dataset.variant === "grip";
        const n = el.querySelector<HTMLElement>("[data-part=n]");
        const unit = el.querySelector<HTMLElement>("[data-part=unit]");
        const text = el.querySelector<HTMLElement>("[data-part=sentence]");
        if (text) text.textContent = sentence;
        if (n) n.textContent = fr.value === "0" ? "0" : `≈ ${fr.value}`;
        if (unit) unit.textContent = readoutUnit(fr, short);
        const qualifier = el.querySelector<HTMLElement>("[data-part=edges]");
        if (qualifier) qualifier.hidden = !edges;
        el.toggleAttribute("data-edges", edges);
        el.dataset.count = cov ? "data" : "rectangle";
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
      if (lines) paintHover(p, hoverRect);
    },
    [width, height, sidePx, paintHover, coverageUrl],
  );

  // First showing of an image's grid: fetch its coverage once, then repaint from the last view.
  useEffect(() => {
    if (!shown || !coverageUrl || coverage.current?.url === coverageUrl) return;
    let live = true;
    coverage.current = { url: coverageUrl, cov: null };
    load(coverageUrl, width, height).then(
      (cov) => {
        if (!live || coverage.current?.url !== coverageUrl) return;
        coverage.current = { url: coverageUrl, cov };
        if (last.current) paint(last.current);
      },
      () => {
        // Stays null: the full rectangle with its qualifier.
      },
    );
    return () => {
      live = false;
      // Unmounted or switched before it arrived: the next showing asks again.
      if (coverage.current?.url === coverageUrl && coverage.current.cov === null) coverage.current = null;
    };
  }, [shown, coverageUrl, width, height, load, paint]);

  // Hidden: the next showing speaks again.
  const reset = useCallback(() => {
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

  return { paint, reset, gridRef, dimRef, cellRef, readoutRef };
};

// The grid, under the top bar and the panels; drawn every frame, never takes a gesture.
export const HubbleGrid = ({
  gridRef,
  dimRef,
  cellRef,
}: {
  gridRef: Ref<SVGPathElement>;
  dimRef: Ref<SVGPathElement>;
  cellRef: Ref<SVGPathElement>;
}) => (
  <div className={styles.layer} data-theme="dark" aria-hidden>
    <svg className={styles.grid} data-testid="hubble-grid">
      <path ref={dimRef} className={styles.dim} fillRule="evenodd" />
      <path ref={gridRef} className={styles.lines} data-testid="hubble-grid-lines" />
      <path ref={cellRef} className={styles.hoverCell} data-testid="hubble-hover-cell" />
    </svg>
  </div>
);

// "card": desktop, under the top bar on the right. "grip": the phone sheet's header row.
// The card ends with the grid's legend; the phone row puts a cell glyph before the figure.
export const HubbleReadout = ({
  readoutRef,
  variant,
  className = "",
}: {
  readoutRef: Ref<HTMLElement>;
  variant: "card" | "grip";
  className?: string;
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
      <p className={styles.legend} data-testid="hubble-legend">
        <i aria-hidden />= 1 Hubble (ACS) frame
      </p>
    </section>
  ) : (
    <span ref={readoutRef} className={styles.gripReadout} data-variant="grip" data-testid="hubble-readout-grip">
      <span aria-hidden>
        <i className={styles.cell} data-testid="hubble-cell-glyph" />
        <span className={styles.n} data-part="n" /> <span className={styles.gripUnit} data-part="unit" />
        <span className={`${styles.gripUnit} ${styles.gripEdges}`} data-part="edges" hidden>
          {" "}
          {EDGES}
        </span>
      </span>
      <span className={styles.visuallyHidden} data-part="live" aria-live="polite" />
    </span>
  );
