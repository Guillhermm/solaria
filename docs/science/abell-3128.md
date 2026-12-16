# Abell 3128 (Roman WFI): Journey stops

Status: **accepted**, 2026-12-16 (second gate). See Validation at the end.

Statuses: verified (read at the primary source, quoted or recomputed), supported
(consistent with sources, not checked end to end), assumption (team choice), unverified.

## Image facts used by the copy

| Claim | Value | Status | Source |
|---|---|---|---|
| Release | STScI-01M8YEM6DKGDVYNZAXYC0F3DBX, AVM ID 2026-212a, released 2026-12-07 | verified | [asset page](https://science.nasa.gov/asset/roman/abell-3128/); TIFF XMP read 2026-12-16 |
| Observation | WFI, 26-27 October 2026, proposal 1061 (J. Schlieder); one visit (asset page "single snapshot"); the data cover about 1.7x one WFI field (0.489 deg2 = 1.74 fields; one field is 0.281 deg2), so the exposures were offset: productType stays mosaic with the note "one visit (26-27 October), offset WFI exposures; outline follows the detector layout" (the records give no hours); "The unique outline of this image is the actual shape of Roman's field of view" | verified | asset page; [release](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-cosmic-confetti-sprinkled-in-distant-galaxy-cluster/) |
| Scale | AVM scale 3.0211e-5 x 3.0206e-5 deg/px = 0.1088"/px; WCS "transferred from Reference: A3128_F213_noghost.fits" | verified | XMP |
| Orientation | TAN, rotation 75.48 deg, normal parity; NCC close-up positions land on catalogued galaxies | verified | XMP |
| Image center | 52.64966 -52.59157 (03:30:35.9 -52:35:30), computed; page RA/Dec 03:30:00 -52:35:46 is 5.5' away | verified (computed) | XMP |
| Colors | "Blue= F062, Green= F106, Red= F158+F213, Luminosity= F146" | verified | asset page; XMP |
| Bands | F062 0.48-0.76 (visible), F106 0.927-1.192, F158 1.380-1.774, F213 1.95-2.30, F146 0.927-2.000 um | verified | WFI technical page |
| Spectra | G150 grism listed under Filters, but the color image uses only the five imaging filters (XMP). Spectra appear only in NASA's separate grism graphics; "the rainbow coloring has been added to the grism data ... not part of the scientific data" | verified | asset page; XMP; release |
| Distance | ~800 Mly (page, AVM `Distance`); SIMBAD redshift 0.0594 (2022A&A...658A..59X), consistent | verified (sources agree); consistency supported | SIMBAD |
| WFI field | "0.8 deg x 0.4 deg (0.281 deg2, excluding gaps)" | verified | [WFI technical page](https://roman.gsfc.nasa.gov/science/WFI_technical.html) |

## Traps resolved

- **Hubble-frame count 155 vs "about 90" frames.** One WFI field (0.281 deg2) holds 0.281 / 0.0031486
  = 89.2 ACS frames of 202" x 202". The image's data area is 155.3 x 0.0031486 = 0.489 deg2 = 1.74
  fields, because offset exposures fill the detector gaps and widen the footprint. The two numbers
  measure different things; no conflict. verified (mathematician, physicist).
- **Field 64 x 46' (page) vs 56 x 38'.** 31000 x 21000 px x 0.1088"/px = 56.2' x 38.1', the full
  rectangle including black no-data edges (computed from XMP). The page's "1.1x0.8 degrees or 64x46
  arcminutes" matches neither the pixels nor the WFI field, and its "15 million light-years across" was
  computed from 64'. **Use 56' x 38' (full rectangle) and no light-year width.** verified (computed).
  Fornax, same instrument and pixel scale, matches its page (55 x 37'), so the Abell page is the outlier.
- **Two release sentences not to reuse.** (a) "brighter objects sitting closer to us and fainter objects
  farther away": brightness also depends on how luminous an object is (a faint dwarf in the cluster is as
  near as its brightest galaxy). implausible as a rule. (b) red and orange dots "are some of the earliest
  galaxies in the universe's history": at this depth most small red dots are distant galaxies whose light
  is stretched to longer wavelengths, or dusty or old ones; very early galaxies would be rare. Say
  "distant galaxies". plausible only with that caveat. Reasoning from redshift and dust physics;
  assumption-level, no paper fetched.
- The 25% rendition offered as "25.jpg" (7159 x 3322) is the **cropped** frame; its origin sits at
  full-frame pixel (573.5, 4154) (NCC 0.93). Anyone converting crop positions must add that offset.
  verified (NCC; one wrong match caught this way).

## Proposed stops

SIMBAD via CfA mirror, 2026-12-16. NCC against the 2000 px full preview and the cropped 25% rendition
(physicist), cross-checked by eye. Check pixels: top-left of the 31000 x 21000 TIFF.

| # | Stop | RA, Dec (deg) | Source of position | Frame | Check pixel |
|---|---|---|---|---|---|
| 1 | Whole image | 52.64966 -52.59157 | computed center | 56' x 38' | 15500, 10500 |
| 2 | The cluster | 52.46080 -52.57990 | SIMBAD `ACO 3128` (size 14'); stored center 0 px from it (mathematician) | 14' | 16084, 6727 |
| 3 | Two cluster members | 52.79911 -52.59782 | NCC of "Abell 3128 Cluster Members" (0.79 preview, 0.77 on 25% crop, same spot; by eye confirmed) | 3.6' | 14950, 13462 |
| 4 | A ringed bar and a spiral | 52.88814 -52.73094 | NCC of "Ringed Bar and Spiral" (0.86 preview, 0.82 on 25% crop, same spot; by eye confirmed); SIMBAD `2MASX J03313190-5243235`, `2MASX J03313411-5244165` | 2.6' | 18776, 16288 |
| 5 | Dot and dash | 52.38629 -52.45200 | NCC of "Dot and Dash Galaxies" (0.95 preview); SIMBAD `2MASX J03293136-5227170` 0.3' away | 2.7' | 12369, 4200 |
| 6 | A lens behind the cluster | 52.73685 -52.47079 | SIMBAD `[DBL2017] DES J0330-5228`, 0 px from the stored center; the "Gravitational Lens" close-up correlates at NCC 0.983 (mathematician, second gate). Background cluster at z = 0.44 (Werner et al. 2007, A&A 474, 707) | 2' | 11172, 11204 |
| 7 | Back out | as stop 1 | | 56' x 38' | as stop 1 |

### Claims per stop

**Stop 2.** "a galaxy cluster with a few hundred members located about 800 million light-years away"
(page); "The largest, brightest galaxies are part of the main cluster, but many of the smaller objects
are more distant galaxies and clusters" (release). verified.

**Stop 3.** Caption: "The two hazy orbs at the center of this image are members of the Abell 3128
cluster. The faint spirals and uneven arcs in their outer regions hint at earlier periods of gravitational
interactions ... To the left, we also see a galaxy merger". verified.

**Stop 4.** Caption: "nearly face-on view of a pair of spiral galaxies. The one to the upper left has a
strong, bright stellar bar ... The lower right one has ... open, clumpy spiral arms that appear to be
actively forming stars." verified. Membership not stated by NASA: no claim. "Upper left" is in the
close-up's own frame; check it holds in the app's view. supported.

**Stop 5.** Caption: the "dot" is "a uniform circular stellar ring outside a brighter elliptical ring";
the "dash" is "a perfectly edge-on spiral", its dust lane "somewhat more transparent when seen at Roman's
infrared wavelengths". verified; physics consistent (dust extinction falls with wavelength). supported.

**Stop 6.** Caption: "The amber-tinted elliptical galaxy at the center of this image lies far behind the
Abell 3128 galaxy cluster, but the bluer arc running along its upper right side is the light from an even
more distant galaxy that has been warped by the foreground galaxy's gravity." verified. Copy (second gate): "...bent by the
gravity of the elliptical and the distant cluster around it." Why not "bent by the elliptical's
gravity" (NASA's simplification): at full resolution the arc lies about 58 px, about 6.3", from the
core. A lone elliptical with sigma about 300 km/s (an assumption) bends light by at most about 2.6"
(about 1.4" for a typical source); a 6" arc needs sigma of 460 km/s or more even for the best source
geometry, which is cluster scale (computed, physicist). The elliptical is the brightest galaxy of
the background cluster (SIMBAD; 0.24" from the light peak, physicist) at z = 0.44 (Werner et al.
2007, arXiv 0708.3253; title "Complex X-ray morphology of Abell 3128: a distant cluster behind a
disturbed cluster"). The cluster is not named on screen. supported (catalog + paper).
Furtak et al. (arXiv 2612.25143, a preprint submitted to ApJL) is off screen. Its numbers disagree
inside the paper: the abstract says "11 multiple images of three distinct background galaxies",
Section 3 uses "the 14 multiple images of 4 sources" and Table 1 lists 14 rows; the 14 image
positions in Furtak's Table 1 (the abstract says 11). Its abstract RMS 0.19" also differs from the
conclusion's 0.37". None of these figures is used.

## Not located

Jellyfish, Lollipop, Spiral Galaxy Pair, Wispy Merger, AGN spectrum field: NCC below 0.7 and
inconsistent between renditions (some close-ups are enlarged). Locate on the 50% rendition before use.

## Final viewports

Computed 2026-12-16 from the image WCS (TAN, CD matrix, FITS 1-based reference pixel, y
from the top of the image) with z = image width / visible width, the visible width being the
Frame column above at the image's pixel scale. They reproduce the physicist's check pixels to
1 px. The first and last stops sit at the image center with z = 1.

| # | Stop id | x | y | z |
|---|---|---|---|---|
| 1 | whole | 15500 | 10500 | 1.0 |
| 2 | cluster | 16084 | 6727 | 4.01 |
| 3 | members | 14950 | 13462 | 15.61 |
| 4 | ringed-bar | 18776 | 16288 | 21.61 |
| 5 | dot-dash | 12369 | 4200 | 20.81 |
| 6 | lens | 11172 | 11204 | 28.09 |
| 7 | back-out | 15500 | 10500 | 1.0 |

Decisions carried into the copy:
- Field 56' x 38' (computed, black edges included), not the page's 64' x 46'. The lens stop does not name the background cluster; it says "the distant cluster around it" and cites NASA's release and Werner et al. 2007. The Furtak et al. preprint is not an on-screen source.

## Validation

Verdict: **accepted**, 2026-12-16, second gate (reviewer, mathematician, physicist). First gate:
accepted with caveats, same date; each caveat is now closed or a disclosure shown to users.

Fixes applied:
- Source record: credit string in the order of NASA's asset page.
- Stop 1: "This Roman image, taken on 26-27 October 2026"; "Its jagged outline follows the shape of Roman's field of view"; productType stays mosaic with the note above; no "single snapshot".
- Stop 5: "a spiral seen edge-on" (not "exactly").
- Stop 6: recentered from (11191, 11201) to (11172, 11204); body "bent by the gravity of the elliptical and the distant cluster around it"; sources now NASA's release and Werner et al. 2007 (full title); the Furtak et al. preprint is off screen.
- Stop 7: red dots are distant galaxies, "others are red because they are dusty"; "this image", not "snapshot".
- Hubble-frame count: data-only, 155.3 frames, shown as 155 (three figures: the 1.2% gap to Fornax's 153 is not shown as 7%).

Caveats, second gate:

| Caveat | Status | Evidence |
|---|---|---|
| Colors are assigned, not what the eye would see | INHERENT DISCLOSURE | Said on screen |
| The lens rests on two papers, one a preprint; NASA does not name the cluster | CLOSED | On screen: NASA's release, SIMBAD catalog position and Werner et al. 2007 (A&A, peer reviewed); the preprint is off screen; the cluster is not named |
| Lens physics: "bent by the elliptical's gravity" | CLOSED | The copy names the distant cluster too: a 6" arc is cluster-scale (computed, physicist) |
| Furtak: 14 image positions in Table 1, abstract says 11 | CLOSED | Documented above; not on screen |
| Stops 2 and 6 located by eye (close-ups are enlarged) | CLOSED | SIMBAD ACO 3128, 0 px; SIMBAD [DBL2017] DES J0330-5228, 0 px, NCC 0.983 (mathematician) |
| Whole-image count included the black edges (15 to 20% of pixels); "about 90 frames" in earlier notes | CLOSED | Data-only 155.3 frames = 0.489 deg2 = 1.74 WFI fields; 90 is one field (0.281 deg2); no conflict |

Not used on screen, so not checked: the redshift-0.44 cluster's name varies across catalogs (ACT-CL J0330-5227, SPT-CL
J0330-5228, DES J0330-5228) and is deliberately not used on screen. The Jellyfish, Lollipop and
other close-ups are not located.
