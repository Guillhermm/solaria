import Link from "next/link";
import { LuArrowRight } from "react-icons/lu";
import type { ImageManifest, Journey, Source } from "@/content/types";
import { coverCrop, coverScale } from "@/home/thumbnail";
import { journeyModes, stopNumber } from "@/viewer/story";
import { formatInt } from "@/viewer/view";
import styles from "./JourneyIndex.module.css";

export interface JourneyEntry {
  journey: Journey;
  image: ImageManifest;
  source: Source;
  timeline?: boolean; // the Journey's set steps through dates
  isNew?: boolean; // tagged New on Home, decided at build time
}

// The thumbnail slot's shape: 10.5 by 4rem, or the content's width on a phone (JourneyIndex.module.css).
const SLOT_ASPECT = 10.5 / 4;

// Covering the slot from the image's center would cut off the tops of the pillars.
const POSITION: Record<string, string> = { "pillars-hubble-2014": "50% 25%" };

// Every image covers the slot (design.md 6.4). One with a black frame around its data (an
// orthorectified strip) does so from inside that data; any other from its center.
const Thumbnail = ({ image, base }: { image: ImageManifest; base: string }) => {
  const { tiles } = image;
  const crop = coverCrop(image.footprint, tiles, SLOT_ASPECT);
  const scale = coverScale(tiles, crop, SLOT_ASPECT).toFixed(2);
  return (
    // next/image cannot take a hand-made srcset.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading="lazy"
      decoding="async"
      sizes={`(max-width: 47.99rem) calc((100vw - 2rem) * ${scale}), calc(10.5rem * ${scale})`}
      srcSet={`${base}/thumbnail.jpg ${tiles.thumbnail.width}w, ${base}/preview.jpg ${tiles.preview.width}w`}
      src={`${base}/thumbnail.jpg`}
      width={tiles.thumbnail.width}
      height={tiles.thumbnail.height}
      alt=""
      style={
        crop
          ? {
              width: `${(tiles.width / crop.width) * 100}%`,
              height: `${(tiles.height / crop.height) * 100}%`,
              left: `${(-crop.x / crop.width) * 100}%`,
              top: `${(-crop.y / crop.height) * 100}%`,
            }
          : { objectPosition: POSITION[image.id] }
      }
    />
  );
};

// design.md 5.1: a list, not a card grid, so it holds one entry or forty. Filters and paging
// wait until there is more than one published Journey (home-about copy).
const JourneyIndex = ({ entries, tileBaseUrl }: { entries: JourneyEntry[]; tileBaseUrl: string }) => (
  <section id="journeys" className={styles.index} aria-labelledby="journeys-title">
    <h2 id="journeys-title" className={styles.heading}>
      Journeys
    </h2>
    {entries.length > 0 && (
      <ol className={styles.list}>
        {entries.map(({ journey, image, timeline, isNew }, i) => (
          <li key={journey.slug} className={styles.row}>
            <span className={styles.number}>{stopNumber(i)}</span>
            <span className={styles.frame} data-theme="dark">
              <Thumbnail image={image} base={`${tileBaseUrl}/${image.id}`} />
            </span>
            <div className={styles.body}>
              {/* The name is set whole: Chrome's computed name would put a space before a hidden
                  comma next to the inline-block tag ("Spot , New"). */}
              <h3 className={styles.title} aria-label={isNew ? `${journey.title}, New` : undefined}>
                {journey.title}
                {isNew && (
                  <span className={styles.new} data-testid="new-tag">
                    New
                  </span>
                )}
              </h3>
              <p className={styles.summary}>{journey.summary}</p>
              <p className={styles.meta}>
                {journey.stops.length} stops · {journeyModes(journey, timeline)} · {image.observatory.value}
              </p>
            </div>
            <p className={styles.size}>
              {formatInt(image.tiles.width)} × {formatInt(image.tiles.height)} px
            </p>
            <Link className={styles.begin} href={`/${journey.slug}/`} aria-label={`Begin ${journey.title}`}>
              Begin
              <LuArrowRight aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    )}
    {entries.length === 1 && (
      <div className={styles.note}>
        <h3>More journeys will appear here</h3>
        <p>A journey is listed once its image is tiled and its text has been checked against the source.</p>
      </div>
    )}
    {entries.length === 0 && (
      <div className={styles.note}>
        <h3>No journeys yet</h3>
        <p>
          Nothing is ready to show right now. Check the <Link href="/about/">About page</Link> for the sources Solaria uses.
        </p>
      </div>
    )}
  </section>
);

export default JourneyIndex;
