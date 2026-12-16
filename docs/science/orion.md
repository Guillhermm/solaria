# Orion Nebula (Roman WFI): Journey stops

Status: **accepted**, 2026-12-16 (second gate). See Validation at the end.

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
  Kounkel et al. 2017, "The Gould's Belt Distances Survey (GOBELINS). II. Distances and Structure
  toward the Orion Molecular Clouds", ApJ 834, 142
  ([doi:10.3847/1538-4357/834/2/142](https://doi.org/10.3847/1538-4357/834/2/142)); the abstract
  (arXiv 1609.04041) gives 388 +/- 5 pc toward the Orion Nebula Cluster from VLBA parallaxes
  = 1,266 ly. The DYNAMO-VLBA 2026 value (A&A 708, A299), 388.5 +/- 1.7 pc, agrees (reviewer).
  Menten et al. 2007 (414 +/- 7 pc = 1,350 ly) is the older value and is no longer cited. NASA's
  1,500 ly = 460 pc is above both. **Copy: "about 1,300 light-years away, as radio parallax
  measures it; NASA's pages give 1,400 and 1,500."** The sentence discloses NASA's figures.
  verified (Crossref record, abstract read; 1,266 ly rounds to 1,300).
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
| 2 | The main bowl | 83.77790 -5.44681 | NCC of "Main Chasm of Orion" close-up, 0.994 at the stored center (second gate; the first-gate 0.88 position was 842 px off) | 45' | 29312, 31872 |
| 3 | The Trapezium, the core | 83.81861 -5.38970 | SIMBAD `* tet01 Ori C` (member of `NAME Ori Trapezium`) | 4' | 29119, 28748 |
| 4 | Stars still in the dust (OMC-2/3) | 83.83579 -5.05399 | NCC of "Embedded Stars" close-up (0.991; crop is 28' wide) | 15' | 34109, 18942 |
| 5 | Protostar HOPS 99 | 83.62292 -4.92521 | SIMBAD `HOPS 99` (Y*O); NCC of "Protostar" close-up centers 20" away (0.97) | 4' | 42228, 18748 |
| 6 | A smaller bowl (NGC 1977) | 83.83336 -4.78260 | NCC of "Smaller Orion Chasm" close-up (0.974; crop 32' wide); SIMBAD `NGC 1977` 83.81500 -4.81889 lies 2.4' away inside it | 20' | 38605, 11278 |
| 7 | Back out | as stop 1 | | 101' x 106' | as stop 1 |

All six positions fall on data in the preview. verified (physicist, preview + WCS).

### Claims per stop

**Stop 2, main bowl.** caption: "This view highlights the bowl of the Orion Nebula... It was carved
by stellar winds unleashed by stars in the core." verified; the copy says "radiation and winds" (physics, supported) (close-up page). Location matched by NCC
0.994 at the stored center (mathematician, second gate). verified.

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
matched crop (NCC 0.974; the name is our catalog's, not NASA's, and SIMBAD is the on-screen source). supported.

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
| 2 | bowl | 29312 | 31872 | 2.25 |
| 3 | trapezium | 29119 | 28748 | 25.35 |
| 4 | omc-2-3 | 34109 | 18942 | 6.76 |
| 5 | hops-99 | 42228 | 18748 | 25.35 |
| 6 | ngc-1977 | 38605 | 11278 | 5.07 |
| 7 | back-out | 27660 | 28922 | 1.0 |

Decisions carried into the copy:
- Distance: the page says 1,400 ly and the release 1,500; the Journey says about 1,300 (Kounkel et al. 2017, VLBA parallax 388 pc = 1,266 ly) and names NASA's two figures, departing from Carina's release-first rule because the physics decides.

## Validation

Verdict: **accepted**, 2026-12-16, second gate (reviewer, mathematician, physicist). First gate:
accepted with caveats, same date; each caveat is now closed or a disclosure shown to users.

Fixes applied:
- Source record: credit string in the order of NASA's asset page.
- Stop 1: distance now "about 1,300 light-years away, as radio parallax measures it; NASA's
  pages give 1,400 and 1,500", sourced to Kounkel et al. 2017 (ApJ 834, 142) in place of Menten
  et al. 2007.
- Stop 2: recentered from (29338, 31030) to (29312, 31872); the old center was 842 px off the
  close-up's position.
- Stops 2 and 3: "carved by the radiation and winds of the stars in its core".
- Stop 5: "Many of the small red disks" are galaxies (red compact sources can also be embedded young stars).
- Stop 6: "lit by ionizing radiation".
- Stop 7: "Roman takes in the whole nebula and its surroundings in one picture" (no claim that Roman matches Hubble's sharpness).
- Hubble-frame count: data-only, 880.65 frames, shown as 881.
- Doc: z wording for tall images; 0.87' and 0.15' offsets.

Caveats, second gate:

| Caveat | Status | Evidence |
|---|---|---|
| Colors are assigned, not what the eye would see | INHERENT DISCLOSURE | Said on screen in stop 1, with the H-alpha-in-blue sentence |
| Distance pending the humans' confirmation | CLOSED | 388 +/- 5 pc (Kounkel 2017) = 1,266 ly, "about 1,300" correct; DYNAMO-VLBA 2026 agrees (reviewer, Crossref and arXiv abstract read) |
| NASA's pages give 1,400 and 1,500 | INHERENT DISCLOSURE | Both figures are stated in the stop-1 copy |
| Stops 2, 4 and 6 located by eye | CLOSED | Close-up correlations NCC 0.994, 0.991, 0.974 plus catalog positions (mathematician) |
| Catalog names (Trapezium, NGC 1977) are ours, not NASA's | INHERENT DISCLOSURE | SIMBAD identifications; NASA does not name them; sources are on screen |
| Tiles not cut, no pixels inspected | CLOSED | Tiles exist in `public/tiles`; edge and no-data mask checked on them |
| Whole-image count included the black edges | CLOSED | Data-only count reproduced from a coverage mask, 0 differing cells; 4 interior zero holes (0.023%) count as data (+0.25 frames) |

The image stays the 100% JPEG. Not used on screen, so not checked: the background-galaxy
close-up and the Orion Bar are not used on screen.
