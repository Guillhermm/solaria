"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LuPause, LuPlay, LuRotateCcw } from "react-icons/lu";
import { useBarEdges } from "@/components/compare/useBarEdges";
import compare from "@/components/compare/Compare.module.css";
import { nearestStop, positionFromPointer, railKey } from "@/viewer/light";
import { fitLabels, fractionOf, headlineDate, positionAt, railPriority } from "@/viewer/timeline";
import CreditRow from "@/components/compare/CreditRow";
import styles from "./Light.module.css";
import { createPlayer, pausesPlayback, type Player } from "./player";

export interface RailStop {
  label: string; // "171 Å", as the manifest states it; a frame's own label on a timeline
  region?: string; // "extreme ultraviolet", when the manifest states it
  valueText: string; // "171 angstroms, extreme ultraviolet"
  date?: string; // a timeline frame's date, as the manifest states it
  note?: boolean; // a timeline frame with a caveat
}

// A Timeline rail: stops placed in proportion to time, and the long intervals among them.
export interface TimeRail {
  at: number[]; // each stop's place on the rail, 0 to 1
  gaps: { from: number; days: number }[];
  years: number[]; // where each year begins, 0 to 1
  fades?: number[]; // playback's crossfade from each frame to the next, in ms; absent: no Play
}

interface LightBarProps {
  stops: RailStop[]; // rail order
  position: number; // 0 to stops.length - 1; whole numbers at a stop
  onPosition: (position: number) => void;
  showing: string; // the nearest band's image title
  shows?: string; // the nearest band's validated note, when it has one
  draft: boolean;
  credits: string[]; // of the bands on screen, one per distinct line
  compact?: boolean; // Story: on a phone only the rail shows, since the stop card says the rest
  time?: TimeRail; // Timeline; Light leaves it out and keeps even columns
  caveat?: string; // the current frame's note
  trend?: string; // what the frames show together
  onFullCredit?: () => void; // opens About at the credit
  children?: React.ReactNode; // the "What differs?" control
}

const SETTLE_MS = 160;
const REDUCED = "(prefers-reduced-motion: reduce)";

