import npcsJson from "../../content/area1/npcs.json";
import questsJson from "../../content/area1/quests.json";
import { itemById } from "../battle/content";
import type { GlossaryEntry } from "../challenge/content";

/*
 * Quest and NPC content (content/area1/*.json; schema in content/area1/README.md).
 * Validated on load: a broken reference fails loudly at startup, not mid-quest.
 */

export type VoicedLine = { id: string; voice: string; text: string; en: string };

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

type StepBase = { id: string; glossary?: GlossaryEntry[]; variants?: StepVariant[] };
/** narration: a short unvoiced text shown with the lines (e.g. Dobrawa humming as the basket comes back). */
export type TalkStep = StepBase & { kind: "talk"; npc: string; lines: VoicedLine[]; takesItem?: string; narration?: string; narrationEn?: string };
export type ListenStep = StepBase & { kind: "listen"; npc: string; lines: VoicedLine[]; questions: Question[]; pass: number };
export type DirectionsStep = StepBase & { kind: "directions"; npc: string; lines: VoicedLine[]; target: Target; wrongTargets: WrongTarget[] };
export type ReadStep = StepBase & { kind: "read"; at: Spot | { item: string }; reading: Reading; pass: number };
export type PickupStep = StepBase & {
  kind: "pickup";
  at: Spot;
  givesItem: string;
  lines?: VoicedLine[];
  foundText?: string;
  foundTextEn?: string;
};
export type QuestStep = TalkStep | ListenStep | DirectionsStep | ReadStep | PickupStep;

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
  onComplete?: { setFlags?: string[]; startQuests?: string[] };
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
  states: NpcState[];
};

type NpcsFile = { voices: Record<string, string>; npcs: Npc[] };
type QuestsFile = { quests: Quest[] };

const STEP_KINDS = ["talk", "listen", "directions", "read", "pickup"] as const;

/** Which fields a variant may replace, per step kind. */
const VARIANT_KEYS: Record<QuestStep["kind"], readonly string[]> = {
  talk: ["lines", "glossary"],
  listen: ["lines", "questions", "glossary"],
  directions: ["lines", "target", "wrongTargets", "glossary"],
  read: ["reading", "glossary"],
  pickup: ["lines", "foundText", "foundTextEn", "glossary"],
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
export function validateQuestContent(npcsFile: NpcsFile, questsFile: QuestsFile, itemExists: (id: string) => boolean, mapExists: (key: string) => boolean): string[] {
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
      if ("npc" in step && !npcIds.has(step.npc)) problems.push(`${at}: unknown npc "${step.npc}"`);
      if ("lines" in step) step.lines?.forEach((line) => checkLine(line, at));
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
      if (step.kind === "pickup") {
        checkSpot(step.at, at);
        checkItem(step.givesItem, at);
      }
      if (step.kind === "directions") {
        checkSpot(step.target, `${at} target`);
        checkItem(step.target.givesItem, at);
        step.wrongTargets.forEach((wrong) => checkSpot(wrong, `${at} wrong target`));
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

const npcsFile = npcsJson as unknown as NpcsFile;
const questsFile = questsJson as unknown as QuestsFile;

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
