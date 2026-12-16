import { describe, expect, it } from "vitest";
import { applyResult, dueWords, isDue, masteryStats, PLAY_INTERVALS, INTERVALS, type WordMap } from "./mastery";

const NOW = 1_765_000_000_000;
const MIN = 60_000;

describe("spaced repetition on two clocks", () => {
  it("sets both due points on a correct answer and both to now on a miss", () => {
    const words: WordMap = {};
    applyResult(words, ["las"], true, NOW, 1000);
    expect(words.las).toMatchObject({ box: 1, due: NOW + INTERVALS[1]!, duePlay: 1000 + PLAY_INTERVALS[1]! });
    applyResult(words, ["las"], false, NOW + 1, 2000);
    expect(words.las).toMatchObject({ box: 0, due: NOW + 1, duePlay: 2000 });
  });

  it("is due by play time without wall time passing, and by wall time without play", () => {
    const words: WordMap = {};
    applyResult(words, ["las"], true, NOW, 0);
    applyResult(words, ["las"], true, NOW + PLAY_INTERVALS[1]!, PLAY_INTERVALS[1]!); // box 2, by play time
    const word = words.las!;
    expect(word.box).toBe(2);
    // Play time alone: 30 minutes of play, only 30 minutes of wall time (calendar step is 1 day).
    const play = PLAY_INTERVALS[1]! + PLAY_INTERVALS[2]!;
    expect(isDue(word, NOW + 40 * MIN, play)).toBe(true);
    expect(isDue(word, NOW + 40 * MIN, play - 1)).toBe(false);
    // Wall time alone: a day later with no play at all.
    expect(isDue(word, word.due, 0)).toBe(true);
    // Without a play time, only the wall clock counts (old callers).
    expect(isDue(word, NOW + 40 * MIN)).toBe(false);
  });

  it("does not promote before either clock says due", () => {
    const words: WordMap = {};
    applyResult(words, ["las"], true, NOW, 0);
    applyResult(words, ["las"], true, NOW + MIN, MIN); // 1 minute: not due by either clock
    expect(words.las!.box).toBe(1);
    expect(words.las!.correct).toBe(2);
  });

  it("keeps words without a play due point (old saves) on the wall clock", () => {
    const words: WordMap = { dom: { box: 2, due: NOW + INTERVALS[2]!, seen: 2, correct: 2, wrong: 0, lastSeen: NOW } };
    expect(isDue(words.dom!, NOW, 10 * 60 * MIN)).toBe(false);
    applyResult(words, ["dom"], true, NOW + INTERVALS[2]!, 10 * 60 * MIN);
    expect(words.dom).toMatchObject({ box: 3, duePlay: 10 * 60 * MIN + PLAY_INTERVALS[3]! });
  });

  it("counts play-due words in dueWords and masteryStats", () => {
    const words: WordMap = {};
    applyResult(words, ["las"], true, NOW, 0);
    expect(dueWords(words, NOW + MIN, 10, 0)).toHaveLength(0);
    expect(dueWords(words, NOW + MIN, 10, PLAY_INTERVALS[1]!).map((w) => w.lemma)).toEqual(["las"]);
    expect(masteryStats(words, NOW + MIN, PLAY_INTERVALS[1]!).due).toBe(1);
  });
});
