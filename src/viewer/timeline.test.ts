import { describe, expect, it } from "vitest";
import {
  frameObserved,
  dayNumber,
  railPriority,
  setFocus,
  fillHeightZoom,
  fadeMs,
  fitLabels,
  fractionOf,
  frameValueText,
  gaps,
  headlineDate,
  positionAt,
  railLabel,
  railPositions,
  spokenDate,
  timelineRail,
  yearMarks,
} from "./timeline";

// Synthetic dates, not a real set: near-yearly steps and one interval of about two years.
const DATES = ["2015-01-19", "2016-02-09", "2017-04-03", "2018-04-17", "2019-06-26", "2020-08-25", "2021-09-04", "2022-11-01", "2024-11-09", "2025-12-11"];
const DAYS = DATES.map(dayNumber);

describe("frameObserved", () => {
  it("gives the first day of an observation in days, and a one-month observation", () => {
    expect(frameObserved({ start: "2024-07-28", end: "2024-07-28" })).toBe("2024-07-28");
    expect(frameObserved({ start: "2020-08-24", end: "2020-08-25" })).toBe("2020-08-24");
    expect(frameObserved({ start: "2015-01", end: "2015-01" })).toBe("2015-01");
  });
  it("gives none for a period of months or a missing date, so the label stands", () => {
    expect(frameObserved({ start: "1985-12", end: "1986-11" })).toBeUndefined();
    expect(frameObserved(undefined)).toBeUndefined();
  });
});

describe("dayNumber", () => {
  it("counts whole UTC days, a month as its first day", () => {
    expect(dayNumber("1970-01-02")).toBe(1);
    expect(dayNumber("2024-03")).toBe(dayNumber("2024-03-01"));
    expect(dayNumber("2024-03-01") - dayNumber("2024-02-28")).toBe(2);
  });
});

describe("spokenDate", () => {
  it("reads a day and a month in words", () => {
    expect(spokenDate("2019-06-26")).toBe("26 June 2019");
    expect(spokenDate("2019-06")).toBe("June 2019");
  });
});

describe("railPositions", () => {
  it("places frames in proportion to time, first at 0 and last at 1", () => {
    const at = railPositions(DAYS)!;
    expect(DAYS[9] - DAYS[0]).toBe(3979);
    expect(at[0]).toBe(0);
    expect(at[9]).toBe(1);
    expect(at[4]).toBeCloseTo(1619 / 3979, 12); // 2015-01-19 to 2019-06-26, counted by hand
    expect(at.every((v, i) => i === 0 || v > at[i - 1])).toBe(true);
  });

  it("gives up on a missing date, dates out of order or a single frame", () => {
    expect(railPositions([1, null, 3])).toBeNull();
    expect(railPositions([1, 3, 3])).toBeNull();
    expect(railPositions([3, 1])).toBeNull();
    expect(railPositions([1])).toBeNull();
  });
});

describe("gaps", () => {
  it("finds intervals over 1.5 times the median and their length in days", () => {
    expect(gaps(DAYS)).toEqual([{ from: 7, days: 739 }]);
  });

  it("finds none on an even series, or with too few intervals to compare", () => {
    expect(gaps([0, 10, 20, 30])).toEqual([]);
    expect(gaps([0, 100])).toEqual([]);
  });

  it("uses the median, so one long interval does not hide another", () => {
    expect(gaps([0, 10, 20, 30, 60, 70, 100])).toEqual([
      { from: 3, days: 30 },
      { from: 5, days: 30 },
    ]);
  });
});

describe("yearMarks", () => {
  it("marks each first of January strictly inside the range", () => {
    const marks = yearMarks(DAYS[0], DAYS[9]);
    expect(marks).toHaveLength(10);
    expect(marks[0]).toBeCloseTo((dayNumber("2016-01-01") - DAYS[0]) / 3979, 6);
    expect(yearMarks(dayNumber("2020-01-01"), dayNumber("2020-12-31"))).toEqual([]);
  });
});

describe("positionAt and fractionOf", () => {
  const at = [0, 0.1, 0.5, 1];

  it("maps a fraction of the rail to a position, linear between frames", () => {
    expect(positionAt(0, at)).toBe(0);
    expect(positionAt(0.05, at)).toBeCloseTo(0.5);
    expect(positionAt(0.1, at)).toBeCloseTo(1);
    expect(positionAt(0.3, at)).toBeCloseTo(1.5);
    expect(positionAt(0.75, at)).toBeCloseTo(2.5);
    expect(positionAt(1, at)).toBe(3);
  });

  it("clamps outside the rail", () => {
    expect(positionAt(-0.2, at)).toBe(0);
    expect(positionAt(1.4, at)).toBe(3);
  });

  it("are inverses", () => {
    for (const p of [0, 0.25, 1, 1.7, 2.2, 3]) expect(positionAt(fractionOf(p, at), at)).toBeCloseTo(p);
  });
});

describe("frameValueText", () => {
  it("says the date, the frame and whether it has a note", () => {
    expect(frameValueText("26 June 2019", 4, 10, true)).toBe("26 June 2019, frame 5 of 10, has a note");
    expect(frameValueText("4 September 2021", 6, 10, false)).toBe("4 September 2021, frame 7 of 10");
  });
});

