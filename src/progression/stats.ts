import { spellBonus } from "../codex/book";
import { battleContent, itemById, STAT_KEYS, type ItemContent, type Stats, type WeaponContent } from "../battle/content";
import type { DeepReadonly } from "../state/GameStore";
import { EQUIPMENT_SLOTS, type EquipmentSlot, type SaveData } from "../state/save";
import { LEVELS, MAX_LEVEL, type LevelRow } from "./content";
import { perkEffects } from "./perks";

/*
 * Levels and effective stats, as pure functions of the save.
 * xp is the source of truth for the level; the level's base stats come from
 * content/progression.json, and equipped items add their bonuses on top.
 * save.player.stats is only a cache of the current level's base stats, kept in
 * step by syncPlayer(); read effectiveStats() instead.
 */

type State = DeepReadonly<SaveData>;

export function levelForXp(xp: number): number {
  let level = 1;
  for (const row of LEVELS) if (xp >= row.xp) level = row.level;
  return level;
}

export function levelRow(level: number): LevelRow {
  return LEVELS[Math.min(Math.max(1, Math.floor(level)), MAX_LEVEL) - 1];
}

export function baseStats(level: number): Stats {
  const { maxHp, attack, defence, speed } = levelRow(level);
  return { maxHp, attack, defence, speed };
}

export type XpProgress = {
  level: number;
  /** XP earned since reaching this level. */
  into: number;
  /** XP between this level and the next; undefined at the maximum level. */
  span?: number;
};

export function xpProgress(xp: number): XpProgress {
  const level = levelForXp(xp);
  const into = xp - levelRow(level).xp;
  if (level >= MAX_LEVEL) return { level, into };
  return { level, into, span: levelRow(level + 1).xp - levelRow(level).xp };
}

/** The equipment slot an item goes in, or undefined if it can't be equipped. */
export function slotOf(item: ItemContent | undefined): EquipmentSlot | undefined {
  if (!item) return undefined;
  if (item.kind === "weapon") return item.sidearm ? undefined : "weapon";
  if (item.kind === "armour") return "armour";
  if (item.kind === "charm") return "charm";
  return undefined;
}

function owns(state: State, id: string): boolean {
  return (state.inventory[id] ?? 0) > 0;
}

/**
 * The item in each slot, if it is owned and fits the slot. A character with no
 * valid weapon equipped (e.g. a save from before equipment existed) uses their
 * first owned main weapon, so they can always fight.
 */
export function equipped(state: State): Partial<Record<EquipmentSlot, ItemContent>> {
  const result: Partial<Record<EquipmentSlot, ItemContent>> = {};
  for (const slot of EQUIPMENT_SLOTS) {
    const id = state.equipment[slot];
    const item = id ? itemById.get(id) : undefined;
    if (item && id && owns(state, id) && slotOf(item) === slot) result[slot] = item;
  }
  if (!result.weapon) {
    result.weapon = [...itemById.values()].find((item) => slotOf(item) === "weapon" && owns(state, item.id));
  }
  return result;
}

/** What the player can attack with: the equipped weapon, then any owned sidearms (the bow). */
export function battleWeapons(state: State): WeaponContent[] {
  const main = equipped(state).weapon;
  const unarmed = itemById.get(battleContent.player.unarmed);
  // No weapon equipped (taken at the arrest): bare fists.
  const weapons: WeaponContent[] = main?.kind === "weapon" ? [main] : unarmed?.kind === "weapon" ? [unarmed] : [];
  for (const item of itemById.values()) {
    if (item.kind === "weapon" && item.sidearm && owns(state, item.id)) weapons.push(item);
  }
  return weapons;
}

export function effectiveStats(state: State): Stats {
  const stats = baseStats(levelForXp(state.player.xp));
  for (const item of Object.values(equipped(state))) {
    const bonus = item && "bonus" in item ? item.bonus : undefined;
    for (const key of STAT_KEYS) stats[key] += bonus?.[key] ?? 0;
  }
  // Passive spells from complete Księga Słów sets (src/codex/book.ts).
  const spells = spellBonus(state);
  for (const key of STAT_KEYS) stats[key] += spells[key];
  // Level-up perks (src/progression/perks.ts).
  const perks = perkEffects(state).bonus;
  for (const key of STAT_KEYS) stats[key] += perks[key];
  stats.maxHp = Math.max(1, stats.maxHp);
  for (const key of STAT_KEYS) stats[key] = Math.max(0, stats[key]);
  return stats;
}

/** Updates the cached base stats and keeps HP within the effective maximum. Call inside store.update(). */
export function syncPlayer(draft: SaveData): void {
  draft.player.stats = baseStats(levelForXp(draft.player.xp));
  draft.player.hp = Math.min(Math.max(0, draft.player.hp), effectiveStats(draft).maxHp);
}

export type LevelUp = { from: number; to: number; before: Stats; after: Stats };

/**
 * Adds xp. On a level-up, current HP rises by the max HP gained (not a full heal).
 * Returns the level-up, if any. Call inside store.update().
 */
export function gainXp(draft: SaveData, xp: number): LevelUp | undefined {
  const from = levelForXp(draft.player.xp);
  const before = effectiveStats(draft);
  draft.player.xp += Math.max(0, xp);
  const to = levelForXp(draft.player.xp);
  const after = effectiveStats(draft);
  if (to > from) draft.player.hp += after.maxHp - before.maxHp;
  syncPlayer(draft);
  return to > from ? { from, to, before, after } : undefined;
}
