# Orion Nebula (Roman WFI): Journey stops

Status: **in review**, 2026-12-16. Staged in `data/staging/journeys/orion.json`; not yet validated by the Second Foundation. See Validation at the end.

Statuses: verified (read at the primary source, quoted or recomputed), supported
(consistent with sources, not checked end to end), assumption (team choice), unverified.

## Image facts used by the copy

| Claim | Value | Status | Source |
|---|---|---|---|
| Release | STScI-01M912197P56F57W76FA1F75HH, AVM ID 2026-208a, released 2026-12-07 | verified | [asset page](https://science.nasa.gov/asset/roman/orion-nebula/); TIFF XMP read 2026-12-16 |
| Observation | WFI, 8 October 2026, proposal 1083 (C. Hedges), "eight fields of view stitched together" | verified | asset page |
| Size, scale | 55320 x 57844 px, AVM scale 3.0556e-5 deg/px = 0.110"/px, so 101.4' x 106.0' (page: 1.7 x 1.8 deg) | verified (XMP + computed) | XMP `Spatial.Scale` |
| Orientation | TAN, rotation -29.96 deg, normal parity | verified (XMP); HOPS 99 and NGC 1977 land where NASA's close-ups put them | XMP `Spatial.CDMatrix` |
| Image center | 83.85475 -5.41654 (05:35:25.1 -05:25:00), computed | verified (computed; mathematician to reproduce) | XMP |
| Colors | "Blue= F062, Green= F106, Red= F213, Luminosity= F146"; colors from "assigning different hues (colors) to each monochromatic (grayscale) image" | verified | asset page Color Info; XMP `Spectral.ColorAssignment` |
| Bands | F062 0.48-0.76, F106 0.927-1.192, F213 1.95-2.30, F146 0.927-2.000 um. F062 is visible (AVM "Optical"), the rest infrared | verified | [WFI technical page](https://roman.gsfc.nasa.gov/science/WFI_technical.html); XMP `Spectral.Band` |
| H-alpha (656 nm) and [O III] (501 nm) fall in F062, so the ionized gas glow is blue here | in band | verified (band edges); "the blue glow is mostly ionized gas" is supported, not measured | WFI table |
| Molecular hydrogen 2.12 um and Br-gamma 2.17 um fall in F213 (red) | in band | supported (standard line wavelengths, not fetched) | WFI table; release: outflows light up "molecular hydrogen" (Hurt) |
| Focus | taken "before Roman's guiding system and focus were tuned" | verified | [release](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth/) |

## Traps resolved

- **Distance 1,400 vs 1,500 ly.** Asset page 1,400; release and AVM `Distance` 1,500. Literature:
  Menten et al. 2007 (A&A, doi 10.1051/0004-6361:20078247), VLBA parallax "414 +/- 7 pc" =
  1,350 ly (abstract fetched 2026-12-16, verified); SIMBAD mesDistance for M 42 lists 433 pc
  (2020A&A...633A..51Z) = 1,410 ly. 1,500 ly = 460 pc, above the parallax values. **Use "about
  1,400 light-years"** (page; matches parallax). Note this departs from the Carina rule
  (release + AVM): here the physics decides. assumption, backed by verified parallax.
- **Hours 11 vs 10.** Page and image caption "11 hours"; release body "In just 10 hours of
  observation time". Avoid the number; the release also says "less than half a day of Roman
  observations" (Hurt). verified (both read).
- **Page RA/Dec** 05:35:22.27 -05:24:29.63 is SIMBAD's Orion Bright Bar (05 35 22.30 -05 24 33.0),
  not the image center (0.87' away). Do not use as center. verified (computed).

## Proposed stops

Positions J2000/ICRS. SIMBAD via CfA (vizier.cfa.harvard.edu Sesame, simbad.harvard.edu TAP),
queried 2026-12-16. NCC = close-up located by normalized cross-correlation against the 1913 px
preview (physicist). Check pixels: x, y from top-left of the 55320 x 57844 TIFF; physicist's
check only, the mathematician owns the conversion.

| # | Stop | RA, Dec (deg) | Source of position | Frame | Check pixel |
|---|---|---|---|---|---|
| 1 | Whole image | 83.85475 -5.41654 | computed center | 101' x 106' | 27660, 28922 |
| 2 | The main bowl | 83.77790 -5.44681 | NCC of "Main Chasm of Orion" close-up (0.88, best scale at search limit: center +/-2') | 45' | 29337, 31029 |
| 3 | The Trapezium, the core | 83.81861 -5.38970 | SIMBAD `* tet01 Ori C` (member of `NAME Ori Trapezium`) | 4' | 29119, 28747 |
| 4 | Stars still in the dust (OMC-2/3) | 83.83579 -5.05399 | NCC of "Embedded Stars" close-up (0.99; crop is 28' wide) | 15' | 34109, 18941 |
| 5 | Protostar HOPS 99 | 83.62292 -4.92521 | SIMBAD `HOPS 99` (Y*O); NCC of "Protostar" close-up centers 20" away (0.97) | 4' | 42228, 18748 |
| 6 | A smaller bowl (NGC 1977) | 83.83336 -4.78260 | NCC of "Smaller Orion Chasm" close-up (0.98; crop 32' wide); SIMBAD `NGC 1977` 83.81500 -4.81889 lies 2.4' away inside it | 20' | 38605, 11278 |
| 7 | Back out | as stop 1 | | 101' x 106' | as stop 1 |

All six positions fall on data in the preview. verified (physicist, preview + WCS).

### Claims per stop

**Stop 2, main bowl.** Caption: "This view highlights the bowl of the Orion Nebula... It was carved
by stellar winds unleashed by stars in the core." verified; the copy says "radiation and winds" (physics, supported) (close-up page). Location matched by NCC
and by eye on the preview (same structures). supported.

**Stop 3, Trapezium.** SIMBAD `NAME Ori Trapezium` (OpC) at 83.81875 -5.38722 and theta1 Ori C
0.15' away. verified. "Stars in the core" carved the bowl: caption, verified. Masses or spectral
types: not sourced, keep out. unverified.

**Stop 4, OMC-2/3.** Caption: "highlights many deeply embedded stars with Herbig-Haro jets
emanating from the dust." verified. Name: SIMBAD cores there include `[JBV2003] SK1-OMC3`
(83.82083 -5.10083) and other submm cores. supported (name from catalog entries in the crop, not
from NASA). Jets red: H2 2.12 um in F213 = red. supported.

**Stop 5, HOPS 99.** Caption: "The protostar known as HOPS 99 is hidden in the upper-right ...,
emitting Herbig-Haro jets into its dusty surroundings. Many background galaxies are also visible as
small red disks." verified; upper-right matches (0.76, 0.32). verified.

**Stop 6, smaller bowl.** Caption: "a smaller 'bowl' ... filled with ionizing radiation from the
bright stars within it." verified. NASA does not name it; NGC 1977 is the catalog object inside the
matched crop. supported.

## Not proposed

- Background galaxy close-up ("previously uncatalogued spiral galaxy"): too small for the preview;
  NCC unreliable. Locate on a higher-resolution rendition first.
- Orion Bar: in field (SIMBAD 83.84292 -5.40917) but NASA's Roman pages say nothing about it.

## Final viewports

Computed 2026-12-16 from the image WCS (TAN, CD matrix, FITS 1-based reference pixel, y
from the top of the image) with z = image width / visible width on a viewer at least as wide as the
image (the visible width being the Frame column above at the image's pixel scale). This image is
tall, so on a desktop Story viewer it fits by height and every stop shows 1.19x the Frame width;
nothing is lost from view. They reproduce the physicist's check pixels to
1 px. The first and last stops sit at the image center with z = 1.

| # | Stop id | x | y | z |
|---|---|---|---|---|
| 1 | whole | 27660 | 28922 | 1.0 |
| 2 | bowl | 29338 | 31030 | 2.25 |
| 3 | trapezium | 29119 | 28748 | 25.35 |
| 4 | omc-2-3 | 34109 | 18942 | 6.76 |
| 5 | hops-99 | 42228 | 18748 | 25.35 |
| 6 | ngc-1977 | 38605 | 11278 | 5.07 |
| 7 | back-out | 27660 | 28922 | 1.0 |

Decisions carried into the copy:
- Distance: the page says 1,400 ly and the release 1,500; the Journey uses about 1,400 (VLBA parallax 414 pc = 1,350 ly), departing from Carina's release-first rule because the physics decides.

## Validation

Verdict: **accepted with caveats**, 2026-12-16 (reviewer, mathematician, physicist).

Fixes applied:
- Source record: credit string in the order of NASA's asset page.
- Stops 2 and 3: "carved by the radiation and winds of the stars in its core".
- Stop 5: "Many of the small red disks" are galaxies (red compact sources can also be embedded young stars).
- Stop 6: "lit by ionizing radiation".
- Stop 7: "Roman takes in the whole nebula and its surroundings in one picture" (no claim that Roman matches Hubble's sharpness).
- Stop 1 sources: Menten et al. 2007, A&A 474, 515, so the 1,400 light-years (414 pc = 1,350 ly) is traceable; the release says 1,500.
- Doc: z wording for tall images; 0.87' and 0.15' offsets.

Caveats:
- The colors are assigned, not what the eye would see.
- The distance (about 1,400 light-years; release 1,500, Menten 2007 1,350) is pending the humans' confirmation.
- Stops 2, 4 and 6 are located by eye and by the close-up match, not by cross-correlation of a catalog position alone; NGC 1977 and the Trapezium are catalog identifications, not NASA's names.
- Orion tiles are not cut yet; no pixels were inspected.
