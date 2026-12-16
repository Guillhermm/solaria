"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  LuArrowLeft,
  LuArrowRight,
  LuChevronDown,
  LuChevronUp,
  LuInfo,
  LuMaximize,
  LuMinimize,
  LuMinus,
  LuPlus,
  LuRotateCcw,
  LuShare,
  LuGrid3X3,
  LuSquareDashed,
  LuTag,
  LuX,
} from "react-icons/lu";
import type OpenSeadragon from "openseadragon";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import Search from "@/components/search/Search";
import type { SearchIndex } from "@/search/build";
import type { Here } from "@/search/match";
import CompareBar from "@/components/compare/CompareBar";
import Divider from "@/components/compare/Divider";
import WhatDiffers from "@/components/compare/WhatDiffers";
import type { CompareView } from "@/components/compare/types";
import { type Opened, useCompareLayer } from "@/components/compare/useCompareLayer";
import LightBar from "@/components/light/LightBar";
import ZoomCap, { capZoom, sheetScaleText } from "@/components/light/ZoomCap";
import type { LightView } from "@/components/light/types";
import { type Fade, useLightLayer } from "@/components/light/useLightLayer";
import { tileSource } from "@/content/tiles";
import type { FeatureLabel, ImageManifest, Journey, Stop, Viewport } from "@/content/types";
import type { Info } from "@/viewer/info";
import { dialogOpen } from "@/navigation/dialog";
import { rememberedStop, rememberStop, tabsFor } from "@/viewer/tabs";
import { overviewHeightRem, shapeOf } from "@/viewer/overview";
import { keyAction, zoomAnnouncement } from "@/viewer/keys";
import { type SheetState, stepSheet } from "@/viewer/sheet";
import { type CompareOptions, type CompareState, DEFAULT_SPLIT, type Layout, type Mode, LAYOUTS, maxZoom, modeForKey, parseCompareParams, parseViewerParams, serializeViewerParams } from "@/viewer/url";
import { bandValueText, type LightOptions, type LightState, nearestStop, setsOf, shownBands, stopBand, wavelengthLabel } from "@/viewer/light";
import { pairCaveats, sides } from "@/viewer/compare";
import { fillHeightZoom, frameObserved, timelineRail } from "@/viewer/timeline";
import { dividerValueText } from "@/viewer/divider";
import { chipText, flipTags, mergeMarks, reticleSide, type Tag } from "@/viewer/route";
import { type Bounds, clearStop, type DraggedSplit, flightPlan, parseStop, stepStop, stopCompare, stopNumber, stopOf, stopTarget, storySearch, viewBounds, zoomSpan } from "@/viewer/story";
import { fitScale, formatInt, zoomCaps, formatZoom, homeView, osdFromView, type Size, viewFromOsd, waitsForTiles } from "@/viewer/view";
import { DWELL_MS, storySearch1 } from "@/kiosk/kiosk";
import { useAttract, useKiosk } from "@/kiosk/useKiosk";
import { labelView, parseLabelsParam } from "@/viewer/labels";
import { type FrameState, frameSidePx, hasHubbleFrame, nextFrameState } from "@/viewer/hubble-frame";
import { isRomanJourney, ROMAN_IMAGE_IDS } from "@/roman/roman";
import { drawRuler } from "./drawRuler";
import FeatureLabels, { type LabelPainter } from "./FeatureLabels";
import { type FramePainter, HubbleBox, HubbleGrip, HubbleReadout, useHubbleFrame } from "./HubbleFrame";
import ModeTabs, { type ModeLink } from "./ModeTabs";
import MoreMenu from "./MoreMenu";
import InfoPanel from "./InfoPanel";
import RouteOverlay from "./RouteOverlay";
import StoryPanel from "./StoryPanel";
import { useSheetDrag } from "./useSheetDrag";
import styles from "./Explore.module.css";

interface ExploreProps {
  image: ImageManifest;
  info: Info;
  tileBaseUrl: string;
  journey?: Journey; // a Journey page: Story first, then Explore on the same image
  pairs?: CompareView[]; // Compare pairs this image is the reference of, the default first
  bandSets?: LightView[]; // Light band sets this image opens, the default first
  labels?: FeatureLabel[]; // validated feature labels of this image (design.md 14.2)
  labelStops?: Stop[]; // the stops of the Journeys on this image: Show takes the nearest one's zoom
  nextJourney?: string; // kiosk attract loop: the Journey that follows this one (design.md 14.3, K5)
  search?: SearchIndex; // design.md 15.2, built with the page
  compareFrom?: { pair: string; headline: string }; // a Journey on a pair's reference: its Compare opens on the image's page
  storySlug?: string; // the Journey told on this image: its page holds Story
  stopPairs?: CompareView[]; // the pairs a Journey's stops show in wipe (stop.compare)
}

interface Camera {
  // exact: the view a link asks for, past native zoom if need be (a Journey stop stops at native).
  fly: (view: Viewport, done?: () => void, exact?: boolean) => void;
  panPx: (dy: number) => void; // moves the image up by dy screen pixels
  viewerPx: () => Size;
  syncMargins: () => void;
  schedule: () => void;
  moved: () => void; // the user moved the view: it no longer follows the fit
  stopView: (stop: Stop) => Viewport; // the stop's view, panned so its reticle clears the overlays
}

const noSubscribe = () => () => {};

// The phone top bar shows the title up to its first parenthesis or comma ("Andromeda Galaxy"),
// cut from the validated title rather than written anew.
const shortTitle = (title: string) => title.split(/[(,]/)[0].trim() || title;

interface Toast {
  text: string;
  retry?: boolean; // tile errors: offer to fetch the missing tiles again
  sticky?: boolean; // stays until its cause clears
}

const SLOW: Toast = { text: "Still loading the detail. You can start moving around." };
const TILE_ERRORS: Toast = { text: "Some detail could not load.", retry: true, sticky: true };
// design.md 5.8: missing tiles stay at the lower level; only after this many does the user hear of it.
const TILE_ERROR_LIMIT = 10;
const IDLE_MS = 5000;
// The settled view (OpenSeadragon's target, not the frame in flight).
const settledView = (viewer: OpenSeadragon.Viewer, size: Size) => {
  const vp = viewer.viewport;
  return viewFromOsd(vp.getCenter(), vp.getZoom(), vp.getHomeZoom(), size);
};

// What a mode other than Explore adds to the URL.
type ModeUrl =
  | { mode: "compare"; state: CompareState; defaultPair: string }
  | { mode: "light" | "timeline"; state: LightState; opts: LightOptions };

// The rail's part of a mode's URL: Light steps through bands, Timeline through frames.
const railUrl = (m?: ModeUrl) => (m && m.mode !== "compare" ? m : undefined);

// The page's mode and its state come along, so a view change never leaves Compare, Light or Timeline.
const viewUrl = (viewer: OpenSeadragon.Viewer, size: Size, m?: ModeUrl, labels = false) =>
  `${window.location.pathname}${serializeViewerParams(
    {
      mode: m?.mode ?? "explore",
      view: settledView(viewer, size),
      compare: m?.mode === "compare" ? m.state : undefined,
      light: railUrl(m)?.state,
      labels,
    },
    m?.mode === "compare" ? m.defaultPair : undefined,
    railUrl(m)?.opts,
  )}`;

const compareHref = (imageId: string, pair: string, view: Viewport) =>
  `/${imageId}/${serializeViewerParams({ mode: "compare", view, compare: { pair, layout: "wipe", split: DEFAULT_SPLIT } }, pair)}`;

// The URL is the one record of the mode and the stop (design.md 2, "every view is a place").
// Components read it through useSyncExternalStore, so the static HTML and the first render agree.
const URL_EVENT = "solaria:url";

// Next.js keeps its router state in history.state, so it is passed back unchanged.
const replaceUrl = (url: string) => {
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new Event(URL_EVENT));
};

const subscribeUrl = (onChange: () => void) => {
  window.addEventListener(URL_EVENT, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(URL_EVENT, onChange);
    window.removeEventListener("popstate", onChange);
  };
};

// Re-reads a media query (the desktop width, reduced motion) when it flips.
const subscribeMedia = (onChange: () => void) => {
  const lists = ["(min-width: 64rem)", "(prefers-reduced-motion: reduce)"].map((q) => window.matchMedia(q));
  for (const l of lists) l.addEventListener("change", onChange);
  return () => {
    for (const l of lists) l.removeEventListener("change", onChange);
  };
};

const STORY_MODES: readonly Mode[] = ["story", "explore"];
// design.md 5.6: Side by side is desktop only.
const DESKTOP = "(min-width: 64rem)";
// The bar at the foot of the screen; below this it sits under the compact top bar.
const WIDE = "(min-width: 80rem)";
// Least height a rail above and the overview below must leave to frame the image between them.
const BETWEEN_REM = 24;

const modesFor = (journey: Journey | undefined, compare: CompareOptions | undefined, light: LightOptions | undefined): Mode[] =>
  journey
    ? [...STORY_MODES]
    : [
        "explore",
        ...(compare ? (["compare"] as const) : []),
        ...(light && setsOf(light).length ? (["light"] as const) : []),
        ...(light && setsOf(light, "date").length ? (["timeline"] as const) : []),
      ];

// "story:2", "explore", "compare:<pair>:<layout>", "light:<set>" or "timeline:<set>": only what the page renders
// from, so a view, divider or band change alone does not re-render it.
const routeKey = (search: string, journey: Journey | undefined, image: Size, compare: CompareOptions | undefined, light: LightOptions | undefined) => {
  const state = parseViewerParams(search, image, modesFor(journey, compare, light), compare, light);
  if (state.mode === "story" && journey) return `story:${parseStop(search, journey.stops.length)}`;
  if (state.mode === "compare" && state.compare) return `compare:${state.compare.pair}:${state.compare.layout}`;
  if ((state.mode === "light" || state.mode === "timeline") && state.light) return `${state.mode}:${state.light.set}`;
  return state.mode;
};

const PHONE = "(max-width: 40rem)";
const RETICLE_REM = 5.5;
// What the wipe handle keeps clear of (design.md 15.5, D17).
const HANDLE_AVOIDS = "main > header > *, [data-testid=overview], [data-testid=compare-bar], [role=group][aria-label='View controls'], [data-testid=toasts] > *";
// In Story the phone's stop card covers the foot of the divider too.
const STORY_HANDLE_AVOIDS = `${HANDLE_AVOIDS}, [data-testid=sheet]`;
const CURRENT_MARK = "[data-testid=marks] [data-current]";
// What the handle sits above when it fits neither below nor above the reticle: the stop card on
// a phone, the compare bar on desktop.
const STOP_FLOOR = "[data-testid=sheet], [data-stop-compare] [data-testid=compare-bar]";
// Stop markers nearer than this on screen merge into one chip (24 px at the default font size).
const MERGE_REM = 1.5;
const REDUCED = "(prefers-reduced-motion: reduce)";
// A Journey stop that changes band crossfades over this long, alongside the camera's flight.
const BAND_FADE_MS = 700;

const NO_PAIRS: CompareView[] = [];
const NO_SETS: LightView[] = [];
const NO_LABELS: FeatureLabel[] = [];
const NO_STOPS: Stop[] = [];
const BLINK_MS = 800;

const NO_INDEX: SearchIndex = { entries: [], places: [], example: "" };

// The last stop of a Roman Journey leads to the whole collection.
const ROMAN_COLLECTION = { href: "/roman/", label: "See all of Roman\u2019s first images" };

