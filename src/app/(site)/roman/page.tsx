import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import { getContent } from "@/content/load";
import { resolveTileBase } from "@/content/tiles";
import { ROMAN_RELEASED_AT, ROMAN_TARGETS, romanHero, romanRows, type FrameGrid, type RomanHero, type RomanRow } from "@/roman/roman";
import { homeCard } from "@/seo/home-card";
import JsonLd from "@/seo/JsonLd";
import { collectionJsonLd, pageMetadata } from "@/seo/seo";
import { HUBBLE_ACS_SIDE_ARCSEC } from "@/viewer/hubble-frame";
import { formatInt } from "@/viewer/view";
import styles from "./page.module.css";

const TITLE = "Roman’s first images";
const DESCRIPTION =
  "The first images from NASA's Roman Space Telescope, each cut into squares the size of one Hubble frame: a comparison of sky area only.";

export const metadata: Metadata = {
  title: `${TITLE} | Solaria`,
  ...pageMetadata({ path: "/roman/", title: TITLE, description: DESCRIPTION, image: homeCard() }),
};

// The outlined, tagged cell of the hero grid (column, row), clamped to the image.
const TAGGED = { column: 6, row: 9 };

// The hero shows a wide band across the image's vertical middle, this many frame rows tall
// (design.md 16): the image and its grid sit on one full-size canvas the band crops.
const HERO_ROWS = 6.5;

const pct = (n: number) => `${n * 100}%`;

// One white line per frame edge, drawn in image units; the stroke stays 1 px at any size.
const Grid = ({ grid, width, height }: { grid: FrameGrid; width: number; height: number }) => {
  const side = grid.sidePx;
  const xs = Array.from({ length: grid.columns - 1 }, (_, i) => (i + 1) * side);
  const ys = Array.from({ length: grid.rows - 1 }, (_, i) => (i + 1) * side);
  const column = Math.min(TAGGED.column, grid.columns - 1);
  const row = Math.min(TAGGED.row, grid.rows - 1);
  return (
    <>
      <svg className={styles.grid} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden data-testid="hubble-grid">
        {xs.map((x) => (
          <line key={`x${x}`} x1={x} y1={0} x2={x} y2={height} />
        ))}
        {ys.map((y) => (
          <line key={`y${y}`} x1={0} y1={y} x2={width} y2={y} />
        ))}
        <rect className={styles.tagged} x={column * side} y={row * side} width={side} height={side} />
      </svg>
      <span className={styles.tag} style={{ left: pct((column * side) / width), top: pct((row * side) / height) }} aria-hidden>
        1 Hubble (ACS) frame
      </span>
    </>
  );
};

const Hero = ({ hero, live, tileBaseUrl }: { hero: RomanHero; live?: RomanRow; tileBaseUrl: string }) => {
  const { image, source, grid } = hero;
  const { width, height } = image.tiles;
  const band = Math.min(height, HERO_ROWS * grid.sidePx);
  return (
    <figure className={styles.hero}>
      <div
        className={styles.picture}
        data-theme="dark"
        data-testid="hero-band"
        style={{ aspectRatio: `${width} / ${band}`, "--band": width / band } as CSSProperties}
      >
        <div className={styles.canvas} style={{ aspectRatio: `${width} / ${height}` }}>
          <Image
            src={`${tileBaseUrl}/${image.id}/preview.jpg`}
            width={image.tiles.preview.width}
            height={image.tiles.preview.height}
            sizes="100vw"
            alt={`The middle band of ${hero.title} from Roman's Wide Field Instrument, with a grid of squares, each the sky area of one Hubble ACS frame`}
            unoptimized
            loading="eager"
            fetchPriority="high"
          />
          <Grid grid={grid} width={width} height={height} />
        </div>
      </div>
      <figcaption className={styles.readout}>
        <div>
          <p className={styles.eyebrow}>{hero.title} · middle band shown</p>
          <p className={styles.count}>
            <span className={styles.n}>≈ {grid.frames.value}</span> Hubble (ACS) {grid.frames.singular ? "frame" : "frames"} of sky area in the whole image
          </p>
          <p className={styles.credit} data-credit>
            Image: {source.credit}
          </p>
        </div>
        {live?.href && (
          <Link className={styles.primary} href={live.href}>
            Begin the {hero.title.split(" ")[0]} Journey
            <LuArrowRight aria-hidden />
          </Link>
        )}
      </figcaption>
    </figure>
  );
};

const Frame = ({ row, tileBaseUrl }: { row: RomanRow; tileBaseUrl: string }) =>
  row.image ? (
    <span className={styles.frame} data-theme="dark">
      <span className={styles.thumb} style={{ aspectRatio: `${row.image.tiles.width} / ${row.image.tiles.height}` }}>
        <Image
          src={`${tileBaseUrl}/${row.image.id}/thumbnail.jpg`}
          width={row.image.tiles.thumbnail.width}
          height={row.image.tiles.thumbnail.height}
          alt=""
          unoptimized
        />
        {row.frame && <i className={styles.ghost} style={{ width: pct(row.frame.cell.u) }} />}
      </span>
    </span>
  ) : (
    <span className={`${styles.frame} ${styles.empty}`}>
      <span>No image yet</span>
    </span>
  );

