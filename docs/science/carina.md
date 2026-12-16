# Carina Nebula Complex (Roman WFI): Journey stops

Status: **accepted**, 2026-12-16 (second gate). See Validation at the end.

Statuses: verified (read at the primary source, quoted or recomputed), supported
(consistent with sources, not checked end to end), assumption (team choice), unverified.

## 1. The image

| Claim | Value | Status | Source |
|---|---|---|---|
| Release | STScI-01M9127D0NP9VQR3GVYXKY7AYM, AVM ID 2026-211a, released 2026-12-07 | verified | [NASA asset page](https://science.nasa.gov/asset/roman/carina-nebula-complex/); TIFF XMP (`avm:ID`) |
| Instrument, date | Roman Wide Field Instrument, 23 October 2026, proposal 1059 (J. Schlieder) | verified | asset page; XMP `avm:ProposalID` |
| Mosaic | "three broad fields of view", 9 hours | verified | [NASA release](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-sees-stellar-melting-pot-in-carina-nebula-complex/) |
| Size | 45680 x 28406 px; AVM scale 3.0556e-5 deg/px = 0.110"/px, so 83.75' x 52.08' (page: "84x52 arcminutes") | verified (XMP read 2026-12-16; recomputed) | XMP `Spatial.Scale` |
| Orientation | TAN, rotation -79.87 deg, normal parity: north points to +x (right), east up | verified (CD matrix read; confirmed by HD 92207 and NGC 3293 landing on the matching stars in the preview) | XMP `Spatial.CDMatrix` |
| Image center | 10:38:13.2 -58:34:35 (computed from the WCS) | verified (computed; mathematician to reproduce) | XMP |
| Black blocks | Edges with no data: the outline of the three WFI pointings | verified (page text; visible in preview) | asset page |
| Credit | "NASA, STScI, Caltech/IPAC; Image Processing: Joseph DePasquale (STScI), Alyssa Pagan (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC)" | verified | asset page |

Traps:
- The asset page "R.A. 10:36:59.0, Dec -58:37:00.0" and "7,600 light-years" are the same
  values as Webb's Cosmic Cliffs page; they are not the center of the Roman image (computed
  center is about 10' away). Do not use them as the image center. verified (both pages read 2026-12-16).
- Distance: release and AVM `Distance` say 7,500 light-years, the asset page 7,600. Pick
  one with its source; proposal: 7,500 (release + file metadata). assumption
- **Eta Carinae, Trumpler 14/16, the Keyhole and Mystic Mountain are not in this image.**
  Eta Car (SIMBAD 161.26477 -59.68443) falls at pixel about (-18250, -7060), about 1.4 deg
  from the image center, beyond the left edge. The release names Eta Carinae only as a
  Hubble/Webb target. verified (computed from WCS + SIMBAD).

## 2. Color and wavelength (goes in stop 1)

| Claim | Value | Status | Source |
|---|---|---|---|
| Color assignment | "Blue= F062 + F087, Green= F106 +F129, Red= F158 + F184 + F213"; colors from "assigning different hues (colors) to each monochromatic (grayscale) image" | verified | asset page "Color Info"; XMP `Spectral.ColorAssignment` |
| Bands | F062 0.48-0.76, F087 0.76-0.977, F106 0.927-1.192, F129 1.131-1.454, F158 1.380-1.774, F184 1.683-2.000, F213 1.95-2.30 um; F146 not used | verified | [Roman WFI technical page](https://roman.gsfc.nasa.gov/science/WFI_technical.html) |
| Not all infrared | F062 is visible light (AVM band "Optical"); the other six are near-infrared. "Infrared view" is true of six of seven filters | verified | XMP `Spectral.Band` |
| Red = longer waves, not hot or "red" gas (stop 1 text: the glowing hydrogen your eye would see as red falls in F062 and shows blue here) | Red holds the 1.4-2.3 um bands; dust dims short wavelengths more, so stars behind or inside dust look red here | supported (standard extinction; NASA IR explainer, fetched 2026-11-17) | release: infrared "helps astronomers peer through dust" |
| Blue nebulosity | F062 contains H-alpha (0.656 um, inside 0.48-0.76) | verified (band edges); attributing the bubble's blue glow to H-alpha is supported only, not measured | WFI table |
| Spikes | "12 pointy diffraction spikes" from "the struts that support the telescope's secondary mirror" | verified | release |
| Resolution | 0.11"/px; PSF FWHM 0.058" (F062) to 0.169" (F213), so stars are near one pixel at short and about 1.5 px at long wavelengths | verified (table) | WFI table |

## 3. Proposed stops

Positions: RA/Dec J2000 (ICRS) from SIMBAD (CfA mirror, simbad.harvard.edu, queried
2026-12-16; the Strasbourg site returned 404). Pixel positions are the stored
viewports (see Final viewports).

| # | Stop | RA, Dec (deg) | Frame | Check pixel (x, y from top-left) |
|---|---|---|---|---|
| 1 | Whole image | 159.5551 -58.5764 (computed center) | 84' x 52' | 22840, 14203 |
| 2 | Gum 31 bubble | 159.42500 -58.65000 ([IC 2599 = GUM 31](https://simbad.harvard.edu/simbad/sim-id?Ident=Gum+31)) | 30' | 20864, 16813 |
| 3 | NGC 3324, the cluster inside | 159.34083 -58.61500 ([NGC 3324](https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+3324)) | 6' | 22244, 18023 |
| 4 | Cosmic Cliffs | 159.24583 -58.61667 (Webb image center, [NASA Webb asset](https://science.nasa.gov/asset/webb/cosmic-cliffs-in-the-carina-nebula-nircam-image/)); no SIMBAD entry | 7.3' (Webb's whole field) | 22473, 19627 |
| 5 | G286.21+0.17, stars still in their dust | 159.63666 -58.32191 ([GAL 286.21+00.17](https://simbad.harvard.edu/simbad/sim-id?Ident=GAL+286.21%2B00.17), main id [DBS2003] 127) | 4' | 30785, 11338 |
| 6 | NGC 3293, the Little Jewel Box | 158.97000 -58.23111 ([NGC 3293](https://simbad.harvard.edu/simbad/sim-id?Ident=NGC+3293)) | 8' | 35716, 22114 |
| 7 | Whole image, back out | as stop 1 | 84' x 52' | as stop 1 |

All five interior positions fall inside the data (not in the black blocks) and on a
visible feature in the 2048 px preview (sampled 2026-12-16). verified (physicist).

### Claims per stop

**Stop 2, Gum 31.** A bubble in the gas and dust, carved by the radiation of the young
massive stars of NGC 3324.
- Release: Gum 31 "is lit up by an open star cluster catalogued as NGC 3324. In their
  infancy, the stars in NGC 3324 blasted high-energy radiation that carved out the bubble
  we see today." verified (release)
- "Near the center of the image": computed center 6.0' from the image center. verified (computed)
- SIMBAD lists Gum 31 as IC 2599, type HII, 20' size. verified

**Stop 3, NGC 3324.** The open cluster whose hot stars light Gum 31 from inside.
- Cluster identity and role: release, as above. verified
- "These young stars are only temporarily huddled together ... Most are destined to drift
  apart" (release). verified
- The brightest point near the SIMBAD position is HD 92206 (SIMBAD type `**`, 159.34269
  -58.62302), 0.5' away. Naming it on screen needs its spectral type sourced. unverified

**Stop 4, Cosmic Cliffs.** The lower rim of Gum 31, the edge Webb photographed in 2022.
- Webb page: "the edge of a gigantic, gaseous cavity within NGC 3324", "carved from the
  nebula by the intense ultraviolet radiation and stellar winds". verified (Webb asset, read 2026-12-16)
- Release: the close-up "zooms in on the lower portion of ... Gum 31"; "The small, dusty
  ridge is known as the Cosmic Cliffs"; "Webb's image offers finer detail, while Roman's
  big-picture view provides cosmic context." verified
- NASA's Roman close-up was located in the full image by cross-correlation at about pixel
  (22236, 20292), 10:36:50.4 -58:37:38, 1.29' from the Webb center (0.6' was only the Dec offset). supported (NCC 0.56, physicist)
- Webb field 7.3' across (Webb page), Webb NIRCam vs Roman WFI: different bands (Webb to
  4.7 um) and resolution; a side-by-side would be a cross-instrument comparison. verified (pages); no Compare proposed.

**Stop 5, G286.21+0.17.** A massive protocluster still wrapped in its birth cloud; the
place is NASA's "Embedded Stars" close-up, located by catalog and by cross-correlation; many of the reddest stars here are seen through dust or still glow in their own warm dust.
- Release close-up "Embedded Stars": "New stars are bursting to life and sculpting a cavity
  in the surrounding gas and dust". verified (release)
- That close-up is this place. The stored center (30785, 11338) is within 1 px of the SIMBAD
  position of [DBS2003] 127 (G286.21+0.17), and the close-up, rotated -27.3 deg against the image,
  correlates with the full image at NCC 0.954 (mathematician, 2026-12-16). verified
- "the massive protocluster G286.21+0.17", "associated with the η Car giant molecular cloud
  at a distance of 2.5 ±0.3 kpc" (Cheng et al. 2020, ApJ 894, 87,
  [doi:10.3847/1538-4357/ab879f](https://doi.org/10.3847/1538-4357/ab879f), ar5iv read). verified
- Andersen et al. 2017: "at least three different sub-clusters" (quoted by Cheng 2020; the
  2017 paper itself not read). unverified

**Stop 6, NGC 3293.** An older open cluster; its brightest members are blue supergiants.
- Release: "found in the lower-right portion", "The most radiant members of the young open
  cluster are blue supergiant stars", "12 spiny diffraction spikes". verified
- Location lower right: computed pixel (35716, 22114) of 45680 x 28406; NASA close-up
  matched at (35864, 22424), NCC 0.96. verified
- Relative ages, the thread for the tour: "compare older stars in the Little Jewel Box
  Cluster with younger ones in NGC 3324, and even younger ones embedded in dust elsewhere in
  Carina" (Schlieder, release). verified. Absolute ages not sourced: no numbers. unverified

## Final viewports

The stored viewports in `data/journeys/carina.json` (x, y in image pixels from the top-left;
z = image width / visible width). The first and last stops sit at the image center with z = 1.

| # | Stop id | x | y | z |
|---|---|---|---|---|
| 1 | whole | 22840 | 14203 | 1 |
| 2 | gum-31 | 20864 | 16813 | 2.79 |
| 3 | ngc-3324 | 22244 | 18023 | 13.96 |
| 4 | cosmic-cliffs | 22473 | 19627 | 11.47 |
| 5 | embedded-stars | 30785 | 11338 | 20.94 |
| 6 | ngc-3293 | 35716 | 22114 | 10.47 |
| 7 | back-out | 22840 | 14203 | 1 |

Stop 5 stays inside the view on every viewer tested (1440x800, 390x844, 996x878, 390x422;
minimum margin at least 398 image pixels).

## 4. Not proposed, and why

- Planetary nebula close-up: located at pixel (10016, 20296), 10:37:20.5 -58:59:42 (NCC
  0.98). No PN in SIMBAD within 3' (nearest: IRAS 10355-5843, 0.8'). Release says "captured
  for the first time in detail", so it has no catalog name to cite. Good later stop once
  the reviewer finds an identifier.
- Star with active jet, background galaxy: not located (NCC < 0.3, unreliable). Need a
  finer search before use.
- Dark red dust streaks either side of the bubble: no catalog name.

## Validation

Verdict: **accepted**, 2026-12-16, second gate (reviewer, mathematician, physicist). First gate:
accepted with caveats, same date; each caveat is now closed or a disclosure shown to users.

Fixes applied:
- Stop 1: "Red means longer wavelength, not red gas: the glowing hydrogen your eye would see
  as red falls in F062 and shows blue here. Stars behind or inside dust look red."
- Stop 2: Gum 31 is 6.0' from the image center (not 5.5').
- Stop 4: the Roman Cosmic Cliffs close-up is 1.29' from the Webb center (0.6' was only the
  Dec offset).
- Stop 5: "This is the place NASA shows in its 'Embedded Stars' close-up. It is the massive
  protocluster G286.21+0.17, still wrapped in its birth cloud (Cheng et al. 2020)." The old
  "matched by eye" wording is gone because the match is now measured.
- Stop 7: "Remember that red here means longer wavelength, not red gas."
- Source record: terms "NASA Images and Media Usage Guidelines"; credit with affiliations.
- Hubble-frame counts count only pixels that hold sky (the black no-data edges are left out):
  Carina 357.1 frames, shown as 357.

Caveats, second gate:

| Caveat | Status | Evidence |
|---|---|---|
| Colors are assigned, not what the eye would see | INHERENT DISCLOSURE | Said on screen in stops 1 and 7; NASA's release says hues are assigned to monochrome images; H-alpha falls in F062 |
| Stop 5 located by eye | CLOSED | SIMBAD [DBS2003] 127 within 1 px; close-up correlation NCC 0.954 at rotation -27.3 deg (mathematician); copy no longer says "by eye" |
| Whole-image Hubble count included the black edges | CLOSED | Data-only count 357.1 reproduced independently from a coverage mask, 0 differing cells (mathematician) |

Dropped: the note on the zoom cap above about 2181 CSS px is a display limit, not a claim;
the stop-5 subject stays in view on every viewer tested.

Not used on screen, so not checked: Andersen et al. 2017 (sub-clusters), absolute cluster ages and the spectral type of
HD 92206 are not used on screen; the star with an active jet and the background galaxy close-ups
were not located.
