import { unlockedSkills } from "../codex/book";
import type { DeepReadonly, GameStore } from "../state/GameStore";
import { baseStats, battleWeapons, effectiveStats, gainXp, levelForXp, slotOf, syncPlayer, type LevelUp } from "../progression/stats";
import { perkEffects } from "../progression/perks";
import type { SaveData } from "../state/save";
import { battleContent, companionById, enemyById, itemById, MIRROR_STATS, skillById, type EnemyContent, type MirrorStat, type Stats } from "./content";
import { partyMembers } from "../party/campfire";
import type { AttackDef, BattleResult, BattleSetup, CompanionSetup, ItemDef } from "./engine";

/*
 * Glue between the save and the battle engine: builds a BattleSetup from the
 * player's state and content, and writes a BattleResult back into the store.
 */

const STARTER_KIT_FLAG = "starter-kit";

export function weaknessFlag(enemyId: string, damageType: string): string {
  return `weak:${enemyId}:${damageType}`;
}

/**
 * Gives a new character their starting weapons and items, once, and puts the
 * first starter weapon in the weapon slot if that slot is empty.
 */
export function ensureStarterKit(store: GameStore): void {
  if (store.state.flags[STARTER_KIT_FLAG] && store.state.equipment.weapon) return;
  store.update((state) => {
    if (!state.flags[STARTER_KIT_FLAG]) {
      for (const id of battleContent.player.starterWeapons) state.inventory[id] = Math.max(1, state.inventory[id] ?? 0);
      for (const [id, count] of Object.entries(battleContent.player.starterItems)) {
        state.inventory[id] = (state.inventory[id] ?? 0) + count;
      }
      state.flags[STARTER_KIT_FLAG] = true;
    }
    if (!state.equipment.weapon) {
      const main = battleContent.player.starterWeapons.find((id) => slotOf(itemById.get(id)) === "weapon" && (state.inventory[id] ?? 0) > 0);
      if (main) state.equipment.weapon = main;
    }
    syncPlayer(state);
  });
}

/** The enemy plus its companions, in battle order. */
export function encounterEnemies(enemyId: string): EnemyContent[] {
  const leader = enemyById.get(enemyId);
  if (!leader) throw new Error(`Unknown enemy: ${enemyId}`);
  return [leader, ...(leader.companions ?? []).map((id) => enemyById.get(id) as EnemyContent)];
}

type MirrorStats = Record<MirrorStat, number>;

/** What mirrored enemies compare against: player stats, with attack including the main weapon's power. */
function mirrorStats(stats: Stats, weaponPower: number): MirrorStats {
  return { hp: stats.maxHp, attack: stats.attack + weaponPower, defence: stats.defence, speed: stats.speed };
}

/** A fresh character: level-1 stats and the first starter main weapon. */
function freshMirrorStats(): MirrorStats {
  const weapon = battleContent.player.starterWeapons.map((id) => itemById.get(id)).find((item) => item?.kind === "weapon" && !item.sidearm);
  return mirrorStats(baseStats(1), weapon?.kind === "weapon" ? weapon.power : 0);
}

/** An enemy with `weakenedBy` loses stats for each listed item the player holds (inventory or equipped). */
export function weakenedByItems(enemy: EnemyContent, state: DeepReadonly<SaveData>): EnemyContent {
  if (!enemy.weakenedBy?.length) return enemy;
  const equipped = new Set(Object.values(state.equipment ?? {}).filter(Boolean) as string[]);
  const out = { ...enemy };
  for (const rule of enemy.weakenedBy) {
    if (!(state.inventory[rule.item] ?? 0) && !equipped.has(rule.item)) continue;
    out.shield = Math.max(0, out.shield + (rule.shield ?? 0));
    out.attack = Math.max(1, out.attack + (rule.attack ?? 0));
    out.defence = Math.max(0, out.defence + (rule.defence ?? 0));
  }
  return out;
}

/**
 * An enemy with a `mirror` grows with the player: each stat rises by the sum of
 * factor × the player's gain over a fresh character in the stats it follows.
 * Never weaker than its content stats.
 */
export function mirrorPlayer(enemy: EnemyContent, state: DeepReadonly<SaveData>): EnemyContent {
  if (!enemy.mirror) return enemy;
  const main = battleWeapons(state).find((weapon) => !weapon.sidearm);
  const now = mirrorStats(effectiveStats(state), main?.power ?? 0);
  const fresh = freshMirrorStats();
  const grown = { hp: enemy.hp, attack: enemy.attack, defence: enemy.defence, speed: enemy.speed };
  for (const stat of MIRROR_STATS) {
    let gain = 0;
    for (const [from, factor] of Object.entries(enemy.mirror[stat] ?? {}) as [MirrorStat, number][]) gain += factor * (now[from] - fresh[from]);
    grown[stat] += Math.max(0, Math.round(gain));
  }
  return { ...enemy, ...grown };
}

