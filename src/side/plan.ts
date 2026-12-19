import type { Creature, LootEntry, ReadingsFile } from "./content";
import { rngFor, shuffleWith, weightedPick } from "./run";

/*
 * What this run puts where, drawn from the run seed. Pure: the same seed gives the
 * same plan, so reloading never reshuffles the world.
 */

/** Creature per slot on one map (slots left empty when there are fewer creatures than slots). */
export function creatureSlots(seed: number, mapKey: string, slots: readonly string[], all: readonly Creature[]): Map<string, Creature> {
  // A map belongs to one area, so its candidates are that area's appearances of each creature.
  const candidates = shuffleWith(all.filter((creature) => creature.maps.includes(mapKey) && creature.duel !== "haggle"), rngFor(seed, "creatures", mapKey));
  const order = shuffleWith(slots, rngFor(seed, "creature-slots", mapKey));
  const plan = new Map<string, Creature>();
  order.forEach((slot, index) => {
    const creature = candidates[index];
    if (creature) plan.set(slot, creature);
  });
  return plan;
}

/** The loot in one chest for this run. */
export function chestLoot(seed: number, chestKey: string, loot: readonly LootEntry[], rolls: number): LootEntry[] {
  const rng = rngFor(seed, "chest", chestKey);
  const picked: LootEntry[] = [];
  for (let roll = 0; roll < rolls; roll += 1) {
    // A reading is found at most once per chest.
    const entry = weightedPick(loot.filter((candidate) => !(candidate.reading && picked.includes(candidate))), rng);
    if (entry) picked.push(entry);
  }
  return picked;
}

/** One area's notice-board readings for this run, in the order its board shows them. */
export function boardPlan(seed: number, readings: ReadingsFile, area = 1): string[] {
  const onBoard = readings.readings.filter((entry) => entry.where === "board").map((entry) => entry.id);
  // Area 1 keeps its original draw key, so existing runs keep their board.
  return shuffleWith(onBoard, rngFor(seed, area === 1 ? "board" : `board@a${area}`)).slice(0, readings.board.perRun);
}

/** Flags that record side progress (all per run: a new game starts empty). */
export const sideFlags = {
  /** A creature's key (src/side/content.ts creatureKey): its id in Area 1, id@a<N> when it returns later. */
  creature: (key: string) => `creature-beaten:${key}`,
  chest: (mapKey: string, name: string) => `chest-opened:${mapKey}:${name}`,
  relicStage: (relicId: string) => `relic-stage:${relicId}`,
  /** The relic's `found` narration was shown (before stage 1). */
  relicFound: (relicId: string) => `relic-found:${relicId}`,
  board: (id: string) => `board-read:${id}`,
};
