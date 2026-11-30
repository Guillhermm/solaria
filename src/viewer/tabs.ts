import { MODES, type Mode } from "./url";

// A Journey page shows Story and Explore itself and links to the modes of its image's page, which
// links back to Story: both pages offer every mode, in one order (design.md D25).
export const tabsFor = (own: readonly Mode[], linked: readonly Mode[]): Mode[] =>
  MODES.filter((m) => own.includes(m) || linked.includes(m));

const stopKey = (slug: string) => `solaria:stop:${slug}`;

// The last stop shown, so Story on the image's page returns to it. Storage can be blocked or
// cleared; Story then opens on its first stop.
export const rememberStop = (slug: string, stop: number) => {
  try {
    window.sessionStorage.setItem(stopKey(slug), String(stop));
  } catch {
    return;
  }
};

export const rememberedStop = (slug: string): number => {
  try {
    const raw = window.sessionStorage.getItem(stopKey(slug));
    return raw !== null && /^\d+$/.test(raw) ? Number(raw) : 0;
  } catch {
    return 0;
  }
};
