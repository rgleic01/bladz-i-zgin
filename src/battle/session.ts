import type { DeepReadonly, GameStore } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { battleContent, enemyById, itemById, skillById, type EnemyContent } from "./content";
import type { AttackDef, BattleResult, BattleSetup, ItemDef } from "./engine";

/*
 * Glue between the save and the battle engine: builds a BattleSetup from the
 * player's state and content, and writes a BattleResult back into the store.
 */

const STARTER_KIT_FLAG = "starter-kit";

export function weaknessFlag(enemyId: string, damageType: string): string {
  return `weak:${enemyId}:${damageType}`;
}

/** Gives a new character their starting weapons and items, once. */
export function ensureStarterKit(store: GameStore): void {
  if (store.state.flags[STARTER_KIT_FLAG]) return;
  store.update((state) => {
    for (const id of battleContent.player.starterWeapons) state.inventory[id] = Math.max(1, state.inventory[id] ?? 0);
    for (const [id, count] of Object.entries(battleContent.player.starterItems)) {
      state.inventory[id] = (state.inventory[id] ?? 0) + count;
    }
    state.flags[STARTER_KIT_FLAG] = true;
  });
}

/** The enemy plus its companions, in battle order. */
export function encounterEnemies(enemyId: string): EnemyContent[] {
  const leader = enemyById.get(enemyId);
  if (!leader) throw new Error(`Unknown enemy: ${enemyId}`);
  return [leader, ...(leader.companions ?? []).map((id) => enemyById.get(id) as EnemyContent)];
}

export function buildBattleSetup(enemyId: string, state: DeepReadonly<SaveData>): BattleSetup {
  const enemies = encounterEnemies(enemyId);
  const weapons: AttackDef[] = [];
  const items: { def: ItemDef; count: number }[] = [];
  for (const [id, count] of Object.entries(state.inventory)) {
    const item = itemById.get(id);
    if (!item || count < 1) continue;
    if (item.kind === "weapon") weapons.push({ id, name: item.name, type: item.type, power: item.power, hits: item.hits });
    if (item.kind === "consumable") items.push({ def: { id, name: item.name, heal: item.heal, energy: item.energy }, count });
  }
  if (weapons.length === 0) throw new Error("The player has no weapon.");

  const known = new Set<string>();
  for (const enemy of enemies) {
    for (const type of enemy.weaknesses) if (state.flags[weaknessFlag(enemy.id, type)]) known.add(`${enemy.id}:${type}`);
  }

  const { stats } = state.player;
  return {
    player: {
      name: battleContent.player.name,
      hp: Math.max(1, Math.min(state.player.hp, stats.maxHp)),
      maxHp: stats.maxHp,
      attack: stats.attack,
      defence: stats.defence,
      speed: stats.speed,
      energy: battleContent.player.startEnergy,
      maxEnergy: battleContent.player.maxEnergy,
      weapons,
      skills: battleContent.player.skills.map((id) => skillById.get(id) as AttackDef),
      items,
    },
    enemies,
    knownWeaknesses: known,
    canFlee: !enemies.some((enemy) => enemy.boss),
    fleeChance: battleContent.fleeChance,
  };
}

/**
 * Saves the outcome. Until the death system (kapliczki, Nawia) exists, a loss
 * simply restores full HP; the world scene decides where the player reappears.
 */
export function applyBattleResult(store: GameStore, result: BattleResult): void {
  store.update((state) => {
    for (const [id, used] of Object.entries(result.itemsUsed)) {
      const left = (state.inventory[id] ?? 0) - used;
      if (left > 0) state.inventory[id] = left;
      else delete state.inventory[id];
    }
    for (const key of result.revealed) {
      const [enemyId, type] = key.split(":");
      state.flags[weaknessFlag(enemyId, type)] = true;
    }
    if (result.outcome === "lost") {
      state.player.hp = state.player.stats.maxHp;
      return;
    }
    state.player.hp = result.playerHp;
    if (result.outcome === "won") {
      state.player.xp += result.xp;
      state.player.gold += result.gold;
      for (const [id, count] of Object.entries(result.loot)) state.inventory[id] = (state.inventory[id] ?? 0) + count;
    }
  });
}
