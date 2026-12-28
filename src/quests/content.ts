import { itemById } from "../battle/content";
import type { GlossaryEntry } from "../challenge/content";
import { inscriptionById } from "../codex/inscription";

/*
 * Quest and NPC content (content/area<N>/quests.json and npcs.json; schema in content/area1/README.md).
 * Every area's files are merged: quest and NPC ids are unique across areas.
 * Validated on load: a broken reference fails loudly at startup, not mid-quest.
 */

/** A spoken line. In a quest step, `when` makes it play only while the condition holds (same shape as npcs.json). */
/**
 * muffled: an echo (Powrót), rendered through a muffling filter by the audio script; the game shows a wisp of mist where
 * it plays. "distant": a much older echo, thinner and further off.
 */
export type VoicedLine = { id: string; voice: string; text: string; en: string; when?: NpcWhen; muffled?: boolean | "distant"; echo?: "mountain"; standard?: string };

export type Question = { id: string; lang: "en" | "pl"; prompt: string; answers: string[]; explanation?: string; keyPhrase?: string };

export type Reading = { title: string; level: string; text: string; en?: string; glossary: GlossaryEntry[]; questions: Question[] };

/** A tile area on a map, in tiles (w/h default 1). */
export type Spot = { map: string; x: number; y: number; w?: number; h?: number };

export type Target = Spot & { interact?: boolean; givesItem?: string; description?: string };
export type WrongTarget = Spot & { feedback: string; trigger?: "enter" | "interact" };

/**
 * A story-quest variant of one step (content/area1/SIDE.md, "Story variants"): it replaces any of these
 * fields for the run. The step as written is variant 0; `variants[0]` is variant 1, and so on.
 */
export type StepVariant = Partial<{
  lines: VoicedLine[];
  questions: Question[];
  reading: Reading;
  target: Target;
  wrongTargets: WrongTarget[];
  glossary: GlossaryEntry[];
  foundText: string;
  foundTextEn: string;
}>;

/** A character standing at a spot while its step is current (README: "figure"); `near`: only within n tiles. */
export type Figure = Spot & {
  companion?: string;
  sheet?: string;
  frame?: number;
  near?: number;
  /** When the step's target is found here: a „!” over the figure, this narration, then it fades away (Jan joining). */
  found?: { narration: string; narrationEn: string };
};
/**
 * fight: an enemy (enemies.json) fought when the step's panel closes; the step is done only once it is won (a4-q8:
 * Smętek at the lamp). Losing is an ordinary death; the step plays again. Skipped if the enemy's defeatFlag is set.
 */
type StepBase = { id: string; glossary?: GlossaryEntry[]; variants?: StepVariant[]; figure?: Figure; fight?: string };
/** narration: a short unvoiced text shown with the lines (e.g. Dobrawa humming as the basket comes back). */
/**
 * `at` (talk and listen): the step plays at that spot instead of at the NPC, who then only names the speaker
 * (Sroka through the cell wall; the jailer heard from inside the bars).
 */
export type TalkStep = StepBase & { kind: "talk"; npc: string; at?: Spot; lines: VoicedLine[]; takesItem?: string; narration?: string; narrationEn?: string };
/**
 * failFlags (Area 3's trial testimony): one try only; failing sets these flags and the quest goes on anyway
 * (e.g. `a3-hanka-hanged`). Without it, a failed listen step is retried until passed.
 */
