# Solaria roadmap

Owner of every item: Guilherme. Status is `todo`, `doing`, `done`, `blocked` or `deferred`, and is
updated in the same commit that finishes the item. Plan: `docs/vision.md`; design:
`docs/design.md`; checked facts: `docs/science/`.

"Validated" below means the claim was checked against its source and the manifest
records that check (see `docs/vision.md`, section 7).

## Sprints

Sprints run back to back. Each one ends with a short report, and the next starts right away.

| Sprint | Goal | Items | Status |
|---|---|---|---|
| 1 | Clean, tested base | B-01 to B-07 | done |
| 2 | Next 16, content from manifests, static export | B-08, B-09, D-01 to D-07 | done |
| 3 | New visual base; R2 sync and mock data ready | V-01 to V-03, D-08, D-09 | done |
| 4 | Viewer as a page | X-01 to X-05 | done |
| 5 | Story mode and the Andromeda Journey | S-01 to S-04 | done |
| 6 | Home and About, launch-ready | L-01, L-02, L-05 | done |
| 7 | Compare | C-01 to C-04 | done |
| 8 | Light | G-01 to G-04 | done |
| 9 | Labeled features, kiosk, test hardening | F-03, F-01, T-01 | done |
| 10 | Search and detail of the week | F-04, F-02 | done |
| 11 | Mars Journey, installable app, smooth zoom | F-05, F-07, T-02, T-03 | done |
| 12 | Tiles out of git, weekly rebuild, Pillars Journey with Webb, analytics | R-03, W-01, C-05, L-08 (H-01 blocked) | done |
| 13 | Moon Journey, large originals cut through their crop | J-01 | done |
| 14 | Jupiter Journey and Timeline mode | J-05 | done |
| 15 | Rondônia Journey, forest and fire, linked to Prime Radiant | J-02, F-10 | done |
| 16 | Roman's first images: Carina Journey, Hubble frame, `/roman/` page | J-07, F-12, L-09 | done |
| 17 | New Year special: Webb's First Deep Field Journey, seasonal band on Home | J-04 | done |

Deferred on 2026-11-17, not needed for now: sky coordinates in search (F-09)
and offline support (F-08).

Planned, in this order: Hubble Compare for the deep field (J-09, January), Moon south pole (J-03), Mars dust storm (J-06).
Planned next for fire: fire detections drawn over the Rondônia maps (F-11).
Blocked: half-resolution Andromeda (H-01), by the science review of the half file.

## M0. Plan

| ID | Item | Status | Done when |
|---|---|---|---|
| P-01 | Product vision, design direction, science checks of sources and comparisons | done | `docs/vision.md`, `docs/design.md`, `docs/science/` committed |
| P-02 | Mockup of Home and Andromeda Journey (desktop and phone, dark and light) | done | Direction C "Instrument" with the lens approved on 2026-11-17 |

## M1. Clean base

Each item leaves the app working.

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| B-01 | Test setup: unit and integration runner, end-to-end runner, `npm test` | done | | One passing test of each kind; no network in the suite |
| B-02 | CI on push: lint, type check, tests, build, `npm audit` | done | B-01 | Workflow green on a local run, including `npm audit --audit-level=high` |
| B-03 | Remove the CSS "Infrared" and "UV" filter modes | done | | No filter mode in the app |
| B-04 | Fix the Andromeda metadata (42208 x 9870 and 10552 x 2468, levels 0 to 6, released 2025-01-16) and the credit line | done | | Values match `docs/science/sources.md`, with a test |
| B-05 | Remove the unidentified Webb pair from the slider | done | | No unlabeled pair shipped |
| B-06 | Remove unused `react-leaflet` | done | | Not in `package.json` |
| B-07 | Dev server on 127.0.0.1:8434 in `npm run dev`; README rewritten for the relaunch | done | | README states what is built and links the plan |
| B-08 | Upgrade to Next 16 to clear the PostCSS advisory bundled with Next 15 (critical Next advisories already fixed by 15.5.29) | done | B-02 | `npm audit --audit-level=high` clean; CI green |
| B-09 | Remove the Spectral Gallery (its titles are not validated; Light replaces it) and the unused slider component; clear lint warnings | done | | No unvalidated image text on the page; 0 lint warnings |