/**
 * A companion at the hero's level: the hero's level-row stats plus the companion's offsets,
 * full HP, the hero's starting energy. Companions recover fully after every battle (for now).
 */
export function companionSetup(id: string, state: DeepReadonly<SaveData>): CompanionSetup {
  const companion = companionById.get(id);
  if (!companion) throw new Error(`Unknown companion: ${id}`);
  const base = baseStats(levelForXp(state.player.xp));
  const stat = (key: keyof Stats, min: number) => Math.max(min, base[key] + (companion.stats[key] ?? 0));
  const weapon = itemById.get(companion.weapon);
  if (weapon?.kind !== "weapon") throw new Error(`Companion ${id}: ${companion.weapon} is not a weapon.`);
  const maxHp = stat("maxHp", 1);
  return {
    id,
    name: companion.name,
    hp: maxHp,
    maxHp,
    attack: stat("attack", 0),
    defence: stat("defence", 0),
    speed: stat("speed", 1),
    energy: battleContent.player.startEnergy,
    maxEnergy: battleContent.player.maxEnergy,
    weapons: [{ id: weapon.id, name: weapon.name, type: weapon.type, power: weapon.power, hits: weapon.hits }],
    skills: companion.skills.map((skill) => skillById.get(skill) as AttackDef),
    threat: companion.threat,
  };
}

/** party: companion ids (content/companions.json), at most 2; default: the party in the save. */
export function buildBattleSetup(enemyId: string, state: DeepReadonly<SaveData>, party: readonly string[] = partyMembers(state)): BattleSetup {
  const enemies = encounterEnemies(enemyId).map((enemy) => weakenedByItems(mirrorPlayer(enemy, state), state));
  // The equipped weapon first, then the bow (a sidearm, always usable if owned).
  const weapons: AttackDef[] = battleWeapons(state).map(({ id, name, type, power, hits }) => ({ id, name, type, power, hits }));
  const items: { def: ItemDef; count: number }[] = [];
  for (const [id, count] of Object.entries(state.inventory)) {
    const item = itemById.get(id);
    if (!item || count < 1) continue;
    if (item.kind === "consumable") items.push({ def: { id, name: item.name, heal: item.heal, energy: item.energy }, count });
  }
  if (weapons.length === 0) throw new Error("The player has no weapon.");

  const known = new Set<string>();
  for (const enemy of enemies) {
    for (const type of enemy.weaknesses) if (state.flags[weaknessFlag(enemy.id, type)]) known.add(`${enemy.id}:${type}`);
  }

  const stats = effectiveStats(state);
  const perks = perkEffects(state);
  return {
    player: {
      name: battleContent.player.name,
      hp: Math.max(1, Math.min(state.player.hp, stats.maxHp)),
      maxHp: stats.maxHp,
      attack: stats.attack,
      defence: stats.defence,
      speed: stats.speed,
      energy: Math.min(battleContent.player.maxEnergy, battleContent.player.startEnergy + perks.startEnergy),
      maxEnergy: battleContent.player.maxEnergy,
      weapons,
      // The base skills, then the skill spells of complete Księga Słów sets.
      skills: [...battleContent.player.skills.map((id) => skillById.get(id) as AttackDef), ...unlockedSkills(state)],
      items,
      modifiers: { weaknessDamage: perks.weaknessDamage, brokenDamage: perks.brokenDamage, healing: perks.healing },
      // Combos with a companion who is here, once trust has unlocked them.
      combos: battleContent.combos.filter((combo) => party.includes(combo.with) && (!combo.needsFlag || state.flags[combo.needsFlag])),
      // Song powers: one per relic he holds (a relic taken at the arrest is silent until it comes back).
      songs: battleContent.songs.filter((song) => (state.inventory[song.relic] ?? 0) > 0).map(({ id, name, rounds, light }) => ({ id, name, rounds, light })),
    },
    companions: party.map((id) => companionSetup(id, state)),
    enemies,
    knownWeaknesses: known,
    canFlee: !enemies.some((enemy) => enemy.boss),
    fleeChance: battleContent.fleeChance,
  };
}

export type BattleSummary = {
  /** Set when the battle's XP raised the player's level. */
  levelUp?: LevelUp;
};

/**
 * Saves the outcome. Until the death system (kapliczki, Nawia) exists, a loss
 * simply restores full HP; the world scene decides where the player reappears.
 */
export function applyBattleResult(store: GameStore, result: BattleResult): BattleSummary {
  const summary: BattleSummary = {};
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
      state.player.hp = effectiveStats(state).maxHp;
      syncPlayer(state);
      return;
    }
    state.player.hp = result.playerHp;
    if (result.outcome === "won") {
      summary.levelUp = gainXp(state, result.xp);
      state.player.gold += result.gold;
      for (const [id, count] of Object.entries(result.loot)) state.inventory[id] = (state.inventory[id] ?? 0) + count;
    }
    syncPlayer(state);
  });
  return summary;
}