export type ListenStep = StepBase & { kind: "listen"; npc: string; at?: Spot; lines: VoicedLine[]; questions: Question[]; pass: number; failFlags?: string[] };
export type DirectionsStep = StepBase & { kind: "directions"; npc: string; lines: VoicedLine[]; target: Target; wrongTargets: WrongTarget[] };
/** readingId: the reading in readings.json this step copies (Jan's bark notes); for reference only. */
export type ReadStep = StepBase & { kind: "read"; at: Spot | { item: string }; reading: Reading; pass: number; readingId?: string };
/** Each line is played and typed; `pass` lines must be right. accept: other correct spellings, per line id. */
export type DictationStep = StepBase & { kind: "dictation"; npc?: string; at?: Spot; lines: VoicedLine[]; accept?: Record<string, string[]>; pass: number };
/** One option of a choice step: picking it sets `flag` and plays `after`. */
/** leaveParty: companions who leave for good when this option is picked (a4-q10: Sroka sent away). */
export type ChoiceOption = { id: string; text: string; en: string; flag: string; after: VoicedLine[]; leaveParty?: string[] };
/** A story choice (WORLD_PLAN §2.6): the lines play, then the player picks one option, once and for good. */
export type ChoiceStep = StepBase & { kind: "choice"; npc?: string; at?: Spot; lines: VoicedLine[]; options: ChoiceOption[] };
/**
 * Haggling at a stall (Area 3: the cure for Jan): one of `haggles` (haggles.json ids, `use: "quest"`) is drawn
 * per run; the step is done once a deal closes and the player pays. `lines` play before the haggle.
 */
export type HaggleStep = StepBase & { kind: "haggle"; npc: string; lines?: VoicedLine[]; haggles: string[] };
export type PickupStep = StepBase & {
  kind: "pickup";
  at: Spot;
  givesItem: string;
  lines?: VoicedLine[];
  foundText?: string;
  foundTextEn?: string;
};
/**
 * The player's letter opens (content/letter.json); `flag` is set as it opens, so lines locked until it can clear
 * (a4-q9: a4-letter-turns unlocks l14–l15). It plays right after the step before it, or when the player opens the
 * letter (L) while it is the current step. `narration`: what he sees first, shown before the letter.
 */
export type LetterStep = StepBase & { kind: "letter"; title?: string; narration?: string; narrationEn?: string; flag?: string };
/**
 * A carved inscription (content/area<N>/inscriptions.json) read at `at`: done once every worn ending is right
 * (src/codex/inscription.ts). `lines` play first (Mścisław: „Pokaż, młodzieńcze…”); `npc` only names their speaker.
 */
export type InscriptionStep = StepBase & { kind: "inscription"; at: Spot; inscription: string; npc?: string; lines?: VoicedLine[] };
export type QuestStep = TalkStep | ListenStep | DirectionsStep | ReadStep | PickupStep | DictationStep | ChoiceStep | HaggleStep | LetterStep | InscriptionStep;

export type Rewards = { money?: number; xp?: number; items?: Array<{ item: string; count: number }> };

export type Quest = {
  id: string;
  title: string;
  titleEn: string;
  giver: string;
  summary: string;
  requires: { quests: string[]; flags: string[] };
  steps: QuestStep[];
  rewards: Rewards;
  perfectBonus?: { money?: number; xp?: number };
  /**
   * joinParty: companions who join the hero (content/companions.json ids). leaveParty: companions who stay behind
   * (Jan waits at the inn with Kasia while the hero is in the jail; a later quest's joinParty brings him back).
   * arrest: the town guard takes everything carried (src/progression/confiscation.ts) and the player wakes
   * at `entry` (an object name) on `map` (the Area 3 jail). returnGear: the evidence-room heist gives it back.
   */
  onComplete?: {
    setFlags?: string[];
    /** Flags set only if `when` holds at completion (a3-q12: Hanka saved unless a testimony failed). */
    setFlagsWhen?: Array<{ when: NpcWhen; flags: string[] }>;
    startQuests?: string[];
    joinParty?: string[];
    leaveParty?: string[];
    arrest?: { map: string; entry: string };
    returnGear?: boolean;
  };
  /** Walking into this area starts the quest, if it is available. */
  startsOn?: Spot;
  /** Prop tiles that are gone once the named step is finished (the Wodnik's pots). */
  scenery?: Array<Spot & { goneAfter: string }>;
};

export type QuestStatus = "locked" | "available" | "active" | "done";

