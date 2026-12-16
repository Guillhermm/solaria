# Large Magellanic Cloud bar (Roman WFI): Journey stops

Status: **accepted**, 2026-12-16 (second gate). See Validation at the end.

Statuses: verified (read at the primary source, quoted or recomputed), supported
(consistent with sources, not checked end to end), assumption (team choice), unverified.

## Image facts used by the copy

| Claim | Value | Status | Source |
|---|---|---|---|
| Release | STScI-01M912A0QA0JKBN3A99GAVHWZQ, AVM ID 2026-210a, released 2026-12-07 | verified | [asset page](https://science.nasa.gov/asset/roman/large-magellanic-cloud/); TIFF XMP read 2026-12-16 |
| Observation | WFI, 9-10 November 2026, proposal 1006 (A. Bellini); "targeted it for calibration purposes"; "about 28 hours"; "10 to 15 million stars" | verified | asset page |
| Size, scale | 52205 x 31171 px at 0.110"/px = 95.7' x 57.1' (page: 96 x 57 arcmin) | verified (XMP + computed) | XMP |
| Orientation | TAN, rotation -82.35 deg, normal parity; all NASA left/right/quadrant descriptions match the computed positions below | verified | XMP; captions |
| Image center | 80.33781 -69.50664 (05:21:21.1 -69:30:24), computed | verified (computed) | XMP |
| Colors | "Blue= F062, Cyan= F087+F106, Green= F146+F158, Orange= F184, Red= F213" | verified | asset page Color Info; XMP (7 bandpasses) |
| Bands | F062 0.48-0.76 (visible), F087 0.76-0.977, F106 0.927-1.192, F146 0.927-2.000, F158 1.380-1.774, F184 1.683-2.000, F213 1.95-2.30 um | verified | WFI technical page |
| Distance | 163,000 ly (page and AVM `Distance`) | verified (agree) | asset page; XMP |
| Variable stars | shown by NASA as a video from repeated images; a still image cannot show them vary | verified (release) | [release](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-captures-oddball-stars-blinking-in-large-magellanic-cloud/) |

## Traps resolved

- **Filter count, 7 vs "all eight".** Page filter list, page Color Info and the TIFF's AVM
  `Spectral.Bandpass` all list seven: F062 F087 F106 F146 F158 F184 F213 (no F129). Only the page's
  prose (and the hub) say "with all eight filters". **Copy: "seven filters" for this picture.** Whether
  F129 exposures exist but were left out is unverified; do not say eight. verified (three sources read).
- **Page RA/Dec 05:26:41.19 -69:11:09.15 is outside the image** (computed pixel 34214, -1192, above the
  top edge). Do not use it as a center. verified (computed).

## Proposed stops

SIMBAD via CfA mirror, 2026-12-16. NCC against the 2000 px preview (physicist). Check pixels: top-left
of the 52205 x 31171 TIFF.

| # | Stop | RA, Dec (deg) | Source of position | Frame | Check pixel |
|---|---|---|---|---|---|
| 1 | Whole image | 80.33781 -69.50664 | computed center | 96' x 57' | 26102, 15586 |
| 2 | A faint nebula, N127A | 80.39633 -69.67244 | SIMBAD `LHA 120-N 127A`; WCS checked on 102 Gaia DR3 stars (median 0.41 px); NASA's close-up matches at 45 deg rotation (NCC 0.89-0.95; the earlier 0.55 searched no rotation); whole nebula in view on all four viewers (mathematician, second gate) | 3' | 20636, 15668 |
| 3 | The question mark, N120C | 79.84167 -69.65500 | SIMBAD `LHA 120-N 120C` (on the shape's top arc); WCS checked on 119 Gaia DR3 stars (median 0.46 px); NASA's close-up matches at 90 deg rotation (NCC 0.83-0.89); the view is centered on the whole shape (x 21088-23432, y 21184-24792), which fits on all four viewers (mathematician, second gate) | 13' | 22260, 22990 |
| 4 | Star cluster NGC 1916 | 79.65779 -69.40636 | SIMBAD `NGC 1916`; NCC of close-up 0.4' away (0.90) | 5' | 30381, 22897 |
| 5 | The S-shaped nebula, N119 | 79.66333 -69.22278 | SIMBAD `LHA 120-N 119`; NCC of close-up center 0.65' away (0.88; crop 20' wide) | 15' | 36333, 22078 |
| 6 | Galaxies far behind | 80.05773 -69.83896 | NCC of "Background Galaxies" close-up (0.85); between SIMBAD `ESO 56-104` (80.11108 -69.85718) and `LEDA 3696977` (79.99270 -69.82705) | 6' | 15753, 20203 |
| 7 | Back out | as stop 1 | | 96' x 57' | as stop 1 |

### Claims per stop

**Stop 2.** Caption: "This emission nebula, LHA 120-N 127A, is hardly noticeable at first glance ... just
left of center in the full image." verified; computed (0.40, 0.50). verified. SIMBAD type Cl* (not HII):
call it what NASA calls it. The position is SIMBAD's (the close-up correlation failed, 0.55); it was not re-measured at the second gate.

**Stop 3.** Caption: "emission nebula LHA 120-N 120C, found in the lower-left quadrant ... This cropped
image is rotated 90 degrees; in the full image it looks like a question mark." verified; computed (0.42,
0.70) is lower left. verified. The question-mark shape at the stop was not re-measured at the second gate (position is SIMBAD's, to 0.1').

