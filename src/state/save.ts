/*
 * Save data: the shape of everything persisted between sessions, plus
 * loading, validation and migrations. No Phaser or DOM here, so it can be unit tested.
 *
 * To change the shape:
 *   1. bump SAVE_VERSION and update SaveData / newSave(),
 *   2. add a migration from the previous version to MIGRATIONS,
 *   3. add a test with a real-looking old save in save.test.ts.
 */

export const SAVE_VERSION = 11;
export const SAVE_KEY = "bladz-i-zgin:save";
/** Keys used by the prototype and the first Vite builds (save versions 1–3). */
export const LEGACY_KEYS = ["szlak-slow-v3", "szlak-slow-v2", "szlak-slow-v1"] as const;

export type EquipmentSlot = "weapon" | "armour" | "charm";
export const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = ["weapon", "armour", "charm"];

export type QuestProgress = {
  status: "active" | "done";
  /** Best score on the quest's questions, if it has any. */
  bestScore?: number;
  /** Free-form step counter for multi-step quests. */
  step?: number;
};

/** Spaced-repetition record for one word, keyed by base form (lowercase). */
export type WordMastery = {
  /** Leitner-style box: 0 = new/weak; higher = stronger. */
  box: number;
  /** When it is next due for review (ms since epoch). */
  due: number;
  /** When it is next due by the play clock (counters.playMs); unset until a review sets it. Due by either clock. */
  duePlay?: number;
  seen: number;
  correct: number;
  wrong: number;
  lastSeen: number;
};

/** The letter and Księga Słów (src/codex/). */
export type Codex = {
  /**
   * lemma → when it first reached INSCRIBE_LEVEL (ms). Sticky: a later miss resets the word's
   * review box but keeps it here; only Weles's bargain takes a word back.
   */
  inscribed: Record<string, number>;
  /** When the letter / the Księga was last opened; words inscribed later show as new. */
  letterSeenAt: number;
  bookSeenAt: number;
  /** Setting: tap a fully revealed line of the letter to see it in English. */
  letterEnglish: boolean;
};

/** Companions and campfire talks (src/party/, docs/plans/party-battles.md). */
export type Party = {
  /** Companions travelling with the hero, in party order (at most 2). */
  members: string[];
  /** companion id → trust (Zaufanie) points, from understood campfire talks. */
  trust: Record<string, number>;
  /** campfire talk id → when it was understood (ms). Understood talks don't come back. */
  talks: Record<string, number>;
  /** counters.playMs when the last talk was offered: talks are spaced out by play time. */
  lastTalkPlayMs: number;
};

/**
 * What the town guard took at the arrest (Area 3, src/state/confiscation.ts): the items and the equipped gear,
 * to give back after the evidence-room heist, and `sold`: what the guards sold to Boruta, bought back by haggling.
 */
export type Confiscation = {
  items: Record<string, number>;
  equipment: Partial<Record<EquipmentSlot, string>>;
  /** Grosze that were in the purse (gone for good: only banked grosze are safe). */
  gold: number;
  sold: Record<string, number>;
  returned: boolean;
};

/** A starred word: the form clicked, its base form as shown, English, when (ms). */
export type BankedWord = { form: string; base: string; english: string; at: number };

/** Right and total answers. */
export type Tally = { right: number; total: number };
/** One day's answers by skill (src/progression/answerLog.ts), for the stats screen. */
export type DayAnswers = { listen: Tally; read: Tally };