export type NpcWhen = { quest?: string; status?: QuestStatus; step?: string; flag?: string; flagNot?: string };
export type NpcState = { when: NpcWhen; lines?: VoicedLine[]; startQuest?: string; continueQuest?: string; blocksExit?: string };
export type Npc = {
  id: string;
  name: string;
  sprite: { sheet: string; frame: number };
  shop?: { open?: VoicedLine };
  /** The bakałarz: talking opens the parish school (replay activities by category). */
  school?: { open?: VoicedLine };
  /** The skarbnik: talking opens the skarbiec (bank grosze so death can't take them). */
  bank?: { open?: VoicedLine };
  voice: string;
  map: string;
  glossary?: GlossaryEntry[];
  /** Random line when no state matches; a line with `when` joins the rotation only while it matches. */
  ambient: Array<VoicedLine & { when?: NpcWhen }>;
  /** Unvoiced text shown when no state matches and there is no ambient line (a mute NPC: the silent man in Pamięć I). */
  narration?: Array<{ text: string; en: string }>;
  /** Heard from where the NPC stands while shown (Dobrawa humming at the grave): a track in content/sound.json,
   *  loudest beside her, silent beyond `radius` tiles (default 8). */
  hum?: { track: string; radius?: number };
  states: NpcState[];
  /** Where the NPC stands instead of its map object while `when` holds (first match). */
  positions?: Array<Spot & { when: NpcWhen }>;
  /** Only on the map while this holds (Kasia from a3-q3 on). Absent: always there. */
  visibleWhen?: NpcWhen;
};

type NpcsFile = { voices: Record<string, string>; npcs: Npc[] };
type QuestsFile = { quests: Quest[] };

const STEP_KINDS = ["talk", "listen", "directions", "read", "pickup", "dictation", "choice", "haggle", "letter", "inscription"] as const;

/** Which fields a variant may replace, per step kind. */
const VARIANT_KEYS: Record<QuestStep["kind"], readonly string[]> = {
  talk: ["lines", "glossary"],
  listen: ["lines", "questions", "glossary"],
  directions: ["lines", "target", "wrongTargets", "glossary"],
  read: ["reading", "glossary"],
  pickup: ["lines", "foundText", "foundTextEn", "glossary"],
  dictation: [],
  choice: [],
  haggle: [],
  letter: [],
  inscription: [],
};

/**
 * The step as played in variant `variantIndex`: 0 (or any index the step has no variant for) is the
 * step as written; n applies `variants[n - 1]` over it.
 */
export function resolveStep<T extends QuestStep>(step: T, variantIndex: number): T {
  const variant = Number.isInteger(variantIndex) && variantIndex > 0 ? step.variants?.[variantIndex - 1] : undefined;
  return variant ? ({ ...step, ...variant } as T) : step;
}

/** How many versions of the quest exist (the original plus its variants); 1 when it has none. */
export function variantCount(quest: Quest): number {
  return 1 + Math.max(0, ...quest.steps.map((step) => step.variants?.length ?? 0));
}

