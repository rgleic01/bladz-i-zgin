import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "./GameStore";
import { SAVE_KEY } from "./save";
import { IDLE_MS, activeSince, drain, input, newClock, setVisible, tick } from "./playClock";

const T = 1_765_000_000_000;

class MemoryStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

describe("play clock", () => {
  it("counts time while visible and recently active", () => {
    const clock = newClock(T);
    tick(clock, T + 60_000);
    expect(drain(clock, T + 60_000)).toBe(60_000);
  });

  it("stops counting IDLE_MS after the last input, and resumes on input", () => {
    const clock = newClock(T);
    tick(clock, T + IDLE_MS + 10 * 60_000); // away for 13 minutes: only 3 count
    expect(clock.pending).toBe(IDLE_MS);
    input(clock, T + IDLE_MS + 10 * 60_000);
    tick(clock, T + IDLE_MS + 11 * 60_000);
    expect(clock.pending).toBe(IDLE_MS + 60_000);
  });

  it("doesn't count while the page is hidden; coming back counts as input", () => {
    const clock = newClock(T);
    setVisible(clock, false, T + 1000);
    tick(clock, T + 60 * 60_000);
    expect(drain(clock, T + 60 * 60_000)).toBe(1000);
    setVisible(clock, true, T + 60 * 60_000);
    expect(activeSince(clock, T + 60 * 60_000 + 5000)).toBe(5000);
  });

  it("never counts the same time twice", () => {
    const clock = newClock(T);
    tick(clock, T + 5000);
    tick(clock, T + 5000);
    input(clock, T + 5000);
    expect(drain(clock, T + 5000)).toBe(5000);
    expect(drain(clock, T + 5000)).toBe(0);
  });
});

describe("GameStore.updateQuietly", () => {
  it("saves without notifying subscribers", () => {
    const storage = new MemoryStorage();
    const store = new GameStore(storage, () => T);
    let calls = 0;
    store.subscribe(() => (calls += 1));
    store.updateQuietly((draft) => void (draft.counters.playMs += 15_000));
    expect(calls).toBe(0);
    expect(store.state.counters.playMs).toBe(15_000);
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? "{}").counters.playMs).toBe(15_000);
  });
});
