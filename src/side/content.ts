import { itemById } from "../battle/content";
import { encounters } from "../challenge/content";
import type { Reading, Rewards } from "../quests/content";
import { voices } from "../quests/content";
import { validateHaggles, type Haggle, type HagglesFile } from "./haggle";
import { LISTENING_FORMATS, validateBank, type BankFile, type BankLine, type ListeningFormat, type ListeningItem } from "./listening";

/*
 * Area 1 side content (schema in content/area1/SIDE.md): the listening bank,
 * speaking creatures, whisper-locked chests, the relic gauntlet and the notice-board
 * readings. Validated on load, like the quests.
 */

/** A listening trial's rules: answers needed to win, mistakes allowed, what to draw. */
export type TrialRule = {
  hp: number;
  hearts: number;
  formats: ListeningFormat[];
  difficulty: [number, number];
  tags?: string[];
};

export type Creature = TrialRule & {
  id: string;
  /** The area of this appearance (its content folder); a creature can return in later areas with new lines and items. */
  area: number;
  /** Unique across areas: the id in Area 1, "id@a<N>" for a later appearance. Used for the beaten flag. */
  key: string;
  name: string;
  nameEn: string;
  sprite: { sheet: string; frame: number };
  voice: string;
  /** Maps it may roam (its slot is drawn per run). */
  maps: string[];
  /** "haggle": the duel is a haggle (Boruta, Area 3), not a listening trial; such a creature stands at a fixed spot, never in a drawn slot. */
  duel?: "listening" | "haggle";
  intro: BankLine[];
  win: BankLine[];
  lose: BankLine[];
  reward: Rewards;
  lore: string;
  reviewed: boolean;
};

export type LootEntry = { weight: number; money?: number; xp?: number; item?: string; count?: number; reading?: string };
export type ChestsFile = {
  lock: TrialRule & { name: string; voice: string; intro: BankLine[]; win: BankLine[]; lose: BankLine[] };
  /** Loot rolls per chest. */
  rolls: number;
  loot: LootEntry[];
  reviewed: boolean;
};

export type RelicStage = TrialRule & {
  id: string;
  title: string;
  titleEn: string;
  name: string;
  voice: string;
  intro: BankLine[];
  win: BankLine[];
  lose: BankLine[];
};
export type RelicFile = {
  id: string;
  /** The area whose content folder holds it; stamped on load. */
  area?: number;
  item: string;
  name: string;
  nameEn: string;
  requires: { flags: string[] };
  stages: RelicStage[];
  outro: BankLine[];
  reward: Rewards;
  lore: string;
  /** Its sprite, shown glowing big when it is won (RelicRevealScene). */
  sprite?: { sheet: string; frame: number };
  /** Shown once, the first time the player reaches stage 1: what draws them in (Rob, 2026-12-18). */
  found?: { narration: string; narrationEn: string };
  /** The relic's verse of „Pieśń o Świetle”, carved on it: spoken after the outro when the last stage is won. */
  verse?: Array<{ voice?: string; text: string; en: string }>;
  reviewed: boolean;
};

export type BoardReading = {
  id: string;
  kind: string;
  where: "board" | "chest";
  reading: Reading;
  pass: number;
  reward: Rewards;
  reviewed: boolean;
  /** The area whose content folder holds it (content/area<N>/readings.json); stamped on load. */
  area?: number;
};
/**
 * One readings.json. `board.map` (Powrót): this file fills the notice board on that map only, and that board shows
 * nothing else; a file without it fills its area's other boards. Several folders can share an area (area4,
 * area4-powrot).
 */
export type ReadingsFile = { board: { perRun: number; map?: string }; readings: BoardReading[] };

