import { itemById } from "../battle/content";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { syncPlayer } from "./stats";

/*
 * The Area 3 arrest (docs/plans/polish-brief-area3.md, story beat 5): the town guard takes everything the
 * player carries. Quest items stay (the story needs them), banked grosze stay (that is what the skarbiec is
 * for), words stay („Mogą ci zabrać miecz, ale nie słowa”). Half the purse comes back with the heist (the guards drank the rest). The rest comes back
 * with the evidence-room heist, except what the guards sold to Boruta first: that is bought back by haggling.
 * Pure functions over the save, called inside gameStore.update().
 */

type State = DeepReadonly<SaveData> | SaveData;

/** Items the arrest never takes. */
function kept(itemId: string): boolean {
  return itemById.get(itemId)?.kind === "quest";
}

/**
 * Takes the player's things. `sellable`: items the guards sell to Boruta if the player has them (one of each;
 * the buyback haggles' items). Does nothing if he was already arrested and hasn't got his things back.
 * Returns what was taken (item counts, grosze), for the notice.
 */
export function confiscate(draft: SaveData, sellable: ReadonlySet<string>): { items: number; gold: number } {
  if (draft.confiscated && !draft.confiscated.returned) return { items: 0, gold: 0 };
  const items: Record<string, number> = {};
  const sold: Record<string, number> = { ...(draft.confiscated?.sold ?? {}) };
  let taken = 0;
  for (const [id, count] of Object.entries(draft.inventory)) {
    if (kept(id) || count <= 0) continue;
    taken += count;
    if (sellable.has(id)) {
      sold[id] = (sold[id] ?? 0) + 1;
      if (count > 1) items[id] = count - 1;
    } else items[id] = count;
    delete draft.inventory[id];
  }
  const gold = draft.player.gold;
  draft.confiscated = { items, equipment: { ...draft.equipment }, gold, sold, returned: false };
  draft.equipment = {};
  draft.player.gold = 0;
  syncPlayer(draft);
  return { items: taken, gold };
}

/** How much of the confiscated purse the heist gives back (rounded down). Enough to start buying gear back. */
export const HEIST_PURSE_SHARE = 0.5;

/**
 * The heist: everything not sold comes back, with part of the purse, and the gear he wore is put on again.
 * Returns the item ids that stay with Boruta and the grosze recovered.
 */
export function returnConfiscated(draft: SaveData): { sold: string[]; gold: number } {
  const taken = draft.confiscated;
  if (!taken || taken.returned) return { sold: [], gold: 0 };
  const gold = Math.floor(taken.gold * HEIST_PURSE_SHARE);
  draft.player.gold += gold;
  for (const [id, count] of Object.entries(taken.items)) draft.inventory[id] = (draft.inventory[id] ?? 0) + count;
  for (const [slot, id] of Object.entries(taken.equipment) as Array<[keyof SaveData["equipment"], string]>) {
    // Only gear that came back, and only into an empty slot (he may have picked up something in the jail).
    if ((draft.inventory[id] ?? 0) > 0 && !draft.equipment[slot]) draft.equipment[slot] = id;
  }
  taken.items = {};
  taken.returned = true;
  syncPlayer(draft);
  return { sold: soldItems(draft), gold };
}

/** What Boruta holds (sold by the guards) and can be bought back, once the player has his things back. */
export function soldItems(state: State): string[] {
  const taken = state.confiscated;
  if (!taken?.returned) return [];
  return Object.entries(taken.sold).filter(([, count]) => count > 0).map(([id]) => id);
}

/** A buyback deal: one of the item moves from Boruta back to the player. False if Boruta doesn't hold it. */
export function buyBack(draft: SaveData, itemId: string): boolean {
  const sold = draft.confiscated?.sold;
  if (!sold || !draft.confiscated?.returned || !(sold[itemId] > 0)) return false;
  sold[itemId] -= 1;
  if (sold[itemId] <= 0) delete sold[itemId];
  draft.inventory[itemId] = (draft.inventory[itemId] ?? 0) + 1;
  // Gear he wore at the arrest goes back on, if that slot is still empty.
  for (const [slot, id] of Object.entries(draft.confiscated.equipment) as Array<[keyof SaveData["equipment"], string]>) {
    if (id === itemId && !draft.equipment[slot]) draft.equipment[slot] = id;
  }
  syncPlayer(draft);
  return true;
}