describe("fadeMs", () => {
  it("lasts 0.8 s per year of real time", () => {
    expect(fadeMs(365.25)).toBe(800);
    expect(fadeMs(739)).toBe(1619);
  });
});

describe("timelineRail", () => {
  const frames = DATES.map((d, i) => ({ label: d.slice(0, 4), observed: d, caveat: i === 4 ? "A caveat." : undefined }));

  it("builds positions, the gap, year marks, fades and stops from the dates", () => {
    const rail = timelineRail(frames);
    expect(rail.at).toHaveLength(10);
    expect(rail.gaps).toEqual([{ from: 7, days: 739 }]);
    expect(rail.years).toHaveLength(10);
    expect(rail.fades).toHaveLength(9);
    expect(rail.fades[7]).toBe(1619);
    expect(rail.stops[4]).toEqual({ label: "2019", date: "2019-06-26", note: true, valueText: "26 June 2019, frame 5 of 10, has a note" });
    expect(rail.stops[0].valueText).toBe("19 January 2015, frame 1 of 10");
  });

  it("keeps even columns when a frame has no date, and reads its label", () => {
    const rail = timelineRail([{ label: "A", observed: "2020-01-01" }, { label: "B" }]);
    expect(rail.at).toBeNull();
    expect(rail.gaps).toEqual([]);
    expect(rail.years).toEqual([]);
    expect(rail.fades).toEqual([800]);
    expect(rail.stops[1].valueText).toBe("B, frame 2 of 2");
  });
});

describe("railLabel", () => {
  it("names a dated frame by its year, once per year", () => {
    const frames = [
      { label: "2019-06-26", observed: "2019-06-26" },
      { label: "2019-11-02", observed: "2019-11-02" },
      { label: "2020-08-24", observed: "2020-08-24" },
    ];
    expect(frames.map((_, i) => railLabel(frames, i))).toEqual(["2019", "", "2020"]);
  });

  it("keeps an undated frame's own label", () => {
    expect(railLabel([{ label: "Before" }, { label: "After" }], 1)).toBe("After");
  });
});

describe("headlineDate", () => {
  it("adds the date only when the title does not already say it", () => {
    expect(headlineDate("Jupiter map, 2015-01-19", "2015-01-19")).toBeNull();
    expect(headlineDate("Jupiter map", "2015-01-19")).toBe("2015-01-19");
    expect(headlineDate("Jupiter map")).toBeNull();
  });
});

describe("fitLabels", () => {
  const box = (left: number, right: number, priority: number) => ({ left, right, priority });

  it("keeps labels that leave the gap between them", () => {
    expect(fitLabels([box(0, 4, 1), box(5, 9, 3), box(10, 14, 1)], 1)).toEqual([true, true, true]);
  });

  it("drops the lower priority one of two that would touch", () => {
    expect(fitLabels([box(0, 4, 1), box(4.5, 8, 0), box(20, 24, 1)], 1)).toEqual([false, true, true]);
    expect(fitLabels([box(0, 4, 3), box(4.5, 8, 2)], 1)).toEqual([false, true]);
  });

  it("prefers the earlier of two with the same priority, and skips empty boxes", () => {
    expect(fitLabels([box(0, 4, 3), box(3, 7, 3), box(9, 9, 0)], 0)).toEqual([true, false, false]);
  });
});

describe("railPriority", () => {
  const edges = new Set([6, 7]);
  it("keeps both ends first, then the current frame, then the years either side of a gap", () => {
    expect(railPriority(0, 4, 10, edges)).toBe(-1);
    expect(railPriority(9, 9, 10, edges)).toBe(-1);
    expect(railPriority(4, 4, 10, edges)).toBe(0);
    expect(railPriority(6, 4, 10, edges)).toBe(1);
    expect(railPriority(2, 4, 10, edges)).toBe(3);
  });
});

describe("setFocus", () => {
  const stops = (zs: number[]) => zs.map((z, i) => ({ viewport: { x: 10 * i, y: 20 * i, z } }));
  it("takes the first close-up stop of a Journey through the set", () => {
    const journeys = [{ bandSetId: "other", stops: stops([2]) }, { bandSetId: "set", stops: stops([1, 1, 3, 4]) }];
    expect(setFocus(journeys, "set")).toEqual({ x: 20, y: 40 });
  });

  it("is null without such a Journey or stop", () => {
    expect(setFocus([{ stops: stops([2]) }], "set")).toBeNull();
    expect(setFocus([{ bandSetId: "set", stops: stops([1]) }], "set")).toBeNull();
  });
});

describe("fillHeightZoom", () => {
  it("zooms a wide image until it fills a tall frame's height", () => {
    // A 2:1 image in a 100 x 200 frame fits at 50 px tall; filling 200 px takes 4 times that.
    expect(fillHeightZoom({ width: 100, height: 200 }, { width: 2000, height: 1000 })).toBe(4);
  });

  it("stays at the fit when the height already fills", () => {
    expect(fillHeightZoom({ width: 400, height: 100 }, { width: 2000, height: 1000 })).toBe(1);
  });
});
