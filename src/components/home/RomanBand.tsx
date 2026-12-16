import Image from "next/image";
import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import type { RomanRow } from "@/roman/roman";
import tags from "./JourneyIndex.module.css";
import styles from "./RomanBand.module.css";

// The card's frame is 16 by 10 (RomanBand.module.css); the image sits in it at its true shape.
const FRAME_ASPECT = 16 / 10;

const pct = (n: number) => `${n * 100}%`;

const Frame = ({ row, tileBaseUrl }: { row: RomanRow; tileBaseUrl: string }) => {
  if (!row.image) return <span className={`${styles.frame} ${styles.empty}`} aria-hidden />;
  const { width, height, thumbnail } = row.image.tiles;
  // Wider than the frame: full width; taller: full height. Either way the box keeps the image's
  // aspect, so the Hubble square's share of its width is the frame's share of the image's.
  const wide = width / height >= FRAME_ASPECT;
  return (
    <span className={styles.frame} data-theme="dark">
      <span
        className={styles.thumb}
        style={{ aspectRatio: `${width} / ${height}`, ...(wide ? { width: "100%" } : { height: "100%" }) }}
      >
        <Image src={`${tileBaseUrl}/${row.image.id}/thumbnail.jpg`} width={thumbnail.width} height={thumbnail.height} alt="" unoptimized />
        {row.frame && <i className={styles.ghost} style={{ width: pct(row.frame.cell.u) }} data-testid="hubble-square" />}
      </span>
    </span>
  );
};

// design.md 16: the Roman collection on Home, under the hero. Rendered while at least one Roman
// Journey is live; each target is a card, live ones link to their Journey.
// isNew: the collection's New tag (romanIsNew), the same chip as a New Journey in the index.
const RomanBand = ({ rows, tileBaseUrl, isNew = false }: { rows: RomanRow[]; tileBaseUrl: string; isNew?: boolean }) => {
  if (!rows.some((r) => r.live)) return null;
  return (
    <section className={styles.band} aria-labelledby="roman-title">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>
          Collections
          {isNew && (
            <span className={tags.new} data-testid="collection-new-tag">
              New
            </span>
          )}
        </p>
        <h2 id="roman-title" className={styles.heading}>
          Roman&rsquo;s first images
        </h2>
        <p className={styles.lede}>
          Six of the first images from NASA&rsquo;s Nancy Grace Roman Space Telescope, taken with its Wide Field Instrument, one
          Journey for each. The small square on an image
          is the patch of sky one Hubble ACS frame nominally covers. It compares sky area only.
        </p>
        <div className={styles.foot}>
          <Link className={styles.all} href="/roman/">
            See all of Roman&rsquo;s first images
            <LuArrowRight aria-hidden />
          </Link>
          <span className={styles.legend} aria-hidden>
            <i />= 1 Hubble (ACS) frame
          </span>
        </div>
      </div>
      <ol className={styles.cards}>
        {rows.map((row) => {
          const body = (
            <>
              <Frame row={row} tileBaseUrl={tileBaseUrl} />
              <div className={styles.meta}>
                <h3 className={styles.title}>
                  {row.title}
                </h3>
                {row.href ? (
                  <span className={styles.begin} aria-hidden>
                    Begin
                    <LuArrowRight />
                  </span>
                ) : (
                  <span className={styles.status}>Planned</span>
                )}
              </div>
              {row.frame && (
                <p className={styles.area}>
                  ≈ {row.frame.frames.value} Hubble frames (incl. black edges)
                </p>
              )}
            </>
          );
          return (
            <li key={row.no} className={styles.card} data-status={row.live ? "live" : "planned"}>
              {/* A live card is one link, so the whole card is the target. */}
              {row.href ? (
                <Link className={styles.link} href={row.href}>
                  {body}
                </Link>
              ) : (
                body
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default RomanBand;