## M2. Data pipeline

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| D-01 | JSON schemas for source, image manifest and Journey; validator script | done | B-01 | Invalid fixtures fail, valid ones pass |
| D-02 | `data/sources/andromeda-phat-phast-2025.json` | done | D-01 | Origin URL, credit, terms, checksum recorded |
| D-03 | Fetch script into an ignored cache with checksum check | done | D-02 | Cache ignored; tests use a local fixture |
| D-04 | `generate-tiles` writes thumbnail, preview and the manifest's dimensions and levels | done | D-01 | Manifest generated for a small test image |
| D-05 | Manifests replace `/api/images`; app reads them at build time; static export | done | D-04 | `next build` produces a static site; API routes gone |
| D-06 | Validation gate: production build fails on any unapproved or mock content | done | D-05 | Test proves both outcomes |
| D-07 | `TILE_BASE_URL` with local default | done | D-05 | A build loads tiles from the base it was given; a bad value fails the build |
| D-08 | R2 sync script (dry run by default, credentials from env only) | done | D-07 | Dry run lists the files it would upload |
| D-09 | Mock manifests for Compare and Light development, flagged `mock: true` | done | D-06 | Visible in dev, blocked in production |

## M3. Visual base

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| V-01 | Design tokens, fonts, dark-first theme with light chrome | done | P-02 | Contrast meets WCAG 2.2 AA |
| V-02 | Remove react-bootstrap and Bootstrap; CSS Modules | done | V-01 | Not in `package.json`; same features work |
| V-03 | New header and footer | done | V-01 | Matches the approved mockup |

## M4. Viewer as a page

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| X-01 | `/[slug]` route with full-bleed Explore mode | done | D-05, V-03 | Andromeda opens full-bleed |
| X-02 | Viewport and mode in the URL; share button | done | X-01 | Reloading a shared link restores the view |
| X-03 | Info panel: target, instrument, dates, color mapping, credit, source link | done | X-01, D-02 | Fields come from the manifest only |
| X-04 | Keyboard control, live region, loading and error states | done | X-01 | End-to-end test covers keyboard zoom and pan |
| X-05 | Phone layout with bottom sheet and gestures | done | X-01 | Works at 390 px wide |

## M5. Story and the Andromeda Journey

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| S-01 | Journey player: stops, camera flights, pause and resume, progress | done | X-02 | Unit tests on stop logic; end-to-end test runs a Journey |
| S-02 | Reduced-motion version (cuts instead of flights) | done | S-01 | Honors `prefers-reduced-motion` |
| S-03 | Andromeda Journey text, 5 to 8 stops, with sources | done | S-01 | Every stop validated |
| S-04 | Decide whether to tile the half-resolution file (84416 x 19739) for more depth | done | D-04 | Decision recorded with tile count and size |

S-04 decision (2026-11-17): tiling the half-resolution file gives about 34,400 tiles and about 700 MB, four times the current 8,670 tiles and 174 MB. Tiles of that size do not belong in git, so the half-resolution set is tiled only once tiles are served from R2 (R-02), and gets a new image id there.

## M6. Home, About and launch

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| L-01 | Home: live zoom hero with a poster image, Journey cards | done | S-03 | Matches mockup; hero respects reduced motion |
| L-02 | About: what Solaria is, credits and terms per source, accessibility statement | done | D-02 | Credits copied unaltered |
| L-03 | Choose the host | done | | Vercel, deployed from its Git integration |
| L-04 | Security headers, deploy, domain solaria.zenus.systems | done | L-03 | Headers in `vercel.json` (`docs/architecture.md`); site live on the domain |
| L-05 | Performance and accessibility pass on a mid-range phone | done | L-01 | Targets in `docs/design.md` section 9 met |
| L-06 | Launch | done | L-01 to L-05 | Site live at https://solaria.zenus.systems |
| L-08 | Analytics: choose a tool and add it without breaking the CSP or the kiosk's no-links rule | done | L-04 | Vercel Web Analytics, decided 2026-11-18; see `docs/architecture.md` Security headers |
| L-09 | `/roman/` page: the six first Roman images, live once their Journey is approved, gridded in Hubble frames; in the sitemap | done | J-07, F-12 | Only approved content goes live; the rest reads Planned |
| L-07 | SEO: robots.txt, sitemap, canonical URLs, Open Graph and Twitter cards, Search Console verification | done | L-01, L-02 | Files and head tags present in the static export |

