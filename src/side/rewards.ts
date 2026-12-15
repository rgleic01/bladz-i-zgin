import { itemById } from "../battle/content";
import { gainXp } from "../progression/stats";
import type { Rewards } from "../quests/content";
import { giveItem } from "../quests/engine";
import type { SaveData } from "../state/save";
import { formatMoney } from "../ui/money";

export type Granted = { money: number; xp: number; items: Array<{ item: string; count: number }>; levelUp?: number };

/** Pays rewards into the save (inside gameStore.update). */
export function grantRewards(draft: SaveData, rewards: Rewards): Granted {
  const money = rewards.money ?? 0;
  const xp = rewards.xp ?? 0;
  draft.player.gold += money;
  const levelUp = xp > 0 ? gainXp(draft, xp) : undefined;
  const items = rewards.items ?? [];
  for (const { item, count } of items) giveItem(draft, item, count);
  return { money, xp, items, levelUp: levelUp?.to };
}

/** "15 gr, 20 XP, Zioła lecznicze ×2" */
export function rewardList(rewards: Pick<Granted, "money" | "xp" | "items">): string {
  return [
    rewards.money ? formatMoney(rewards.money) : "",
    rewards.xp ? `${rewards.xp} XP` : "",
    ...rewards.items.map(({ item, count }) => `${itemById.get(item)?.name ?? item}${count > 1 ? ` ×${count}` : ""}`),
  ]
    .filter(Boolean)
    .join(", ");
}
