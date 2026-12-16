import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { accuracy, dailySeries, dayKey, logAnswer, totalTally } from "./answerLog";

const NOON = new Date(2026, 11, 16, 12).getTime();
const DAY = 86_400_000;

describe("answer log", () => {
  it("tallies answers per local day and skill", () => {
    const save = newSave(NOON);
    logAnswer(save, "listen", true, NOON);
    logAnswer(save, "listen", false, NOON);
    logAnswer(save, "read", true, NOON - DAY);
    expect(save.answers[dayKey(NOON)]).toEqual({ listen: { right: 1, total: 2 }, read: { right: 0, total: 0 } });
    expect(save.answers["2026-12-15"]?.read).toEqual({ right: 1, total: 1 });
  });

  it("gives a gap-free daily series and totals", () => {
    const save = newSave(NOON);
    logAnswer(save, "listen", true, NOON - 2 * DAY);
    logAnswer(save, "listen", true, NOON);
    logAnswer(save, "listen", false, NOON);
    const series = dailySeries(save, "listen", 3, NOON);
    expect(series.map((entry) => entry.day)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16"]);
    expect(series.map((entry) => entry.tally.total)).toEqual([1, 0, 2]);
    expect(totalTally(save, "listen")).toEqual({ right: 2, total: 3 });
    expect(totalTally(save, "listen", 1, NOON)).toEqual({ right: 1, total: 2 });
    expect(accuracy({ right: 0, total: 0 })).toBeNull();
    expect(accuracy({ right: 3, total: 4 })).toBe(0.75);
  });
});
