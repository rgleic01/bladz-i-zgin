import bookJson from "../../content/book.json";
import { battleContent, damageTypeById, STAT_KEYS, type StatBonus, type StatKey, type Stats } from "../battle/content";
import type { AttackDef } from "../battle/engine";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { areaLemmas, wordCatalog, type WordInfo } from "../words/catalog";
import { lemmaKey } from "../words/mastery";

/*
 * Księga Słów, the Book of Words (WORLD_PLAN v2 §5.3; plan: docs/plans/letter-and-book.md §3).
 * Inscribed words (src/codex/inscribe.ts) fill themed sets; a complete set unlocks its spell:
 * a battle skill (added in buildBattleSetup) or a passive stat bonus (added in effectiveStats).
 * Content: content/book.json. Sets still holding the placeholder "TODO_PL" are drafts:
 * validated for shape only and left out of the game.
 */

type State = DeepReadonly<SaveData>;

export const PLACEHOLDER = "TODO_PL";
export const SET_MIN_WORDS = 5;
export const SET_MAX_WORDS = 8;

export type BookSkill = { type: string; power: number; cost: number; shieldHits?: number; hits?: number };

export type BookSpell = {
  id: string;
  name: string;
  nameEn: string;
  kind: "skill" | "passive";
  /** kind "skill": the battle action. */
  skill?: BookSkill;
  /** kind "passive": added to effective stats, like an equipped item's bonus. */
  bonus?: StatBonus;
  lore: string;
};

export type BookSet = {
  id: string;
  /** The area whose content glosses every word of the set. */
  area: number;
  name: string;
  nameEn: string;
  /** Lemmas, keyed like the save (lowercase base form). */
  words: string[];
  spell: BookSpell;
};

export type BookLabels = Record<string, string>;
export type BookFile = { reviewed: boolean; labels: BookLabels; sets: BookSet[] };

/** A set the writer hasn't filled in yet: its words, name or spell name still hold the placeholder. */
export function isDraft(set: BookSet): boolean {
  return [...set.words, set.name, set.spell.name].some((text) => text.includes(PLACEHOLDER));
}

export type BookRules = {
  /** Ids a spell id may not reuse (battle.json skills). */
  skillIds: ReadonlySet<string>;
  damageTypes: ReadonlySet<string>;
  /** Lemmas glossed in one area's content. */
  areaLemmas: (area: number) => ReadonlySet<string>;
};

const defaultRules = (): BookRules => ({
  skillIds: new Set(battleContent.skills.map((skill) => skill.id)),
  damageTypes: new Set(damageTypeById.keys()),
  areaLemmas,
});

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isPositiveInt = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;
const isCountInt = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/** Every problem with a book file, as readable messages; empty when it is fine. */
export function validateBook(book: BookFile, rules: BookRules = defaultRules()): string[] {
  const problems: string[] = [];
  const setIds = new Set<string>();
  const spellIds = new Set<string>();
  const lemmaOwner = new Map<string, string>();
  if (!Array.isArray(book.sets)) return ["sets must be a list"];

  for (const set of book.sets) {
    const where = `set ${set.id}`;
    if (typeof set.id !== "string" || !ID.test(set.id)) problems.push(`${where}: id must be kebab-case ASCII`);
    if (setIds.has(set.id)) problems.push(`${where}: duplicate set id`);
    setIds.add(set.id);
    if (!isPositiveInt(set.area)) problems.push(`${where}: area must be a positive integer`);
    if (!Array.isArray(set.words)) {
      problems.push(`${where}: words must be a list`);
      continue;
    }

    const spell = set.spell;
    if (!spell || typeof spell !== "object") {
      problems.push(`${where}: missing spell`);
      continue;
    }
    if (typeof spell.id !== "string" || !ID.test(spell.id)) problems.push(`${where}: spell id must be kebab-case ASCII`);
    if (spellIds.has(spell.id)) problems.push(`${where}: duplicate spell id ${spell.id}`);
    if (rules.skillIds.has(spell.id)) problems.push(`${where}: spell id ${spell.id} clashes with a battle skill`);
    spellIds.add(spell.id);
    if (spell.kind === "skill") {
      const skill = spell.skill;
      if (!skill) problems.push(`${where}: a skill spell needs 'skill'`);
      else {
        if (!rules.damageTypes.has(skill.type)) problems.push(`${where}: unknown damage type ${skill.type}`);
        if (!isPositiveInt(skill.power)) problems.push(`${where}: skill power must be a positive integer`);
        if (!isCountInt(skill.cost)) problems.push(`${where}: skill cost must be a whole number`);
        if (skill.shieldHits !== undefined && !isPositiveInt(skill.shieldHits)) problems.push(`${where}: shieldHits must be a positive integer`);
        if (skill.hits !== undefined && !isPositiveInt(skill.hits)) problems.push(`${where}: hits must be a positive integer`);
      }
      if (spell.bonus) problems.push(`${where}: a skill spell has no bonus`);
    } else if (spell.kind === "passive") {
      const entries = Object.entries(spell.bonus ?? {});
      if (entries.length === 0) problems.push(`${where}: a passive spell needs a bonus`);
      for (const [key, value] of entries) {
        if (!STAT_KEYS.includes(key as StatKey)) problems.push(`${where}: unknown bonus stat ${key}`);
        if (!Number.isInteger(value)) problems.push(`${where}: bonus ${key} must be a whole number`);
      }
      if (spell.skill) problems.push(`${where}: a passive spell has no skill`);
    } else {
      problems.push(`${where}: spell kind must be "skill" or "passive"`);
    }

    // Word rules apply once the writer has filled the set in.
    if (isDraft(set)) continue;
    if (set.words.length < SET_MIN_WORDS || set.words.length > SET_MAX_WORDS) {
      problems.push(`${where}: needs ${SET_MIN_WORDS}–${SET_MAX_WORDS} words, has ${set.words.length}`);
    }
    const allowed = rules.areaLemmas(set.area);
    for (const word of set.words) {
      if (lemmaKey(word) !== word) problems.push(`${where}: "${word}" must be written like a save key (lowercase, trimmed)`);
      const owner = lemmaOwner.get(word);
      if (owner !== undefined) problems.push(`${where}: "${word}" is also in set ${owner}`);
      else lemmaOwner.set(word, set.id);
      if (!allowed.has(word)) problems.push(`${where}: "${word}" is not glossed in Area ${set.area} content`);
    }
  }
  return problems;
}

