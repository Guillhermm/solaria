# Jupiter, the Great Red Spot over a decade: sources for the Jupiter Journey

Status of every record of this Journey, its band set, its pair, the ten images and their sources:
`approved` on 2026-11-29 (Validation of J-05, below). The files are in `data/` (journey `jupiter`,
band set `jupiter-opal-2015-2025`, pair `jupiter-opal-2015a-2025a`, ten images and ten sources
`jupiter-opal-<year>`).

## Sources

| Short name | Reference |
|---|---|
| OPAL page | https://archive.stsci.edu/hlsp/opal |
| Cycle README | the Jupiter README of each cycle, `https://archive.stsci.edu/hlsps/opal/cycle<N>/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-<year>_all_v<V>_readme.txt`, read for cycles 22 to 29, 31 and 32 |
| Wong 2020 | Wong et al., The Astrophysical Journal Supplement Series, doi:10.3847/1538-4365/ab775f (filter mappings) |
| Simon 2018 | Simon et al., The Astronomical Journal, doi:10.3847/1538-3881/aaae01 |
| Simon 2024 | Simon et al., The Planetary Science Journal, doi:10.3847/PSJ/ad71d1, Table 3 |
| Sanchez-Lavega 2021 | Sanchez-Lavega et al., Journal of Geophysical Research: Planets, doi:10.1029/2020JE006686 |
| Wong 2021 | Wong et al., Geophysical Research Letters, doi:10.1029/2021GL093982, Table 1 |
| BAA 2019 | British Astronomical Association Jupiter Section, Great Red Spot report for 2019, Part I: https://britastro.org/wp-content/uploads/2020/06/GRS-2019-report_PartI-2020june-text-v2.pdf |
| Sanchez-Lavega 2024 | Sanchez-Lavega et al., Geophysical Research Letters, doi:10.1029/2024GL108993; preprint arXiv:2406.13222; published text: https://upcommons.upc.edu/bitstreams/7e8282bf-8f25-4eb9-88a3-2055184b8513/download |

Read in full: Simon 2018, Simon 2024, Sanchez-Lavega 2021, Wong 2021, the BAA 2019 report, and
Sanchez-Lavega 2024 (arXiv text, and the published text through the UPC repository; the 1151 km per
degree is confirmed there). The journal's own page for the 2024 paper answered HTTP 403.

## Claims by stop

| Stop | Sentence | Source |
|---|---|---|
| ten-maps | Ten Hubble maps, 2015 to 2025, from OPAL, which maps the giant planets about once a year | OPAL page |
| ten-maps | No map for 2023 in this set | the staged file list (ten images) |
| ten-maps | 360 degrees of longitude, 10 pixels to the degree | cycle READMEs |
| ten-maps | Composite of F631N (red), F502N (green), F395N (blue) | filter mappings: Wong 2020; for 2021a, 2022b, 2024c and 2025a the cycle 27 README sentence plus the channel check below |
| ten-maps | The archive calls the color TIF files "arbitrarily scaled" | every cycle's README ("The mosaics are available in TIF (arbitrarily scaled) and FITS") |
| ten-maps | Not true color; colors and brightness not comparable between years | follows from the line above, Second Foundation |
| the-spot | Each map is shifted in longitude to put the spot in one place; features in other latitude bands move at different speeds | `rollX` and the registration notes of the band set; speeds: Second Foundation |
| the-spot | The spot's center lands within about half a degree of latitude in every frame, not a measured motion | staged registration notes (worst row difference 5.23 px at 10 px per degree) |
| the-spot | The red cloud region is an edge in color, not the wind-defined size of the vortex | Simon 2018 (Second Foundation) |
| smaller | A 2018 study of spacecraft images from 1979 to 2017: the edge of the colored region shortens by 0.194 degrees a year and narrows by 0.048 degrees a year, aspect ratio falling about 0.011 a year | Simon 2018 |
| flaking-2019 | In May and June 2019 incoming anticyclones tore large fragments off the red area and reduced its visible area for a while; by October 2019 the oval had almost recovered; this map (26 June 2019) is in a pause between those events | Sanchez-Lavega 2021; BAA 2019 |
| flaking-2019 | Hubble wind measurements found no change in the vortex linked to the flaking | Wong 2021 |
| two-ends | The length of the red region swings by about a degree over a roughly 90-day cycle | Simon 2024, Table 3 (red ellipse 12,881 to 14,233 km) |
| two-ends | Two maps cannot give a rate | follows from the line above |
| decade | A 2024 study of the spot's size since 1879 finds its length shrinking, faster in recent years, and its shape rounder: eccentricity about 0.92 in 1879, 0.6 in 2023 | Sanchez-Lavega 2024 |
| decade | What comes next is a prediction, not a measurement | wording rule: NASA's expectation that the spot will stabilize is only a prediction |
| scale | 0.1 degrees per pixel, about 115 km east to west at the Great Red Spot | cycle READMEs (10 pixels per degree); 115 km: Sanchez-Lavega 2024, Sec. 3.2 (1 degree = 1151 km), verified |
| band set | `trend`, `scaleNote` and the 2019 frame caveat repeat the lines above | as above |

