import perksJson from "../../content/perks.json";
import { STAT_KEYS, type StatBonus, type StatKey, type Stats } from "../battle/content";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { LEVELS, MAX_LEVEL } from "./content";

/*
 * Level-up perks (WORLD_PLAN v2 §5.1). Every even level offers two perks; the player keeps one.
 * Content: content/perks.json. While it still holds the placeholder (TODO_PL), nothing is
 * offered; offers for levels already reached come up, in order, once the Polish is in.
 * Must not import stats.ts (stats.ts imports this).
 */

type State = DeepReadonly<SaveData>;

export const PLACEHOLDER = "TODO_PL";

export type PerkEffect = {
  /** Added to effective stats, like an item bonus. Never defence. */
  bonus?: StatBonus;
  /** Extra battle start energy. */
  startEnergy?: number;
  /** Extra damage (fraction) on hits that strike a weakness. */
  weaknessDamage?: number;
  /** Extra damage (fraction) on hits against a broken enemy. */
  brokenDamage?: number;
  /** Extra healing (fraction) from consumables. */
  healing?: number;
  /** Extra hearts in creature, chest and relic trials. */
  trialHearts?: number;
  /** Free text reveals per creature, chest or relic trial. */
  freeTranscript?: number;
  /** Extra grosze (fraction) from quest rewards. */
  questMoney?: number;
};

export const EFFECT_KEYS = ["bonus", "startEnergy", "weaknessDamage", "brokenDamage", "healing", "trialHearts", "freeTranscript", "questMoney"] as const;

export type Perk = { id: string; name: string; nameEn: string; description: string; descriptionEn: string; effect: PerkEffect };
export type PerkOffer = { level: number; perks: [string, string] };
export type PerkLabels = Record<string, string>;
export type PerksFile = { reviewed: boolean; labels: PerkLabels; perks: Perk[]; offers: PerkOffer[] };

/** All effects summed. Fractions add up (two +15% perks = +30%). */
export type PerkTotals = {
  bonus: Stats;
  startEnergy: number;
  weaknessDamage: number;
  brokenDamage: number;
  healing: number;
  trialHearts: number;
  freeTranscript: number;
  questMoney: number;
};

export function noPerkEffects(): PerkTotals {
  return {
    bonus: { maxHp: 0, attack: 0, defence: 0, speed: 0 },
    startEnergy: 0,
    weaknessDamage: 0,
    brokenDamage: 0,
    healing: 0,
    trialHearts: 0,
    freeTranscript: 0,
    questMoney: 0,
  };
}

/** True while names, descriptions or labels still hold the placeholder: nothing is offered or shown. */
export function isDraft(file: PerksFile): boolean {
  const texts = [...Object.values(file.labels), ...file.perks.flatMap((perk) => [perk.name, perk.description])];
  return texts.some((text) => text.includes(PLACEHOLDER));
}

// ---------------------------------------------------------------------------
// Validation (structure and effects; the Polish may still be placeholders).

export function validatePerks(file: PerksFile, maxLevel: number = MAX_LEVEL): string[] {
  const errors: string[] = [];
  const fail = (message: string): void => void errors.push(message);
  const ids = new Set<string>();
  for (const perk of file.perks ?? []) {
    if (!perk.id || ids.has(perk.id)) fail(`perk id ${perk.id} missing or repeated`);
    ids.add(perk.id);
    for (const key of ["name", "nameEn", "description", "descriptionEn"] as const) {
      if (typeof perk[key] !== "string" || !perk[key]) fail(`perk ${perk.id}: ${key} missing`);
    }
    const effect = perk.effect ?? {};
    const keys = Object.keys(effect);
    if (keys.length === 0) fail(`perk ${perk.id} has no effect`);
    for (const key of keys) {
      if (!(EFFECT_KEYS as readonly string[]).includes(key)) {
        fail(`perk ${perk.id}: unknown effect ${key}`);
        continue;
      }
      if (key === "bonus") {
        for (const [stat, value] of Object.entries(effect.bonus ?? {})) {
          if (!STAT_KEYS.includes(stat as StatKey) || !Number.isInteger(value) || value <= 0) fail(`perk ${perk.id}: bad bonus ${stat}`);
          if (stat === "defence") fail(`perk ${perk.id}: no defence perks (+1 defence breaks the leszy balance)`);
        }
      } else {
        const value = effect[key as Exclude<keyof PerkEffect, "bonus">];
        const whole = key === "startEnergy" || key === "trialHearts" || key === "freeTranscript";
        if (typeof value !== "number" || value <= 0 || (whole ? !Number.isInteger(value) : value > 1)) fail(`perk ${perk.id}: bad ${key} ${value}`);
      }
    }
  }
  let last = 0;
  const offered = new Set<string>();
  for (const offer of file.offers ?? []) {
    if (!Number.isInteger(offer.level) || offer.level % 2 !== 0 || offer.level <= last || offer.level > maxLevel) {
      fail(`offer at level ${offer.level}: levels must be even, ascending and at most ${maxLevel}`);
    }
    last = offer.level;
    if (!Array.isArray(offer.perks) || offer.perks.length !== 2 || offer.perks[0] === offer.perks[1]) fail(`offer at level ${offer.level} needs 2 different perks`);
    for (const id of offer.perks ?? []) {
      if (!ids.has(id)) fail(`offer at level ${offer.level}: unknown perk ${id}`);
      if (offered.has(id)) fail(`perk ${id} is offered twice`);
      offered.add(id);
    }
  }
  for (const key of ["title", "choose", "level", "pick", "inventory", "pending"]) {
    if (typeof file.labels?.[key] !== "string") fail(`label ${key} missing`);
  }
  if (!isDraft(file) && !file.labels.level.includes("{level}")) fail("label level must contain {level}");
  return errors;
}