export type SaveData = {
  version: typeof SAVE_VERSION;
  player: {
    xp: number;
    hp: number;
    stats: { maxHp: number; attack: number; defence: number; speed: number };
    /** Grosze carried (lost to the upiór on a failed death trial). */
    gold: number;
    /** Grosze banked in the skarbiec (never lost). */
    banked: number;
  };
  /** itemId → count. */
  inventory: Record<string, number>;
  equipment: Partial<Record<EquipmentSlot, string>>;
  quests: Record<string, QuestProgress>;
  /** Story and world flags, e.g. "boss:leszy-defeated": true. */
  flags: Record<string, boolean | number | string>;
  words: Record<string, WordMastery>;
  /** Words the player starred to learn (the word bank): base form (save key, like `words`) → what they clicked. */
  wordBank: Record<string, BankedWord>;
  codex: Codex;
  /** Level-up perks chosen: perk id → when (ms). src/progression/perks.ts. */
  perks: Record<string, number>;
  party: Party;
  /** Answers per local day ("YYYY-MM-DD"), by skill: listening accuracy over time. */
  answers: Record<string, DayAnswers>;
  /** What the guard took at the arrest (Area 3); null before it. */
  confiscated: Confiscation | null;
  /** Last kapliczka / position to respawn at; null = map default spawn. */
  location: { mapKey: string; x: number; y: number } | null;
  counters: {
    battlesWon: number;
    /** Active play time (ms): the clock spaced repetition also runs on (src/state/playClock.ts). */
    playMs: number;
  };
  createdAt: number;
  updatedAt: number;
};

export const BASE_STATS: SaveData["player"]["stats"] = { maxHp: 30, attack: 5, defence: 3, speed: 5 };

export function newSave(now: number): SaveData {
  return {
    version: SAVE_VERSION,
    player: { xp: 0, hp: BASE_STATS.maxHp, stats: { ...BASE_STATS }, gold: 0, banked: 0 },
    inventory: {},
    equipment: {},
    quests: {},
    flags: {},
    words: {},
    wordBank: {},
    codex: newCodex(),
    perks: {},
    party: newParty(),
    answers: {},
    confiscated: null,
    location: null,
    counters: { battlesWon: 0, playMs: 0 },
    createdAt: now,
    updatedAt: now,
  };
}

export function newParty(): Party {
  return { members: [], trust: {}, talks: {}, lastTalkPlayMs: 0 };
}

export function newCodex(): Codex {
  return { inscribed: {}, letterSeenAt: 0, bookSeenAt: 0, letterEnglish: true };
}

/** Box a word must reach once to be inscribed in the codex (about 1–2 days of play). */
export const INSCRIBE_LEVEL = 3;

// ---------------------------------------------------------------------------
// Legacy (versions 1–3): { xp, done: {questId: score}, gold?, battlesWon? }

type LegacySave = { version: 3; xp: number; done: Record<string, number>; gold: number; battlesWon: number };

/** Accepts the v1 (prototype), v2 and v3 shapes, which share these fields. */
function readLegacy(value: unknown): LegacySave | undefined {
  if (!isRecord(value) || !isCount(value.xp)) return undefined;
  const done: Record<string, number> = {};
  if (isRecord(value.done)) {
    for (const [id, score] of Object.entries(value.done)) if (isCount(score)) done[id] = score;
  }
  return {
    version: 3,
    xp: value.xp,
    done,
    gold: isCount(value.gold) ? value.gold : 0,
    battlesWon: isCount(value.battlesWon) ? Math.floor(value.battlesWon) : 0,
  };
}

// ---------------------------------------------------------------------------
// Migrations: MIGRATIONS[n] turns a version-n save into a version-(n+1) save.

type Migration = (old: Record<string, unknown>, now: number) => Record<string, unknown>;

