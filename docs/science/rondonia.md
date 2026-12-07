# Rondônia, forest and fire (J-02)

Four maps of one box of central Rondônia, Brazil, on one grid: lon -63.5 to -62.0, lat -11.0 to
-9.5, 5400 x 5400 pixels, north up. All four are NASA GIBS WMS `GetMap` renderings
(`data/sources/rondonia-*.json` hold the exact requests and their sha256).

| Image id | GIBS layer | TIME | Period it shows | Satellites |
|---|---|---|---|---|
| `rondonia-weld-1986` | `Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual` | 1985-12-01 | Dec 1985 to Nov 1986 | Landsat 5 TM |
| `rondonia-weld-2000` | same | 1999-12-01 | Dec 1999 to Nov 2000 | Landsat 5 TM and Landsat 7 ETM+ |
| `rondonia-hls-2024-07-28` | `HLS_S30_Nadir_BRDF_Adjusted_Reflectance` | 2024-07-28 | that day | Sentinel-2 MSI |
| `rondonia-hls-2024-09-06` | same | 2024-09-06 | that day | Sentinel-2 MSI |

## Sources

- Global WELD annual product, GWELDYR v3.1, NASA LP DAAC: https://doi.org/10.5067/MEaSUREs/GWELD/GWELDYR.031;
  user guide v3.1: https://lpdaac.usgs.gov/documents/2014/GWELD_User_Guide_V31.pdf.
- HLS S30 v2.0, NASA LP DAAC: https://doi.org/10.5067/HLS/HLSS30.002; user guide v2.0:
  https://lpdaac.usgs.gov/documents/1698/HLS_User_Guide_V2.pdf; CMR record C2021957295-LPCLOUD.
- GIBS: https://nasa-gibs.github.io/gibs-api-docs/ and the WMTS capabilities,
  https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0/WMTSCapabilities.xml.
- NASA SVS 3967, "Deforestation in Rondonia, Brazil" (2012-07-23): https://svs.gsfc.nasa.gov/3967.
- Pedlowski and Dale 1992, ORNL/TM-12062: https://www.osti.gov/servlets/purl/10177997.
- Uru-Eu-Wau-Wau Indigenous Territory, OpenStreetMap relation 3614774; Pacaás Novos National
  Park, relation 3425636.
- INPE Queimadas yearly detections, reference satellite:
  https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/anual/Brasil_sat_ref/.
- NASA Earth Observatory, fires along Brazil's deforestation frontier (August 2024):
  https://science.nasa.gov/earth/earth-observatory/fires-rage-along-brazils-deforestation-frontier-153175.
- Rondônia VIGIAR bulletin 2024:
  https://rondonia.ro.gov.br/wp-content/uploads/2025/02/Boletim-VIGIAR-consolidado-2024.pdf.
- Prime Radiant: https://primeradiant.zenus.systems (its own description of the data).

## Which year a WELD TIME value is

The user guide defines the annual product period as "December 1 from the preceding year through
November 30 of the current year" (section 2.1). GIBS lists TIME values 1983-12-01 to 1985-12-01,
1988-12-01 to 1990-12-01 and 1998-12-01 to 2000-12-01; CMR holds annual granules for this box for
1984 to 1986, 1989 to 1991 and 1999 to 2001, and none for 1983 or 1998. So a TIME value is the
start of the period: 1985-12-01 is the 1986 product and 1999-12-01 the 2000 product. This is
inferred from the two lists (GIBS does not state it), so `observedAt` is `supported`. The draft
labels "1985" and "1999" were a year early and were corrected. The granule prefixes give the
sensors: L05 for the 1986 product, L57 for 2000 (Landsat 7 launched on 15 April 1999).

## Grid