const Roman = () => {
  const content = getContent();
  const tileBaseUrl = resolveTileBase(process.env.TILE_BASE_URL);
  const rows = romanRows(content);
  const hero = romanHero(content);
  const live = rows.filter((r) => r.live);
  const heroRow = hero && rows.find((r) => r.image?.id === hero.image.id);

  return (
    <article className={styles.page}>
      <JsonLd
        data={collectionJsonLd({
          path: "/roman/",
          name: TITLE,
          description: DESCRIPTION,
          items: live.map((r) => ({ path: r.href!, name: r.title })),
        })}
      />
      <header className={styles.intro}>
        <div>
          <p className={styles.eyebrow}>Collections</p>
          <h1 className={styles.title}>{TITLE}</h1>
        </div>
        <div>
          <p className={styles.lede}>
            Six of the first images from NASA&rsquo;s Nancy Grace Roman Space Telescope, taken with its Wide Field Instrument, one
            Journey for each. Every square on them is the
            patch of sky one Hubble ACS frame nominally covers (202″ × 202″). It compares sky area only: not detail, not sharpness, not color.
          </p>
          <dl className={styles.stats}>
            <div>
              <dt>Journeys</dt>
              <dd>
                {live.length} of {ROMAN_TARGETS.length} live
              </dd>
            </div>
            {hero && (
              <div className={styles.fileStat}>
                <dt>{hero.title.split(" ")[0]} file</dt>
                <dd>
                  {formatInt(hero.image.tiles.width)} × {formatInt(hero.image.tiles.height)} px
                </dd>
              </div>
            )}
            <div>
              <dt>Released</dt>
              <dd>
                <time dateTime={ROMAN_RELEASED_AT}>{ROMAN_RELEASED_AT}</time>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      {hero && <Hero hero={hero} live={heroRow?.live ? heroRow : undefined} tileBaseUrl={tileBaseUrl} />}

      <section className={styles.list} aria-labelledby="images-title">
        <h2 id="images-title" className={styles.section}>
          The six journeys
        </h2>
        <div className={styles.head} aria-hidden>
          <span>No.</span>
          <span>Frame</span>
          <span>Name</span>
          <span>Sky area</span>
          <span>Size</span>
          <span />
        </div>
        <ol className={styles.rows}>
          {rows.map((row) => (
            <li key={row.no} className={styles.row} data-status={row.live ? "live" : "planned"}>
              <span className={styles.no}>{row.no}</span>
              <Frame row={row} tileBaseUrl={tileBaseUrl} />
              <div className={styles.name}>
                <h3>{row.title}</h3>
                {row.image && (
                  <p className={styles.meta}>
                    {[row.image.observatory.value, row.image.releasedAt && `released ${row.image.releasedAt.value}`].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
              <span className={styles.area}>{row.frame && `≈ ${row.frame.frames.value} Hubble frames`}</span>
              <span className={styles.size}>
                {row.image && `${formatInt(row.image.tiles.width)} × ${formatInt(row.image.tiles.height)} px`}
              </span>
              {row.href ? (
                <Link className={styles.begin} href={row.href} aria-label={`Begin the ${row.title} Journey`}>
                  Begin
                  <LuArrowRight aria-hidden />
                </Link>
              ) : (
                <span className={styles.status}>Planned</span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.explain} aria-label="How the squares are measured">
        <div>
          <p className={styles.eyebrow}>The yardstick</p>
          <p className={styles.big}>
            {HUBBLE_ACS_SIDE_ARCSEC}″ × {HUBBLE_ACS_SIDE_ARCSEC}″
          </p>
          <p>One Hubble ACS/WFC field: Hubble&rsquo;s Advanced Camera for Surveys, wide-field channel. It is a size, nothing more.</p>
        </div>
        <div>
          <p className={styles.eyebrow}>What it compares</p>
          <p className={styles.big}>Sky area</p>
          <p>How much sky a view holds. Roman and Hubble differ in detail, sharpness and color in ways one number cannot say.</p>
        </div>
        {hero?.image.pixelScale && (
          <div>
            <p className={styles.eyebrow}>How it is counted</p>
            <p className={styles.big}>area ÷ {formatInt(hero.grid.sidePx)}²</p>
            <p>
              Image pixels that hold sky (the black areas with no data left out) divided by one frame&rsquo;s pixels at {hero.title.split(" ")[0]}&rsquo;s{" "}
              {hero.image.pixelScale.value.value}″ per pixel.
            </p>
          </div>
        )}
      </section>
    </article>
  );
};

export default Roman;