const MIGRATIONS: Record<number, Migration> = {
  3: (old, now) => {
    const legacy = readLegacy(old);
    if (!legacy) throw new SaveError("Version 3 save is missing its fields.");
    const save = newSave(now);
    save.player.xp = legacy.xp;
    save.player.gold = legacy.gold;
    save.counters.battlesWon = legacy.battlesWon;
    for (const [id, score] of Object.entries(legacy.done)) save.quests[id] = { status: "done", bestScore: score };
    return save;
  },
  // v5 adds the codex: words already at INSCRIBE_LEVEL count as inscribed, shown as new on first look.
  4: (old) => {
    const inscribed: Record<string, number> = {};
    for (const [lemma, word] of entries(old.words)) {
      if (isRecord(word) && isCount(word.box) && word.box >= INSCRIBE_LEVEL) inscribed[lemma] = count(word.lastSeen, 0);
    }
    return { ...old, codex: { ...newCodex(), inscribed } };
  },
  // v6 adds the chosen level-up perks.
  5: (old) => ({ ...old, perks: {} }),
  // v7 adds the play clock; existing words stay on the wall clock until their next review sets duePlay.
  6: (old) => ({ ...old, counters: { ...(isRecord(old.counters) ? old.counters : {}), playMs: 0 } }),
  // v8 adds the party (companions, trust, campfire talks): nobody has joined yet.
  7: (old) => ({ ...old, party: newParty() }),
  // v9 adds the per-day answer log; earlier answers weren't logged by skill, so it starts empty.
  8: (old) => ({ ...old, answers: {} }),
  // v10 adds the word bank (words the player stars); nothing starred yet.
  9: (old) => ({ ...old, wordBank: {} }),
  // v11 adds the confiscation (the Area 3 arrest); nobody has been arrested yet.
  10: (old) => ({ ...old, confiscated: null }),
};

export class SaveError extends Error {}

export function migrate(value: unknown, now: number): SaveData {
  if (!isRecord(value)) throw new SaveError("Save is not an object.");
  let current: Record<string, unknown> = value;
  let version = typeof current.version === "number" ? current.version : 3;
  if (version > SAVE_VERSION) {
    throw new SaveError(`Save is from a newer version of the game (${version} > ${SAVE_VERSION}).`);
  }
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new SaveError(`No migration from save version ${version}.`);
    current = step(current, now);
    version += 1;
    current.version = version;
  }
  return sanitize(current, now);
}

/** Loads a legacy (v1–v3) save, which may not carry a version field. */
export function migrateLegacy(value: unknown, now: number): SaveData {
  const legacy = readLegacy(value);
  if (!legacy) throw new SaveError("Legacy save is missing its fields.");
  return migrate(legacy, now);
}

// ---------------------------------------------------------------------------
// Sanitising: repair a current-version save field by field, so one bad field
// doesn't cost the player the whole save.