One pixel is 1.5 / 5400 = 1/3600 degree (1.0 arcsec). On WGS84 at the box center (lat -10.25)
that is 30.73 m north to south and 30.43 m east to west. The box is 165.9 km north to south and
164.3 km east to west at its center (163.9 km on the south edge, 164.7 km on the north). "About
30 m per pixel" and "about 165 km on a side" hold. GWELD is 30 m native; GIBS serves it at
31.25 m. HLS is 30 m.

Pixel of a point: x = (lon + 63.5) x 3600, y = (-9.5 - lat) x 3600.

| Town | Coordinates used | Pixel | Check |
|---|---|---|---|
| Ariquemes | -9.913, -63.041 | 1652, 1487 | built-up area in 2024; Wikipedia and Nominatim agree |
| Jaru | -10.439, -62.466 | 3722, 3380 | built-up area; Wikipedia and Nominatim agree |
| Ouro Preto do Oeste | -10.716, -62.255 | 4482, 4378 | built-up area; Nominatim agrees |

Wikipedia and GeoNames put Ouro Preto do Oeste at -10.748, -62.216, which is farmland about
5.5 km southeast of the town in the image, so the Nominatim value is kept.

## Registration

No transform. Phase correlation on band-passed luminance (difference of Gaussian blurs,
sigma 1.5 and 12 px) over a 6 x 6 grid of 768 px windows, peaks with signal to noise above 8:

| Pair | Median shift | Worst | Windows kept |
|---|---|---|---|
| 1986 to 2000 | 0.29 px | 1.28 px | 33 of 36 |
| 2000 to Jul 2024 | 0.34 px | 1.16 px | 35 of 36 |
| 1986 to Jul 2024 | 0.61 px | 1.29 px | 21 of 36 |
| Jul to Sep 2024 | 0.32 px | 0.65 px | 36 of 36 |

`residualPx` is 1.3 (about 40 m). The side roads of the fishbone are 4.2 to 4.4 km apart
(Fourier transform of the 1986 map), and SVS 3967 gives about 4 km.

## Bands and color

- WELD true color: TM and ETM+ bands 3, 2, 1 as red, green, blue (0.63 to 0.69, 0.53 to 0.61,
  0.45 to 0.52 µm), surface reflectance adjusted to nadir (user guide 3.1.3).
- HLS S30 true color: MSI B04, B03, B02 (0.64 to 0.67, 0.53 to 0.59, 0.45 to 0.51 µm).
- No center wavelength is stated: neither guide gives one for these renderings.
- WELD composites pick, per pixel, the observation with the highest weighted vegetation index
  (user guide, table 3): the greenest date wins. That is why pasture is green in 1986 and 2000 and
  brown on the July 2024 day. Straight seams in the composites are boundaries between dates.
- The bandpasses differ slightly between TM and MSI, so `differs.band` is true. Geometry is false:
  both products are adjusted to a nadir view.

## The 6 September 2024 map

The haze is most likely smoke. Compared with 28 July on the same forest pixels, red rises by 1,
green by 9 and blue by 26 (0 to 255): added scattering strongest in blue, as fine smoke gives.
There are no bright cloud tops and no cloud shadows. The teal forest and the sharp-edged dark
brown patches in the southwest are processing artifacts: HLS atmospheric correction assumes a
continental aerosol model (HLS user guide 4.1), and under thick smoke it leaves smoke light in or
takes too much out. The same pixels are intact forest on 28 July. The exact mechanism is not
established; the app says only that the patches come from the color correction. The frame is used
for the smoke only, never to read the forest's extent. Its fires are not checked against FIRMS.

## Claims by stop

1. Where: Rondônia, southwest of the Brazilian Amazon; BR-364 through Ariquemes, Jaru and Ouro
   Preto do Oeste (grid above); the 1986 map is a composite of the greenest view of a year with
   few clouds ("no clouds" was reworded: the 2000 map has a hazy patch).