L-07 (2026-11-17, owner Guilherme): `docs/architecture.md` section 16 describes what is built.

L-05 (2026-11-17): every target in `docs/design.md` section 9 is met and tested. The CLS target
became "below 0.1, 0 on Home and the viewer" by decision, keeping `font-display: swap`; About
measures 0.016.

## M7. Compare

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| C-01 | Compare mode in OpenSeadragon: wipe and side by side, synced at any zoom | done | X-02, D-09 | Works on mock pair; drop `@img-comparison-slider/react` |
| C-02 | Pillars of Creation, Hubble 1995 (WFPC2) vs 2014 (WFC3): source, fetch, tile | done | D-08 | Sources and credits recorded |
| C-03 | Register the pair from star control points; record transform and residual | done | C-02 | Residual recomputed independently |
| C-04 | "What differs?" note for the pair | done | C-03 | Validated |
| C-05 | Pillars Journey (adds Webb 2022 as a band comparison, headline "Different light, not a change in the pillars": the images are 7.9 years apart, so "not different time" was false) | done | C-04 | Every stop validated |

C-04: the note opens from the compare bar and renders the pair's `whatDiffers`, `differs` flags, the pair's caveats and both images' caveats. The Hubble pair was accepted with caveats on 2026-11-17 (`docs/science/pillars.md`, Validation) and ships in production.

Draft content waits in `data/staging/` (read by `next dev` and the end-to-end build only, its tiles stripped from the production output); the Hubble pair moved from there to `data/` once approved.

C-05 waited for R2, which now exists: the Webb frame is about 2,566 tiles and 110 MB (estimated), too large for git, and a capped level would show Webb blurrier than Hubble. Compare design: `docs/architecture-compare.md`.

## M8. Light

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| G-01 | Light mode: band rail, crossfade, keyboard stops | done | X-02, D-09 | Works on mock set |
| G-02 | Sun from SDO: HMI 6173 Å and AIA 1700, 304, 171, 193, 211, 94 Å at one instant with an active region | done | D-08 | Frames, orientation and credit recorded |
| G-03 | Band notes (false color, temperature, wavelength order is not temperature order) | done | G-02 | Validated |
| G-04 | Sun Journey | done | G-03 | Every stop validated |

## M9. R2

| ID | Item | Status | Depends | Done when |
|---|---|---|---|---|
| R-01 | Create the R2 bucket, public domain for tiles, CORS for the site | done | D-08 | Tiles load from R2 in a preview build |
| R-02 | Switch production to R2 | done | R-01 | The live site loads its tiles from tiles.solariadata.com |
| R-03 | Stop committing new tiles (owner: Guilherme): the sync workflow cuts tiles from the NASA originals (`build-tiles`) and `public/tiles/` is ignored; built; `all` skips the quarter Andromeda, which stays on R2 as cut; `all` ran in CI on 2026-11-18; HiRISE tiles decode via `opj_decompress` but differ from the committed ones in 8 EXIF bytes per tile | done | R-02 | New images never enter git |
| H-01 | Half-resolution Andromeda on R2 (owner: Guilherme): `generate-tiles` gets `--max-level` and a level and column range, is tested on a PNG, then the set is tiled in pieces and synced (architecture.md section 15). Blocked 2026-11-17: its 256-color palette shifts colors and bands faint regions (`docs/science/andromeda.md`), so the quarter set stays | blocked | R-01, S-04 | Half set loads from R2 in a preview build and its stops are validated |

## Later

