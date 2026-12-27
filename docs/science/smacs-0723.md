# Webb's First Deep Field (SMACS 0723): science record

Status: accepted with caveats on 2026-12-27 (Validation below).

## Source

- Page: <https://esawebb.org/images/weic2209a/>, read 2026-12-27.
- File: <https://esawebb.org/media/archives/images/original/weic2209a.tif>, 40,570,814 bytes,
  4537 x 4630 px, 4 channels, 8 bit, sha256
  `c5786e1c00b6289c242cbafc87449364204cbda373dd15507c10f89f709fc262`.
- Credit as printed: "NASA, ESA, CSA, and STScI". Release date: 2022-07-12.
- Page metadata: field 2.27 x 2.31 arcmin, RA 7 23 8.56, Dec -73 26 59.18 (not the image
  center, see Coordinates), north 35.0 degrees left of vertical; NIRCam at 0.9, 1.5, 2.0, 2.77, 3.56 and 4.44 micrometers.
- NASA page: <https://science.nasa.gov/asset/webb/webbs-first-deep-field-nircam-image>:
  F090W, F150W, F200W, F277W, F356W, F444W; observed 7 June 2022; cluster z = 0.39,
  "about 4.24 billion light-years".

## Coordinates

- The RA and Dec on the ESA page belong to the reference pixel (3164, 1084), not to the image
  center. Read as the center they put everything 1,525 px off. The center is
  RA 07 23 18.67, Dec -73 27 14.0.
- Use the TIFF's embedded metadata (AVM): TAN projection, 0.02999 arcsec/px, north 34.97
  degrees left of up, not mirrored. Median residual on 18 Gaia DR3 stars: 1.5 px.
- Measured positions (px, origin top left): star (1953, 1772); brightest cluster galaxy
  (2350, 2380); right arc x 2730 to 3190, y 1735 to 2427, its cores near (2950, 1945) and
  (3163, 2353); galaxy 4590 (1060, 2467), about 10 px wide.

The manifest sets `maxPixelRatio` to 4, so the stop on galaxy 4590 may magnify the image past
its native pixels: the galaxy is only about 10 px wide.

## Validation

Verdict of 2026-12-27: **accepted with caveats** (reviewer, mathematician, physicist, working
independently). The Journey is `data/journeys/deep-field.json`.

| Claim | Status | Basis |
|---|---|---|
| Credit, CC BY 4.0 terms, 7 June 2022, six filters and their colors | verified | ESA page and copyright page, NASA page |
| Webb launched on 25 December 2021 | verified | <https://science.nasa.gov/mission/webb/launch/> |
| Nearly everything is a galaxy; long-spiked objects are foreground stars | supported | NASA and ESA captions; diffraction spikes page |
| Cluster light traveled "more than 4 billion years" | supported | Sources disagree: NASA 4.24, ESA release weic2209 4.6; z = 0.39 gives 4.3 (Planck 2018) |
| The right arc shows one galaxy twice, mirrored | verified | ESA caption; arXiv 2207.07102, images 4.1 and 4.2 |
| Galaxy 4590, z = 8.498, light traveled "more than 13 billion years" | position verified, identification supported | arXiv 2207.08778; NASA says 13.1, Planck 2018 gives 13.2 |

Rejected or not to be written:

- "The oldest light": the cosmic microwave background is older. "The farthest galaxy" either.
- Light-travel times as distances ("13 billion light-years away").
- "When Earth was young" for the cluster: ESA's 4.6 billion years predates Earth.
- That the arc's galaxy appears only twice: papers list a third image near (2323, 1525).
- NIRISS's "9.3 billion years" on this arc: it was not matched to it.

Users see two caveats: the colors are assigned, and times are light-travel times.

## Compare with Hubble (not built)

The RELICS program has a ready-made color image (5000 x 5000 px PNG, CC BY 4.0,
<https://archive.stsci.edu/hlsps/relics/smacs0723m73/color_images/>). Its footprint is rotated,
it has a burned-in label and uneven color, so it needs registration and its own review.
