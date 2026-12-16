import { battleContent, damageTypeById, STAT_KEYS, type ItemContent } from "../battle/content";
import { progressionLabels } from "../progression/content";
import { playbackLabels } from "../progression/candles";

/** One-line summary of what an item does, e.g. "Topór · Moc 7 · Szybkość −1". Labels come from content. */
export function itemSummary(item: ItemContent): string {
  const stats = progressionLabels.stats;
  const parts: string[] = [];
  if (item.kind === "weapon") {
    const type = damageTypeById.get(item.type)?.name;
    if (type && type !== item.name) parts.push(type);
    parts.push(`${progressionLabels.inventory.power} ${item.power}${item.hits && item.hits > 1 ? ` ×${item.hits}` : ""}`);
  }
  if (item.kind === "consumable") {
    if (item.heal) parts.push(`${stats.maxHp} +${item.heal}`);
    if (item.energy) parts.push(`${battleContent.labels.energy} +${item.energy}`);
  }
  if (item.kind === "candle") parts.push(playbackLabels.candleItem);
  if ("bonus" in item && item.bonus) {
    for (const key of STAT_KEYS) {
      const value = item.bonus[key];
      if (value) parts.push(`${stats[key]} ${value > 0 ? "+" : "−"}${Math.abs(value)}`);
    }
  }
  return parts.join(" · ");
}
