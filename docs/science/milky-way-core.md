# Milky Way Core (Galactic Center) (Roman WFI): Journey stops

Status: **accepted**, 2026-12-16 (second gate). See Validation at the end.

Statuses: verified (read at the primary source, quoted or recomputed), supported
(consistent with sources, not checked end to end), assumption (team choice), unverified.

## Image facts used by the copy

| Claim | Value | Status | Source |
|---|---|---|---|
| Release | STScI-01M91239P2E7R443PXVB8R7Y3H, AVM ID 2026-209a, released 2026-12-07 | verified | [asset page](https://science.nasa.gov/asset/roman/galactic-center/); TIFF XMP read 2026-12-16 |
| Observation | WFI, "7-8, 12, 19-20 October 2026", proposal 1054 (T. Barclay); "stitches together 28 Roman fields of view"; "300 million stars" | verified | asset page |
| Grid | AVM describes the full 97501 x 107819 grid at 0.110"/px (178.8' x 197.7' = 2.98 x 3.29 deg). The delivered TIFF is the 50% version, 48751 x 53910 (0.22"/px). Page says "3.42 x 3.35 degrees": does not match the pixels | verified (XMP + computed; reviewer, 2026-12-16: NASA publishes nothing larger than this 50% file) | XMP; asset page |
| Orientation | TAN, rotation -119.56 deg, normal parity; Galactic plane runs left-right at y ~0.62 (Sgr C, Sgr A*, Sgr B2 in a row) | verified (computed from SIMBAD positions) | XMP |
| Image center | 266.99909 -28.94775 (17:47:59.8 -28:56:52), computed. Page RA/Dec 17:45:40.04 -29:00:28.1 is Sgr A*, not the center (~31' away) | verified (computed) | XMP, SIMBAD |
| Colors | "Blue= F062+F106, Green= F158, Red= F184+F213" | verified | asset page Color Info; XMP |
| Bands | F062 0.48-0.76 (visible), F106 0.927-1.192, F158 1.380-1.774, F184 1.683-2.000, F213 1.95-2.30 um | verified | WFI technical page |
| Dust reddening | release: "stars reddened by intervening dust"; dust dims shorter wavelengths more | verified (quote); supported (physics) | [release](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-milky-way-heart-home-of-monster-black-hole/) |
| Focus | "this is Roman's early morning, bleary-eyed view, collected before its focus was precisely tuned" (McEnery) | verified | release |
| Distance | 26,000 ly (page and AVM `Distance`) | verified (both agree) | asset page; XMP |
| Close-ups | cut at the full-grid scale (NCC best at scale 1.0 vs the 97501 px grid) | supported (NCC) | physicist |

## Traps

- **Black hole "glows a fiery orange"** (release). The black hole is not seen; the close-up caption
  says "Lurking unseen in the very center is a monster black hole". What glows orange is the crowd of
  stars and gas around it seen through dust. Copy must say "unseen". implausible as written in the
  release; caption wording is fine.
- Page field "3.42 x 3.35 degrees" vs 2.98 x 3.29 deg from pixels: do not quote the page value.
- Pixels below are on the full 97501 x 107819 grid; divide by 2 for the delivered 50% TIFF.

## Proposed stops

SIMBAD via CfA mirror, 2026-12-16. NCC against the 1809 px preview (physicist).

| # | Stop | RA, Dec (deg) | Source of position | Frame | Check pixel (full grid) |
|---|---|---|---|---|---|
| 1 | Whole image | 266.99909 -28.94775 | computed center | 179' x 198' | 48750, 53910 |
| 2 | The heart of the galaxy | 266.41682 -29.00782 | SIMBAD `NAME Sgr A*`; NCC of "Close-Up on Heart of Milky Way" lands 0.05' away (0.97) | 15' | 38541, 67262 |
| 3 | Stars buried in a dust strand | 266.60018 -29.37240 | NCC of "Star-Forming Region" (middle) close-up (0.89) | 5' | 30964, 56647 |
| 4 | A planetary nebula, Hb 5 | 266.98417 -29.99433 | SIMBAD `PN Hb 5`; NCC of "Planetary Nebula" (upper-left corner) close-up lands 0.5" away (0.79) | 3' | 19006, 36864 |
| 5 | A pair of eyes: new stars | 267.57233 -28.89484 | NCC of "Star-Forming Region" (upper-right, "pair of eyes") close-up (0.93) | 6' | 58560, 40612 |
| 6 | Back out | as stop 1 | | 179' x 198' | as stop 1 |

### Claims per stop

**Stop 2.** Caption: "Zoom into the tiny, bright orange speck ... a celestial scene roiling with a sea
of stars. Lurking unseen in the very center is a monster black hole." verified. NCC match 0.97. verified.

**Stop 3.** Caption: "This star-forming region is buried in a tangled strand of dust near the middle".
verified. Position (0.32, 0.53) is near the middle. verified. SIMBAD there: molecular cloud `[DCU2021]
SDG G359.737-0.3933` and many dust cores. supported (no NASA name).

**Stop 4.** Caption: "This planetary nebula is found in the upper-left corner". verified; (0.19, 0.34)
is upper left. SIMBAD `PN Hb 5` 0.5" from the NCC center. verified (by NCC + catalog). Distance of Hb 5:
not sourced; do not say it is near the galactic center. unverified. "Gas thrown off by a dying
star" is the textbook definition of a planetary nebula; reviewer to attach a NASA explainer. supported.

**Stop 5.** Caption: "Swirls of sparkling stars glow like a mystical pair of eyes in the upper-right ...
New stars are bursting to life in this star-forming region." verified; (0.60, 0.38) is upper right.
SIMBAD there: infrared cluster `[DB2000] 12`, bubble `[CWP2007] CN 16`. supported.

## Not proposed

- Herbig-Haro object (lower right) and second planetary nebula (upper-left edge): NCC 0.64 and 0.57,
  unreliable. Need a higher-resolution search.
- Arches (266.46042 -28.82444) and Quintuplet (266.55778 -28.83003) clusters, Sgr B2 (266.83500
  -28.38528): in field (SIMBAD, computed) and physically good infrared stops, but NASA says nothing
  about them; copy would need a literature source from the reviewer.

## Final viewports

Computed 2026-12-16 from the image WCS (TAN, CD matrix, FITS 1-based reference pixel, y
from the top of the image) with z = image width / visible width on a viewer at least as wide as the
image (the visible width being the Frame column above at the image's pixel scale). This image is
tall, so on a desktop Story viewer it fits by height and every stop shows 1.25x the Frame width;
nothing is lost from view. They reproduce the physicist's check pixels to
1 px. The first and last stops sit at the image center with z = 1.

| # | Stop id | x | y | z |
|---|---|---|---|---|
| 1 | whole | 24376 | 26955 | 1.0 |
| 2 | galactic-center | 19271 | 33632 | 11.92 |
| 3 | dust-strand | 15482 | 28324 | 35.75 |
| 4 | hb-5 | 9503 | 18433 | 59.58 |
| 5 | pair-of-eyes | 29280 | 20307 | 29.79 |
| 6 | back-out | 24376 | 26955 | 1.0 |

Decisions carried into the copy:
- Stop 1 says the file is NASA's half-size version in pixel-scale terms: "NASA publishes this image only at half size: 0.22″ per pixel, twice the 0.11″ of Roman's detectors, so the finest detail is softer than Roman records." (The 50% is per side: a quarter of the pixels.)
- The black hole is never shown: the copy says "unseen". Do not quote the page's 3.42 x 3.35 degrees. The delivered file is the 50% grid (48751 x 53910, 0.22"/px); viewports are on that grid (the physicist's pixels halved).

## Validation

Verdict: **accepted**, 2026-12-16, second gate (reviewer, mathematician, physicist). First gate:
accepted with caveats, same date; each caveat is now closed or a disclosure shown to users.

Fixes applied:
- Image record: pixelScale status verified (XMP 0.110"/px on the 97501 px grid; the file is 48751 px, 50%); the title says "NASA's 50% version".
- Stop 1 now states the half-size file in pixel-scale terms (0.22″ per pixel against 0.11″), replacing the earlier "half Roman's native resolution", which mixed up pixel scale and resolution.
- Doc: z wording for tall images.
- Galactic Bulge Time-Domain Survey sentence: sourced to the release ("hundreds of millions of stars").
- Hubble-frame count: data-only, 2942.18 frames, shown as 2,940. The frame side halves with the pixels (918.2 px), so the count is unaffected by the 50% file.

Caveats, second gate:

| Caveat | Status | Evidence |
|---|---|---|
| Colors are assigned, not what the eye would see | INHERENT DISCLOSURE | Said on screen in stop 1 |
| The delivered file is NASA's 50% version (0.22"/px) | INHERENT DISCLOSURE | NASA publishes nothing larger (reviewer); stated in stop 1 |
| The Hb 5 name is ours, not NASA's | position CLOSED, name INHERENT DISCLOSURE | Stored center within 0.9 px of the SIMBAD position of PN Hb 5 (WCS, mathematician); NASA's caption calls it "a planetary nebula" without a name; SIMBAD is the on-screen source |
| Stop 4 renders at 0.97 of 1:1 on 996x878; tiles not cut | CLOSED | Tiles exist; the render scale is a display property, not a claim |
| Whole-image count included the black edges | CLOSED | Data-only count reproduced from a coverage mask, 0 differing cells |

Not used on screen, so not checked: the Herbig-Haro object and the second planetary nebula (NCC 0.64 and 0.57) and the
Arches, Quintuplet and Sgr B2 are not used on screen.
