// Judged at build time: the date is the build's UTC day (buildDate in src/weekly/pick.ts), so a
// tag can linger up to one weekly rebuild past newUntil.
export const isNew = (journey: { newUntil?: string }, buildDate: string) =>
  journey.newUntil !== undefined && buildDate <= journey.newUntil;