/** Collects every problem instead of stopping at the first, so one test run shows them all. */
export function validateQuestContent(
  npcsFile: NpcsFile,
  questsFile: QuestsFile,
  itemExists: (id: string) => boolean,
  mapExists: (key: string) => boolean,
  /** haggles.json ids (side content); checked by the test, since side content loads after quests. */
  haggleExists: (id: string) => boolean = () => true,
): string[] {
  const problems: string[] = [];
  const lineIds = new Set<string>();
  const questionIds = new Set<string>();
  const npcIds = new Set(npcsFile.npcs.map((npc) => npc.id));
  const questIds = new Set(questsFile.quests.map((quest) => quest.id));

  const checkLine = (line: VoicedLine, where: string) => {
    if (!line.id || !line.text) problems.push(`${where}: line without id or text`);
    if (lineIds.has(line.id)) problems.push(`${where}: duplicate line id ${line.id}`);
    lineIds.add(line.id);
    if (!(line.voice in npcsFile.voices)) problems.push(`${where}: line ${line.id} has unknown voice "${line.voice}"`);
    if (line.when?.quest && !questIds.has(line.when.quest)) problems.push(`${where}: line ${line.id} refers to unknown quest "${line.when.quest}"`);
  };
  const checkQuestion = (question: Question, where: string) => {
    if (question.answers?.length !== 4) problems.push(`${where}: question ${question.id} needs 4 answers`);
    if (questionIds.has(question.id)) problems.push(`${where}: duplicate question id ${question.id}`);
    questionIds.add(question.id);
  };
  const checkSpot = (spot: Spot, where: string) => {
    if (!mapExists(spot.map)) problems.push(`${where}: unknown map "${spot.map}"`);
    if (!Number.isInteger(spot.x) || !Number.isInteger(spot.y)) problems.push(`${where}: tile x/y must be integers`);
  };
  const checkItem = (id: string | undefined, where: string) => {
    if (id && !itemExists(id)) problems.push(`${where}: unknown item "${id}" (add it to content/items.json)`);
  };

  for (const npc of npcsFile.npcs) {
    const where = `npc ${npc.id}`;
    if (!(npc.voice in npcsFile.voices)) problems.push(`${where}: unknown voice "${npc.voice}"`);
    npc.ambient.forEach((line) => {
      checkLine(line, where);
      if (line.when?.quest && !questIds.has(line.when.quest)) problems.push(`${where}: ambient line ${line.id} refers to unknown quest "${line.when.quest}"`);
    });
    for (const state of npc.states ?? []) {
      state.lines?.forEach((line) => checkLine(line, where));
      for (const id of [state.when.quest, state.startQuest, state.continueQuest]) {
        if (id && !questIds.has(id)) problems.push(`${where}: unknown quest "${id}"`);
      }
    }
    for (const position of npc.positions ?? []) checkSpot(position, `${where} position`);
    if (npc.visibleWhen?.quest && !questIds.has(npc.visibleWhen.quest)) problems.push(`${where}: visibleWhen refers to unknown quest "${npc.visibleWhen.quest}"`);
    for (const key of ["shop", "school", "bank"] as const) {
      const lines = (npc as unknown as Record<string, Record<string, VoicedLine | string> | undefined>)[key];
      for (const line of Object.values(lines ?? {})) if (typeof line === "object") checkLine(line, `${where} ${key}`);
    }
  }

  for (const quest of questsFile.quests) {
    const where = `quest ${quest.id}`;
    if (!npcIds.has(quest.giver)) problems.push(`${where}: unknown giver "${quest.giver}"`);
    for (const id of [...quest.requires.quests, ...(quest.onComplete?.startQuests ?? [])]) {
      if (!questIds.has(id)) problems.push(`${where}: unknown quest "${id}"`);
    }
    for (const reward of quest.rewards.items ?? []) checkItem(reward.item, `${where} rewards`);
    const arrest = quest.onComplete?.arrest;
    if (arrest && (!mapExists(arrest.map) || typeof arrest.entry !== "string" || !arrest.entry)) {
      problems.push(`${where} onComplete.arrest: needs a known map and an entry (object name)`);
    }
    const paid = Boolean(quest.rewards.money || quest.rewards.xp || quest.rewards.items?.length || quest.perfectBonus);
    if (arrest && paid) problems.push(`${where} onComplete.arrest: the quest that ends in the arrest pays no reward`);
    if (arrest && quest.onComplete?.returnGear) problems.push(`${where} onComplete: arrest and returnGear can't be in one quest`);
    if (quest.startsOn) checkSpot(quest.startsOn, `${where} startsOn`);
    for (const spot of quest.scenery ?? []) {
      checkSpot(spot, `${where} scenery`);
      if (!quest.steps.some((step) => step.id === spot.goneAfter)) problems.push(`${where} scenery: unknown step "${spot.goneAfter}"`);
    }
    const stepIds = new Set<string>();
    const variantCounts = new Set(quest.steps.filter((step) => step.variants).map((step) => step.variants!.length));
    if (variantCounts.size > 1) problems.push(`${where}: steps have different numbers of variants (${[...variantCounts].join(", ")})`);
    for (const step of quest.steps) {
      const at = `${where} step ${step.id}`;
      if (stepIds.has(step.id)) problems.push(`${at}: duplicate step id`);
      stepIds.add(step.id);
      if (!(STEP_KINDS as readonly string[]).includes(step.kind)) {
        problems.push(`${at}: unknown kind "${(step as { kind: string }).kind}"`);
        continue;
      }
      if ("npc" in step && step.npc && !npcIds.has(step.npc)) problems.push(`${at}: unknown npc "${step.npc}"`);
      if ("lines" in step) step.lines?.forEach((line) => checkLine(line, at));
      if ("failFlags" in step && step.failFlags !== undefined) {
        if (step.kind !== "listen") problems.push(`${at}: only listen steps can have failFlags`);
        else if (!Array.isArray(step.failFlags) || step.failFlags.length === 0 || step.failFlags.some((flag) => typeof flag !== "string" || !flag)) {
          problems.push(`${at}: failFlags must be a non-empty list of flag names`);
        }
      }
      if (step.kind === "listen") {
        step.questions.forEach((question) => checkQuestion(question, at));
        if (step.pass > step.questions.length) problems.push(`${at}: pass ${step.pass} > ${step.questions.length} questions`);
      }
      if (step.kind === "read") {
        step.reading.questions.forEach((question) => checkQuestion(question, at));
        if (step.pass > step.reading.questions.length) problems.push(`${at}: pass ${step.pass} > ${step.reading.questions.length} questions`);
        if ("item" in step.at) checkItem(step.at.item, at);
        else checkSpot(step.at, at);
      }
      if (step.kind === "talk") checkItem(step.takesItem, at);
      if ((step.kind === "talk" || step.kind === "listen") && step.at) checkSpot(step.at, at);
      if (step.kind === "dictation" || step.kind === "choice") {
        if (!step.npc && !step.at) problems.push(`${at}: needs npc or at`);
        if (step.at) checkSpot(step.at, at);
      }
      if (step.kind === "dictation") {
        if (step.lines.some((line) => line.when)) problems.push(`${at}: dictation lines cannot have when (pass counts them)`);
        if (!step.lines.length || step.pass < 1 || step.pass > step.lines.length) problems.push(`${at}: pass must be 1–${step.lines.length}`);
        for (const id of Object.keys(step.accept ?? {})) if (!step.lines.some((line) => line.id === id)) problems.push(`${at}: accept for unknown line ${id}`);
      }
      if (step.kind === "choice") {
        if (step.options.length < 2) problems.push(`${at}: a choice needs at least 2 options`);
        for (const option of step.options) {
          if (!option.id || !option.text || !option.flag) problems.push(`${at}: option needs id, text and flag`);
          option.after.forEach((line) => checkLine(line, `${at} option ${option.id}`));
        }
      }
      if (step.kind === "haggle") {
        if (!Array.isArray(step.haggles) || step.haggles.length === 0) problems.push(`${at}: needs haggles (haggles.json ids)`);
        for (const id of step.haggles ?? []) if (!haggleExists(id)) problems.push(`${at}: unknown haggle "${id}"`);
      }
      if (step.kind === "inscription") {
        checkSpot(step.at, at);
        const inscription = inscriptionById.get(step.inscription);
        if (!inscription) problems.push(`${at}: unknown inscription "${step.inscription}" (content/area<N>/inscriptions.json)`);
        else if (inscription.at) problems.push(`${at}: inscription "${step.inscription}" has its own at (a map spot); a quest step's inscription has none`);
      }
      if (step.kind === "pickup") {
        checkSpot(step.at, at);
        checkItem(step.givesItem, at);
      }
      if (step.kind === "directions") {
        checkSpot(step.target, `${at} target`);
        checkItem(step.target.givesItem, at);
        step.wrongTargets.forEach((wrong) => checkSpot(wrong, `${at} wrong target`));
      }
      if (step.figure) {
        checkSpot(step.figure, `${at} figure`);
        if (!step.figure.companion && !step.figure.sheet) problems.push(`${at} figure: needs companion or sheet`);
      }
      (step.variants ?? []).forEach((variant, i) => {
        const vat = `${at} variant ${i + 1}`;
        for (const key of Object.keys(variant)) {
          // "reviewed" and "_note"-style keys are review metadata, not played content.
          if (key === "reviewed" || key.startsWith("_")) continue;
          if (!VARIANT_KEYS[step.kind].includes(key)) problems.push(`${vat}: a ${step.kind} step's variant cannot set "${key}"`);
        }
        // Only the variant's own fields: inherited ones were checked on the base step.
        variant.lines?.forEach((line) => checkLine(line, vat));
        variant.questions?.forEach((question) => checkQuestion(question, vat));
        variant.reading?.questions.forEach((question) => checkQuestion(question, vat));
        const played = resolveStep(step, i + 1);
        if (played.kind === "listen" && played.pass > played.questions.length) problems.push(`${vat}: pass ${played.pass} > ${played.questions.length} questions`);
        if (played.kind === "read" && played.pass > played.reading.questions.length) problems.push(`${vat}: pass ${played.pass} > ${played.reading.questions.length} questions`);
        if (variant.target) {
          checkSpot(variant.target, `${vat} target`);
          checkItem(variant.target.givesItem, vat);
        }
        variant.wrongTargets?.forEach((wrong) => checkSpot(wrong, `${vat} wrong target`));
      });
    }
  }

  for (const npc of npcsFile.npcs) {
    for (const state of npc.states ?? []) {
      const quest = questsFile.quests.find((candidate) => candidate.id === state.when.quest);
      if (state.when.step && quest && !quest.steps.some((step) => step.id === state.when.step)) {
        problems.push(`npc ${npc.id}: state refers to unknown step "${state.when.step}" of ${quest.id}`);
      }
    }
  }
  return problems;
}

