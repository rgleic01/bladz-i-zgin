import battleData from "../../content/battle.json";
import enemiesData from "../../content/enemies.json";
import itemsData from "../../content/items.json";
import companionsData from "../../content/companions.json";
import type { AttackDef, EnemyDef } from "./engine";

/* Battle content from /content, typed and validated once at startup. */

export type SpriteRef = { sheet: string; frame: number };
export type DamageTypeDef = { id: string; name: string; kind: "weapon" | "element"; color: string };
export type EnemyContent = EnemyDef & {
  sprite: SpriteRef;
  companions?: string[];
  /** Save flag set when this enemy is beaten (story bosses), e.g. "a1-leszy-defeated". */
  defeatFlag?: string;
  /** Said (voiced, and shown as a notice) when the enemy is beaten, e.g. the dying leszy. */
  defeatLine?: { voice: string; text: string; en: string };
  /**
   * Grows with the player (the upiór is your own corpse). For each enemy stat, the
   * player stats it follows and a factor: the stat rises by factor × what the player
   * has gained over a fresh level-1 character with the starter weapon. The player's
   * "attack" counts the main weapon's power. E.g. { "hp": { "attack": 4 } }. See mirrorPlayer().
   */
  mirror?: Partial<Record<MirrorStat, Partial<Record<MirrorStat, number>>>>;
  /** Held items that weaken it (Smętek: the storm lantern takes from his shield, amber from his attack). Never below 0 (shield) or 1. */
  weakenedBy?: Array<{ item: string; shield?: number; attack?: number; defence?: number }>;
};

/** Enemy stat on the left of a mirror rule, player stat on the right (maxHp ↔ hp). */
export type MirrorStat = "hp" | "attack" | "defence" | "speed";
export const MIRROR_STATS: readonly MirrorStat[] = ["hp", "attack", "defence", "speed"];

export type StatKey = "maxHp" | "attack" | "defence" | "speed";
export type Stats = Record<StatKey, number>;
export const STAT_KEYS: readonly StatKey[] = ["maxHp", "attack", "defence", "speed"];

/** Stat changes while an item is equipped (see content/items.json). */
export type StatBonus = Partial<Stats>;

export type WeaponContent = {
  id: string;
  name: string;
  kind: "weapon";
  type: string;
  power: number;
  hits?: number;
  /** Always usable in battle if owned (the bow); never goes in the weapon slot. */
  sidearm?: boolean;
  /** Bare fists: never owned, used only when no weapon is equipped (battle.json player.unarmed). */
  unarmed?: boolean;
  bonus?: StatBonus;
};

export type ItemContent =
  | WeaponContent
  | { id: string; name: string; kind: "armour" | "charm"; bonus?: StatBonus }
  | { id: string; name: string; kind: "consumable"; heal?: number; energy?: number }
  /** Burnt to show a recording's text (src/progression/candles.ts). */
  | { id: string; name: string; kind: "candle" }
  | { id: string; name: string; kind: "loot" }
  | { id: string; name: string; kind: "quest" }
  /** One per area, from its listening gauntlet; all six open the final place. Not equipped, never sold. */
  | { id: string; name: string; kind: "relic" };

export type BattleLabels = typeof battleData.labels;

export const battleContent = {
  damageTypes: battleData.damageTypes as DamageTypeDef[],
  player: battleData.player as {
    name: string;
    sprite: SpriteRef;
    startEnergy: number;
    maxEnergy: number;
    starterWeapons: string[];
    /** The weapon used when none is equipped (bare fists, after the Area 3 arrest). */
    unarmed: string;
    starterItems: Record<string, number>;
    skills: string[];
  },
  skills: battleData.skills as AttackDef[],
  combos: (battleData.combos ?? []) as ComboContent[],
  songs: ((battleData as { songs?: SongContent[] }).songs ?? []) as SongContent[],
  fleeChance: battleData.fleeChance,
  labels: battleData.labels,
};

/** A party companion (content/companions.json); stats are offsets from the hero's level row. */
export type CompanionContent = {
  id: string;
  name: string;
  sprite: SpriteRef;
  stats: Partial<Stats>;
  weapon: string;
  skills: string[];
  threat?: number;
  /** What trust unlocks: the flag is set once trust reaches `at` (src/party/campfire.ts). */
  trust?: { at: number; flag: string; what?: string }[];
};

/** A Song power (battle.json songs): the hero has it while he holds the relic item. */
export type SongContent = { id: string; relic: string; name: string; rounds?: number; light?: number };

/** A two-person skill (battle.json combos), used on the hero's turn with a standing companion. */
/** description: one line shown under the battle menu while the combo is selected. */
export type ComboContent = AttackDef & { with: string; needsFlag?: string; breaks?: boolean; description?: string; descriptionEn?: string };

export const companionById = new Map((companionsData.companions as CompanionContent[]).map((companion) => [companion.id, companion]));

export const enemyById = new Map((enemiesData.enemies as EnemyContent[]).map((enemy) => [enemy.id, enemy]));
export const itemById = new Map((itemsData.items as ItemContent[]).map((item) => [item.id, item]));
export const damageTypeById = new Map(battleContent.damageTypes.map((type) => [type.id, type]));
export const skillById = new Map(battleContent.skills.map((skill) => [skill.id, skill]));