// design.md 5.7 and 7.4: a neutral rail with a tick and a text label per band, ordered by
// wavelength, as a WAI-ARIA slider. A pointer drags through the crossfade between two
// neighbors and settles on the nearer stop when let go; the keyboard goes stop to stop.
const LightBar = ({ stops, position, onPosition, showing, shows, draft, credits, compact, time, caveat, trend, onFullCredit, children }: LightBarProps) => {
  const ref = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const dragging = useRef(false);
  const settle = useRef(0);
  const count = stops.length;
  const band = nearestStop(position, count);
  const at = time?.at;
  useBarEdges(ref);

  useEffect(() => () => cancelAnimationFrame(settle.current), []);

  // Rail labels that would touch give way: first every year goes to two digits, then labels drop,
  // the rest before the gap's length, which goes last; the current frame, the ends and the years
  // either side of a gap always stay. Measured, so it holds at any bar width, font and theme.
  const atKey = at?.join(" ");
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!atKey || !rail) return;
    const measure = () => {
      const els = [...rail.querySelectorAll<HTMLElement>("[data-rail-label]")];
      // A phone keeps both ends first and packs labels closer.
      const phone = window.matchMedia("(max-width: 40rem)").matches;
      const boxes = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, priority: phone && el.dataset.edge ? -1 : Number(el.dataset.priority) };
      });
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      return { els, show: fitLabels(boxes, (phone ? 0.25 : 0.5) * rem), boxes };
    };
    const fit = () => {
      rail.removeAttribute("data-two");
      rail.removeAttribute("data-terse");
      let r = measure();
      const dropped = r.show.some((s, i) => !s && r.boxes[i].right > r.boxes[i].left);
      if (dropped && rail.querySelector("[data-two-digit]")) {
        rail.setAttribute("data-two", "");
        r = measure();
      }
      // Still short of room: the gap keeps its length and drops the word.
      if (r.show.some((s, i) => !s && r.boxes[i].right > r.boxes[i].left)) {
        rail.setAttribute("data-terse", "");
        r = measure();
      }
      r.show.forEach((show, i) => r.els[i].toggleAttribute("data-hidden", !show));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(rail);
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [atKey, band]);

  // Playback never starts on its own; a new set of frames stops it.
  const [playing, setPlaying] = useState(false);
  const player = useRef<Player | null>(null);
  const moveRef = useRef(onPosition);
  useEffect(() => {
    moveRef.current = onPosition;
  });
  const fades = time?.fades;
  const fadeKey = fades?.join(" ");
  useEffect(() => {
    if (!fades) return;
    const p = createPlayer({
      count: fades.length + 1,
      fades,
      reduced: () => window.matchMedia(REDUCED).matches,
      onPosition: (v) => moveRef.current(v),
      onState: (st) => setPlaying(st === "playing"),
    });
    player.current = p;
    return () => {
      p.destroy();
      player.current = null;
      setPlaying(false);
    };
    // fadeKey stands for the fades' values; a new array with the same values keeps playing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fadeKey]);

  // Any drag, tap or key anywhere pauses it, except on the button that toggles it.
  useEffect(() => {
    if (!playing) return;
    const pause = (e: Event) => {
      const inButton = !!playRef.current && e.target instanceof Node && playRef.current.contains(e.target);
      if (pausesPlayback({ type: e.type, key: (e as globalThis.KeyboardEvent).key, inButton })) player.current?.pause();
    };
    window.addEventListener("pointerdown", pause, true);
    window.addEventListener("keydown", pause, true);
    return () => {
      window.removeEventListener("pointerdown", pause, true);
      window.removeEventListener("keydown", pause, true);
    };
  }, [playing]);

  const togglePlay = () => {
    const p = player.current;
    if (!p) return;
    if (p.state() === "playing") p.pause();
    else {
      cancelAnimationFrame(settle.current);
      p.play(band);
    }
  };

  const positionFrom = (clientX: number) => {
    const box = railRef.current?.getBoundingClientRect();
    if (!box) return null;
    return at ? positionAt((clientX - box.left) / box.width, at) : positionFromPointer(clientX, box, count);
  };
  const fromPointer = (e: PointerEvent) => {
    const p = positionFrom(e.clientX);
    if (p !== null) onPosition(p);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    cancelAnimationFrame(settle.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    // The slider takes focus, so the keyboard carries on from where the pointer left it.
    e.currentTarget.querySelector<HTMLElement>("[role='slider']")?.focus({ preventScroll: true });
    fromPointer(e);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (dragging.current) fromPointer(e);
  };
  // The crossfade finishes on its own, quickly, or at once under reduced motion.
  const onPointerUp = (e: PointerEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    const from = positionFrom(e.clientX) ?? position;
    const to = nearestStop(from, count);
    if (window.matchMedia(REDUCED).matches || from === to) {
      onPosition(to);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / SETTLE_MS);
      const eased = 1 - (1 - t) ** 3;
      onPosition(t === 1 ? to : from + (to - from) * eased);
      if (t < 1) settle.current = requestAnimationFrame(step);
    };
    settle.current = requestAnimationFrame(step);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const next = railKey(e.key, band, count);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    cancelAnimationFrame(settle.current);
    onPosition(next);
  };

  const place = (p: number) => `${((p + 0.5) / count) * 100}%`;
  const frac = (p: number) => (at ? fractionOf(p, at) : (p + 0.5) / count);
  const pct = (f: number) => `${(f * 100).toFixed(3)}%`;

  const slider = (
    <div
      className={styles.thumb}
      role="slider"
      tabIndex={0}
      aria-label={time ? "Date" : "Band"}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuenow={band}
      aria-valuetext={stops[band].valueText}
      onKeyDown={onKeyDown}
      data-note={stops[band].note || undefined}
    />
  );

  const creditRow = (
    <CreditRow credits={credits.map((c) => ({ credit: c }))} onFullCredit={onFullCredit} />
  );

  if (time && at) {
    const atEnd = band === count - 1;
    const here = stops[band];
    // On a phone only the current frame, the ends and the gaps compete for room.
    const edges = new Set(time.gaps.flatMap((g) => [g.from, g.from + 1]));
    const priority = (i: number) => railPriority(i, band, count, edges, false);
    return (
      <section ref={ref} className={`${compare.bar} ${compare.glass} ${styles.bar}`} aria-label="Timeline" data-testid="light-bar" data-timeline data-compact={compact || undefined}>
        <div className={styles.timeline} style={{ "--f": frac(position) } as CSSProperties} data-play={fades ? "" : undefined}>
          {fades && (
            <button
              ref={playRef}
              type="button"
              className={styles.play}
              onClick={togglePlay}
              aria-label={playing ? "Pause timeline" : atEnd ? "Replay timeline" : "Play timeline"}
              data-testid="timeline-play"
            >
              {playing ? <LuPause aria-hidden /> : atEnd ? <LuRotateCcw aria-hidden /> : <LuPlay aria-hidden />}
            </button>
          )}
          <div
            className={styles.timeRail}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            data-testid="light-rail"
          >
            <div ref={railRef} className={styles.timeIn}>
              <span className={styles.timeLine} aria-hidden />
              {time.gaps.map((g) => (
                <span key={g.from} className={styles.gapLine} style={{ left: pct(at[g.from]), right: pct(1 - at[g.from + 1]) }} aria-hidden />
              ))}
              {time.years.map((y) => (
                <span key={y} className={styles.year} style={{ left: pct(y) }} aria-hidden />
              ))}
              {stops.map((s, i) => (
                <span key={i} className={styles.timeTick} style={{ left: pct(at[i]) }} data-current={i === band || undefined} data-note={s.note || undefined} aria-hidden />
              ))}
              {here.date && (
                <span className={styles.flag} aria-hidden data-testid="timeline-flag">
                  {here.date}
                </span>
              )}
              {slider}
              {stops.map((s, i) => s.label && (
                <span
                  key={i}
                  className={styles.timeLabel}
                  style={{ left: pct(at[i]) }}
                  data-edge={i === 0 ? "start" : i === count - 1 ? "end" : undefined}
                  data-current={i === band || undefined}
                  data-priority={priority(i)}
                  data-other={priority(i) === 3 || undefined}
                  data-rail-label
                  aria-hidden
                >
                  {/^\d{4}$/.test(s.label) ? (
                    <>
                      <span className={styles.long}>{s.label}</span>
                      <span className={styles.short} data-two-digit>
                        {`\u2019${s.label.slice(2)}`}
                      </span>
                    </>
                  ) : (
                    s.label
                  )}
                </span>
              ))}
              {time.gaps.map((g) => (
                <span
                  key={g.from}
                  className={`${styles.timeLabel} ${styles.gapLabel}`}
                  style={{ left: pct((at[g.from] + at[g.from + 1]) / 2) }}
                  data-priority={2}
                  data-rail-label
                  aria-hidden
                >
                  <span className={styles.gapWord}>gap </span>
                  {g.days} d
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className={`${compare.row} ${styles.row} ${styles.detail} ${styles.wide}`}>
          <p className={compare.headline} data-testid="light-showing">
            {showing}
            {headlineDate(showing, here.date) && (
              <>
                , <span className={styles.mono}>{here.date}</span>
              </>
            )}
            {draft && <span className={compare.draft}>Draft</span>}
          </p>
          {children}
        </div>
        {caveat && (
          <p className={`${styles.line} ${styles.wide}`} data-testid="timeline-note">
            <span className={styles.ring} aria-hidden />
            <span className={compare.creditLabel}>Note</span> {caveat}
          </p>
        )}
        {trend && (
          <p className={`${styles.line} ${styles.wide}`} data-testid="timeline-trend">
            <span className={compare.creditLabel}>Trend</span> {trend}
          </p>
        )}
        {/* Phone: the date and one clamped line, the note before the trend; the sheet has both in
            full. "What differs?" stays on the wider bar, so this one keeps to 5.5rem. */}
        <div className={`${styles.phoneRow} ${styles.detail}`} data-play={fades ? "" : undefined}>
          <p className={styles.phoneLine}>
            {here.date && <span className={styles.mono}>{here.date}</span>}
            {caveat ? (
              <>
                <span className={styles.ring} aria-hidden />
                <span className={styles.clamp}>Note {caveat}</span>
              </>
            ) : (
              trend && <span className={styles.clamp}>Trend {trend}</span>
            )}
          </p>
        </div>
        {creditRow}
      </section>
    );
  }

  return (
    <section ref={ref} className={`${compare.bar} ${compare.glass} ${styles.bar}`} aria-label="Light" data-testid="light-bar" data-compact={compact || undefined}>
      <div
        ref={railRef}
        className={styles.rail}
        style={{ "--stops": count, "--edge-stop": place(0), "--thumb": place(position) } as CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        data-testid="light-rail"
      >
        <div className={styles.track} aria-hidden>
          {stops.map((s, i) => (
            <span key={s.label} className={styles.tick} style={{ left: place(i) }} data-current={i === band || undefined} />
          ))}
        </div>
        {slider}
        <ol className={styles.stops} aria-hidden>
          {stops.map((s, i) => (
            <li key={s.label} data-current={i === band || undefined}>
              <span className={styles.wavelength}>{s.label}</span>
              {/* Only the current band names its region, so seven stops stay readable. */}
              {s.region && i === band && <span className={styles.region}>{s.region}</span>}
            </li>
          ))}
        </ol>
      </div>
      <div className={`${compare.row} ${styles.row} ${styles.detail}`}>
        <p className={compare.headline} data-testid="light-showing">
          {showing}
          {draft && <span className={compare.draft}>Draft</span>}
        </p>
        {children}
      </div>
      {shows && (
        <p className={`${styles.shows} ${styles.detail}`} data-testid="light-shows">
          <span className={compare.creditLabel}>Shows</span> {shows}
        </p>
      )}
      {creditRow}
    </section>
  );
};

export default LightBar;
