import battleData from "../../content/battle.json";
import enemiesData from "../../content/enemies.json";
import itemsData from "../../content/items.json";
import type { AttackDef, EnemyDef } from "./engine";

/* Battle content from /content, typed and validated once at startup. */

export type SpriteRef = { sheet: string; frame: number };
export type DamageTypeDef = { id: string; name: string; kind: "weapon" | "element"; color: string };
export type EnemyContent = EnemyDef & { sprite: SpriteRef; companions?: string[] };

export type ItemContent =
  | { id: string; name: string; kind: "weapon"; type: string; power: number; hits?: number; price: number }
  | { id: string; name: string; kind: "consumable"; heal?: number; energy?: number; price: number }
  | { id: string; name: string; kind: "loot"; price: number };

export type BattleLabels = typeof battleData.labels;

export const battleContent = {
  damageTypes: battleData.damageTypes as DamageTypeDef[],
  player: battleData.player as {
    name: string;
    sprite: SpriteRef;
    startEnergy: number;
    maxEnergy: number;
    starterWeapons: string[];
    starterItems: Record<string, number>;
    skills: string[];
  },
  skills: battleData.skills as AttackDef[],
  fleeChance: battleData.fleeChance,
  labels: battleData.labels,
};

export const enemyById = new Map((enemiesData.enemies as EnemyContent[]).map((enemy) => [enemy.id, enemy]));
export const itemById = new Map((itemsData.items as ItemContent[]).map((item) => [item.id, item]));
export const damageTypeById = new Map(battleContent.damageTypes.map((type) => [type.id, type]));
export const skillById = new Map(battleContent.skills.map((skill) => [skill.id, skill]));

/** Every sprite sheet battles need, as paths under public/assets/dawnlike. */
export function battleSpriteSheets(): string[] {
  const sheets = new Set([battleContent.player.sprite.sheet]);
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
  for (const id of Object.keys(battleContent.player.starterItems)) if (!itemById.has(id)) fail(`starter item ${id} is not defined`);
  for (const item of itemById.values()) {
    if (item.kind === "weapon" && !damageTypeById.has(item.type)) fail(`weapon ${item.id} has unknown damage type ${item.type}`);
  }
  for (const enemy of enemyById.values()) {
    if (enemy.hp <= 0 || enemy.shield <= 0) fail(`enemy ${enemy.id} needs positive hp and shield`);
    if (enemy.attacks.length === 0) fail(`enemy ${enemy.id} has no attacks`);
    if (enemy.gold[0] > enemy.gold[1]) fail(`enemy ${enemy.id} gold range is reversed`);
    for (const type of enemy.weaknesses) if (!damageTypeById.has(type)) fail(`enemy ${enemy.id} has unknown weakness ${type}`);
    for (const drop of enemy.loot) if (!itemById.has(drop.item)) fail(`enemy ${enemy.id} drops unknown item ${drop.item}`);
    for (const id of enemy.companions ?? []) if (!enemyById.has(id)) fail(`enemy ${enemy.id} has unknown companion ${id}`);
  }
}

validate();
