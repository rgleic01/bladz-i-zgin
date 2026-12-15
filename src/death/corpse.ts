import type { SaveData } from "../state/save";

/** Save flag holding the corpse: "<mapKey>|<x>|<y>|<gold>". A flag, so the save shape stays the same. */
export const CORPSE_FLAG = "corpse";

export type Corpse = { mapKey: string; x: number; y: number; gold: number };

export function readCorpse(flags: Readonly<Record<string, unknown>>): Corpse | undefined {
  const raw = flags[CORPSE_FLAG];
  if (typeof raw !== "string") return undefined;
  const [mapKey, x, y, gold] = raw.split("|");
  const numbers = [Number(x), Number(y), Number(gold)];
  if (!mapKey || numbers.some((n) => !Number.isFinite(n))) return undefined;
  return { mapKey, x: numbers[0], y: numbers[1], gold: numbers[2] };
}

/**
 * Failed Nawia trial: the carried grosze stays with the corpse where the player died.
 * An older corpse is replaced, so its grosze are lost for good. Returns that lost amount.
 */
export function dropGold(state: SaveData, at: { mapKey: string; x: number; y: number }): number {
  const lost = readCorpse(state.flags)?.gold ?? 0;
  const gold = state.player.gold;
  delete state.flags[CORPSE_FLAG];
  if (gold > 0) {
    state.flags[CORPSE_FLAG] = `${at.mapKey}|${Math.round(at.x)}|${Math.round(at.y)}|${gold}`;
    state.player.gold = 0;
  }
  return lost;
}

/** The upiór is beaten: the grosze come back. Returns the amount. */
export function recoverGold(state: SaveData): number {
  const corpse = readCorpse(state.flags);
  delete state.flags[CORPSE_FLAG];
  if (!corpse) return 0;
  state.player.gold += corpse.gold;
  return corpse.gold;
}

/** How Weles's trial went: passed, failed, or not held (a new player who has met no words). */
export type TrialOutcome = "passed" | "failed" | "none";

/**
 * Settles a death after the Nawia trial. Only a failed trial costs anything, and
 * only the carried grosze (dropped at the corpse). XP, items, equipment, quest
 * progress, flags, words and banked grosze are never touched. Returns grosze lost
 * for good (an older corpse's).
 */
export function settleDeath(state: SaveData, outcome: TrialOutcome, at: { mapKey: string; x: number; y: number }): number {
  return outcome === "failed" ? dropGold(state, at) : 0;
}