export const book: BookFile = bookJson as unknown as BookFile;

{
  const problems = validateBook(book);
  if (problems.length > 0) throw new Error(`content/book.json:\n- ${problems.join("\n- ")}`);
}

/** The sets the game uses: every set that isn't a draft. */
export const bookSets: readonly BookSet[] = book.sets.filter((set) => !isDraft(set));
export const bookLabels: BookLabels = book.labels;

// ---------------------------------------------------------------------------
// Views over the save.

export type BookWordState = "inscribed" | "met" | "unmet";

export type BookWordView = {
  lemma: string;
  state: BookWordState;
  /** Current review box (0 when unmet). */
  box: number;
  english: string[];
  /** Inscribed after the Księga was last opened. */
  isNew: boolean;
};

export type BookSetView = {
  set: BookSet;
  words: BookWordView[];
  /** Words inscribed. */
  n: number;
  total: number;
  complete: boolean;
  /** When the set was completed (its last word's inscribe time), if complete. */
  completedAt?: number;
  /** Completed after the Księga was last opened: its spell is new. */
  isNew: boolean;
};

export function bookView(
  state: State,
  sets: readonly BookSet[] = bookSets,
  catalog: ReadonlyMap<string, WordInfo> = wordCatalog,
): BookSetView[] {
  const seenAt = state.codex.bookSeenAt;
  return sets.map((set) => {
    const words = set.words.map((lemma): BookWordView => {
      const at = state.codex.inscribed[lemma];
      const word = state.words[lemma];
      return {
        lemma,
        state: at !== undefined ? "inscribed" : word ? "met" : "unmet",
        box: word?.box ?? 0,
        english: [...(catalog.get(lemma)?.english ?? [])],
        isNew: at !== undefined && at > seenAt,
      };
    });
    const n = words.filter((word) => word.state === "inscribed").length;
    const complete = n === set.words.length && n > 0;
    const completedAt = complete ? Math.max(...set.words.map((lemma) => state.codex.inscribed[lemma] ?? 0)) : undefined;
    return { set, words, n, total: set.words.length, complete, completedAt, isNew: completedAt !== undefined && completedAt > seenAt };
  });
}

function isComplete(state: State, set: BookSet): boolean {
  return set.words.length > 0 && set.words.every((lemma) => state.codex.inscribed[lemma] !== undefined);
}

/** Spells of every complete set, in book order. */
export function unlockedSpells(state: State, sets: readonly BookSet[] = bookSets): BookSpell[] {
  return sets.filter((set) => isComplete(state, set)).map((set) => set.spell);
}

/** Unlocked skill spells as battle actions. */
export function unlockedSkills(state: State, sets: readonly BookSet[] = bookSets): AttackDef[] {
  return unlockedSpells(state, sets).flatMap((spell) => {
    if (spell.kind !== "skill" || !spell.skill) return [];
    const { type, power, cost, shieldHits, hits } = spell.skill;
    const skill: AttackDef = { id: spell.id, name: spell.name, type, power, cost };
    if (shieldHits !== undefined) skill.shieldHits = shieldHits;
    if (hits !== undefined) skill.hits = hits;
    return [skill];
  });
}

/** The summed stat bonus of every unlocked passive spell. */
export function spellBonus(state: State, sets: readonly BookSet[] = bookSets): Stats {
  const total: Stats = { maxHp: 0, attack: 0, defence: 0, speed: 0 };
  for (const spell of unlockedSpells(state, sets)) {
    if (spell.kind !== "passive") continue;
    for (const key of STAT_KEYS) total[key] += spell.bonus?.[key] ?? 0;
  }
  return total;
}