function sanitize(value: Record<string, unknown>, now: number): SaveData {
  const save = newSave(now);
  const player = isRecord(value.player) ? value.player : {};
  const stats = isRecord(player.stats) ? player.stats : {};
  save.player.stats = {
    maxHp: positive(stats.maxHp, BASE_STATS.maxHp),
    attack: count(stats.attack, BASE_STATS.attack),
    defence: count(stats.defence, BASE_STATS.defence),
    speed: count(stats.speed, BASE_STATS.speed),
  };
  save.player.xp = count(player.xp, 0);
  // No upper cap here: the maximum depends on equipped gear (effectiveStats), which syncPlayer() and the battle setup enforce.
  save.player.hp = count(player.hp, save.player.stats.maxHp);
  save.player.gold = count(player.gold, 0);
  save.player.banked = count(player.banked, 0);

  for (const [id, n] of entries(value.inventory)) if (isCount(n) && n > 0) save.inventory[id] = Math.floor(n);

  const equipment = isRecord(value.equipment) ? value.equipment : {};
  for (const slot of EQUIPMENT_SLOTS) {
    const item = equipment[slot];
    if (typeof item === "string" && item) save.equipment[slot] = item;
  }

  for (const [id, quest] of entries(value.quests)) {
    if (!isRecord(quest) || (quest.status !== "active" && quest.status !== "done")) continue;
    const progress: QuestProgress = { status: quest.status };
    if (isCount(quest.bestScore)) progress.bestScore = quest.bestScore;
    if (isCount(quest.step)) progress.step = Math.floor(quest.step);
    save.quests[id] = progress;
  }

  for (const [id, flag] of entries(value.flags)) {
    if (typeof flag === "boolean" || typeof flag === "string" || (typeof flag === "number" && Number.isFinite(flag))) {
      save.flags[id] = flag;
    }
  }

  for (const [id, word] of entries(value.words)) {
    if (!isRecord(word)) continue;
    save.words[id] = {
      box: count(word.box, 0),
      due: count(word.due, now),
      seen: count(word.seen, 0),
      correct: count(word.correct, 0),
      wrong: count(word.wrong, 0),
      lastSeen: count(word.lastSeen, 0),
    };
    if (isCount(word.duePlay)) save.words[id]!.duePlay = word.duePlay;
  }

  for (const [lemma, word] of entries(value.wordBank)) {
    if (!lemma || !isRecord(word) || typeof word.english !== "string" || !word.english) continue;
    const base = typeof word.base === "string" && word.base ? word.base : lemma;
    save.wordBank[lemma] = { form: typeof word.form === "string" && word.form ? word.form : base, base, english: word.english, at: count(word.at, now) };
  }

  const codex = isRecord(value.codex) ? value.codex : {};
  for (const [lemma, at] of entries(codex.inscribed)) if (lemma && isCount(at)) save.codex.inscribed[lemma] = at;
  save.codex.letterSeenAt = count(codex.letterSeenAt, 0);
  save.codex.bookSeenAt = count(codex.bookSeenAt, 0);
  if (typeof codex.letterEnglish === "boolean") save.codex.letterEnglish = codex.letterEnglish;

  for (const [id, at] of entries(value.perks)) if (id && isCount(at)) save.perks[id] = at;

  const party = isRecord(value.party) ? value.party : {};
  if (Array.isArray(party.members)) {
    for (const id of party.members) if (typeof id === "string" && id && !save.party.members.includes(id) && save.party.members.length < 2) save.party.members.push(id);
  }
  for (const [id, trust] of entries(party.trust)) if (id && isCount(trust)) save.party.trust[id] = Math.floor(trust);
  for (const [id, at] of entries(party.talks)) if (id && isCount(at)) save.party.talks[id] = at;
  save.party.lastTalkPlayMs = count(party.lastTalkPlayMs, 0);

  for (const [day, raw] of entries(value.answers)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !isRecord(raw)) continue;
    const tally = (t: unknown): Tally => {
      const rec = isRecord(t) ? t : {};
      const total = Math.floor(count(rec.total, 0));
      return { right: Math.min(total, Math.floor(count(rec.right, 0))), total };
    };
    save.answers[day] = { listen: tally(raw.listen), read: tally(raw.read) };
  }

  const confiscated = value.confiscated;
  if (isRecord(confiscated)) {
    const counts = (raw: unknown): Record<string, number> => {
      const out: Record<string, number> = {};
      for (const [id, n] of entries(raw)) if (id && isCount(n) && n > 0) out[id] = Math.floor(n);
      return out;
    };
    const equipmentRaw = isRecord(confiscated.equipment) ? confiscated.equipment : {};
    const equipment: Confiscation["equipment"] = {};
    for (const slot of EQUIPMENT_SLOTS) {
      const item = equipmentRaw[slot];
      if (typeof item === "string" && item) equipment[slot] = item;
    }
    save.confiscated = {
      items: counts(confiscated.items),
      equipment,
      gold: count(confiscated.gold, 0),
      sold: counts(confiscated.sold),
      returned: confiscated.returned === true,
    };
  }

  const location = value.location;
  if (isRecord(location) && typeof location.mapKey === "string" && isFiniteNumber(location.x) && isFiniteNumber(location.y)) {
    save.location = { mapKey: location.mapKey, x: location.x, y: location.y };
  }

  const counters = isRecord(value.counters) ? value.counters : {};
  save.counters.battlesWon = Math.floor(count(counters.battlesWon, 0));
  save.counters.playMs = count(counters.playMs, 0);
  save.createdAt = count(value.createdAt, now);
  save.updatedAt = count(value.updatedAt, now);
  return save;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
function isCount(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}
function count(value: unknown, fallback: number): number {
  return isCount(value) ? value : fallback;
}
function positive(value: unknown, fallback: number): number {
  return isFiniteNumber(value) && value > 0 ? value : fallback;
}
function entries(value: unknown): [string, unknown][] {
  return isRecord(value) ? Object.entries(value) : [];
}