## Not claimed, on purpose

- No "true color", no "stabilized", no "best available image of Jupiter".
- No conclusion from a single pair of years.
- No size for the vortex itself: the maps show the edge of the colored region only.
- The 39,000 km and 14,000 km figures come only from the AGU press release and are not used.
- Nothing about 2023 beyond "no map in this set".
- January 2024 (cycle 30) is excluded: its red channel is F658N, not F631N, so its colors do not
  match the other maps. The set's 2024 map is 2024c (cycle 31).
- No cause for the decrease.

## Credit and terms

Terms: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). The credit line is the OPAL
acknowledgment text as staged in each source record, unaltered. `releasedAt` is 2015-10-13 on all
ten source records (verified).

One acknowledgment serves all cycles, as the OPAL page instructs: it names program GO13937 and
is used unchanged on every source record. The OPAL page's Source Data lists the program of each
cycle: 22: 13937, 23: 14334, 24: 14756, 25: 15262, 26: 15502, 27: 15929, 28: 16266, 29: 16790,
30: 16995, 31: 17294, 32: 17843.

## Choices the data forced

- The Journey's `imageId` is `jupiter-opal-2015a`, the first frame, not 2025a. Two rules require it:
  a Journey with a band set opens on the set's first image, and a stop that compares needs a pair
  whose reference is the Journey's image (the pair's reference is 2015a).
- Stops step through the frames with `band`. The viewport holds z 3.6 on the spot (column 1800,
  row 1005 of the cropped image, source row 1135, from the staged registration notes). Native size is z 3.61 in the 996 x 878 Story
  viewer, so z 3.6 is about native there; the viewer applies its own cap on other screens.
- Registration: the center of the spot differs between frames by up to 5.23 px in rows (10 px per
  degree, so about half a degree). It is read as measurement scatter of the center; the expected
  drift is about 0.09 degrees south (Simon 2018 fit).
- The `processing` flag is true on the band set and on the pair (contrast may differ from map to map).

## Channel check for the 2021 to 2025 maps

Their READMEs do not describe the color composite, so the filter mapping of `bands` and
`colorMapping` rests on the cycle 27 README sentence plus a check: the channels of each color TIF
correlated with the F631N, F502N and F395N FITS maps. For 2021a and 2025a
r is 0.997 to 0.999. For 2022b and 2024c: R 0.9987 and 0.9947, G 0.9982 and 0.9986, B 0.9987 and 0.9992.

## Io in the 2022b map

