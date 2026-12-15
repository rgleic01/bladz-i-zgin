import type { GameStore } from "../state/GameStore";

/*
 * The run seed: one random number per new game, kept in flags["run-seed"].
 * Everything that should differ between playthroughs (story-quest variants, which
 * creatures roam where, chest loot, notice-board readings) is drawn from it, so a
 * run stays the same across reloads and changes after "Zacznij od nowa".
 */

export const RUN_SEED_FLAG = "run-seed";

/** A random number in [0, 1), like Math.random. */
export type Rng = () => number;

/** Gives the save a run seed if it has none (new game, or a save from before seeds). */
export function ensureRunSeed(store: GameStore, random: () => number = Math.random): number {
  const existing = store.state.flags[RUN_SEED_FLAG];
  if (typeof existing === "number") return existing;
  const seed = Math.floor(random() * 2 ** 31);
  store.update((draft) => {
    draft.flags[RUN_SEED_FLAG] = seed;
  });
  return seed;
}

export function runSeed(flags: Readonly<Record<string, boolean | number | string>>): number {
  const seed = flags[RUN_SEED_FLAG];
  return typeof seed === "number" ? seed : 0;
}

/** mulberry32: small, fast, good enough for shuffles. */
export function seededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An rng for one decision in this run, e.g. rngFor(seed, "variant", "a1-q3"). Same inputs, same draws. */
export function rngFor(seed: number, ...keys: string[]): Rng {
  let hash = seed >>> 0;
  for (const char of keys.join("\u0000")) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  return seededRng(hash);
}

export function shuffleWith<T>(values: readonly T[], rng: Rng): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(rng() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

/** Weighted pick; entries with weight <= 0 are never picked. */
export function weightedPick<T extends { weight: number }>(entries: readonly T[], rng: Rng): T | undefined {
  const total = entries.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
  let roll = rng() * total;
  for (const entry of entries) {
    roll -= Math.max(0, entry.weight);
    if (entry.weight > 0 && roll < 0) return entry;
  }
  return undefined;
}