2. The fishbone: roads at right angles to the highway, about 4 km apart (SVS 3967 and the
   measurement above), laid out for settlement along the BR-364 (Pedlowski and Dale; Alves et al.
   2021, Land Use Policy 109:105710, DOI 10.1016/j.landusepol.2021.105710). "Settlers cleared the
   forest" was dropped: SVS does not say it. Viewport moved to center on Jaru.
3. Fourteen years later: 1986 to 2000 products.
4. July 2024: "brown is mostly pasture, dried out" (brown also holds bare soil, crops, burn scars
   and towns); most of the forest in the box is gone (about 26% forest-like pixels on 28 July,
   a rough count); the southwest block is the Uru-Eu-Wau-Wau Indigenous Territory, which overlaps
   Pacaás Novos National Park; its forest edge "largely follows" the territory's boundary. The
   visible edge is straight at about lat -10.50 from lon -63.46 to -63.17, while the OSM polygon
   reaches lat -10.39 at lon -63.25, so clearing reaches into the polygon there. The boundary is
   from OSM, not from a FUNAI file.
5. Side by side: part of the color change is real clearing, the rest compositing, season and
   satellite. 38 years: 1986 product against 28 July 2024.
6. Fire season: 40 days after 28 July; the haze is most likely smoke (above). Clearing followed by
   fire and pasture burned again (Pedlowski and Dale: colonists "cut down the forest, practice
   'slash and burn' agriculture... then turn the land to pasture which is burned annually").
   July to October hold 80 to 95% of Rondônia's yearly INPE detections in 2015 and 2019 to 2024.
   True color shows the smoke, not the flames; fires are counted from MODIS and VIIRS infrared
   (FIRMS). 2024 was a heavy fire year across the Brazilian Amazon, in a drought (Earth
   Observatory: almost twice the 2023 count); not for Rondônia or this box: INPE counts 461
   detections in the box in 2024 against 1,104 in 2015 and 900 in 2022, and the state bulletin
   names 2015 and 2022 as the peak years.
7. How to read: one grid within about 40 m; two composites and two single days.

Prime Radiant card: its own text says it "harmonizes MODIS and VIIRS active-fire detections from
NASA FIRMS into one calendar ... since 2000". The link opens this box as a drawn area, checked in a
browser on 2026-12-07: "Central Rondônia", November 2000 to December 2025.

## Not claimed, on purpose

- No burn scar is pointed out: on these true-color maps a scar cannot be told apart from bare
  soil without the shortwave infrared bands.
- No area of forest lost: the 26% count is rough and uses color, which the composites distort.
- Nothing about 2024 being a record in Rondônia.

## Credit and terms

- GIBS acknowledgment (GIBS docs): "We acknowledge the use of imagery provided by services from
  NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information
  System (ESDIS)." The credit lines say "imagery from NASA GIBS, part of NASA ESDIS".
- GWELD: free for educational, research and commercial use, citation requested (Roy and Zhang,
  LP DAAC, 2019).
- HLS: "Contains modified Copernicus Sentinel data 2024", the Copernicus wording, 2024 being the
  sensing year.
- Terms URL: the NASA Earth science data use policy, which the CMR records list as the license.
  The page refuses automated fetches, so it was not read directly.

## Unchecked

None open. Not read directly (blocked to automated fetches, confirmed through CMR records and
search results): the two earthdata.nasa.gov catalog pages and the data use policy page.

## Validation of J-02 (2026-12-07)

Reviewer, mathematician and physicist checked the drafts independently and accepted them with the
fixes above, all applied: WELD years relabeled 1986 and 2000; Landsat 5 only for 1986; fishbone
viewport centered on Jaru and "about 4 km"; settlement wording sourced and "settlers cleared"
dropped; the southwest land named and its edge reworded; "brown is mostly pasture"; the side by
side text says part of the change is real; the smoke stated as most likely smoke with the
processing caveat on its frame; the 2024 fire year limited to the Amazon; `differs.band` true;
`residualPx` 1.3 measured; credits and terms URL corrected; Prime Radiant note reworded to its own
description.
