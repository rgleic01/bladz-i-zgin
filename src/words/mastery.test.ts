import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { SAVE_KEY, migrate } from "../state/save";
import { dueWords as dueSelector, masteryStats as statsSelector, recentlyMissed as missedSelector, wordMastery } from "../state/selectors";
import {
  INTERVALS,
  MAX_LEVEL,
  applyResult,
  applySeen,
  dueWords,
  lemmaKey,
  masteryStats,
  recentlyMissed,
  type WordMap,
} from "./mastery";
import { recordResult, recordSeen } from "./record";

const NOW = 1_765_000_000_000;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

class FakeStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

describe("schedule", () => {
  it("creates a new word in box 0, due now, and counts later sightings without moving it", () => {
    const words: WordMap = {};
    applySeen(words, ["Lina", "lina", "szczyt"], NOW);
    expect(Object.keys(words).sort()).toEqual(["lina", "szczyt"]);
    expect(words.lina).toEqual({ box: 0, due: NOW, seen: 1, correct: 0, wrong: 0, lastSeen: NOW });

    applySeen(words, ["lina"], NOW + DAY);
    expect(words.lina).toMatchObject({ box: 0, due: NOW, seen: 2, lastSeen: NOW + DAY });
  });

  it("climbs one box per correct answer when due, with growing intervals", () => {
    const words: WordMap = {};
    applySeen(words, ["lina"], NOW);
    let now = NOW;
    for (let box = 1; box <= MAX_LEVEL; box += 1) {
      applyResult(words, ["lina"], true, now);
      expect(words.lina?.box).toBe(box);
      expect(words.lina?.due).toBe(now + (INTERVALS[box] ?? NaN));
      now = words.lina?.due ?? NaN;
    }
    applyResult(words, ["lina"], true, now);
    expect(words.lina?.box).toBe(MAX_LEVEL);
    expect(words.lina?.correct).toBe(MAX_LEVEL + 1);
  });

  it("does not promote a word answered again before it is due", () => {
    const words: WordMap = {};
    applyResult(words, ["lina"], true, NOW);
    applyResult(words, ["lina"], true, NOW + MINUTE);
    expect(words.lina).toMatchObject({ box: 1, due: NOW + 10 * MINUTE, correct: 2, seen: 1 });
  });

  it("drops a missed word to box 0, due now", () => {
    const words: WordMap = {};
    applyResult(words, ["lina"], true, NOW);
    applyResult(words, ["lina"], true, NOW + 10 * MINUTE);
    expect(words.lina?.box).toBe(2);
    applyResult(words, ["lina"], false, NOW + 2 * DAY);
    expect(words.lina).toMatchObject({ box: 0, due: NOW + 2 * DAY, wrong: 1, lastSeen: NOW + 2 * DAY });
  });

  it("normalises keys", () => {
    expect(lemmaKey("  Rywalizować ")).toBe("rywalizować");
    expect(lemmaKey("ŚWIECA")).toBe("świeca");
  });
});

describe("queries", () => {
  function sample(): WordMap {
    const words: WordMap = {};
    applySeen(words, ["nowe"], NOW);
    applyResult(words, ["dobre"], true, NOW); // box 1, due +10 min
    applyResult(words, ["złe"], false, NOW - DAY); // box 0, missed a day ago
    applyResult(words, ["świeże-złe"], false, NOW); // box 0, missed now
    applyResult(words, ["naprawione"], false, NOW - DAY);
    applyResult(words, ["naprawione"], true, NOW - DAY + 1); // missed, then right: box 1
    return words;
  }

  it("dueWords returns due words, weakest and most overdue first, capped at n", () => {
    const words = sample();
    expect(dueWords(words, NOW, 10).map((word) => word.lemma)).toEqual(["złe", "nowe", "świeże-złe", "naprawione"]);
    expect(dueWords(words, NOW, 2)).toHaveLength(2);
    expect(dueWords(words, NOW + 10 * MINUTE, 10).map((word) => word.lemma)).toContain("dobre");
  });

  it("recentlyMissed returns words whose last test was a miss, newest first", () => {
    const words = sample();
    expect(recentlyMissed(words, 10).map((word) => word.lemma)).toEqual(["świeże-złe", "złe"]);
    expect(recentlyMissed(words, 1).map((word) => word.lemma)).toEqual(["świeże-złe"]);
  });

  it("masteryStats counts levels, due words and accuracy", () => {
    const stats = masteryStats(sample(), NOW);
    expect(stats.total).toBe(5);
    expect(stats.byLevel).toEqual([3, 2, 0, 0, 0, 0]);
    expect(stats.mastered).toBe(0);
    expect(stats.due).toBe(4);
    expect(stats.tested).toBe(4);
    expect(stats.accuracy).toBeCloseTo(2 / 5);
    expect(masteryStats({}, NOW).accuracy).toBeNull();
  });
});

describe("through the store", () => {
  it("records via gameStore.update, persists, and survives a reload", () => {
    const storage = new FakeStorage();
    const store = new GameStore(storage, () => NOW);
    recordSeen(store, ["lina", "szczyt"], NOW);
    recordResult(store, ["lina"], false, NOW + 1);
    recordResult(store, ["szczyt"], true, NOW + 2);

    expect(wordMastery(store.state, "Lina")).toMatchObject({ box: 0, wrong: 1, seen: 1 });
    expect(missedSelector(store.state, 5).map((word) => word.lemma)).toEqual(["lina"]);
    expect(dueSelector(store.state, NOW + 2, 5).map((word) => word.lemma)).toEqual(["lina"]);
    expect(statsSelector(store.state, NOW + 2).byLevel[1]).toBe(1);

    const reloaded = migrate(JSON.parse(storage.getItem(SAVE_KEY) ?? "null"), NOW + 3);
    expect(reloaded.words).toEqual(store.state.words);
  });

  it("does not touch the store for an empty word list", () => {
    const store = new GameStore(new FakeStorage(), () => NOW);
    const before = store.state;
    recordSeen(store, [], NOW);
    recordResult(store, [], true, NOW);
    expect(store.state).toBe(before);
  });
});