The 2022b caveat ("Io crossed the disk ... filled from other exposures (cycle 29 README)") has a
second half, "Io's track passed about 1 degree of latitude north of the spot's edge", that rests
on this computation (JPL Horizons, 2022-11-12, from Earth's center):

- Sub-Earth latitude +2.627 degrees, distance 4.271 AU.
- Io transit about 14:30 to 16:45 UT; its track runs from -13.0 to -14.9 degrees planetographic.
- Io's radius is about 2 degrees, so it covers about -11 to -17 degrees.
- Io's southmost extent is about -16.9 degrees (track -14.9 degrees planetographic plus a radius of
  about 2 degrees).
- The spot's north edge is at -18.0 to -18.6 degrees (Simon 2024 Table 2, December 2023 to March
  2024), so the gap is about 1 to 1.7 degrees.
- Io's shadow falls at a similar latitude (rough estimate).
- The cycle 29 README gives no size for the mask, so whether the mask's padding reaches the spot is
  not known. No hole or smooth patch was found near the spot in the 2022b map.

## Crop of the ten images

All ten image manifests carry `crop {x: 0, y: 130, width: 3600, height: 1490}`, so every pixel row in
the staged Journey, pair and band set is an image row: source row = image row + 130 (columns are
unchanged; `rollX` is applied after the crop, to the full 3600 columns). Reason: the archive maps
from 2021 on carry red-dominant colored fringe near both poles (more than 10% of pixels in a row;
worst in 2024c, from source row 1628 southward and up to row 121 in the north); the 2015 to 2020
maps are clean. The crop keeps source rows 130 to 1619, about 77 degrees north to 72 degrees south
at 10 pixels per degree. Residuals are differences between frames and do not change; the pair's
notes give the spot's rows in both systems (1007.67 and 1004.89 in the image, 1137.67 and 1134.89
in the source). Checked: the 1490-row crop and the shifted rows (stop viewports y 745 for the fit view, which is
the new image center, and 1005 on the spot) are consistent with the grid below, and level 6 of the
regenerated tiles matches each source TIF cropped and rolled (mean absolute difference 1.35 to
1.58, JPEG noise).

## Grid of the 2021 to 2025 maps

They use the same row-to-latitude grid as the 2015 to 2020 maps (zonal profile match, scale 0.99 to
1.00, shift at most 4 px). The cycle 29 README's "0 to +90 deg" is a copy error, and its "left edge
= 0" and "= 360" are the same meridian.

## Verified

- `releasedAt` 2015-10-13 and the 115 km figure (above).
- The "0 to +90 deg" line of the cycle READMEs appears in cycles 28 to 32; all those files have
  1800 rows.
- The 2020a TIF record is 25,925,948 bytes: RGBA, 3600 x 1800 x 4 = 25,920,000 bytes of pixel
  data, against 19,440,000 for a 3-band map.

## Size measured on the 2015a and 2025a maps

Superseded by the ten-frame table below, whose method uses a 2 degree opening (2015a is 14.10
degrees there against 14.4 here).

Scale used: the app's scale text uses the published 1151 km per degree (Sanchez-Lavega 2024). The measurement sections use 1157 km per degree, computed for the spot's latitude in our maps (-23.3 degrees planetographic); the BAA report's 1165 is a third value. All three agree within 1 percent.

Measured by the mathematician on our own tiled maps; the script was run as a measurement and is
not committed.

- Method: a redness index from the F631N and F395N channels, each row divided by its zonal median,
  smoothed with a 3 x 3 box; the region is the connected set above a threshold that contains the
  spot's center. Thresholds 1.35 to 1.80 were tried; below 1.35 the region merges with the belt.
- East-west length at the plateau threshold: 14.4 degrees in 2015a, 12.6 degrees in 2025a. The 2025
  length is shorter at every edge definition, by 1.4 to 2.1 degrees (at 1157.4 km per degree
  east-west, about 1,600 to 2,400 km). The Simon 2018 fit gives 1.94 degrees over ten years.
- Length to width ratio: about 1.5 in both years; the difference is at most 0.07 and its sign
  depends on the threshold.
