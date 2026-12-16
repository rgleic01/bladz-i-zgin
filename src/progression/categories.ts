import type { ItemContent } from "../battle/content";
import { progressionLabels } from "./content";

/** Item categories in the order the shop and inventory list them (labels: progression.json inventory.categories). */
export const ITEM_CATEGORIES = ["weapon", "armour", "charm", "consumable", "candle", "loot", "relic", "quest"] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export function categoryLabel(category: ItemCategory): string {
  return progressionLabels.inventory.categories[category];
}

/** Groups entries by their item's kind, in ITEM_CATEGORIES order; empty groups are left out. */
export function byCategory<T>(entries: readonly T[], itemOf: (entry: T) => ItemContent | undefined): Array<{ category: ItemCategory; entries: T[] }> {
  return ITEM_CATEGORIES.map((category) => ({ category, entries: entries.filter((entry) => itemOf(entry)?.kind === category) })).filter(
    (group) => group.entries.length > 0,
  );
}
