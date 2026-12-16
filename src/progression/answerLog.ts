import type { DeepReadonly, GameStore } from "../state/GameStore";
import type { DayAnswers, SaveData, Tally } from "../state/save";

/*
 * Answers by skill and day, for the stats screen: listening accuracy over time (ROADMAP Phase 6).
 * Every scored listening or reading question calls recordAnswer once.
 */

export type Skill = "listen" | "read";

type State = DeepReadonly<SaveData> | SaveData;

/** Local calendar day, "YYYY-MM-DD". */
export function dayKey(now: number): string {
  const date = new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function logAnswer(draft: SaveData, skill: Skill, correct: boolean, now: number): void {
  const key = dayKey(now);
  const day = (draft.answers[key] ??= { listen: { right: 0, total: 0 }, read: { right: 0, total: 0 } });
  day[skill].total += 1;
  if (correct) day[skill].right += 1;
}

export function recordAnswer(store: GameStore, skill: Skill, correct: boolean, now = Date.now()): void {
  store.update((draft) => logAnswer(draft, skill, correct, now));
}

/** The last `days` days, oldest first, including days with no answers (total 0). */
export function dailySeries(state: State, skill: Skill, days: number, now: number): { day: string; tally: Tally }[] {
  const series: { day: string; tally: Tally }[] = [];
  const today = new Date(now);
  for (let back = days - 1; back >= 0; back -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back, 12);
    const day = dayKey(date.getTime());
    const entry = state.answers[day] as DayAnswers | undefined;
    series.push({ day, tally: entry ? { ...entry[skill] } : { right: 0, total: 0 } });
  }
  return series;
}

/** Sum over every logged day, or over the last `days` days. */
export function totalTally(state: State, skill: Skill, days?: number, now = Date.now()): Tally {
  const entries = days === undefined ? Object.values(state.answers) : dailySeries(state, skill, days, now).map(({ tally }) => ({ [skill]: tally }));
  return entries.reduce<Tally>(
    (sum, entry) => {
      const tally = (entry as Partial<Record<Skill, Tally>>)[skill];
      return tally ? { right: sum.right + tally.right, total: sum.total + tally.total } : sum;
    },
    { right: 0, total: 0 },
  );
}

export function accuracy(tally: Tally): number | null {
  return tally.total ? tally.right / tally.total : null;
}
