// Judged at build time: the date is the build's UTC day (buildDate in src/weekly/pick.ts), so a
// tag can linger up to one weekly rebuild past its last day.
export const NEW_WINDOW_DAYS = 30;

type Dated = { slug: string; publishedOn?: string };

const DAY_MS = 86_400_000;
const days = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;

// The one New Journey: the latest publishedOn, while the build date is 0 to NEW_WINDOW_DAYS days
// after it (inclusive). Ties go to the first in `journeys`. A date in the future is not new yet.
export const newJourney = <J extends Dated>(journeys: readonly J[], buildDate: string): J | undefined => {
  let latest: J | undefined;
  for (const j of journeys) {
    if (j.publishedOn !== undefined && (latest === undefined || j.publishedOn > latest.publishedOn!)) latest = j;
  }
  if (!latest) return undefined;
  const age = days(buildDate) - days(latest.publishedOn!);
  return age >= 0 && age <= NEW_WINDOW_DAYS ? latest : undefined;
};

export const isNew = (journey: Dated, journeys: readonly Dated[], buildDate: string) =>
  newJourney(journeys, buildDate)?.slug === journey.slug;

// Home's Journeys list leaves out the Journeys Home shows elsewhere (the Roman band, design.md 16).
// The New Journey is chosen among the listed ones only: pass this list to newJourney, isNew and homeOrder.
export const listedOnHome = <J extends { slug: string }>(ordered: readonly J[], shownElsewhere: readonly string[]): J[] =>
  ordered.filter((j) => !shownElsewhere.includes(j.slug));

// Home's order: the New Journey first, the rest in the order given.
export const homeOrder = <J extends Dated>(ordered: readonly J[], buildDate: string): J[] => {
  const fresh = newJourney(ordered, buildDate);
  return fresh ? [fresh, ...ordered.filter((j) => j !== fresh)] : [...ordered];
};

// The Home hero stays on Andromeda: its poster text and layout are written for that image. A
// larger image leading Home's order (K5) does not move it; without Andromeda, the first one does.
export const HERO_SLUG = "andromeda";

export const heroJourney = <J extends { slug: string }>(ordered: readonly J[]): J | undefined =>
  ordered.find((j) => j.slug === HERO_SLUG) ?? ordered[0];