const bankFiles = import.meta.glob<BankFile>("../../content/area*/listening/*.json", { eager: true, import: "default" });
const chestFiles = import.meta.glob<ChestsFile>("../../content/area*/chests.json", { eager: true, import: "default" });
const relicFiles = import.meta.glob<RelicFile>("../../content/area*/relic.json", { eager: true, import: "default" });
const readingFiles = import.meta.glob<ReadingsFile>("../../content/area*/readings.json", { eager: true, import: "default" });
const haggleFiles = import.meta.glob<HagglesFile>("../../content/area*/haggles.json", { eager: true, import: "default" });
const creatureFiles = import.meta.glob<{ creatures: Omit<Creature, "area" | "key">[] }>("../../content/area*/creatures.json", { eager: true, import: "default" });

/** The area number of a content path, from its content/area<N>/ or content/area<N>-<part>/ folder (area4-powrot is Area 4). */
export function areaOfPath(path: string): number {
  const area = Number(/content\/area(\d+)(?:-[^/]+)?\//.exec(path)?.[1]);
  if (!Number.isInteger(area) || area < 1) throw new Error(`No area folder in ${path}`);
  return area;
}

export function creatureKey(id: string, area: number): string {
  return area === 1 ? id : `${id}@a${area}`;
}

// Every listening item and creature carries the area of its folder.
for (const [path, file] of Object.entries(bankFiles)) {
  for (const item of file.items ?? []) {
    item.area = areaOfPath(path);
    item.options ??= []; // dictation items have none
  }
}

export function validateSide(
  data: { bank: Record<string, BankFile>; creatures: Creature[]; chests: ChestsFile[]; relics: RelicFile[]; readings: ReadingsFile },
  itemExists: (id: string) => boolean,
  voiceIds: ReadonlySet<string>,
): string[] {
  const problems = validateBank(data.bank, voiceIds);
  const creatureIds = new Set<string>();
  const checkLines = (where: string, lines: BankLine[] | undefined) => {
    if (!Array.isArray(lines) || lines.length === 0) problems.push(`${where}: needs lines`);
    for (const line of lines ?? []) {
      if (!voiceIds.has(line.voice)) problems.push(`${where}: unknown voice "${line.voice}"`);
      if (!line.text || !line.en) problems.push(`${where}: a line needs text and en`);
    }
  };
  const checkRule = (where: string, rule: TrialRule) => {
    if (!(rule.hp >= 1 && rule.hearts >= 1)) problems.push(`${where}: hp and hearts must be at least 1`);
    if (!rule.formats?.length || rule.formats.some((format) => !LISTENING_FORMATS.includes(format))) problems.push(`${where}: bad formats`);
    if (!Array.isArray(rule.difficulty) || rule.difficulty.length !== 2) problems.push(`${where}: difficulty must be [min, max]`);
  };
  const checkRewards = (where: string, rewards: Rewards | undefined) => {
    for (const { item } of rewards?.items ?? []) if (!itemExists(item)) problems.push(`${where}: unknown item "${item}"`);
  };
  for (const creature of data.creatures) {
    const where = `area${creature.area}/creatures.json ${creature.id}`;
    if (creatureIds.has(creature.key)) problems.push(`${where}: duplicate id in its area`);
    creatureIds.add(creature.key);
    checkRule(where, creature);
    if (!voiceIds.has(creature.voice)) problems.push(`${where}: unknown voice`);
    if (!creature.maps?.length) problems.push(`${where}: needs maps`);
    checkLines(`${where} intro`, creature.intro);
    checkLines(`${where} win`, creature.win);
    checkLines(`${where} lose`, creature.lose);
    checkRewards(where, creature.reward);
  }
  const readingIds = new Set(data.readings.readings.map((entry) => entry.id));
  for (const chestFile of data.chests) {
    const lock = chestFile.lock as ChestsFile["lock"] | undefined;
    if (lock) {
      checkRule("chests.json lock", lock);
      checkLines("chests.json lock intro", lock.intro);
      checkLines("chests.json lock win", lock.win);
      checkLines("chests.json lock lose", lock.lose);
    }
    for (const entry of chestFile.loot ?? []) {
      if (entry.item && !itemExists(entry.item)) problems.push(`chests.json loot: unknown item "${entry.item}"`);
      if (entry.reading && !readingIds.has(entry.reading)) problems.push(`chests.json loot: unknown reading "${entry.reading}"`);
    }
  }
  for (const relic of data.relics) {
    if (!relic.stages.length) continue;
    const where = `area${relic.area ?? 1}/relic.json`;
    if (!itemExists(relic.item)) problems.push(`${where}: unknown item "${relic.item}"`);
    relic.stages.forEach((stage) => {
      const at = `${where} stage ${stage.id}`;
      checkRule(at, stage);
      checkLines(`${at} intro`, stage.intro);
      checkLines(`${at} win`, stage.win);
      checkLines(`${at} lose`, stage.lose);
      creatureIds.add(creatureKey(stage.id, relic.area ?? 1));
    });
    checkLines(`${where} outro`, relic.outro);
    if (relic.found && (!relic.found.narration || !relic.found.narrationEn)) problems.push(`${where}: found needs narration and narrationEn`);
    checkRewards(where, relic.reward);
    for (const line of relic.verse ?? []) if (!line.text || !line.en) problems.push(`${where}: a verse line needs text and en`);
  }
  for (const item of Object.values(data.bank).flatMap((file) => file.items ?? [])) {
    if (item.creature && !creatureIds.has(creatureKey(item.creature, item.area ?? 1))) {
      problems.push(`listening ${item.id}: no creature or stage "${item.creature}" in area ${item.area ?? 1}`);
    }
  }
  const ids = new Set<string>();
  for (const entry of data.readings.readings) {
    const where = `readings.json ${entry.id}`;
    if (ids.has(entry.id)) problems.push(`${where}: duplicate id`);
    ids.add(entry.id);
    const reading = entry.reading;
    if (!reading?.title || !reading.text) problems.push(`${where}: needs title and text`);
    if (reading?.questions?.length !== 4) problems.push(`${where}: needs 4 questions`);
    for (const question of reading?.questions ?? []) {
      if (question.answers?.length !== 4 || new Set(question.answers).size !== 4) problems.push(`${where} ${question.id}: needs 4 distinct answers`);
    }
    for (const word of reading?.glossary ?? []) {
      if (!reading.text.toLowerCase().includes(word.form.toLowerCase())) problems.push(`${where}: glossary form "${word.form}" is not in the text`);
    }
    if (!(entry.pass >= 1 && entry.pass <= 4)) problems.push(`${where}: pass must be 1–4`);
    checkRewards(where, entry.reward);
  }
  return problems;
}

/**
 * The prototype's listening-duel lines (content/encounters.json) join the bank as
 * "detail" items: English question about one creature line. They have no English
 * translation of the line; the explanation covers it.
 */
const encounterItems: ListeningItem[] = encounters.flatMap((encounter) =>
  encounter.lines.map((line) => ({
    id: line.id,
    format: "detail" as const,
    lines: [{ voice: "creature", text: line.text, en: "" }],
    question: line.question,
    options: line.options,
    answer: line.answer,
    explanation: line.explanation,
    keyPhrase: line.keyPhrase,
    glossary: line.glossary ?? [],
    tags: ["creature"],
    difficulty: encounter.tier,
    area: 1,
    reviewed: line.reviewed,
  })),
);

export const bank: ListeningItem[] = [...Object.values(bankFiles).flatMap((file) => file.items ?? []), ...encounterItems];
export const creatures: Creature[] = Object.entries(creatureFiles).flatMap(([path, file]) => {
  const area = areaOfPath(path);
  return (file.creatures ?? []).map((creature) => ({ ...creature, area, key: creatureKey(creature.id, area) }) as Creature);
});
export const creatureByKey = new Map(creatures.map((creature) => [creature.key, creature]));
/** Each area's chests (content/area<N>/chests.json): the lock and the loot table. */
export const chestsByArea = new Map<number, ChestsFile>(Object.entries(chestFiles).map(([path, file]) => [areaOfPath(path), file]));
/** Each area's relic gauntlet (content/area<N>/relic.json). */
export const relicByArea = new Map<number, RelicFile>(
  Object.entries(relicFiles).map(([path, file]) => {
    const area = areaOfPath(path);
    file.area = area;
    return [area, file];
  }),
);
/** Area 1's chests and relic (tests and older callers). */
export const chests = chestsByArea.get(1)!;
export const relic = relicByArea.get(1)!;
/** Every readings file by area (content/area<N>…/readings.json); every reading carries its area. */
const readingFilesByArea = new Map<number, ReadingsFile[]>();
for (const [path, file] of Object.entries(readingFiles).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
  const area = areaOfPath(path);
  for (const entry of file.readings ?? []) entry.area = area;
  readingFilesByArea.set(area, [...(readingFilesByArea.get(area) ?? []), file]);
}
/** Each area's readings, its files merged (the board's perRun from the file without a `board.map`). */
export const readingsByArea = new Map<number, ReadingsFile>(
  [...readingFilesByArea.entries()]
    .sort(([a], [b]) => a - b)
    .map(([area, files]) => [area, { board: (files.find((file) => !file.board?.map) ?? files[0]).board, readings: files.flatMap((file) => file.readings ?? []) }]),
);

/** The readings a notice board on this map draws from: the file that names the map, else the area's unnamed one. */
export function boardReadingsFor(area: number, mapKey: string): ReadingsFile | undefined {
  const files = readingFilesByArea.get(area) ?? [];
  return files.find((file) => file.board?.map === mapKey) ?? files.find((file) => !file.board?.map);
}
/** Every area's readings together (the school, chest loot, validation). */
export const boardReadings: ReadingsFile = {
  board: readingsByArea.get(1)?.board ?? { perRun: 4 },
  readings: [...readingsByArea.values()].flatMap((file) => file.readings ?? []),
};
export const readingById = new Map(boardReadings.readings.map((entry) => [entry.id, entry]));

const problems = validateSide(
  { bank: bankFiles, creatures, chests: [...chestsByArea.values()], relics: [...relicByArea.values()], readings: boardReadings },
  (id) => itemById.has(id),
  new Set(Object.keys(voices)),
);
if (problems.length) throw new Error(`Side content problems:\n${problems.join("\n")}`);

/** Every area's haggles (content/area<N>/haggles.json), stamped with their area. */
export const haggles: readonly Haggle[] = Object.entries(haggleFiles)
  .sort(([a], [b]) => areaOfPath(a) - areaOfPath(b))
  .flatMap(([path, file]) => (file.haggles ?? []).map((haggle) => ({ ...haggle, area: areaOfPath(path) })));
export const haggleById: ReadonlyMap<string, Haggle> = new Map(haggles.map((haggle) => [haggle.id, haggle]));

/** Boruta's duel haggles: his `use: "duel"` haggles in his appearance's area. */
/** Items Boruta can sell back after the arrest (the guards sell him these): the buyback haggles' items. */
export function buybackItems(): Set<string> {
  return new Set(haggles.filter((haggle) => haggle.use === "buyback" && haggle.item).map((haggle) => haggle.item!));
}

/** Boruta's buyback haggles for what he holds from the arrest: one per item (drawn per run among that item's haggles). */
export function buybackHaggles(creature: Creature, sold: readonly string[]): Haggle[] {
  return haggles.filter((haggle) => haggle.use === "buyback" && haggle.merchant === creature.id && haggle.item && sold.includes(haggle.item));
}

export function duelHaggles(creature: Creature): Haggle[] {
  return haggles.filter((haggle) => haggle.use === "duel" && haggle.merchant === creature.id && haggle.area === creature.area);
}

const haggleProblems = validateHaggles(haggles, new Set(Object.keys(voices)), (id) => itemById.has(id));
if (haggleProblems.length) throw new Error(`Haggle content problems:\n${haggleProblems.join("\n")}`);
