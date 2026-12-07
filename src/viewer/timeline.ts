import type { IsoDate, IsoMonth } from "@/content/types";

const DAY_MS = 86_400_000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// An interval longer than this many times the median one is a gap, and the rail says so.
export const GAP_FACTOR = 1.5;
// Playback holds each frame this long, then crossfades for this long per year of real time.
export const DWELL_MS = 2000;
export const FADE_MS_PER_YEAR = 800;
const YEAR_DAYS = 365.25;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Whole days since 1970-01-01 (UTC); a month stands for its first day.
export const dayNumber = (iso: IsoDate | IsoMonth) => {
  const [y, m, d = 1] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

// "26 June 2019", or "June 2019" for a month.
export const spokenDate = (iso: IsoDate | IsoMonth) => {
  const [y, m, d] = iso.split("-").map(Number);
  return d ? `${d} ${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${y}`;
};

// Where each frame sits on the rail, from 0 to 1, in proportion to the time between them. Null
// when a frame has no date or the dates do not strictly increase: the rail keeps even columns.
export const railPositions = (days: readonly (number | null)[]): number[] | null => {
  if (days.length < 2 || days.some((d) => d === null)) return null;
  const ds = days as number[];
  if (ds.some((d, i) => i > 0 && d <= ds[i - 1])) return null;
  const span = ds[ds.length - 1] - ds[0];
  return ds.map((d) => (d - ds[0]) / span);
};

const median = (xs: readonly number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// Intervals over GAP_FACTOR times the median one: the frame they start at and their length.
export const gaps = (days: readonly number[]): { from: number; days: number }[] => {
  const steps = days.slice(1).map((d, i) => d - days[i]);
  if (steps.length < 2) return [];
  const m = median(steps);
  return steps.flatMap((d, i) => (d > GAP_FACTOR * m ? [{ from: i, days: d }] : []));
};

// Fractions of the rail where a year begins, strictly between the first and the last day.
export const yearMarks = (first: number, last: number) => {
  const out: number[] = [];
  for (let y = new Date(first * DAY_MS).getUTCFullYear() + 1; ; y++) {
    const d = Date.UTC(y, 0, 1) / DAY_MS;
    if (d >= last) return out;
    if (d > first) out.push((d - first) / (last - first));
  }
};

// Rail position (0 to count - 1) at fraction f of the rail, linear between neighboring frames.
export const positionAt = (f: number, at: readonly number[]) => {
  const x = clamp(f, 0, 1);
  let i = 0;
  while (i < at.length - 2 && x > at[i + 1]) i++;
  const w = at[i + 1] - at[i];
  return clamp(i + (w > 0 ? (x - at[i]) / w : 0), i, i + 1);
};

// The fraction of the rail at a position: the inverse of positionAt.
export const fractionOf = (position: number, at: readonly number[]) => {
  const p = clamp(position, 0, at.length - 1);
  const i = Math.min(Math.floor(p), at.length - 2);
  return at[i] + (p - i) * (at[i + 1] - at[i]);
};

// "26 June 2019, frame 5 of 10, has a note".
export const frameValueText = (when: string, index: number, count: number, note: boolean) =>
  `${when}, frame ${index + 1} of ${count}${note ? ", has a note" : ""}`;

// How long playback crossfades from one frame to the next, from the days between them.
export const fadeMs = (gapDays: number) => Math.round((FADE_MS_PER_YEAR * gapDays) / YEAR_DAYS);

// The rail names a dated frame by its year, so ten labels fit; a year already named by the frame
// before it stays unnamed. An undated frame keeps its own label.
export const railLabel = (frames: readonly { label: string; observed?: string }[], i: number) => {
  const year = (f: { label: string; observed?: string }) => (f.observed ? f.observed.slice(0, 4) : f.label);
  return i > 0 && year(frames[i - 1]) === year(frames[i]) ? "" : year(frames[i]);
};

// Which rail labels show: in order of priority (lower first), each one only if it stays `gap`
// clear of every label already shown. Boxes are horizontal extents in any one unit.
export const fitLabels = (boxes: readonly { left: number; right: number; priority: number }[], gap: number) => {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a].priority - boxes[b].priority || a - b);
  const show = boxes.map(() => false);
  const kept: number[] = [];
  for (const i of order) {
    const b = boxes[i];
    if (b.right - b.left <= 0) continue;
    if (kept.every((k) => b.left >= boxes[k].right + gap || b.right <= boxes[k].left - gap)) {
      show[i] = true;
      kept.push(i);
    }
  }
  return show;
};

// The point a phone's Timeline opens on: the center of the first close-up stop (zoom above the
// fit) of a Journey through this set, its subject. Null without one.
export const setFocus = (journeys: readonly { bandSetId?: string; stops: readonly { viewport: { x: number; y: number; z: number } }[] }[], setId: string) => {
  for (const j of journeys) {
    if (j.bandSetId !== setId) continue;
    const stop = j.stops.find((s) => s.viewport.z > 1);
    if (stop) return { x: stop.viewport.x, y: stop.viewport.y };
  }
  return null;
};

// The zoom, relative to the fit, at which an image fills the height of a frame: a wide map on a
// tall phone fits its width and leaves bands above and below. Never below the fit.
export const fillHeightZoom = (frame: { width: number; height: number }, image: { width: number; height: number }) => {
  const fit = Math.min(frame.width / image.width, frame.height / image.height);
  return Math.max(1, frame.height / image.height / fit);
};

// Which rail label keeps its place first (lower wins): the first and last years always show,
// then the current one, then the years either side of a gap. The gap's length ranks 2, the
// other years 3.
export const railPriority = (i: number, band: number, count: number, gapEdges: ReadonlySet<number>) => {
  if (i === 0 || i === count - 1) return -1;
  if (i === band) return 0;
  return gapEdges.has(i) ? 1 : 3;
};

// The date the headline adds after the title, unless the title already says it.
export const headlineDate = (title: string, date?: string) => (date && !title.includes(date) ? date : null);

// The date a frame stands at on the rail: the first day of its observation, which may run over a
// day or two. A period of several months (an annual composite, for instance) has no one date, so
// the frame keeps its validated label and the rail its even columns.
export const frameObserved = (observedAt?: { start: IsoDate | IsoMonth; end: IsoDate | IsoMonth }) =>
  observedAt && (observedAt.start.length === 10 || observedAt.start === observedAt.end) ? observedAt.start : undefined;

export interface TimelineFrame {
  label: string;
  caveat?: string;
  observed?: IsoDate | IsoMonth; // when the frame was observed, if on one day or month (frameObserved)
}

// Everything the Timeline rail draws from its frames. Without a date on every frame the rail
// keeps even columns (no positions, gaps or year marks) and each crossfade lasts one year's worth.
export const timelineRail = (frames: readonly TimelineFrame[]) => {
  const days = frames.map((f) => (f.observed ? dayNumber(f.observed) : null));
  const at = railPositions(days);
  const dated = at ? (days as number[]) : null;
  return {
    at,
    gaps: dated ? gaps(dated) : [],
    years: dated ? yearMarks(dated[0], dated[dated.length - 1]) : [],
    fades: frames.slice(1).map((_, i) => (dated ? fadeMs(dated[i + 1] - dated[i]) : FADE_MS_PER_YEAR)),
    stops: frames.map((f, i) => ({
      label: railLabel(frames, i),
      date: f.observed,
      note: !!f.caveat,
      valueText: frameValueText(f.observed ? spokenDate(f.observed) : f.label, i, frames.length, !!f.caveat),
    })),
  };
};