/** Every sprite sheet battles need, as paths under public/assets/dawnlike. */
export function battleSpriteSheets(): string[] {
  const sheets = new Set([battleContent.player.sprite.sheet]);
  for (const companion of companionById.values()) sheets.add(companion.sprite.sheet);
  for (const enemy of enemyById.values()) sheets.add(enemy.sprite.sheet);
  return [...sheets];
}

function validate(): void {
  const fail = (message: string): never => {
    throw new Error(`Battle content: ${message}`);
  };
  for (const skill of battleContent.skills) {
    if (!damageTypeById.has(skill.type)) fail(`skill ${skill.id} has unknown damage type ${skill.type}`);
  }
  for (const id of battleContent.player.skills) if (!skillById.has(id)) fail(`player skill ${id} is not defined`);
  for (const id of battleContent.player.starterWeapons) {
    if (itemById.get(id)?.kind !== "weapon") fail(`starter weapon ${id} is not a weapon item`);
  }
  if (itemById.get(battleContent.player.unarmed)?.kind !== "weapon") fail(`unarmed weapon ${battleContent.player.unarmed} is not a weapon item`);
  for (const id of Object.keys(battleContent.player.starterItems)) if (!itemById.has(id)) fail(`starter item ${id} is not defined`);
  for (const item of itemById.values()) {
    if (item.kind === "weapon" && !damageTypeById.has(item.type)) fail(`weapon ${item.id} has unknown damage type ${item.type}`);
    if ("bonus" in item && item.bonus) {
      for (const [key, value] of Object.entries(item.bonus)) {
        if (!STAT_KEYS.includes(key as StatKey) || !Number.isInteger(value)) fail(`item ${item.id} has a bad bonus ${key}`);
      }
    }
  }
  const starterMain = battleContent.player.starterWeapons.filter((id) => {
    const item = itemById.get(id);
    return item?.kind === "weapon" && !item.sidearm;
  });
  if (starterMain.length === 0) fail("the starter weapons need one weapon that is not a sidearm");
  for (const combo of battleContent.combos) {
    if (!damageTypeById.has(combo.type)) fail(`combo ${combo.id} has unknown damage type ${combo.type}`);
    if (!companionById.has(combo.with)) fail(`combo ${combo.id} needs unknown companion ${combo.with}`);
  }
  for (const song of battleContent.songs) {
    if (itemById.get(song.relic)?.kind !== "relic") fail(`song ${song.id} needs a relic item, not ${song.relic}`);
    const rounds = song.rounds === undefined || (Number.isInteger(song.rounds) && song.rounds >= 1);
    const light = song.light === undefined || (Number.isInteger(song.light) && song.light >= 1);
    if (!song.name || !rounds || !light || (!song.rounds && !song.light)) fail(`song ${song.id} needs a name and rounds ≥ 1 or light ≥ 1`);
  }
  for (const companion of companionById.values()) {
    if (companion.id === "player") fail(`companion id "player" is the hero's`);
    const weapon = itemById.get(companion.weapon);
    if (weapon?.kind !== "weapon" || weapon.sidearm) fail(`companion ${companion.id} needs a main weapon item, not ${companion.weapon}`);
    for (const id of companion.skills) if (!skillById.has(id)) fail(`companion ${companion.id} has unknown skill ${id}`);
    for (const [key, value] of Object.entries(companion.stats)) {
      if (!STAT_KEYS.includes(key as StatKey) || !Number.isInteger(value)) fail(`companion ${companion.id} has a bad stat ${key}`);
    }
  }
  for (const enemy of enemyById.values()) {
    if (enemy.hp <= 0 || enemy.shield <= 0) fail(`enemy ${enemy.id} needs positive hp and shield`);
    if (enemy.attacks.length === 0) fail(`enemy ${enemy.id} has no attacks`);
    if (enemy.gold[0] > enemy.gold[1]) fail(`enemy ${enemy.id} gold range is reversed`);
    for (const type of enemy.weaknesses) if (!damageTypeById.has(type)) fail(`enemy ${enemy.id} has unknown weakness ${type}`);
    for (const drop of enemy.loot) if (!itemById.has(drop.item)) fail(`enemy ${enemy.id} drops unknown item ${drop.item}`);
    for (const id of enemy.companions ?? []) if (!enemyById.has(id)) fail(`enemy ${enemy.id} has unknown companion ${id}`);
    for (const rule of enemy.weakenedBy ?? []) if (!itemById.has(rule.item)) fail(`enemy ${enemy.id} is weakened by unknown item ${rule.item}`);
    for (const [stat, sources] of Object.entries(enemy.mirror ?? {})) {
      if (!MIRROR_STATS.includes(stat as MirrorStat)) fail(`enemy ${enemy.id} mirrors unknown stat ${stat}`);
      for (const [from, factor] of Object.entries(sources ?? {})) {
        if (!MIRROR_STATS.includes(from as MirrorStat) || !(factor >= 0)) fail(`enemy ${enemy.id} has a bad mirror ${stat} ← ${from}`);
      }
    }
  }
}

validate();