const Explore = ({ image, info, tileBaseUrl, journey, pairs = NO_PAIRS, bandSets = NO_SETS, labels = NO_LABELS, labelStops = NO_STOPS, nextJourney, search = NO_INDEX, compareFrom, storySlug, stopPairs = NO_PAIRS }: ExploreProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);
  const overviewRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const rulerTopRef = useRef<HTMLCanvasElement>(null);
  const rulerLeftRef = useRef<HTMLCanvasElement>(null);
  const xRef = useRef<HTMLSpanElement>(null);
  const yRef = useRef<HTMLSpanElement>(null);
  const zRef = useRef<HTMLSpanElement>(null);
  const viewerRef = useRef<OpenSeadragon.Viewer | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const marksRef = useRef<(HTMLDivElement | null)[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const failuresRef = useRef(0);
  // A search row moved the view: the URL keeps the row's link until the user moves on (Q21).
  const holdUrlRef = useRef<string | null>(null);
  // The view a link or a search row asked for, kept through frame changes (a Light bar or a sheet
  // that arrives later) until the user moves.
  const heldViewRef = useRef<Viewport | null>(null);
  const { width: imageWidth, height: imageHeight } = image.tiles;
  const pairIds = pairs.map((p) => p.pair.id).join(" ");
  const desktop = useSyncExternalStore(subscribeMedia, () => window.matchMedia(DESKTOP).matches, () => true);
  const reducedMotion = useSyncExternalStore(subscribeMedia, () => window.matchMedia(REDUCED).matches, () => false);
  const compareOptions = useCallback(
    (): CompareOptions | undefined => (pairIds ? { pairs: pairIds.split(" "), side: window.matchMedia(DESKTOP).matches } : undefined),
    [pairIds],
  );
  const lightOptions = useMemo(
    (): LightOptions | undefined => (bandSets.length ? { sets: bandSets.map((b) => ({ id: b.set.id, imageIds: b.set.imageIds, axis: b.set.axis })) } : undefined),
    [bandSets],
  );
  const route = useSyncExternalStore(
    subscribeUrl,
    () => routeKey(window.location.search, journey, { width: imageWidth, height: imageHeight }, compareOptions(), lightOptions),
    () => (journey ? "story:0" : "explore"),
  );
  const mode = route.split(":")[0] as Mode;
  const [, routePair, routeLayout] = route.split(":");
  const comparing = mode === "compare";
  const active = comparing ? (pairs.find((p) => p.pair.id === routePair) ?? null) : null;
  const layout: Layout = comparing && LAYOUTS.includes(routeLayout as Layout) ? (routeLayout as Layout) : "wipe";
  // The divider starts where the link puts it. Only compare mode renders it, and the static
  // HTML is always Explore, so the server's default never reaches the page.
  const [split, setSplit] = useState(() => {
    if (typeof window === "undefined" || !pairIds) return DEFAULT_SPLIT;
    return parseCompareParams(window.location.search, { pairs: pairIds.split(" "), side: false }).split;
  });
  // A Journey's band per stop, as rail indexes; -1 where a stop keeps the current band.
  const stopBands = useMemo(
    () => (journey && bandSets[0] ? journey.stops.map((s) => (s.band ? bandSets[0].set.imageIds.indexOf(s.band) : -1)) : null),
    [journey, bandSets],
  );
  // Where the Light rail is, in bands from the first; whole at a stop. Like the divider, it
  // starts where the link puts it: the band, or on a Journey the stop's band.
  const [position, setPosition] = useState(() => {
    if (typeof window === "undefined") return 0;
    if (journey && stopBands) return stopBand(stopBands, parseStop(window.location.search, journey.stops.length));
    if (!lightOptions) return 0;
    const at = parseViewerParams(window.location.search, { width: imageWidth, height: imageHeight }, modesFor(undefined, undefined, lightOptions), undefined, lightOptions);
    return at.light?.band ?? 0;
  });
  const [fade, setFade] = useState<Fade | null>(null);
  const fadeFrame = useRef(0);
  const lighting = mode === "light" || mode === "timeline";
  // A Journey with a band set shows the rail in Story and Explore alike.
  const lightActive = journey ? (bandSets[0] ?? null) : lighting ? (bandSets.find((b) => b.set.id === routePair) ?? null) : null;
  const bandCount = lightActive?.bands.length ?? 1;
  const band = nearestStop(position, bandCount);
  // A date set's rail: frames placed by when they were observed (J-05).
  const timeRail = useMemo(() => {
    const set = lightActive?.set;
    if (!lightActive || set?.axis !== "date" || !set.frames) return null;
    const frames = set.frames;
    return timelineRail(lightActive.bands.map(({ image: b }, i) => ({ ...frames[i], observed: frameObserved(b.observedAt?.value) })));
  }, [lightActive]);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [blinkPlaying, setBlinkPlaying] = useState(true);
  const [showMoving, setShowMoving] = useState(false);
  const sideRef = useRef<HTMLDivElement>(null);
  // Read once when the viewer opens: a link without a view fits where the two images overlap.
  const fitOverlapRef = useRef(false);
  const stop = mode === "story" ? Number(route.split(":")[1]) : 0;
  const story = mode === "story" && !!journey;
  // A Story stop with a compare shows its pair in wipe (architecture-compare.md 5); the divider
  // starts at the stop's split, and a drag holds only while the story stays at that stop.
  const [dragged, setDragged] = useState<DraggedSplit | null>(null);
  // The last landing of the camera on a stop: the handle keeps off that stop's reticle from then
  // on (design.md 5.6, C5-1), measured then and on resize, never during a flight.
  const [landed, setLanded] = useState<{ stop: number; n: number } | null>(null);
  const atStop = story && journey && opened?.rotates ? stopCompare(journey.stops, stop, stopPairs, dragged) : null;
  const layerRef = useRef<HTMLDivElement>(null);
  const layerLeft = useCallback(() => layerRef.current?.offsetLeft ?? 0, []);
  const dragStop = useCallback((value: number) => setDragged({ stop, split: value }), [stop]);
  // The last stop the story showed, kept while Explore is open so Story resumes there.
  const [storyStop, setStoryStop] = useState(0);
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  // What the OpenSeadragon handlers need to know about the page, kept current after each render.
  // On desktop only "full" matters (the About panel is open); the phone sheet uses all three.
  const [sheet, setSheet] = useState<SheetState>("peek");
  const infoOpen = sheet === "full";
  const sheetRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const drag = useSheetDrag(
    () => sheetRef.current,
    // The story card moves between its title and the whole stop; About opens from the credit.
    (direction) => setSheet((s) => (story ? (direction === "up" ? "peek" : "min") : stepSheet(s, direction))),
  );
  const infoId = useId();
  const infoTitleRef = useRef<HTMLHeadingElement>(null);
  const aboutRef = useRef<HTMLButtonElement>(null);
  // iPhone Safari has no element fullscreen; the button goes rather than doing nothing.
  const canFullscreen = useSyncExternalStore(noSubscribe, () => document.fullscreenEnabled, () => true);
  const navId = useId();
  const storyId = useId();
  const popoverId = useId();
  // Feature labels: wanted survives Story and Compare, shown only in Explore and Light (L4).
  const [labelsOn, setLabelsOn] = useState(false);
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const [viewerReady, setViewerReady] = useState(false);
  const [atMaxZoom, setAtMaxZoom] = useState(false);
  const capZoomRef = useRef<HTMLSpanElement>(null);
  const searchOpenRef = useRef<((opener: Element | null) => void) | null>(null);
  const capMaxRef = useRef<HTMLSpanElement>(null);
  const painterRef = useRef<LabelPainter | null>(null);
  const kiosk = useKiosk();
  const attract = useAttract();
  const router = useRouter();
  // The attract loop's dwell starts when a stop's flight settles (K6).
  const landedRef = useRef<() => void>(() => {});
  const labelsMode = labels.length > 0 && (mode === "explore" || lighting);
  const labelsShown = labelsMode && labelsOn && viewerReady;
  // The Hubble frame (Roman images with an angular scale): fixed at the view center in Story,
  // movable in Explore, absent from the other modes. Off until asked for.
  const hasFrame = hasHubbleFrame(image, ROMAN_IMAGE_IDS);
  const frameMode = hasFrame && (story || mode === "explore");
  // off -> square -> grid -> off, on the one toggle and H (grid spec, 2026-12-16).
  const [frameState, setFrameState] = useState<FrameState>("off");
  const frameOn = frameState !== "off";
  const frameGrid = frameState === "grid";
  const frameShown = frameMode && frameOn && viewerReady;
  const framePainterRef = useRef<FramePainter | null>(null);
  const frame = useHubbleFrame({
    width: image.tiles.width,
    height: image.tiles.height,
    sidePx: hasFrame ? frameSidePx(image.pixelScale!.value.value) : 1,
    movable: !story,
    grid: frameGrid,
    hover: !kiosk,
  });
  const toggleFrameRef = useRef<() => void>(() => {});

  const size = { width: image.tiles.width, height: image.tiles.height };
  const modeUrl: ModeUrl | undefined = active
    ? { mode: "compare", state: { pair: active.pair.id, layout, split }, defaultPair: pairs[0].pair.id }
    : lighting && lightActive && lightOptions
      ? { mode: mode as "light" | "timeline", state: { set: lightActive.set.id, band }, opts: lightOptions }
      : undefined;
  const labelsInUrl = labelsMode && labelsOn;
  const closeLabelRef = useRef<() => void>(() => {});
  const pageRef = useRef({ story, stop, paused, journey, modeUrl, split, band, labels: labelsInUrl });
  // A layout effect, so it is current before any effect cleanup that reads it (a bar leaving
  // with the stop calls syncMargins, which frames pageRef's stop).
  useLayoutEffect(() => {
    pageRef.current = { story, stop, paused, journey, modeUrl, split, band, labels: labelsInUrl };
  });
  const home = homeView(size);
  const shape = shapeOf(size);
  const overviewStyle = {
    "--ov-h": `${overviewHeightRem(size)}rem`,
    "--ov-ar": `${size.width} / ${size.height}`,
  } as CSSProperties;

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await rootRef.current?.requestFullscreen();
    } catch {
      // Refused by the browser (no user gesture, or a policy); the view stays as it is.
    }
  }, []);

  useEffect(() => {
    const host = canvasRef.current;
    const root = rootRef.current;
    const navHost = navRef.current;
    if (!host || !navHost || !root) return;
    let cancelled = false;
    let frame = 0;
    let urlTimer = 0;
    let liveTimer = 0;
    let lastAnnounced = zoomAnnouncement(1);
    failuresRef.current = 0;
    // Loading is shown through attributes, not state: it flips on every pan that needs tiles.
    const setLoading = (loading: boolean) => {
      root.toggleAttribute("data-loading", loading);
      host.setAttribute("aria-busy", String(loading));
    };
    setLoading(true);
    const slowTimer = window.setTimeout(() => {
      // Never in place of a note that is already up (the tile error carries Retry).
      if (root.hasAttribute("data-loading")) setToast((t) => t ?? SLOW);
    }, 4000);
    let viewer: OpenSeadragon.Viewer | undefined;
    let themeObserver: MutationObserver | undefined;
    const { width, height } = image.tiles;

    // The fit leaves the rulers clear: they are margins of the view, not part of it. In Story
    // the column on desktop is a margin too, and on a phone, in every mode, so is the sheet:
    // the view ends where the sheet's measured top begins. Opened to About, the sheet covers
    // the image on purpose, and the view keeps the margin it had.
    let cardHeight = 0; // the overview card, as last drawn
    let sheetBottom = 0;
    const measureMargins = () => {
      const top = rulerTopRef.current;
      const left = rulerLeftRef.current;
      const sheet = sheetRef.current;
      if (sheet && window.matchMedia(PHONE).matches) {
        if (root.dataset.sheet !== "full") sheetBottom = Math.max(0, Math.round(host.clientHeight - sheet.offsetTop));
      } else sheetBottom = 0;
      // The Light bar floats over the image, under the top bar below the desktop width and at the
      // foot on desktop: the fit, the stops and a link's view frame what it leaves free (D11).
      // A Story stop's compare bar frames the stop the same way.
      const bar = root.querySelector<HTMLElement>("[data-testid='light-bar'], [data-stop-compare] [data-testid='compare-bar']")?.getBoundingClientRect();
      const hostBox = host.getBoundingClientRect();
      const atFoot = !!bar && window.matchMedia(WIDE).matches;
      const barTop = bar && !atFoot ? Math.round(bar.bottom - hostBox.top) : 0;
      const barFoot = bar && atFoot ? Math.max(0, Math.round(hostBox.bottom - bar.top)) : 0;
      // Under the top bar, a bar leaves the image the space down to the overview card. Where that
      // space is too low, the card gives its place to the image.
      const under = !!bar && !atFoot && !window.matchMedia(PHONE).matches;
      const box = overviewRef.current?.getBoundingClientRect();
      if (box?.height) cardHeight = box.height;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      // Story frames its stops below the Hubble frame readout where it stacks under the credit
      // (data-aside puts it at the top right, beside the image; phones keep it in the sheet).
      const frameCard = pageRef.current.story ? root.querySelector<HTMLElement>("[data-testid='hubble-readout']:not([data-aside])") : null;
      const frameTop = frameCard?.offsetParent ? Math.round(frameCard.getBoundingClientRect().bottom - hostBox.top + 0.75 * rem) : 0;
      const cardTop = hostBox.bottom - 0.75 * rem - cardHeight;
      const roomy = under && cardTop - bar.bottom >= BETWEEN_REM * rem;
      root.toggleAttribute("data-overview-hidden", under && !roomy);
      const cardFoot = roomy ? Math.round(hostBox.bottom - cardTop) : 0;
      if (bar && !atFoot) root.style.setProperty("--bar-foot", `${Math.round(bar.bottom - hostBox.top)}px`);
      else root.style.removeProperty("--bar-foot");
      return {
        top: Math.max(top?.offsetParent ? top.offsetTop + top.offsetHeight : 0, barTop, frameTop),
        left: left?.offsetParent ? left.offsetLeft + left.offsetWidth : 0,
        right: 0,
        bottom: Math.max(sheetBottom, barFoot, cardFoot),
      };
    };
    let margins = measureMargins();

    // Readouts and rulers are written straight to the DOM, at most once per frame, so a pan
    // never re-renders React (design.md 9, INP).
    const paint = () => {
      frame = 0;
      // document.fonts.ready can resolve after cleanup; a destroyed viewer still answers.
      if (!viewer || cancelled) return;
      const vp = viewer.viewport;
      const view = viewFromOsd(vp.getCenter(true), vp.getZoom(true), vp.getHomeZoom(), { width, height });
      if (xRef.current) xRef.current.textContent = formatInt(view.x);
      if (yRef.current) yRef.current.textContent = formatInt(view.y);
      if (zRef.current) zRef.current.textContent = formatZoom(view.z);
      if (capZoomRef.current) capZoomRef.current.textContent = capZoom(view.z);
      if (capMaxRef.current) capMaxRef.current.textContent = capZoom(vp.getMaxZoom() / vp.getHomeZoom());
      // Bounds cover the area inside the margins; screen pixels count from the host's corner.
      const bounds = vp.getBoundsNoRotate(true);
      const scale = (host.clientWidth - margins.left - margins.right) / (bounds.width * width);
      // Screen pixels per image pixel on screen now, for the zoom cap's tests (design.md 15.5, D10).
      host.dataset.scale = scale.toFixed(4);
      const top = rulerTopRef.current;
      const left = rulerLeftRef.current;
      if (top && top.offsetParent)
        drawRuler(top, "x", bounds.x * width + (top.offsetLeft - margins.left) / scale, scale, width);
      if (left && left.offsetParent)
        drawRuler(left, "y", bounds.y * width + (left.offsetTop - margins.top) / scale, scale, height);
      // Stop markers on the image follow it at a fixed screen size (design.md 6.2).
      const { journey: j, story: inStory, stop: at } = pageRef.current;
      if (j && inStory) {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        // Another stop's marker gives way where a panel covers it, or where it sits inside the
        // current stop's reticle (stops that change band without moving). All rects are read
        // before any marker is written.
        const hostBox = host.getBoundingClientRect();
        const panels = ["[data-testid='light-bar']", "[data-testid='overview']"]
          .map((q) => root.querySelector<HTMLElement>(q)?.getBoundingClientRect())
          .filter((r): r is DOMRect => !!r && r.width > 0);
        const here = stopTarget(j.stops[at]);
        const reticle = (RETICLE_REM * rem) / 2;
        const shown: { index: number; x: number; y: number }[] = [];
        let current: { x: number; y: number; side: number } | null = null;
        j.stops.forEach((s, i) => {
          const el = marksRef.current[i];
          const target = stopTarget(s);
          if (!el || !target) return;
          const sx = margins.left + (target.x - bounds.x * width) * scale;
          const sy = margins.top + (target.y - bounds.y * width) * scale;
          const px = hostBox.left + sx;
          const py = hostBox.top + sy;
          const covered = panels.some((r) => px >= r.left && px <= r.right && py >= r.top && py <= r.bottom);
          const stacked = !!here && Math.hypot(target.x - here.x, target.y - here.y) * scale < reticle;
          el.style.visibility = i !== at && (covered || stacked) ? "hidden" : "";
          el.style.translate = `${sx.toFixed(1)}px ${sy.toFixed(1)}px`;
          if (i === at) {
            const side = reticleSide(RETICLE_REM * rem, scale, s.marker?.r);
            el.style.setProperty("--side", `${side}px`);
            current = { x: sx, y: sy, side };
          } else if (!covered && !stacked) shown.push({ index: i, x: sx, y: sy });
        });
        // Markers, or chips, that would sit on each other share the first one's chip (design.md 15.5, D12).
        // A chip sits right of its 1.25rem marker, from the marker's top; its width is a
        // generous estimate per character of the mono label.
        const chip = (m: { x: number; y: number }, text: string) => ({ x: m.x + 0.875 * rem, y: m.y - 0.625 * rem, width: (0.5 + 0.5 * text.length) * rem, height: rem });
        const groups = mergeMarks(shown, MERGE_REM * rem, chip, stopNumber);
        const at0 = new Map(shown.map((m) => [m.index, m]));
        for (const group of groups) {
          group.forEach((i, k) => {
            const el = marksRef.current[i]!;
            if (k > 0) el.style.visibility = "hidden";
            const tag = el.lastElementChild;
            const text = k === 0 ? chipText(group, stopNumber) : stopNumber(i);
            if (tag && tag.textContent !== text) tag.textContent = text;
          });
        }
        // A chip that would cover another marker's chip or a compare side label moves to its
        // bracket's other top corner (design.md 5.6, C-05 polish).
        const tags: Tag[] = groups.map((g) => {
          const m = at0.get(g[0])!;
          const right = chip(m, chipText(g, stopNumber));
          return { index: g[0], right, left: { ...right, x: m.x - 0.875 * rem - right.width } };
        });
        const cur = current as { x: number; y: number; side: number } | null;
        const curTag: Tag | null = cur
          ? (() => {
              const width = (0.5 + 0.5 * `Stop ${stopNumber(at)}`.length) * rem;
              const y = cur.y - cur.side / 2 - rem;
              return { index: at, right: { x: cur.x + cur.side / 2 + 0.25 * rem, y, width, height: rem }, left: { x: cur.x - cur.side / 2 - 0.25 * rem - width, y, width, height: rem } };
            })()
          : null;
        const labelBoxes = [...root.querySelectorAll<HTMLElement>("[data-testid=divider] > p:not([hidden])")]
          .map((p) => p.getBoundingClientRect())
          .filter((r) => r.width > 0)
          .map((r) => ({ x: r.left - hostBox.left, y: r.top - hostBox.top, width: r.width, height: r.height }));
        const flipped = flipTags(curTag, tags, labelBoxes);
        marksRef.current.forEach((el, i) => el?.toggleAttribute("data-flip", flipped.has(i)));
      }
      const hostBox = host.getBoundingClientRect();
      const projection = {
        toScreen: (x: number, y: number) => ({ x: hostBox.left + margins.left + (x - bounds.x * width) * scale, y: hostBox.top + margins.top + (y - bounds.y * width) * scale }),
        scale,
        view: { x: bounds.x * width, y: bounds.y * width, width: bounds.width * width, height: bounds.height * width },
        anchor: (j && inStory && stopTarget(j.stops[at])) || undefined,
      };
      painterRef.current?.(projection);
      framePainterRef.current?.(projection);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    // A stop's flight has landed (or the page opened on it).
    const land = () => {
      landedRef.current();
      setLanded((l) => ({ stop: pageRef.current.stop, n: (l?.n ?? 0) + 1 }));
    };

    // OpenSeadragon touches `document` when its module loads, so it is imported in the browser only.
    import("openseadragon").then(({ default: OSD }) => {
      if (cancelled) return;
      // OpenSeadragon wraps the navigator element in a div of its own, so React must not own it.
      const nav = document.createElement("div");
      nav.id = navId;
      nav.className = styles.navigator;
      navHost.replaceChildren(nav);
      const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const { stop: stopCap, hand: handCap } = zoomCaps(image.maxPixelRatio);
      viewer = OSD({
        element: host,
        tileSources: tileSource(image, tileBaseUrl),
        crossOriginPolicy: "Anonymous",
        showNavigationControl: false,
        showNavigator: true,
        navigatorId: navId,
        navigatorAutoFade: false,
        navigatorBackground: token(navHost, "--viewer-canvas"),
        navigatorBorderColor: "transparent",
        navigatorDisplayRegionColor: token(navHost, "--accent"),
        navigatorOpacity: 1,
        // The image never leaves the view, and the most you can zoom out is the fit.
        visibilityRatio: 1,
        constrainDuringPan: true,
        minZoomImageRatio: 1,
        animationTime: reduce ? 0 : 1.2,
        viewportMargins: margins,
        // The canvas drawer on every page. OpenSeadragon 5.0.1's WebGL drawer reads each new
        // tile back from the GPU to test for taint (isCanvasTainted, getImageData): at DPR 2 a
        // 20x zoom on Andromeda spent 12 of its 12.8 s of script there and ran at 18 FPS, 60 with
        // the canvas drawer (T-03). Compare's crops and clips also cost it a second pass.
        // The installed typings predate the drawer option.
        ...({ drawer: "canvas" } as object),
        // 256 px tiles decode to 256 KB each, so 500 hold at most 128 MB. At 390x844 and DPR 3 a
        // 20x zoom with pans refetched about 148 tiles at the default 200 and 42 at 500; 1000
        // refetched none but added about 35 MB of renderer memory over 500 (T-03).
        maxImageCacheCount: 500,
        gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
        maxZoomPixelRatio: handCap,
      });
      viewerRef.current = viewer;
      const opened = viewer;
      const size = { width, height };
      const span = journey ? zoomSpan(journey.stops) : 1;
      // A flight's second leg waits for the first to land; any user gesture drops it.
      let nextLeg: (() => void) | null = null;
      // What waits for the flight to land (Show opens a label's description there).
      let afterFlight: (() => void) | null = null;
      let fitted = false;
      let fillFocus = false; // the held view is Timeline's phone opening, refit as the margins change
      // The set the URL opens in Timeline, at its focus and the zoom that fills the frame's height.
      const phoneFocus = (): Viewport | null => {
        const light = { sets: bandSets.map((b) => ({ id: b.set.id, imageIds: b.set.imageIds, axis: b.set.axis })) };
        const { light: l } = parseViewerParams(window.location.search, size, modesFor(journey, undefined, light), undefined, light);
        const at = bandSets.find((b) => b.set.id === l?.set)?.focus;
        return at ? { x: at.x, y: at.y, z: fillHeightZoom(viewerPx(), size) } : null;
      };
      let flying = false;
      let started = false;
      const springs = () => {
        const vp = opened.viewport as unknown as Record<"centerSpringX" | "centerSpringY" | "zoomSpring", { animationTime: number }>;
        return [vp.centerSpringX, vp.centerSpringY, vp.zoomSpring];
      };
      const fitImageBounds = (b: Bounds, ms: number) => {
        const rect = new OSD.Rect(b.x / width, b.y / width, b.width / width, b.height / width);
        // Springs read their duration when they start, so the flight's own time applies to it alone.
        const all = springs();
        const before = all.map((s) => s.animationTime);
        for (const s of all) s.animationTime = ms / 1000;
        opened.viewport.fitBoundsWithConstraints(rect, ms === 0);
        all.forEach((s, i) => (s.animationTime = before[i]));
      };
      // The part of the canvas inside the margins, in screen pixels.
      const viewerPx = () => ({
        width: host.clientWidth - margins.left - margins.right,
        height: host.clientHeight - margins.top - margins.bottom,
      });
      // design.md 15.5, D16: a stop whose reticle or chip would sit under the top bar or the
      // overview card is framed off its center, inside the image's data where it can be.
      const stopView = (s: Stop): Viewport => {
        const mark = stopTarget(s);
        if (!mark) return s.viewport;
        const px = viewerPx();
        const scale = Math.min(fitScale(px, size) * s.viewport.z, stopCap);
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const half = reticleSide(RETICLE_REM * rem, scale, s.marker?.r) / 2;
        // The ticks reach 1.5rem past the bracket; the chip sits above it on the right.
        const reach = half + 1.5 * rem;
        const box = { x: -reach, y: -reach, width: 2 * reach + 4 * rem, height: 2 * reach };
        const hostBox = host.getBoundingClientRect();
        const obstacles = [...root.querySelectorAll("main > header > *, [data-testid=overview]")]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => ({ x: r.left - hostBox.left, y: r.top - hostBox.top, width: r.width, height: r.height }));
        const c = clearStop({
          center: s.viewport,
          view: { width: px.width / scale, height: px.height / scale },
          scale,
          frame: { x: margins.left, y: margins.top, ...px },
          mark,
          box,
          obstacles,
          gap: rem,
          image: size,
          area: image.footprint?.[0],
        });
        if (c.outside > 0) host.dataset.framing = "leaves-data";
        else delete host.dataset.framing;
        return { x: c.x, y: c.y, z: s.viewport.z };
      };
      // Screen pixels per image pixel at the settled zoom.
      const ratioNow = () => (opened.viewport.getZoom() * viewerPx().width) / width;
      const markMax = () => setAtMaxZoom(opened.viewport.getZoom() >= opened.viewport.getMaxZoom() * 0.995);
      // A link's view past the cap raises it to exactly what that view needs.
      const allow = (view: Viewport) => {
        const vp = opened.viewport as unknown as { maxZoomPixelRatio: number };
        vp.maxZoomPixelRatio = Math.max(handCap, fitScale(viewerPx(), size) * view.z * 1.0001);
      };
      const fly = (view: Viewport, done?: () => void, exact = false) => {
        const cap = exact ? Infinity : stopCap;
        if (exact) allow(view);
        // A flight retargeted mid-air (a bar arriving with the stop) gets no new animation-start.
        const midAir = flying && started;
        nextLeg = null;
        fitted = false;
        flying = true;
        afterFlight = done ?? null;
        const vp = opened.viewport;
        const b = vp.getBounds();
        const px = viewerPx();
        // design.md 5.8: under reduced motion a flight becomes a cut with a 200 ms fade.
        if (window.matchMedia(REDUCED).matches) {
          fitImageBounds(viewBounds(view, size, px, cap), 0);
          host.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
          afterFlight = null;
          flying = false;
          requestAnimationFrame(() => {
            done?.();
            land();
          });
          return;
        }
        const from = { x: b.x * width, y: b.y * width, width: b.width * width, height: b.height * width };
        const [first, second] = flightPlan(from, settledView(opened, size).z, view, size, px, span, cap);
        started = midAir;
        fitImageBounds(first.bounds, first.ms);
        if (second) nextLeg = () => fitImageBounds(second.bounds, second.ms);
        // A stop that keeps the view (a band change only) has no flight to finish.
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (started || !flying) return;
            flying = false;
            const finish = afterFlight;
            afterFlight = null;
            finish?.();
            land();
          }),
        );
      };
      const syncMargins = () => {
        const next = measureMargins();
        if (Object.entries(next).some(([k, v]) => margins[k as keyof typeof margins] !== v)) {
          margins = next;
          (opened.viewport as unknown as { setMargins: (m: typeof margins) => void }).setMargins(margins);
          // A view at the fit stays at the fit of the new frame (a sheet or a bar that grows
          // after the image opened, or a story card of another length); a story stop is framed
          // again, in flight or at once; a view the user moved is left where it is.
          const { story: inStory, paused: held, journey: j, stop: at } = pageRef.current;
          if (inStory && !held && j) {
            if (flying) fly(stopView(j.stops[at]));
            else fitImageBounds(viewBounds(stopView(j.stops[at]), size, viewerPx(), stopCap), 0);
          } else if (heldViewRef.current) {
            if (fillFocus) heldViewRef.current = phoneFocus() ?? heldViewRef.current;
            const held = heldViewRef.current;
            allow(held);
            if (flying) fly(held, afterFlight ?? undefined, true);
            else fitImageBounds(viewBounds(held, size, viewerPx(), Infinity), 0);
          } else if (fitted) opened.viewport.goHome(true);
          // New margins move the image on screen even where center and zoom keep their values
          // (a readout card stacking under the credit reframes a Story stop at once).
          // OpenSeadragon places its tiles only when those values change, so the tiles stayed put
          // while the rulers and markers moved: have every image place its tiles again, and draw.
          for (let i = 0; i < opened.world.getItemCount(); i++) (opened.world.getItemAt(i) as unknown as { _needsUpdate: boolean })._needsUpdate = true;
          opened.forceRedraw();
        }
        schedule();
      };
      // design.md 2 and 7.2: a gesture on the image pauses the story; it never locks the user out.
      const pause = () => {
        nextLeg = null;
        if (pageRef.current.story && !pageRef.current.paused) setPaused(true);
      };
      const moved = () => {
        fitted = false;
        fillFocus = false;
        holdUrlRef.current = null;
        heldViewRef.current = null;
      };
      const panPx = (dy: number) => {
        const vp = opened.viewport;
        moved();
        vp.panBy(new OSD.Point(0, (dy * vp.getBoundsNoRotate(true).width) / viewerPx().width));
        vp.applyConstraints();
      };
      cameraRef.current = { fly, panPx, viewerPx, syncMargins, schedule, moved, stopView };
      // Whether the view is the fit: true after opening without a view and after Home, false
      // once the user or a flight moves it. Only a fitted view follows a new frame.
      opened.addHandler("home", () => {
        fitted = true;
      });
      for (const name of ["canvas-press", "canvas-scroll", "canvas-pinch"] as const) opened.addHandler(name, moved);
      for (const name of ["canvas-press", "canvas-scroll", "canvas-pinch"] as const) opened.addHandler(name, pause);
      opened.navigator?.addHandler("canvas-press", pause);
      // L20: a tap on the image closes a label's description.
      opened.addHandler("canvas-click", (e) => {
        if (e.quick) closeLabelRef.current();
      });
      opened.canvas.setAttribute("role", "application");
      opened.canvas.setAttribute(
        "aria-label",
        `${image.title} image viewer. Use arrow keys to pan, plus and minus to zoom.`,
      );
      opened.addHandler("canvas-key", (e) => {
        // OpenSeadragon's own keys (WASD, R, Shift+arrows) are off; design.md 7.1 sets the map.
        e.preventDefaultAction = true;
        const key = e.originalEvent as unknown as globalThis.KeyboardEvent;
        if (key.type !== "keydown") return;
        const action = keyAction(key);
        if (!action) return;
        key.preventDefault();
        if (action.kind === "hubbleFrame") return toggleFrameRef.current();
        if (action.kind !== "fullscreen") pause();
        const vp = opened.viewport;
        if (action.kind === "zoom" || action.kind === "pan") moved();
        if (action.kind === "zoom") vp.zoomBy(action.factor);
        else if (action.kind === "pan") {
          const b = vp.getBounds();
          vp.panBy(new OSD.Point(b.width * action.dx, b.height * action.dy));
        } else if (action.kind === "home") vp.goHome();
        else toggleFullscreen();
        vp.applyConstraints();
      });
      opened.addHandler("open-failed", () => {
        if (!cancelled) setFailed(true);
      });
      opened.addHandler("tile-load-failed", (event) => {
        // A request started before a Retry resets the image can still fail after it, and must not count.
        const { time, tiledImage } = event as unknown as { time: number; tiledImage?: { lastResetTime?: number } };
        if (time < (tiledImage?.lastResetTime ?? 0)) return;
        failuresRef.current += 1;
        if (failuresRef.current === TILE_ERROR_LIMIT) setToast(TILE_ERRORS);
      });
      // Light and Compare add images, and a band at zero opacity loads nothing.
      const trackLoading = () => {
        const w = opened.world;
        const busy = waitsForTiles(
          Array.from({ length: w.getItemCount() }, (_, i) => w.getItemAt(i)).map((it) => ({ opacity: it.getOpacity(), loaded: it.getFullyLoaded() })),
        );
        setLoading(busy);
        if (!busy) setToast((t) => (t === SLOW ? null : t));
      };
      const watchLoading = (item: OpenSeadragon.TiledImage) => {
        item.addHandler("fully-loaded-change", trackLoading);
        item.addHandler("opacity-change", trackLoading);
      };
      opened.world.addHandler("add-item", (e) => {
        watchLoading(e.item);
        trackLoading();
      });
      opened.world.addHandler("remove-item", trackLoading);
      opened.addHandler("open", () => {
        watchLoading(opened.world.getItemAt(0));
        // A shared link restores its view; anything invalid in it was already clamped or dropped.
        // A Journey link opens on its stop.
        const compare = pairs.length ? { pairs: pairs.map((p) => p.pair.id), side: window.matchMedia(DESKTOP).matches } : undefined;
        const light = bandSets.length ? { sets: bandSets.map((b) => ({ id: b.set.id, imageIds: b.set.imageIds, axis: b.set.axis })) } : undefined;
        const { view, mode: asked } = parseViewerParams(window.location.search, { width, height }, modesFor(journey, compare, light), compare, light);
        fitOverlapRef.current = asked === "compare" && !view;
        fitted = !(journey && asked === "story") && !fitOverlapRef.current && (!view || view.z === 1);
        syncMargins();
        if (journey && asked === "story") {
          fitImageBounds(viewBounds(stopView(journey.stops[parseStop(window.location.search, journey.stops.length)]), size, viewerPx(), stopCap), 0);
          requestAnimationFrame(() => land());
        } else if (!view && asked === "timeline" && window.matchMedia(PHONE).matches && phoneFocus()) {
          // A phone opens Timeline on the set's subject, filling the height between the bar and
          // the sheet; Home goes back to the fit.
          fitted = false;
          heldViewRef.current = phoneFocus();
          fillFocus = true;
          fitImageBounds(viewBounds(heldViewRef.current!, size, viewerPx(), Infinity), 0);
        } else if (view) {
          heldViewRef.current = view;
          allow(view);
          const vp = opened.viewport;
          const target = osdFromView(view, vp.getHomeZoom(), { width, height });
          vp.zoomTo(target.zoom, undefined, true);
          vp.panTo(new OSD.Point(target.center.x, target.center.y), true);
          vp.applyConstraints(true);
        }
        host.dataset.drawer = (opened.drawer as unknown as { getType: () => string }).getType();
        host.dataset.tileCache = String((opened as unknown as { maxImageCacheCount: number }).maxImageCacheCount);
        host.dataset.open = "";
        // L2: a link with labels=1 opens with them on, in the modes that show them.
        if (parseLabelsParam(window.location.search)) setLabelsOn(true);
        setViewerReady(true);
        markMax();
        schedule();
        // design.md 5.8: Compare is hidden where the drawer cannot rotate an image.
        if (pairs.length || bandSets.length || stopPairs.length) setOpened({ OSD, viewer: opened, margins: () => margins, rotates: opened.drawer.canRotate() });
      });
      // Zooming out below the hand cap puts it back.
      opened.addHandler("zoom", () => {
        const vp = opened.viewport as unknown as { maxZoomPixelRatio: number };
        if (!heldViewRef.current && !flying && vp.maxZoomPixelRatio > handCap && ratioNow() <= handCap) vp.maxZoomPixelRatio = handCap;
        if (!flying) markMax();
      });
      opened.addHandler("animation-start", () => {
        started = true;
      });
      opened.addHandler("animation-finish", () => {
        if (nextLeg) {
          const leg = nextLeg;
          nextLeg = null;
          leg();
          return;
        }
        const wasFlying = flying;
        flying = false;
        markMax();
        const done = afterFlight;
        afterFlight = null;
        done?.();
        if (wasFlying) land();
        // design.md 7.1: in Explore the URL follows the view 400 ms after it settles; in Story
        // it holds the stop.
        clearTimeout(urlTimer);
        if (!pageRef.current.story) urlTimer = window.setTimeout(() => replaceUrl(holdUrlRef.current ?? viewUrl(opened, { width, height }, pageRef.current.modeUrl, pageRef.current.labels)), 400);
        // design.md 7.1: the zoom is announced once it settles, never per frame; a stop
        // announces its title instead, unless the user has taken the camera.
        clearTimeout(liveTimer);
        if (pageRef.current.story && !pageRef.current.paused) return;
        liveTimer = window.setTimeout(() => {
          const text = zoomAnnouncement(settledView(opened, { width, height }).z);
          if (text !== lastAnnounced && liveRef.current) liveRef.current.textContent = text;
          lastAnnounced = text;
        }, 500);
      });
      viewer.addHandler("viewport-change", schedule);
      // Crossing the phone breakpoint shows or hides the rulers and the column.
      // OpenSeadragon rescales the zoom after its own resize handler runs, so the fit is
      // restored a frame later.
      viewer.addHandler("resize", () => requestAnimationFrame(() => {
        if (cancelled) return;
        syncMargins();
        if (fitted) opened.viewport.goHome(true);
      }));
      document.fonts.ready.then(schedule);
      // The rulers draw with theme tokens, so a theme switch repaints them.
      themeObserver = new MutationObserver(schedule);
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }).catch(() => {
      // The viewer's script could not load (offline, or a deploy replaced it).
      if (!cancelled) setFailed(true);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      clearTimeout(urlTimer);
      clearTimeout(liveTimer);
      clearTimeout(slowTimer);
      themeObserver?.disconnect();
      setOpened(null);
      setViewerReady(false);
      viewer?.destroy();
      viewerRef.current = null;
      cameraRef.current = null;
      navHost.replaceChildren();
    };
  }, [image, tileBaseUrl, navId, toggleFullscreen, attempt, journey, pairs, bandSets, stopPairs]);

  useCompareLayer({
    opened: opened?.rotates ? opened : null,
    view: active ?? atStop?.view ?? null,
    reference: size,
    referenceFootprint: image.footprint,
    layout,
    split: atStop?.split ?? split,
    showMoving,
    tileBaseUrl,
    sideHost: sideRef,
    fitOverlap: fitOverlapRef,
    layerLeft: atStop ? layerLeft : undefined,
    // design.md 7.4 (G-04): what a stop adds fades in with the flight, at once under reduced motion.
    fadeInMs: atStop && !reducedMotion ? BAND_FADE_MS : 0,
  });

  useLightLayer({ opened, view: lightActive, position, fade, tileBaseUrl });

  // The phone sheet's height and the overview card's are margins of the view; the sheet's changes with peek, min and the content.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const observer = new ResizeObserver(() => cameraRef.current?.syncMargins());
    observer.observe(sheet);
    if (overviewRef.current) observer.observe(overviewRef.current);
    return () => observer.disconnect();
  }, []);

  // The Light bar's height is a margin of the view; it changes as the bar appears, wraps or folds
  // to the rail in Story.
  const lightOn = !!(opened && lightActive);
  const stopCompareOn = !!atStop;
  useEffect(() => {
    const bar = rootRef.current?.querySelector<HTMLElement>("[data-testid='light-bar'], [data-stop-compare] [data-testid='compare-bar']");
    if (!bar) return;
    const observer = new ResizeObserver(() => cameraRef.current?.syncMargins());
    observer.observe(bar);
    return () => {
      observer.disconnect();
      cameraRef.current?.syncMargins();
    };
  }, [lightOn, stopCompareOn]);

  // A Journey stop switches the band with a crossfade between the two, whatever lies between
  // them on the rail; a cut under reduced motion.
  const showBand = useCallback((to: number) => {
    cancelAnimationFrame(fadeFrame.current);
    const from = pageRef.current.band;
    setPosition(to);
    if (from === to || window.matchMedia(REDUCED).matches) {
      setFade(null);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / BAND_FADE_MS);
      if (t < 1) {
        setFade({ from, to, t });
        fadeFrame.current = requestAnimationFrame(step);
      } else setFade(null);
    };
    setFade({ from, to, t: 0 });
    fadeFrame.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(fadeFrame.current), []);

  // The rail takes over from a stop's fade the moment it is touched.
  const moveRail = useCallback((p: number) => {
    holdUrlRef.current = null;
    cancelAnimationFrame(fadeFrame.current);
    setFade(null);
    setPosition(p);
  }, []);

  const bandForStop = useCallback(
    (index: number) => {
      if (stopBands) showBand(stopBand(stopBands, index));
    },
    [stopBands, showBand],
  );

  // The divider and the band are mirrored to the URL once they rest, like the view (design.md 7.1).
  useEffect(() => {
    if (!comparing && !lighting) return;
    const timer = window.setTimeout(() => {
      const viewer = viewerRef.current;
      const m = pageRef.current.modeUrl;
      if (viewer && m) replaceUrl(holdUrlRef.current ?? viewUrl(viewer, { width: imageWidth, height: imageHeight }, m, pageRef.current.labels));
    }, 400);
    return () => clearTimeout(timer);
  }, [comparing, lighting, split, band, imageWidth, imageHeight]);

  // design.md 5.6: Blink toggles every 800 ms, never under reduced motion, and can be paused.
  const blinking = comparing && layout === "blink" && blinkPlaying && !reducedMotion;
  useEffect(() => {
    if (!blinking) return;
    const timer = window.setInterval(() => setShowMoving((v) => !v), BLINK_MS);
    return () => clearInterval(timer);
  }, [blinking]);

  const setCompare = useCallback(
    (next: Partial<CompareState> & { mode?: Mode }) => {
      const viewer = viewerRef.current;
      if (!viewer || !pairs.length) return;
      const { mode: to = "compare", ...rest } = next;
      holdUrlRef.current = null;
      const m = pageRef.current.modeUrl;
      const now = m?.mode === "compare" ? m.state : { pair: pairs[0].pair.id, layout: "wipe" as Layout, split: pageRef.current.split };
      const state = { ...now, ...rest };
      replaceUrl(viewUrl(viewer, { width: imageWidth, height: imageHeight }, to === "compare" ? { mode: "compare", state, defaultPair: pairs[0].pair.id } : undefined));
    },
    [pairs, imageWidth, imageHeight],
  );

  // Every mode switch of an image page (Explore, Compare, Light) lands here.
  const switchMode = useCallback(
    (to: Mode) => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      holdUrlRef.current = null;
      if (to === "compare") setCompare({ mode: "compare" });
      else if ((to === "light" || to === "timeline") && lightOptions) {
        const set = setsOf(lightOptions, to === "timeline" ? "date" : "band")[0];
        // A switch between Light and Timeline changes set, so the rail starts at its first stop.
        const at = lighting && lightActive?.set.id === set.id ? nearestStop(position, set.imageIds.length) : 0;
        setPosition(at);
        replaceUrl(viewUrl(viewer, { width: imageWidth, height: imageHeight }, { mode: to, state: { set: set.id, band: at }, opts: lightOptions }, labelsOn));
      } else replaceUrl(viewUrl(viewer, { width: imageWidth, height: imageHeight }, undefined, labelsOn));
    },
    [setCompare, lightOptions, lighting, lightActive, position, imageWidth, imageHeight, labelsOn],
  );

  // The overview can open from display: none (Timeline's phone peek); OpenSeadragon sizes its
  // navigator only on a window resize, so a hidden one would come back blank.
  useEffect(() => {
    const overview = overviewRef.current;
    if (!overview) return;
    const observer = new ResizeObserver(() => viewerRef.current?.navigator?.updateSize());
    observer.observe(overview);
    return () => observer.disconnect();
  }, []);

  // Phone: the zoom buttons float between the bar (or the top bar) and the sheet, measured.
  useEffect(() => {
    const root = rootRef.current;
    const sheetEl = sheetRef.current;
    if (!root || !sheetEl) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const above = root.querySelector("[data-testid='light-bar'], [data-testid='compare-bar']") ?? root.querySelector("header");
      const space = sheetEl.getBoundingClientRect().top - (above?.getBoundingClientRect().bottom ?? 0);
      root.toggleAttribute("data-tight", window.matchMedia(PHONE).matches && space < 13 * rem);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(sheetEl);
    observer.observe(root);
    measure();
    return () => observer.disconnect();
  }, [sheet, mode, lightActive, opened]);

  // Markers move with the image; a new stop or mode places them again at once, and the zoom cap
  // readout gets its first numbers.
  useEffect(() => {
    cameraRef.current?.schedule();
  }, [story, stop, timeRail]);

  // design.md 5.5: the chrome fades after 5 s without input (CSS decides how far, per part
  // and per device). It stays while a panel is open, or while focus or the pointer is in it.
  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let timer = 0;
    const busy = () => {
      const active = document.activeElement;
      const focusInChrome = !!active && root.contains(active) && !canvas.contains(active);
      const hoverInChrome = !!root.querySelector(`.${styles.fade}:hover, .${styles.dim}:hover`);
      // S5: never idle while the search dialog is open.
      return focusInChrome || hoverInChrome || root.hasAttribute("data-info") || !!root.querySelector("dialog[open]");
    };
    const arm = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (busy()) arm();
        else root.setAttribute("data-idle", "");
      }, IDLE_MS);
    };
    const wake = () => {
      root.removeAttribute("data-idle");
      arm();
    };
    const events = ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "focusin"] as const;
    // Scroll does not bubble, so every listener captures.
    for (const name of events) root.addEventListener(name, wake, { passive: true, capture: true });
    wake();
    return () => {
      clearTimeout(timer);
      for (const name of events) root.removeEventListener(name, wake, { capture: true });
    };
  }, []);

  // The compare and light bars sit between the overview card and the zoom controls; both are
  // measured, since the card's width follows the image's shape and the readout.
  useEffect(() => {
    const root = rootRef.current;
    const overview = overviewRef.current;
    const controls = controlsRef.current;
    if (!root || !overview || !controls) return;
    const measure = () => {
      const r = root.getBoundingClientRect();
      root.style.setProperty("--ov-right", `${overview.getBoundingClientRect().right - r.left}px`);
      // Timeline's zoom cap readouts stand above the controls and are wider: the bar keeps clear of them.
      const cap = controls.querySelector<HTMLElement>("[data-zoom-cap]");
      const left = Math.min(controls.getBoundingClientRect().left, cap?.getBoundingClientRect().left ?? Infinity);
      root.style.setProperty("--controls-room", `${r.right - left}px`);
      // About open on a wide screen covers the overview's corner and more: the bar starts 1rem
      // past the panel, unless that leaves it under 30rem, when it keeps its place by the overview.
      // Layout boxes, not the panel's entering translate.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const panel = info && !info.hidden && window.matchMedia(WIDE).matches ? info.offsetLeft + info.offsetWidth + rem : null;
      const room = panel === null ? 0 : left - 0.75 * rem - panel;
      if (panel !== null && room >= 30 * rem) root.style.setProperty("--bar-left", `${panel}px`);
      else root.style.removeProperty("--bar-left");
    };
    const info = root.querySelector<HTMLElement>("[data-testid=info]");
    const observer = new ResizeObserver(measure);
    for (const el of [root, overview, controls, controls.querySelector("[data-zoom-cap]"), info]) if (el) observer.observe(el);
    measure();
    return () => observer.disconnect();
    // Story has no zoom cap, so entering or leaving it changes what is measured.
  }, [timeRail, infoOpen, story]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    if (!toast || toast.sticky) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const share = useCallback(async () => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    holdUrlRef.current = null;
    const url = new URL(viewUrl(viewer, { width: image.tiles.width, height: image.tiles.height }, pageRef.current.modeUrl, pageRef.current.labels), window.location.href).href;
    replaceUrl(url);
    try {
      // Phones get the system share sheet; elsewhere the link goes to the clipboard.
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: image.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setToast({ text: "Link to this view copied." });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setToast({ text: "Could not copy the link. Copy it from the address bar." });
    }
  }, [image]);

  const openInfo = useCallback(() => {
    setSheet("full");
    // A note would sit over the panel's header; the panel is what the user asked for.
    setToast(null);
    // The panel is hidden until this render commits, so focus waits a frame.
    requestAnimationFrame(() => infoTitleRef.current?.focus());
  }, []);

  const closeInfo = useCallback(() => {
    setSheet("peek");
    // Whichever opened it: the About button, a phone's sheet handle, or the compact bar's More.
    const more = rootRef.current?.querySelector<HTMLElement>("[data-testid=more-button]");
    [aboutRef.current, handleRef.current, more].find((el) => el?.offsetParent)?.focus();
  }, []);

  const tapHandle = useCallback(() => {
    if (drag.wasDrag()) return;
    // In Story the handle shows or hides the stop card; About opens from the credit.
    if (story) setSheet((s) => (s === "peek" ? "min" : "peek"));
    else setSheet((s) => (s === "peek" ? "full" : "peek"));
    setToast(null);
  }, [drag, story]);

  // "Full credit" opens About at its credit: the bars and the sheet show each credit on one line.
  const openFromCredit = useCallback(() => {
    setSheet("full");
    setToast(null);
    requestAnimationFrame(() => {
      const credit = document.getElementById(`${infoId}-credit`);
      if (!credit) return;
      credit.scrollIntoView({ block: "start" });
      // A phone's sheet header stays on top: the row lands 1rem below it.
      const grip = window.matchMedia(PHONE).matches ? document.querySelector("[data-testid=sheet-grip]") : null;
      let scroller = credit.parentElement;
      while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
      if (grip && scroller) {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        scroller.scrollTop += credit.getBoundingClientRect().top - (grip.getBoundingClientRect().bottom + rem);
      }
      credit.focus({ preventScroll: true });
    });
  }, [infoId]);

  const announce = useCallback((text: string) => {
    if (liveRef.current) liveRef.current.textContent = text;
  }, []);

  // Next, Previous, the list, the strip and swipes all land here.
  const goTo = useCallback(
    (index: number) => {
      if (!journey || index < 0 || index >= journey.stops.length) return;
      heldViewRef.current = null;
      setDragged(null);
      setSeen((s) => new Set(s).add(stop));
      setPaused(false);
      replaceUrl(`${window.location.pathname}${storySearch(index)}`);
      if (cameraRef.current) cameraRef.current.fly(cameraRef.current.stopView(journey.stops[index]));
      if (journey.stops[index].band) bandForStop(index);
      announce(`${stopOf(index, journey.stops.length)}: ${journey.stops[index].title}`);
    },
    [journey, stop, announce, bandForStop],
  );

  // K5 and K6: in the attract loop each stop dwells once its flight lands, then the next one
  // flies in; the last stop hands over to the next Journey.
  useEffect(() => {
    if (!attract || !story || !journey) {
      landedRef.current = () => {};
      return;
    }
    let timer = 0;
    landedRef.current = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (stop < journey.stops.length - 1) goTo(stop + 1);
        else router.push(storySearch1(nextJourney ?? journey.slug));
      }, DWELL_MS);
    };
    return () => {
      clearTimeout(timer);
      landedRef.current = () => {};
    };
  }, [attract, story, journey, stop, goTo, router, nextJourney]);

  const resume = useCallback(() => {
    if (!journey) return;
    setPaused(false);
    setDragged(null);
    if (cameraRef.current) cameraRef.current.fly(cameraRef.current.stopView(journey.stops[stop]));
    bandForStop(stop);
  }, [journey, stop, bandForStop]);

  // The last stop hands the image over (design.md 7.2, "Explore freely").
  const toExplore = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    setStoryStop(stop);
    setSeen((s) => new Set(s).add(stop));
    setPaused(false);
    replaceUrl(viewUrl(viewer, { width: imageWidth, height: imageHeight }, undefined, labelsOn && labels.length > 0));
  }, [stop, imageWidth, imageHeight, labelsOn, labels]);

  const offered = useMemo(
    () => (opened && !journey ? modesFor(undefined, opened.rotates && pairs.length ? { pairs: [], side: false } : undefined, lightOptions) : ["explore" as Mode]),
    [opened, journey, pairs, lightOptions],
  );
  // A kiosk's next visitor starts the story from its first stop.
  useEffect(() => {
    if (story && journey && !kiosk) rememberStop(journey.slug, stop);
  }, [story, journey, stop, kiosk]);

  const flyOnStory = useRef(false);
  const toStory = useCallback(() => {
    flyOnStory.current = true;
    replaceUrl(`${window.location.pathname}${storySearch(storyStop)}`);
  }, [storyStop]);

  // The column and the phone frame change the margins; back in Story the camera returns to the stop.
  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera) return;
    camera.syncMargins();
    if (story && flyOnStory.current && journey) {
      camera.fly(camera.stopView(journey.stops[stop]));
      bandForStop(stop);
    }
    flyOnStory.current = false;
    // Only a change of mode moves the camera here; stops fly from goTo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story]);

  // L20: closing a description gives focus back to its chip, or the image where it is hidden.
  const closeLabel = useCallback(() => {
    const id = openLabel;
    setOpenLabel(null);
    if (!id) return;
    const chip = rootRef.current?.querySelector<HTMLElement>(`[data-testid=label-chip][data-id="${id}"]`);
    if (chip && getComputedStyle(chip).visibility !== "hidden") chip.focus();
    else viewerRef.current?.canvas.focus();
  }, [openLabel]);
  useEffect(() => {
    closeLabelRef.current = closeLabel;
  }, [closeLabel]);

  const toggleLabel = useCallback((id: string) => {
    if (openLabel === id) closeLabel();
    else setOpenLabel(id);
  }, [openLabel, closeLabel]);

  const writeLabelsUrl = useCallback((on: boolean) => {
    holdUrlRef.current = null;
    const viewer = viewerRef.current;
    if (viewer) replaceUrl(viewUrl(viewer, { width: imageWidth, height: imageHeight }, pageRef.current.modeUrl, on));
  }, [imageWidth, imageHeight]);

  const toggleLabels = useCallback(() => {
    const on = !labelsOn;
    setLabelsOn(on);
    setOpenLabel(null);
    writeLabelsUrl(on);
    announce(on ? "Feature labels shown" : "Feature labels hidden");
  }, [labelsOn, writeLabelsUrl, announce]);

  const { paint: paintFrame, reset: resetFrame, boxRef: frameBoxRef, gridRef: frameGridRef, dimRef: frameDimRef, cellRef: frameCellRef, gripRef: frameGripRef, readoutRef: frameReadoutRef, gripHandlers: frameGripHandlers } = frame;
  const toggleFrame = useCallback(() => {
    if (!frameMode) return;
    const next = nextFrameState(frameState);
    setFrameState(next);
    announce(next === "square" ? "Hubble frame shown" : next === "grid" ? "Hubble frame grid shown" : "Hubble frame hidden");
  }, [frameMode, frameState, announce]);
  // A kiosk's attract loop starts every visitor with the frame off (set while rendering, the
  // React pattern for state that follows a changed value).
  const [attractSeen, setAttractSeen] = useState(attract);
  if (attract !== attractSeen) {
    setAttractSeen(attract);
    if (attract) setFrameState("off");
  }
  useLayoutEffect(() => {
    toggleFrameRef.current = toggleFrame;
  });
  // Shown, it paints from the next frame on (the square or the grid, whichever just mounted).
  useEffect(() => {
    framePainterRef.current = frameShown ? paintFrame : null;
    if (frameShown) cameraRef.current?.schedule();
    else resetFrame();
  }, [frameShown, frameGrid, paintFrame, resetFrame]);

  // The readout card stacked under the credit is a margin of Story's view: its size, its move to
  // the top right and its leaving all frame the stop again.
  useEffect(() => {
    const card = frameShown ? rootRef.current?.querySelector<HTMLElement>("[data-testid='hubble-readout']") : null;
    if (!card) return;
    const sync = () => cameraRef.current?.syncMargins();
    const resized = new ResizeObserver(sync);
    resized.observe(card);
    const moved = new MutationObserver(sync);
    moved.observe(card, { attributes: true, attributeFilter: ["data-aside"] });
    return () => {
      resized.disconnect();
      moved.disconnect();
      sync();
    };
  }, [frameShown]);

  // L23: Show turns labels on, flies to the feature and opens its description there.
  const showLabel = useCallback(
    (id: string) => {
      const label = labels.find((l) => l.id === id);
      const camera = cameraRef.current;
      if (!label || !camera) return;
      heldViewRef.current = null;
      setSheet("peek");
      setLabelsOn(true);
      setOpenLabel(null);
      if (story) toExplore();
      else writeLabelsUrl(true);
      camera.fly(labelView(label, labelStops, { width: imageWidth, height: imageHeight }, camera.viewerPx()), () => {
        setOpenLabel(id);
        requestAnimationFrame(() => {
          const chip = rootRef.current?.querySelector<HTMLElement>(`[data-testid=label-chip][data-id="${id}"]`);
          if (chip && getComputedStyle(chip).visibility !== "hidden") chip.focus();
          else rootRef.current?.querySelector<HTMLElement>("[data-testid=label-popover] button")?.focus();
        });
      });
    },
    [labels, labelStops, story, toExplore, writeLabelsUrl, imageWidth, imageHeight],
  );

  const panLabel = useCallback((dy: number) => cameraRef.current?.panPx(dy), []);

  // A new label state is placed on the next frame, not on the next pan.
  useEffect(() => {
    cameraRef.current?.schedule();
  }, [labelsShown, openLabel]);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape" && openLabel) {
        e.preventDefault();
        closeLabel();
      } else if (e.key === "Escape" && infoOpen) {
        e.preventDefault();
        closeInfo();
      }
    },
    [infoOpen, closeInfo, openLabel, closeLabel],
  );

  // Story keys work wherever focus is on the page, the body included, but never while typing.
  const storyKeys = useCallback(
    (e: globalThis.KeyboardEvent) => {
      if (!journey || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest?.("input, textarea, select, [contenteditable]")) return;
      // design.md 7.2: J and Page Down go on, K and Page Up go back. 7.1: S and E switch mode.
      if (story && (e.key === "j" || e.key === "J" || e.key === "PageDown")) goTo(stepStop(stop, 1, journey.stops.length));
      else if (story && (e.key === "k" || e.key === "K" || e.key === "PageUp")) goTo(stepStop(stop, -1, journey.stops.length));
      else if (story && (e.key === "e" || e.key === "E")) toExplore();
      else if (!story && (e.key === "s" || e.key === "S")) toStory();
      else return;
      e.preventDefault();
    },
    [journey, story, stop, goTo, toExplore, toStory],
  );

  useEffect(() => {
    if (!journey) return;
    window.addEventListener("keydown", storyKeys);
    return () => window.removeEventListener("keydown", storyKeys);
  }, [journey, storyKeys]);

  const pauseStory = useCallback(() => {
    if (story) setPaused(true);
  }, [story]);

  const zoomBy = useCallback(
    (factor: number) => {
      const vp = viewerRef.current?.viewport;
      if (!vp) return;
      pauseStory();
      cameraRef.current?.moved();
      vp.zoomBy(factor);
      vp.applyConstraints();
    },
    [pauseStory],
  );

  const reset = useCallback(() => {
    holdUrlRef.current = null;
    heldViewRef.current = null;
    pauseStory();
    viewerRef.current?.viewport.goHome();
  }, [pauseStory]);

  const retryTiles = useCallback(() => {
    const viewer = viewerRef.current;
    const item = viewer?.world.getItemAt(0);
    if (!viewer || !item) return;
    failuresRef.current = 0;
    setToast(null);
    // OpenSeadragon marks a failed tile as missing and never asks for it again; reset() only
    // drops the loaded ones.
    const matrix = (item as unknown as { tilesMatrix: Record<string, Record<string, Record<string, { exists: boolean }>>> }).tilesMatrix;
    for (const level of Object.values(matrix)) for (const column of Object.values(level)) for (const tile of Object.values(column)) tile.exists = true;
    item.reset();
    viewer.forceRedraw();
  }, []);

  const retryOpen = useCallback(() => {
    setFailed(false);
    setToast(null);
    setAttempt((n) => n + 1);
  }, []);

  // design.md 15.2, Q23: a point is in this image's pixels (the reference's in Compare, the
  // shared grid in Light). Story hands over to Explore; every other mode stays, at the current
  // zoom when it is 4 or more, else 4.
  const here = useMemo((): Here => {
    const size = { width: imageWidth, height: imageHeight };
    return {
      imageIds: [image.id, ...bandSets.flatMap((b) => b.set.imageIds)],
      width: imageWidth,
      height: imageHeight,
      pointHref: (x, y) => {
        const viewer = viewerRef.current;
        const now = viewer ? settledView(viewer, size).z : 1;
        const z = Math.min(maxZoom(size), Math.max(4, now));
        const page = pageRef.current;
        const m = page.story ? undefined : page.modeUrl;
        const params = serializeViewerParams(
          {
            mode: m?.mode ?? "explore",
            view: { x, y, z },
            compare: m?.mode === "compare" ? m.state : undefined,
            light: railUrl(m)?.state,
            labels: page.story ? labelsOn && labels.length > 0 : page.labels,
          },
          m?.mode === "compare" ? m.defaultPair : undefined,
          railUrl(m)?.opts,
        );
        return `${window.location.pathname}${params}`;
      },
    };
  }, [image.id, bandSets, imageWidth, imageHeight, labelsOn, labels]);

  // Q21: a row for this page moves the view in place and takes the row's link as the URL.
  const openHref = useCallback(
    (href: string) => {
      const url = new URL(href, window.location.href);
      const viewer = viewerRef.current;
      const camera = cameraRef.current;
      if (url.pathname !== window.location.pathname || !viewer || !camera) return false;
      const size = { width: imageWidth, height: imageHeight };
      if (journey && url.searchParams.get("mode") === "story") {
        if (!story) setStoryStop(parseStop(url.search, journey.stops.length));
        goTo(parseStop(url.search, journey.stops.length));
        return true;
      }
      const state = parseViewerParams(url.search, size, modesFor(journey, compareOptions(), lightOptions), compareOptions(), lightOptions);
      if (story) {
        setStoryStop(stop);
        setPaused(false);
      }
      setLabelsOn(labels.length > 0 && parseLabelsParam(url.search));
      setOpenLabel(null);
      setSheet("peek");
      if ((state.mode === "light" || state.mode === "timeline") && state.light) setPosition(state.light.band);
      holdUrlRef.current = `${url.pathname}${url.search}`;
      replaceUrl(holdUrlRef.current);
      heldViewRef.current = state.view;
      if (state.view) camera.fly(state.view, undefined, true);
      else viewer.viewport.goHome();
      return true;
    },
    [imageWidth, imageHeight, journey, story, stop, goTo, compareOptions, lightOptions, labels],
  );

  // The column's mission line: validated manifest fields only (design.md 5.3).
  // The pair on screen: Compare mode's, or the one a Story stop shows.
  const shownPair = active ?? atStop?.view ?? null;
  const shownSplit = atStop?.split ?? split;
  const pairSides = shownPair ? sides(shownPair.pair) : null;
  const pairDraft = !!shownPair && shownPair.pair.validation.status !== "approved";
  const leftLabel = pairSides?.left.full ?? "";
  const rightLabel = pairSides?.right.full ?? "";

  // The link's href holds the stop's own view for a copied link; followed, it carries the view
  // on screen, so Compare opens at the zoom Story shows (a stop past the hand zoom cap is shown
  // at the cap).
  const followCompare = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      const viewer = viewerRef.current;
      if (viewer && journey && compareFrom) e.currentTarget.href = compareHref(journey.imageId, compareFrom.pair, settledView(viewer, { width: imageWidth, height: imageHeight }));
    },
    [journey, compareFrom, imageWidth, imageHeight],
  );
  // Light or Timeline is likewise on the image's page, on the band and the view on screen.
  const railSet = journey && bandSets[0]?.set.imageIds[0] === journey.imageId ? bandSets[0].set : undefined;
  const railMode: Mode = railSet?.axis === "date" ? "timeline" : "light";
  const railHref = (view: Viewport | null, at: number) =>
    railSet && lightOptions ? `/${railSet.imageIds[0]}/${serializeViewerParams({ mode: railMode, view, light: { set: railSet.id, band: at } }, undefined, lightOptions)}` : "";
  const followRail = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    // A phone's Story frames the image in the strip above its card: Timeline opens on its own framing.
    const own = story && railMode === "timeline" && window.matchMedia(PHONE).matches;
    e.currentTarget.href = railHref(own ? null : settledView(viewer, { width: imageWidth, height: imageHeight }), band);
  };
  const links: Partial<Record<Mode, ModeLink>> = {
    ...(journey && compareFrom && { compare: { href: compareHref(journey.imageId, compareFrom.pair, journey.stops[stop].viewport), label: `Compare ${compareFrom.headline}`, onFollow: followCompare } }),
    ...(journey && railSet && { [railMode]: { href: railHref(journey.stops[stop].viewport, stopBands ? stopBand(stopBands, stop) : 0), onFollow: followRail } }),
    ...(storySlug && {
      story: {
        href: `/${storySlug}/`,
        onFollow: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.currentTarget.href = `/${storySlug}/${storySearch(rememberedStop(storySlug))}`;
        },
      },
    }),
  };
  const tabs = tabsFor(journey ? STORY_MODES : offered, [
    ...(journey && compareFrom ? (["compare"] as const) : []),
    ...(railSet ? [railMode] : []),
    ...(storySlug ? (["story"] as const) : []),
  ]);

  // design.md 7.1: a mode's first letter opens it, whichever page holds it.
  useEffect(() => {
    if (tabs.length < 2) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest?.("input, textarea, select, [contenteditable], [role='slider']") || dialogOpen()) return;
      const to = modeForKey(e.key, tabs);
      if (!to || to === mode) return;
      e.preventDefault();
      const link = rootRef.current?.querySelector<HTMLAnchorElement>(`[data-mode-link="${to}"]`);
      if (link) link.click();
      else if (!journey) switchMode(to);
      else if (to === "story") toStory();
      else toExplore();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Light shows the band nearest the rail's position: its image's About panel and credit. While
  // two bands blend, on the rail or in a stop's fade, both credits show.
  // What the bands put on screen waits for the viewer: the static HTML cannot know the band a
  // link or a stop asks for, and the first render must match it.
  const lightShown = opened ? lightActive : null;
  const shownInfo = lightShown ? lightShown.bands[band].info : info;
  const lightCredits = lightShown
    ? [...new Set(shownBands(position, bandCount, fade).map((i) => lightShown.bands[i].info.credit))]
    : [];
  const lightDraft = !!lightShown && (lightShown.set.validation.status !== "approved" || lightShown.bands[band].image.validation.status !== "approved");
  const pageTitle = lightActive ? lightActive.set.title : image.title;
  const layouts: Layout[] = desktop ? ["wipe", "side", "blink"] : ["wipe"];

  const mission = info.fields
    .filter((f) => !f.draft && (f.label === "Observatory" || f.label === "Released"))
    .flatMap((f) => f.values);

  const timeline = Boolean(timeRail && !story);
  const sheetCredit = (
    <button type="button" className={styles.sheetCredit} onClick={openFromCredit} data-testid="sheet-credit" data-credit>
      <span className={styles.sheetCreditLines}>
        {shownPair && pairSides ? (
          <>
            <span className={styles.sheetCreditLine}>Left, {pairSides.left.short}: {info.credit}</span>
            <span className={styles.sheetCreditLine}>Right, {pairSides.right.short}: {shownPair.movingInfo.credit}</span>
          </>
        ) : lightShown ? (
          lightCredits.map((c) => (
            <span key={c} className={styles.sheetCreditLine}>
              {c}
            </span>
          ))
        ) : (
          <span className={styles.sheetCreditLine}>{info.credit}</span>
        )}
      </span>
      <span className={styles.fullCredit}>Full credit</span>
    </button>
  );

  return (
    <main
      ref={rootRef}
      className={styles.root}
      data-shape={shape}
      data-info={infoOpen || undefined}
      data-sheet={sheet}
      data-mode={mode}
      data-journey={journey ? "" : undefined}
      data-paused={(story && paused) || undefined}
      data-layout={comparing ? layout : undefined}
      data-modes={tabs.length > 2 ? "" : undefined}
      data-crowded={tabs.length > 3 ? "" : undefined}
      data-label-open={(labelsShown && openLabel) || undefined}
      onKeyDown={onKeyDown}
    >
      <div ref={canvasRef} className={styles.canvas} data-theme="dark" data-testid="viewer" />
      {comparing && layout === "side" && <div ref={sideRef} className={styles.side} data-theme="dark" data-testid="viewer-side" />}

      {shownPair && pairSides && layout !== "blink" && (
        <div ref={layerRef} className={styles.compareLayer} data-theme="dark" data-stop-compare={atStop ? "" : undefined}>
          {layout === "wipe" ? (
            <Divider
              split={shownSplit}
              onChange={atStop ? dragStop : setSplit}
              labels={[leftLabel, rightLabel]}
              valueText={dividerValueText(shownSplit, [leftLabel, rightLabel])}
              draft={pairDraft}
              hint={shownPair.pair.alignment}
              avoid={atStop ? STORY_HANDLE_AVOIDS : HANDLE_AVOIDS}
              mark={atStop && landed?.stop === stop ? CURRENT_MARK : undefined}
              floor={STOP_FLOOR}
              placeKey={landed?.n}
            />
          ) : (
            <Divider split={50} labels={[leftLabel, rightLabel]} draft={pairDraft} />
          )}
        </div>
      )}

      {/* The Hubble frame sits under the stop markers, so a stop's chip stays readable over its edge. */}
      {frameShown && <HubbleBox boxRef={frameBoxRef} gridRef={frameGridRef} dimRef={frameDimRef} cellRef={frameCellRef} grid={frameGrid} />}

      {/* Placed every frame by paint(); they never take a gesture from the image. */}
      {story && journey && (
        <div className={styles.marks} data-theme="dark" aria-hidden data-testid="marks">
          {journey.stops.map((s, i) =>
            stopTarget(s) ? (
              <div
                key={s.id}
                ref={(el) => {
                  marksRef.current[i] = el;
                }}
                className={styles.marker}
                data-current={i === stop || undefined}
              >
                {i === stop && <span className={styles.ticks} data-frame-avoid data-frame-ticks />}
                <span className={styles.tag} data-frame-avoid>{i === stop ? `Stop ${stopNumber(i)}` : stopNumber(i)}</span>
              </div>
            ) : null,
          )}
        </div>
      )}

      <div className={`${styles.rulers} ${styles.dim}`} aria-hidden>
        <canvas ref={rulerTopRef} className={styles.rulerTop} data-ruler="top" />
        <canvas ref={rulerLeftRef} className={styles.rulerLeft} data-ruler="left" />
      </div>

      <header className={styles.topbar}>
        <div className={`${styles.bar} ${styles.glass} ${styles.fade}`}>
          <Link href="/" className={styles.iconButton} aria-label={`Back to home from ${image.title}`}>
            <LuArrowLeft aria-hidden />
          </Link>
          <Link href="/" className={styles.wordmark}>
            <span aria-hidden className={styles.mark} />
            Solaria
          </Link>
          <span className={styles.divider} aria-hidden />
          <h1 className={styles.title}>
            <span className={styles.longTitle}>{pageTitle}</span>
            <span className={styles.shortTitle} aria-hidden>
              {shortTitle(pageTitle)}
            </span>
          </h1>
          {!journey && !storySlug && !pairs.length && !bandSets.length && <span className={styles.mode}>Explore</span>}
        </div>
        {/* Desktop: the pill takes the place of the title bar, which Story leaves to the column. */}
        {story && journey && paused && (
          <button type="button" className={`${styles.pill} ${styles.pillTop} ${styles.glass}`} onClick={resume}>
            {stopOf(stop, journey.stops.length)}, back to the story
            <LuArrowRight aria-hidden />
          </button>
        )}
        <div className={`${styles.bar} ${styles.glass} ${styles.fade}`}>
          {tabs.length > 1 && <ModeTabs tabs={tabs} mode={mode} links={links} onSwitch={journey ? (to) => (to === "story" ? toStory() : toExplore()) : switchMode} />}
          {/* The Hubble frame toggle, a text button after the modes (grid spec addendum). */}
          {frameMode && (
            <>
              <span className={styles.divider} aria-hidden />
              <div className={`${styles.modes} ${styles.frames}`}>
                <button
                  type="button"
                  onClick={toggleFrame}
                  aria-label={`Hubble frames: ${frameState}`}
                  data-on={frameOn || undefined}
                  aria-keyshortcuts="H"
                  title={`Hubble frames: ${frameState} (H)`}
                  data-testid="frame-toggle"
                >
                  {frameGrid ? <LuGrid3X3 aria-hidden /> : <LuSquareDashed aria-hidden />}
                  <span className={styles.framesLong}>Hubble frames</span>
                  <span className={styles.framesShort}>Frames</span>
                  {frameOn && <span className={styles.framesState}>· {frameGrid ? "Grid" : "Square"}</span>}
                </button>
              </div>
            </>
          )}
          <button
            ref={aboutRef}
            type="button"
            className={styles.about}
            onClick={infoOpen ? closeInfo : openInfo}
            aria-expanded={infoOpen}
            aria-controls={infoId}
          >
            <LuInfo aria-hidden />
            About this image
          </button>
          {/* K4: a kiosk runs full screen already, and a copied link has nowhere to go. */}
          <Search variant="viewer" buttonClassName={`${styles.iconButton} ${styles.wideOnly}`} index={search} here={here} onPick={openHref} openRef={searchOpenRef} />
          {!kiosk && (
            <button type="button" className={`${styles.iconButton} ${styles.wideOnly}`} onClick={share} aria-label="Share this view">
              <LuShare aria-hidden />
            </button>
          )}
          <span className={styles.wideOnly}>
            <ThemeSwitcher />
          </span>
          {/* Phones: Search, Share and Theme fold into one menu so Back and every mode fit. */}
          <MoreMenu onSearch={(opener) => searchOpenRef.current?.(opener)} onShare={kiosk ? undefined : share} onAbout={openInfo} />
        </div>
      </header>

      {shownPair && pairSides && (
        <div className={styles.compareBar} data-stop-compare={atStop ? "" : undefined}>
          <CompareBar
            layout={layout}
            layouts={atStop ? ["wipe"] : layouts}
            onLayout={(l) => setCompare({ layout: l })}
            headline={shownPair.pair.headline}
            draft={pairDraft}
            chips={[pairSides.left.short, pairSides.right.short]}
            onFullCredit={openFromCredit}
            credits={[
              { label: `Left, ${pairSides.left.short}:`, credit: info.credit },
              { label: `Right, ${pairSides.right.short}:`, credit: shownPair.movingInfo.credit },
            ]}
            blink={
              layout === "blink"
                ? {
                    // Under reduced motion it never blinks on its own: Swap only.
                    playing: reducedMotion ? null : blinking,
                    showing: showMoving ? rightLabel : leftLabel,
                    onToggle: () => setBlinkPlaying((p) => !p),
                    onSwap: () => {
                      setBlinkPlaying(false);
                      setShowMoving((v) => !v);
                    },
                  }
                : null
            }
          >
            <WhatDiffers
              note={shownPair.pair.whatDiffers}
              differs={shownPair.pair.differs}
              caveats={pairCaveats(shownPair.pair.caveats, info.caveats, shownPair.movingInfo.caveats)}
              draft={pairDraft}
            />
          </CompareBar>
        </div>
      )}

      {/* A Story stop with a pair takes the bar's slot: the compare bar shows, the rail comes back
          on the next stop. */}
      {lightShown && !atStop?.view && (
        <div className={styles.compareBar}>
          <LightBar
            stops={
              timeRail?.stops ??
              lightShown.bands.map(({ image: b }) => {
                const spec = b.bands.value[0];
                return { label: wavelengthLabel(spec), region: spec.region, valueText: bandValueText(spec) };
              })
            }
            time={timeRail?.at ? { at: timeRail.at, gaps: timeRail.gaps, years: timeRail.years, fades: story ? undefined : timeRail.fades } : undefined}
            caveat={lightShown.set.frames?.[band]?.caveat}
            trend={lightShown.set.trend}
            position={position}
            onPosition={moveRail}
            showing={lightShown.bands[band].image.title}
            shows={lightShown.bands[band].image.bands.value[0].shows}
            draft={lightDraft}
            credits={lightCredits}
            onFullCredit={openFromCredit}
            compact={story}
          >
            {lightShown.set.whatDiffers.trim() !== "" && (
              <WhatDiffers
                note={lightShown.set.whatDiffers}
                differs={lightShown.set.differs}
                caveats={[...new Set(lightShown.bands.flatMap((b) => b.info.caveats))]}
                draft={lightShown.set.validation.status !== "approved"}
              />
            )}
          </LightBar>
        </div>
      )}

      {/* Credit and notes stack under the top bar, clear of the overview in every shape. */}
      <div className={styles.topLeft}>
        {/* The credit never fades: the license asks that every user can see it. */}
        {!shownPair && !lightShown && (
          <p className={`${styles.credit} ${styles.glass}`} data-testid="credit" data-credit>
            {info.credit}
          </p>
        )}
        {frameShown && <HubbleReadout readoutRef={frameReadoutRef} variant="card" className={styles.glass} grid={frameGrid} />}
        <div className={styles.toasts} role="status" data-testid="toasts">
          {toast && (
            <div className={`${styles.toast} ${styles.glass}`}>
              <p>{toast.text}</p>
              {toast.retry && (
                <button type="button" className={styles.textButton} onClick={retryTiles}>
                  Retry
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div ref={sheetRef} className={styles.sheet} data-testid="sheet">
        <div
          className={styles.grip}
          data-testid="sheet-grip"
          onPointerDown={drag.onPointerDown}
        >
          {story && journey ? (
            <button
              ref={handleRef}
              type="button"
              className={styles.handle}
              onClick={tapHandle}
              aria-expanded={sheet !== "min"}
              aria-controls={storyId}
            >
              <span className={styles.gripBar} aria-hidden />
              {journey.title}
            </button>
          ) : (
            <button
              ref={handleRef}
              type="button"
              className={styles.handle}
              onClick={tapHandle}
              aria-expanded={infoOpen}
              aria-controls={infoId}
            >
              <span className={styles.gripBar} aria-hidden />
              {sheet === "min" && !timeRail ? "Show overview" : "About this image"}
            </button>
          )}
          {/* Phones: the Hubble frame readout rides in the header row. */}
          {frameShown && <HubbleReadout readoutRef={frameReadoutRef} variant="grip" grid={frameGrid} />}
          {/* Timeline on a phone: "What differs?" rides in the header row, in every sheet state. */}
          {timeRail && !story && lightShown && lightShown.set.whatDiffers.trim() !== "" && (
            <span className={styles.gripDiffers}>
              <WhatDiffers
                note={lightShown.set.whatDiffers}
                differs={lightShown.set.differs}
                caveats={[...new Set(lightShown.bands.flatMap((b) => b.info.caveats))]}
                draft={lightShown.set.validation.status !== "approved"}
              />
            </span>
          )}
          {timeRail && !story && sheet !== "full" && (
            <button type="button" className={styles.iconButton} onClick={openInfo} aria-label="Expand the panel">
              <LuChevronUp aria-hidden />
            </button>
          )}
          {sheet === "peek" && !(timeRail && !story) && (
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => setSheet("min")}
              aria-label="Minimize the panel"
            >
              <LuChevronDown aria-hidden />
            </button>
          )}
          {sheet === "full" && (
            <button type="button" className={styles.iconButton} onClick={closeInfo} aria-label="Close details">
              <LuX aria-hidden />
            </button>
          )}
        </div>

        <div ref={controlsRef} className={`${styles.controls} ${styles.glass} ${styles.dim}`} role="group" aria-label="View controls">
          <button type="button" className={styles.iconButton} onClick={() => zoomBy(2)} aria-label="Zoom in" disabled={atMaxZoom}>
            <LuPlus aria-hidden />
          </button>
          <button type="button" className={styles.iconButton} onClick={() => zoomBy(0.5)} aria-label="Zoom out">
            <LuMinus aria-hidden />
          </button>
          {labelsMode && (
            <button
              type="button"
              className={`${styles.iconButton} ${styles.labelsToggle}`}
              onClick={toggleLabels}
              aria-label="Feature labels"
              aria-pressed={labelsOn}
            >
              <LuTag aria-hidden />
            </button>
          )}
          <button type="button" className={`${styles.iconButton} ${styles.spare}`} onClick={reset} aria-label="Reset view">
            <LuRotateCcw aria-hidden />
          </button>
          {canFullscreen && !kiosk && (
            <button
              type="button"
              className={`${styles.iconButton} ${styles.spare}`}
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            >
              {fullscreen ? <LuMinimize aria-hidden /> : <LuMaximize aria-hidden />}
            </button>
          )}
          {/* A map's zoom range is shallow: Timeline says how far it goes, and why it stops. */}
          {timeRail && !story && <ZoomCap zoomRef={capZoomRef} maxRef={capMaxRef} atCap={atMaxZoom} scaleNote={lightShown?.set.scaleNote} />}
        </div>

        {/* A phone with under 13rem between the bar and the sheet keeps only + and - over the
            image; reset and fullscreen wait here. */}
        <div className={styles.spareRow} role="group" aria-label="More view controls">
          <button type="button" className={styles.iconButton} onClick={reset} aria-label="Reset view">
            <LuRotateCcw aria-hidden />
          </button>
          {canFullscreen && !kiosk && (
            <button type="button" className={styles.iconButton} onClick={toggleFullscreen} aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
              {fullscreen ? <LuMinimize aria-hidden /> : <LuMaximize aria-hidden />}
            </button>
          )}
        </div>

        {/* Story on a stop that fits the whole image: the mini-map repeats the view, so the
            desktop card steps aside (it came over the image's core on tall images at 1024). */}
        <div
          ref={overviewRef}
          className={`${styles.overview} ${styles.glass} ${styles.fade}`}
          data-testid="overview"
          data-fit-stop={(story && !paused && journey && journey.stops[stop]?.viewport.z <= 1) || undefined}
        >
          <p className={styles.overviewHead}>
            <span>Overview</span>
            <span className={styles.size}>
              {formatInt(size.width)} × {formatInt(size.height)} px
            </span>
          </p>
          {/* The image well is canvas, so it keeps the dark values (and the amber view box). */}
          <div className={styles.well} data-theme="dark">
            <div ref={navRef} className={styles.nav} style={overviewStyle} data-testid="overview-image" />
            {story && journey && <RouteOverlay stops={journey.stops} image={size} current={stop} onGo={goTo} />}
          </div>
          <div className={styles.readout} data-testid="readout">
            <div className={styles.pair}>
              <span className={styles.key}>Center x</span>
              <span ref={xRef} className={styles.value}>{formatInt(home.x)}</span>
            </div>
            <div className={styles.pair}>
              <span className={styles.key}>y</span>
              <span ref={yRef} className={styles.value}>{formatInt(home.y)}</span>
            </div>
            <div className={styles.pair}>
              <span className={styles.key}>Zoom</span>
              <span ref={zRef} className={styles.zoom} data-testid="readout-zoom">{formatZoom(home.z)}</span>
            </div>
          </div>
        </div>
        {story && journey && (
          <div id={storyId} className={styles.story}>
            <StoryPanel journey={journey} index={stop} seen={seen} mission={mission} onGo={goTo} onExplore={toExplore} collapsed={sheet === "min"}
              compare={compareFrom && { href: compareHref(journey.imageId, compareFrom.pair, journey.stops[stop].viewport), label: `Compare ${compareFrom.headline}`, onFollow: followCompare }}
              collection={isRomanJourney(journey.slug) ? ROMAN_COLLECTION : undefined}
            />
          </div>
        )}
        {story && journey && paused && (
          <button type="button" className={`${styles.pill} ${styles.pillSheet} ${styles.glass}`} onClick={resume}>
            {stopOf(stop, journey.stops.length)}, back to the story
            <LuArrowRight aria-hidden />
          </button>
        )}

        {/* Phones: the full validated credit stays in the sheet; a tap opens About. In Compare
            both images are credited. */}
        {/* Phones: the band's note sits in the sheet, so the Light bar stays a strip. Story's card
            already says it. */}
        {!infoOpen && !story && lightShown?.bands[band].image.bands.value[0].shows && (
          <p className={styles.sheetShows} data-testid="sheet-shows">
            <span className={styles.key}>Shows</span> {lightShown.bands[band].image.bands.value[0].shows}
          </p>
        )}
        {/* Timeline: the credit leads the expanded sheet, under the readouts. */}
        {timeline && sheetCredit}
        {!story && timeRail && lightShown?.set.frames?.[band]?.caveat && (
          <p className={styles.sheetShows} data-testid="sheet-note">
            <span className={styles.key}>Note</span> {lightShown.set.frames[band].caveat}
          </p>
        )}
        {!story && timeRail && lightShown?.set.trend && (
          <p className={styles.sheetShows} data-testid="sheet-trend">
            <span className={styles.key}>Trend</span> {lightShown.set.trend}
          </p>
        )}
        {!story && timeRail && lightShown?.set.scaleNote && (
          <p className={styles.sheetShows} data-testid="sheet-scale">
            <span className={styles.key}>Scale</span> {sheetScaleText(lightShown.set.scaleNote)}
          </p>
        )}
        {!infoOpen && !timeline && sheetCredit}

        <div className={`${styles.info} ${styles.glass}`} hidden={!infoOpen} data-testid="info">
          <InfoPanel id={infoId} info={shownInfo} onClose={closeInfo} titleRef={infoTitleRef} labels={labels} onShowLabel={showLabel} />
        </div>
      </div>

      {/* After the sheet, so the chips follow the view controls in the tab order (L22). */}
      {labelsShown && (
        <FeatureLabels
          labels={labels}
          painterRef={painterRef}
          openId={openLabel}
          popoverId={popoverId}
          onToggle={toggleLabel}
          onClose={closeLabel}
          onPan={panLabel}
        />
      )}

      {frameShown && !story && !frameGrid && <HubbleGrip gripRef={frameGripRef} handlers={frameGripHandlers} />}

      <div className={styles.progress} aria-hidden />

      <p ref={liveRef} className={styles.visuallyHidden} aria-live="polite" />

      {failed && (
        <div className={styles.failed} role="alert">
          <p>This image could not load. Check your connection and try again.</p>
          <button type="button" className={styles.primary} onClick={retryOpen}>
            Retry
          </button>
        </div>
      )}
    </main>
  );
};

export default Explore;