export const perksFile = perksJson as unknown as PerksFile;
{
  const errors = validatePerks(perksFile);
  if (errors.length) throw new Error(`content/perks.json: ${errors.join("; ")}`);
}
export const perkById: ReadonlyMap<string, Perk> = new Map(perksFile.perks.map((perk) => [perk.id, perk]));
export const perkLabels: PerkLabels = perksFile.labels;

/** Perks can be offered and shown (the Polish is in). */
export const perksReady = (file: PerksFile = perksFile): boolean => !isDraft(file);

// ---------------------------------------------------------------------------
// Choices.

/** The player's level from xp (same curve as stats.ts, which can't be imported here). */
function levelOf(state: State): number {
  let level = 1;
  for (const row of LEVELS) if (state.player.xp >= row.xp) level = row.level;
  return level;
}

/** The first offer at or below the player's level with neither perk chosen; none while the content is a draft. */
export function pendingOffer(state: State, file: PerksFile = perksFile): PerkOffer | undefined {
  if (!perksReady(file)) return undefined;
  const level = levelOf(state);
  return file.offers.find((offer) => offer.level <= level && !offer.perks.some((id) => state.perks[id] !== undefined));
}

/** Chooses a perk from the pending offer. Mutates `draft`; returns false for any other perk. */
export function choosePerk(draft: SaveData, perkId: string, now: number, file: PerksFile = perksFile): boolean {
  const offer = pendingOffer(draft, file);
  if (!offer || !offer.perks.includes(perkId)) return false;
  draft.perks[perkId] = now;
  return true;
}

/** The chosen perks that exist in the content, in the order chosen. */
export function chosenPerks(state: State, file: PerksFile = perksFile): Perk[] {
  const byId = new Map(file.perks.map((perk) => [perk.id, perk]));
  return Object.entries(state.perks)
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
    .flatMap(([id]) => byId.get(id) ?? []);
}

/** Every chosen perk's effect, summed. */
export function perkEffects(state: State, file: PerksFile = perksFile): PerkTotals {
  const total = noPerkEffects();
  for (const perk of chosenPerks(state, file)) {
    const { bonus, ...rest } = perk.effect;
    for (const key of STAT_KEYS) total.bonus[key] += bonus?.[key] ?? 0;
    for (const [key, value] of Object.entries(rest) as [Exclude<keyof PerkEffect, "bonus">, number][]) total[key] += value;
  }
  return total;
}

/** What perks add to one listening trial. Only creature, chest and relic trials count (`applies`). */
export function trialPerks(state: State, applies: boolean, file: PerksFile = perksFile): { extraHearts: number; freeReveals: number } {
  if (!applies) return { extraHearts: 0, freeReveals: 0 };
  const effects = perkEffects(state, file);
  return { extraHearts: effects.trialHearts, freeReveals: effects.freeTranscript };
}

/** A consumable's heal with the healing perks. */
export function perkHeal(heal: number, healing: number): number {
  return Math.round(heal * (1 + healing));
}