const npcFiles = import.meta.glob<NpcsFile>("../../content/area*/npcs.json", { eager: true, import: "default" });
const questFiles = import.meta.glob<QuestsFile>("../../content/area*/quests.json", { eager: true, import: "default" });
const byArea = <T>(files: Record<string, T>): T[] =>
  Object.entries(files)
    .sort(([a], [b]) => Number(/area(\d+)/.exec(a)?.[1]) - Number(/area(\d+)/.exec(b)?.[1]))
    .map(([, file]) => file);
/** All areas' NPCs and quests as one file; voices are shared (Area 1's descriptions win). */
export function mergeQuestFiles(npcList: NpcsFile[], questList: QuestsFile[]): { npcsFile: NpcsFile; questsFile: QuestsFile } {
  const voices: Record<string, string> = {};
  for (const file of npcList) for (const [id, text] of Object.entries(file.voices ?? {})) voices[id] ??= text;
  return { npcsFile: { voices, npcs: npcList.flatMap((file) => file.npcs) }, questsFile: { quests: questList.flatMap((file) => file.quests) } };
}
const { npcsFile, questsFile } = mergeQuestFiles(byArea(npcFiles), byArea(questFiles));

export const voices: Readonly<Record<string, string>> = npcsFile.voices;
export const npcs: readonly Npc[] = npcsFile.npcs.map((npc) => ({ ...npc, ambient: npc.ambient ?? [], states: npc.states ?? [] }));
export const quests: readonly Quest[] = questsFile.quests;
export const npcById: ReadonlyMap<string, Npc> = new Map(npcs.map((npc) => [npc.id, npc]));
export const questById: ReadonlyMap<string, Quest> = new Map(quests.map((quest) => [quest.id, quest]));

/** Runtime check without map knowledge (maps are checked by the test). */
const problems = validateQuestContent(npcsFile, questsFile, (id) => itemById.has(id), () => true);
if (problems.length > 0) throw new Error(`Quest content problems:\n${problems.join("\n")}`);

export function stepIndex(quest: Quest, stepId: string): number {
  return quest.steps.findIndex((step) => step.id === stepId);
}
