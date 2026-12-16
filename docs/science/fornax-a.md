# Fornax A (Roman WFI): Journey stops

Status: **in review**, 2026-12-16. Staged in `data/staging/journeys/fornax-a.json`; not yet validated by the Second Foundation. See Validation at the end.

Statuses: verified (read at the primary source, quoted or recomputed), supported
(consistent with sources, not checked end to end), assumption (team choice), unverified.

## Image facts used by the copy

| Claim | Value | Status | Source |
|---|---|---|---|
| Release | STScI-01M90ZZTSTZEH4SZN6SVCJZVN4; XMP `avm:ID` reads "2020-207a" (typo, likely 2026-207a); released 2026-12-07 | verified (XMP read 2026-12-16) | [asset page](https://science.nasa.gov/asset/roman/fornax-a/); TIFF XMP |
| Observation | WFI, 10 November 2026, proposal 1060 (J. Schlieder); one 9-hour visit (release: "single field-of-view 'snapshot'"); the data cover about 1.7x one WFI field, so the exposures were offset: productType stays mosaic with the note "one 9 h visit, offset WFI exposures; outline follows the detector layout" | verified | asset page; [release](https://science.nasa.gov/missions/roman-space-telescope/in-single-new-image-nasas-roman-captures-galaxy-in-flux/) |
| Size, scale | 30237 x 19976 px at 0.110"/px = 55.4' x 36.6' (page: 55 x 37 arcmin). Black blocks = no data | verified (XMP + computed; preview) | XMP |
| Orientation | TAN, rotation 57.01 deg, normal parity; NGC 1316 and NGC 1317 land on the two galaxies in the preview | verified | XMP; preview |
| Image center | 50.68171 -37.24722 (03:22:43.6 -37:14:50), computed | verified (computed) | XMP |
| Colors | "Blue= F062, Green= F158, Red= F213, Luminosity= F146" | verified | asset page; XMP |
| Bands | F062 0.48-0.76 (visible), F158 1.380-1.774, F213 1.95-2.30, F146 0.927-2.000 um | verified | WFI technical page |
| Merger | "concentric shells", "faint streams of stars", Roman "captured Fornax A at a stage about 3 billion years into this process" | verified (quotes; age is NASA's, not checked in a paper) | release |

## Traps resolved

- **Distance 60 vs 65 Mly.** Page table 60; page description and release 65; AVM has 60,000,000 in
  `Distance.Notes` (no `Distance` field). The page's "960,000 light-years across" for 55' implies 60 Mly
  (computed). SIMBAD mesDistance for NGC 1316: 17.46 Mpc (2013AJ....146...86T) = 57 Mly; 19.0 Mpc
  (2007ApJS..173..185G) = 62 Mly; 21.5 Mpc SBF (2010ApJS..190..233M) = 70 Mly. Both values sit inside the
  measured spread. **Use "about 60 to 65 million light-years"** (page table + file metadata 60, release 65). assumption, with
  verified catalog spread.
- **NGC 1317 is upper left of Fornax A, not "just right of center"** (asset page). The release caption
  says "just left of center", which is right. verified (WCS + preview: NGC 1317 at (0.37, 0.38), NGC 1316
  at (0.47, 0.46)).
- Supernovae (four type Ia since 1980, release) are not visible in this image; keep them out of stop
  text or say so.

## Proposed stops

SIMBAD via CfA mirror, 2026-12-16. NCC against the 2000 px preview, all at scale 1.0 (close-ups are
full-resolution cut-outs); small ones confirmed by eye on the 50% rendition. Check pixels: top-left of
the 30237 x 19976 TIFF.

| # | Stop | RA, Dec (deg) | Source of position | Frame | Check pixel |
|---|---|---|---|---|---|
| 1 | Whole image | 50.68171 -37.24722 | computed center | 55' x 37' | 15118, 9988 |
| 2 | Fornax A, shells and streams | 50.67412 -37.20820 | SIMBAD `NGC 1316` (= `NAME Fornax A`) | 25' | 14155, 9127 |
| 3 | The dusty core | 50.67412 -37.20820 | SIMBAD `NGC 1316`; NCC of "Fornax A Close-Up" 1.00 | 3.6' | 14155, 9127 |
| 4 | NGC 1317, an undisturbed spiral | 50.68451 -37.10366 | SIMBAD `NGC 1317`; NCC 0.97 | 3' | 11137, 7492 |
| 5 | A dwarf galaxy torn apart | 50.44031 -37.48615 (loop); blue remains 50.50539 -37.59587 | **by eye** on a stretched 50% rendition: faint loop at right, blue patch on its lower right as the release describes | 15' | 25097, 8989 (patch 27183, 12365) |
| 6 | A lens in the field | 51.12800 -37.14735 | NCC of "Gravitationally Lensed Galaxy" close-up (0.93), confirmed by eye on 50% rendition | 1.5' | 6063, 17991 |
| 7 | Back out | as stop 1 | | 55' x 37' | as stop 1 |

Alternates (located, confirmed by eye): interacting pair 51.12790 -37.01113 (NCC 0.88, pixel 2313,
15580, frame 1.2'); dwarf galaxy close-up = SIMBAD `LEDA 74372` (LSB) 50.8899 -36.9829, NCC 0.86, pixel
4904, 9849, frame 3'. NASA does not give the dwarf's distance: no "background" or "member" claim.

### Claims per stop

**Stop 2.** "The haze of stars and concentric shells surrounding Fornax A signals a complicated merger
history" (page); "Faint streams of stars have been stripped off their original galaxies and tossed to
the fringes" (release). verified.

**Stop 3.** Caption: "Fornax A's bright core is home to dense dust silhouetted against starlight ... faint
knots and filaments, offering clues to a major merger in the galaxy's past." verified. Dust shows dark
because it blocks light behind it; it is less opaque at longer wavelengths. supported.

**Stop 4.** Caption: "neighboring galaxy NGC 1317 retains its well-defined spiral arms and a bright ring
of young stars surrounding its core"; release: "a bright region across the core that astronomers call a
bar". verified.

**Stop 5.** Release: "On the right side of the image, Roman picks up faint evidence of a dwarf galaxy ...
ripped apart by the gravitational forces of the merger, and it forms a wide loop out from Fornax A ... The
remains of its core can be detected as a faint blue region trailing along the loop's lower right."
verified (quote). Location: by eye only, low surface brightness; needs a second look by the
mathematician. supported.

**Stop 6.** Caption: "The foreground galaxy in this field glows orange, and the blue arcs at the left of
that are warped views of a distant background galaxy." verified. NASA gives no distance for either galaxy, so the copy does not place the lens relative to Fornax A: "the gravity of an orange galaxy bends the light of a galaxy far behind it" (lensing needs the source behind the lens, physics). supported.

## Final viewports

Computed 2026-12-16 from the image WCS (TAN, CD matrix, FITS 1-based reference pixel, y
from the top of the image) with z = image width / visible width, the visible width being the
Frame column above at the image's pixel scale. They reproduce the physicist's check pixels to
1 px. The first and last stops sit at the image center with z = 1.

| # | Stop id | x | y | z |
|---|---|---|---|---|
| 1 | whole | 15118 | 9988 | 1.0 |
| 2 | shells | 14155 | 9128 | 2.22 |
| 3 | core | 14155 | 9128 | 15.4 |
| 4 | ngc-1317 | 11138 | 7493 | 18.48 |
| 5 | dwarf | 25200 | 10600 | 3.0 |
| 6 | lens | 6063 | 17991 | 30 |
| 7 | back-out | 15118 | 9988 | 1.0 |

Decisions carried into the copy:
- About 60 to 65 million light-years (page table and file metadata 60; the release says 65). NGC 1317 is upper left of Fornax A. Supernovae are not visible in the image and are not mentioned.

## Validation

Verdict: **accepted with caveats**, 2026-12-16 (reviewer, mathematician, physicist).

Fixes applied:
- Source record: credit string in the order of NASA's asset page. Fadda stays (page and release; the TIFF XMP omits him).
- Stop 1: "One 9-hour Roman visit", "about 60 to 65 million light-years"; productType stays mosaic with the note above; no "single pointing" or "single snapshot".
- Stop 5 (dwarf): center (25200, 10600), z 3.0: the viewer clamps x to 25200 at that zoom, and the loop and the blue patch near (27300, 12500) stay inside on every viewer tested.
- Stop 6 (lens): z 30 (36.96 exceeded the 1:1 cap); title and body no longer say "far beyond Fornax A".
- Stop 7: "to the streams around it"; "the colors stand for filters, mostly infrared".

Caveats:
- The colors are assigned, not what the eye would see.
- The whole-image Hubble-frame count includes the black no-data edges (about 15 to 20% of pixels in the LMC, Fornax and Abell images).
- The dwarf's core patch is low surface brightness and located by eye.
- Stop 6 is matched to NASA's close-up by cross-correlation and by eye.