**Stop 4.** Caption: "This star cluster, catalogued as NGC 1916, lies just to the left of the S-shaped
nebula". verified; NGC 1916 x=30381 left of N119 x=36333. verified. Age or type: not sourced. unverified.

**Stop 5.** Caption: "This S-shaped feature is the emission nebula LHA 120-N 119, found in the lower-right
... a star-forming region that contains multiple bubble-like nebulae." verified; (0.70, 0.71) lower right.

**Stop 6.** Caption: "Two background galaxies, catalogued as ESO 56-104 (left) and LEDA 3696977 (right) ...
bottom-left quadrant". verified; ESO 56-104 is left of LEDA 3696977 in the image. verified. SIMBAD
redshifts 0.0191 and 0.0190 (2012ApJS..199...26H): far beyond the LMC. verified (catalog). Do not turn
the redshift into light-years without the mathematician (needs H0). assumption.

## Final viewports

Computed 2026-12-16 from the image WCS (TAN, CD matrix, FITS 1-based reference pixel, y
from the top of the image) with z = image width / visible width, the visible width being the
Frame column above at the image's pixel scale. They reproduce the physicist's check pixels to
1 px. The first and last stops sit at the image center with z = 1.

| # | Stop id | x | y | z |
|---|---|---|---|---|
| 1 | whole | 26102 | 15586 | 1.0 |
| 2 | n127a | 20636 | 15669 | 31.9 |
| 3 | n120c | 22260 | 22990 | 7.2 |
| 4 | ngc-1916 | 30381 | 22898 | 19.14 |
| 5 | n119 | 36333 | 22079 | 6.38 |
| 6 | background-galaxies | 15754 | 20204 | 15.95 |
| 7 | back-out | 26102 | 15586 | 1.0 |

Decisions carried into the copy:
- Seven filters, not eight: F129 is not in this picture (page filter list, Color Info and AVM agree).

## Validation

Verdict: **accepted**, 2026-12-16, second gate (reviewer, mathematician, physicist). First gate:
accepted with caveats, same date; each caveat is now closed or a disclosure shown to users.

Fixes applied:
- Source record: credit string in the order of NASA's asset page. Akeson and Bellini stay: they are on the asset page, not in the release.
- Stop 1: "The glowing hydrogen your eye would see as red falls in F062 and shows blue to violet here."; "a neighboring dwarf galaxy" (bound or first passage is open).
- Stop 7: "the colors stand for filters, mostly infrared".
- Hubble-frame count: data-only, 401.75 frames, shown as 402 (black edges left out).

Caveats, second gate:

| Caveat | Status | Evidence |
|---|---|---|
| Colors are assigned, not what the eye would see | INHERENT DISCLOSURE | Said on screen in stops 1 and 7 |
| NASA's page prose says "all eight filters"; its Filters row, Color Info and the XMP list seven | INHERENT DISCLOSURE | A conflict inside NASA's page. The copy says seven (it follows the XMP, Color Info and Filters row); whether F129 exposures exist is unverified and not claimed |
| Whole-image count included the black edges (15 to 20% of pixels) | CLOSED | Data-only count reproduced from a coverage mask, 0 differing cells |

Stops 2 and 3, placed by catalog position at the first gate, were re-measured at the second gate:
both close-ups match with rotation, and stop 3 was reframed to (22260, 22990, z 7.2) so the whole
question mark, dot included, fits on every viewer (it was cut by 1156 px at 1440x800). CLOSED.
