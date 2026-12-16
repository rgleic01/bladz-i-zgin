import { sideFlags } from "../side/plan";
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

/** How Weles's trial went: passed, failed, or not held (a new player who has met no words). A paid ransom counts as passed. */
export type TrialOutcome = "passed" | "failed" | "none";

/** What dying on a map puts back (Rob, 2026-12-16): its creatures return and its relic gauntlet restarts. */
export type DeathMap = {
  /** Keys of the creatures placed on the map this run (beaten or not). */
  creatureKeys: readonly string[];
  /** The relic gauntlet with stages on this map, if any. */
  relic?: { id: string; stages: number };
};

/** Save flag: grosze a creature holds after a death (won back by beating it). */
export const purseFlag = (creatureKey: string): string => `creature-purse:${creatureKey}`;

/** Splits grosze among the creatures (earlier ones get the remainder). Returns the amount placed. */
export function scatterPurse(state: SaveData, amount: number, creatureKeys: readonly string[]): number {
  if (amount <= 0 || creatureKeys.length === 0) return 0;
  const share = Math.floor(amount / creatureKeys.length);
  let rest = amount - share * creatureKeys.length;
  for (const key of creatureKeys) {
    const extra = rest > 0 ? 1 : 0;
    rest -= extra;
    const now = Number(state.flags[purseFlag(key)] ?? 0);
    if (share + extra > 0) state.flags[purseFlag(key)] = now + share + extra;
  }
  return amount;
}

/** A creature is beaten: the grosze it held come back. Returns the amount. */
export function claimPurse(state: SaveData, creatureKey: string): number {
  const amount = Number(state.flags[purseFlag(creatureKey)] ?? 0);
  delete state.flags[purseFlag(creatureKey)];
  if (!(amount > 0)) return 0;
  state.player.gold += amount;
  return amount;
}

/** The creatures of the map come back and an unfinished relic gauntlet on it starts over. */
export function resetMap(state: SaveData, map: DeathMap): void {
  for (const key of map.creatureKeys) delete state.flags[sideFlags.creature(key)];
  if (map.relic) {
    const cleared = Number(state.flags[sideFlags.relicStage(map.relic.id)] ?? 0);
    if (cleared < map.relic.stages) delete state.flags[sideFlags.relicStage(map.relic.id)];
  }
}

export type DeathCost = {
  /** Grosze lost for good (an older corpse's). */
  lost: number;
  /** Grosze scattered among the map's creatures (a passed trial). */
  scattered: number;
};

/**
 * Settles a death after the Nawia trial (Rob, 2026-12-16). Every death resets the map's creatures
 * and its unfinished relic gauntlet. A failed trial drops all carried grosze at the corpse; a passed
 * one (or a paid ransom, or no trial) scatters `toll` of them among the map's creatures, to be won
 * back by duelling them again (lost if the map has none). XP, items, equipment, quest progress, words
 * and banked grosze are never touched.
 */
export function settleDeath(
  state: SaveData,
  outcome: TrialOutcome,
  at: { mapKey: string; x: number; y: number },
  map: DeathMap = { creatureKeys: [] },
  toll = 0.2,
): DeathCost {
  resetMap(state, map);
  if (outcome === "failed") return { lost: dropGold(state, at), scattered: 0 };
  const amount = Math.ceil(state.player.gold * toll);
  state.player.gold -= amount;
  return { lost: 0, scattered: scatterPurse(state, amount, map.creatureKeys) };
}