- Verdict: the shorter length shows in these maps; "less elongated" does not. The largest drop,
  2.1 degrees, exceeds the 1.17 degree swing of the 90-day cycle by only about 1.5 times, so it is
  read as a decade-scale change, not as proof of a rate. The Journey says the length changes more
  clearly than the shape.

## Ten frames measured

Measured by the mathematician on the ten maps; the script (`redsize10.py 20`) was run as a
measurement and is not committed. Method as for 2015a and 2025a above (redness from F631N over
F395N, each row divided by its zonal median, 3 x 3 box, connected region above thresholds 1.35 to
1.80 containing the spot's center), with a morphological opening of 20 px (2 degrees) that removes
filaments thinner than the opening. The plain extent, without the opening, picked up flake tails in
2018a, 2019a and 2022b. Only compact regions that do not leak into the belt count. L is the
east-west length, W the north-south width, in degrees (10 px per degree); medians over thresholds
1.35 to 1.80, FITS F631N/F395N, L range in brackets, km at 1157 km per degree.

| Map | L median [range] | W median | L/W median |
|---|---|---|---|
| 2015a | 14.10 [12.4 to 15.2] (16,310 km) | 8.00 | 1.76 |
| 2016a | 14.40 [13.5 to 15.2] | 9.25 | 1.56 |
| 2017a | 14.35 [13.7 to 15.5] | 9.95 | 1.45 |
| 2018a | 15.10 [14.6 to 16.8] | 9.95 | 1.56 |
| 2019a | 14.30 [13.7 to 17.5] | 10.25 | 1.41 |
| 2020a | 13.95 [12.5 to 14.8] | 9.00 | 1.55 |
| 2021a | 13.50 [11.2 to 14.7] | 6.80 | 1.99 |
| 2022b | 13.10 [12.0 to 13.7] | 7.40 | 1.77 |
| 2024c | 12.00 [11.3 to 13.4] | 8.00 | 1.52 |
| 2025a | 12.45 [12.1 to 13.2] (14,400 km) | 8.35 | 1.49 |

- Linear fit against date over the ten maps: length -0.19 to -0.26 degrees a year, standard error
  0.045 to 0.10 depending on the threshold, residual RMS 0.44 to 0.99 degrees; width -0.13 to
  -0.16 degrees a year, plus or minus 0.05 to 0.14. The series is not monotonic: 2018a is longer
  than 2015a.
- The slope of the aspect ratio L/W is 0 within its error (error 0.006 to 0.025 a year).
  So the maps show a shorter length at the end of the set and no measurable change in shape.
- 2019: our length for 2019a is 13.7 to 17.5 degrees (median 14.3), against 12.6 degrees in the BAA
  report for the same period. Our red-ratio edge may include flake material that the report
  excludes. For that reason the Journey no longer says that the 2019 map shows a reduced red area:
  it does not, and the stop only gives what the studies report.
- Context: the wind-defined ring width in Wong 2021 Table 1 is 11.93 degrees on 2019-06-26.

## Unchecked

- JUPOS data were read only through the BAA summary.

## Validation of J-05 (2026-11-29)

Verdict from the science review (reviewer, mathematician, physicist): accepted with caveats, with
every requested change applied. This section supersedes the draft status stated above where they
differ.

Claim status in the ten image records:

- `verified`: target, observatory, instruments, product type and processing (the cycle READMEs),
  and `observedAt` (DATE-OBS of each F395N FITS map).
- `bands` and `colorMapping`: `verified` for 2015a to 2020a (Wong 2020); `supported` for 2021a,
  2022b, 2024c and 2025a, whose READMEs do not describe the composite, so the mapping rests on the
  cycle 27 sentence and the channel check above.

The items under Unchecked stay unchecked. No published text depends on them as a measured fact.

2026-11-29: the revised copy (the summary, the "Smaller" stop, the flaking-2019 stop and its frame caveat, the band set trend and the ten-maps wording) was re-read by the physicist and the reviewer against full-text sources and accepted, after the size measurements on all ten maps.
