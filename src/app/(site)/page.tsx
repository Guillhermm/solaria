import type { Metadata } from "next";
import HomeHero from "@/components/home/HomeHero";
import InstrumentKey from "@/components/home/InstrumentKey";
import JourneyIndex, { type JourneyEntry } from "@/components/home/JourneyIndex";
import NewYearBand from "@/components/home/NewYearBand";
import RomanBand from "@/components/home/RomanBand";
import WeeklyDetail from "@/components/home/WeeklyDetail";
import { HERO_SLUG, homeOrder, isNew, listedOnHome } from "@/content/journey";
import { getContent } from "@/content/load";
import { resolveTileBase } from "@/content/tiles";
import { orderJourneys } from "@/kiosk/kiosk";
import { aimableStops, lensField } from "@/home/lens";
import { newYearImage } from "@/home/new-year";
import { homeCard } from "@/seo/home-card";
import { ROMAN_JOURNEY_SLUGS, romanIsNew, romanRows } from "@/roman/roman";
import JsonLd from "@/seo/JsonLd";
import { pageMetadata, SITE_DESCRIPTION, SITE_NAME, websiteJsonLd } from "@/seo/seo";
import { weeklyCard } from "@/weekly/card";
import { buildDate } from "@/weekly/pick";
import styles from "./page.module.css";

export const metadata: Metadata = pageMetadata({ path: "/", title: SITE_NAME, description: SITE_DESCRIPTION, image: homeCard() });

const entries = (): JourneyEntry[] => {
  const { journeys, images, sources, bandSets } = getContent();
  const today = buildDate(process.env, new Date());
  const ordered = orderJourneys(journeys, images);
  // The Roman Journeys are in the Roman band and on /roman, not in the list, and never New here.
  const listed = listedOnHome(ordered, ROMAN_JOURNEY_SLUGS);
  return ordered.flatMap((journey) => {
    // A Journey through a band set shows the band it opens on.
    const image = images.find((i) => i.id === (journey.stops[0]?.band ?? journey.imageId));
    const source = image && sources.find((s) => s.id === image.sourceId);
    const timeline = bandSets.find((b) => b.id === journey.bandSetId)?.axis === "date";
    return image && source ? [{ journey, image, source, timeline, isNew: isNew(journey, listed, today) }] : [];
  });
};

// "Andromeda, star by star" -> "Andromeda": the Journey's name before its tagline.
const shortTitle = (title: string) => title.split(",")[0].trim();

const Home = () => {
  const tileBaseUrl = resolveTileBase(process.env.TILE_BASE_URL);
  const list = entries();
  // The hero stays on Andromeda (HERO_SLUG), else the first Journey; the index leads with the New one.
  const first = list.find((e) => e.journey.slug === HERO_SLUG) ?? list[0];
  const today = buildDate(process.env, new Date());
  const listed = listedOnHome(list.map((e) => e.journey), ROMAN_JOURNEY_SLUGS);
  const indexed = homeOrder(listed, today).map((j) => list.find((e) => e.journey === j)!);
  const aimable = first ? aimableStops(first.journey.stops) : [];
  // design.md 15.3, W3: the week of the build; the card changes only when the site is rebuilt.
  const weekly = weeklyCard(getContent(), today);

  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      {first && aimable.length > 0 ? (
        <HomeHero
          eyebrow={`${shortTitle(first.journey.title)} · ${first.image.observatory.value} · ${first.journey.stops.length} stops`}
          journeySlug={first.journey.slug}
          stops={first.journey.stops}
          image={{ id: first.image.id, width: first.image.tiles.width, height: first.image.tiles.height, tiles: first.image.tiles }}
          tileBaseUrl={tileBaseUrl}
          credit={first.source.credit}
        />
      ) : (
        <h1 className={styles.plainTitle}>Fly into one giant image.</h1>
      )}
      <NewYearBand image={newYearImage(getContent(), today)} tileBaseUrl={tileBaseUrl} />
      <RomanBand rows={romanRows(getContent())} tileBaseUrl={tileBaseUrl} isNew={romanIsNew(getContent(), today)} />
      <JourneyIndex entries={indexed} tileBaseUrl={tileBaseUrl} />
      {weekly && <WeeklyDetail card={weekly} tileBaseUrl={tileBaseUrl} />}
      {first && aimable.length > 0 && (
        <InstrumentKey sample={lensField(first.journey.stops[aimable[0]], first.image.tiles)} />
      )}
    </>
  );
};

export default Home;