| ID | Item | Status |
|---|---|---|
| J-01 | Moon Journey: the Apollo 11 landing site from LRO's Narrow Angle Camera, from Mare Tranquillitatis down to the lander and the astronauts' tracks; a Compare of the same site under different sunlight if the science review finds a matching pair. Built with the 22 Jan 2011 orthophoto as the pair, sun from opposite sides (`docs/science/moon-apollo-11.md`) | done |
| J-02 | Earth Journey: deforestation and fire in central Rondônia, Brazil. Built as a Timeline of four maps on one grid from NASA GIBS (Landsat Global WELD annual composites for 1986 and 2000, HLS Sentinel-2 days on 28 Jul and 6 Sep 2024), a 1986 and 2024 Compare, and a smoke stop linked to the same box in Prime Radiant (`docs/science/rondonia.md`); its tiles reach R2 when the sync workflow is run | done |
| J-03 | Moon south pole Journey: a permanently shadowed crater seen by LROC NAC (dark) and by ShadowCam (inside the shadow), as a Compare; sources and terms not yet checked | planned |
| J-04 | Deep field Journey: Webb's First Deep Field (galaxy cluster SMACS 0723, NIRCam), six stops (`docs/science/smacs-0723.md`), moved ahead of J-03 for the New Year, with a band on Home for five years since Webb's launch, on builds from 2026-12-27 to 2027-01-10 (`docs/design.md` section 17); its tiles reach R2 when the sync workflow is run | done |
| J-09 | Compare the deep field with Hubble's RELICS color image, in the Pillars pattern; needs registration and its own science review (`docs/science/smacs-0723.md`) | planned |
| J-05 | Jupiter Journey: the Great Red Spot shrinking across years in Hubble's OPAL (Outer Planets Atmospheres Legacy) maps, as a Compare across dates. Built as ten maps from 2015 to 2025 rolled to put the spot at the center, in a new Timeline mode, with a 2015 and 2025 Compare (`docs/science/jupiter-grs.md`); its tiles reach R2 when the sync workflow is run | done |
| J-07 | Carina Nebula complex Journey from Roman's Wide Field Instrument (1.3 Gpx print TIFF, cut by the native libvips path), seven stops (`docs/science/carina.md`); its tiles reach R2 when the sync workflow is run | done |
| J-08 | Journeys for the other five first Roman images (Orion Nebula, Milky Way Core, Large Magellanic Cloud Core, Fornax A, Abell 3128; `docs/science/<slug>.md`), live on `/roman/` | done |
| J-06 | Mars dust storm Journey: the 2018 global dust storm, before and during, as a Compare; needs a pair with comparable geometry; sources and terms not yet checked | planned |
| F-01 | Kiosk mode: attract loop, idle reset, no links out | done |
| F-02 | Detail of the week, rotated at build time (rebuilt weekly by W-01) | done |
| F-03 | Labeled features on images, each label validated | done |
| F-04 | Search by feature name, then by coordinates (image pixels; sky coordinates planned) | done |
| F-05 | Mars Journey from HiRISE orthorectified pairs only | done |
| F-07 | Installable app: web app manifest, favicon and icon set from the header mark (`scripts/generate-icons.ts`) | done |
| F-08 | Offline support with a service worker that never serves stale tiles or pages | deferred |
| W-01 | Weekly scheduled rebuild so the detail of the week changes (needs the `VERCEL_DEPLOY_HOOK` secret) | done |
| F-09 | Sky coordinates (RA and Dec) in search | deferred |
| F-10 | A Journey stop can link to a companion app (`related` on a stop), shown as a card under its sources; first used for Prime Radiant | done |
| F-12 | Hubble frame on Roman images: one ACS/WFC field drawn to scale, movable in Explore, held on the stop in Story, with the view's sky area in frames; `H` toggles it | done |
| F-11 | Fire detections (NASA FIRMS) drawn over the Rondônia maps, with their dates, as a layer users can switch on; needs a science check of detection footprints against a 30 m grid | planned |
| T-01 | Fix the two intermittent e2e failures (tile-outage retry toast, story cut) | done |
| T-02 | Keep desktop Light views clear of the Light bar (design.md §15.5 D11) | done |
| T-03 | Smooth deep zoom: the canvas drawer on every viewer and a 500-tile cache (architecture.md §8) | done |
