import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { INSCRIBE_LEVEL, newSave } from "../state/save";
import { recordResult } from "../words/record";
import { INTERVALS, PLAY_INTERVALS } from "../words/mastery";
import { inscribe, inscribedSince, isInscribed, uninscribe } from "./inscribe";

const NOW = 1_765_000_000_000;

class MemoryStorage implements KeyValueStorage {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

/** Answers `lemma` correctly each time it is due, until it reaches `box`. Returns the time after the last answer. */
function climb(store: GameStore, lemma: string, box: number, start: number): number {
  let t = start;
  while ((store.state.words[lemma]?.box ?? 0) < box) {
    recordResult(store, [lemma], true, t);
    t = (store.state.words[lemma]?.due ?? t) + 1;
  }
  return t;
}

describe("inscribe", () => {
  it("inscribes words at the inscribe level only, once", () => {
    const save = newSave(NOW);
    save.words.dom = { box: INSCRIBE_LEVEL, due: NOW, seen: 3, correct: 3, wrong: 0, lastSeen: NOW };
    save.words.las = { box: INSCRIBE_LEVEL - 1, due: NOW, seen: 2, correct: 2, wrong: 0, lastSeen: NOW };
    expect(inscribe(save, ["Dom", "las", "nieznane"], NOW)).toEqual(["dom"]);
    expect(inscribe(save, ["dom"], NOW + 5)).toEqual([]);
    expect(save.codex.inscribed).toEqual({ dom: NOW });
  });

  it("uninscribe takes a word back (Weles's bargain)", () => {
    const save = newSave(NOW);
    save.codex.inscribed.dom = NOW;
    expect(uninscribe(save, "Dom")).toBe(true);
    expect(uninscribe(save, "dom")).toBe(false);
    expect(isInscribed(save, "dom")).toBe(false);
  });

  it("lists words inscribed after a time, oldest first", () => {
    const save = newSave(NOW);
    save.codex.inscribed = { b: NOW + 2, a: NOW + 1, old: NOW - 1 };
    expect(inscribedSince(save, NOW)).toEqual(["a", "b"]);
  });
});

describe("recordResult inscribes", () => {
  it("can inscribe within one session by play time alone (about 35 minutes of play)", () => {
    const store = new GameStore(new MemoryStorage(), () => NOW);
    let wall = NOW;
    let play = 0;
    // Answer whenever the word is due by the play clock; the wall clock moves only as fast as play.
    while ((store.state.words.ogień?.box ?? 0) < INSCRIBE_LEVEL) {
      recordResult(store, ["ogień"], true, wall, play);
      const next = store.state.words.ogień!.duePlay ?? play;
      wall += next - play + 1;
      play = next + 1;
    }
    expect(isInscribed(store.state, "ogień")).toBe(true);
    // Inscribed at the third correct answer: after 5 + 30 minutes of play, well within an hour of wall time.
    const inscribedAt = store.state.codex.inscribed.ogień! - NOW;
    expect(inscribedAt).toBeGreaterThanOrEqual(PLAY_INTERVALS[1]! + PLAY_INTERVALS[2]!);
    expect(inscribedAt).toBeLessThan(60 * 60_000);
  });

  it("writes a word in when it reaches the level, and keeps it after a miss", () => {
    const store = new GameStore(new MemoryStorage(), () => NOW);
    // Before the level: not inscribed.
    let t = climb(store, "pochodnia", INSCRIBE_LEVEL - 1, NOW);
    expect(isInscribed(store.state, "pochodnia")).toBe(false);
    t = climb(store, "pochodnia", INSCRIBE_LEVEL, t);
    expect(isInscribed(store.state, "pochodnia")).toBe(true);
    // Reaching it takes at least the first intervals (10 minutes + 1 day for level 3).
    const needed = INTERVALS.slice(1, INSCRIBE_LEVEL).reduce((sum, ms) => sum + ms, 0);
    expect(store.state.codex.inscribed.pochodnia! - NOW).toBeGreaterThanOrEqual(needed);
    // A miss resets the review box but not the codex.
    recordResult(store, ["pochodnia"], false, t + 1);
    expect(store.state.words.pochodnia?.box).toBe(0);
    expect(isInscribed(store.state, "pochodnia")).toBe(true);
  });
});
