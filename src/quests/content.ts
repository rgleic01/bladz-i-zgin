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

type StepBase = { id: string; glossary?: GlossaryEntry[] };
export type TalkStep = StepBase & { kind: "talk"; npc: string; lines: VoicedLine[]; takesItem?: string };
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
  voice: string;
  map: string;
  glossary?: GlossaryEntry[];
  ambient: VoicedLine[];
  states: NpcState[];
};

type NpcsFile = { voices: Record<string, string>; npcs: Npc[] };
type QuestsFile = { quests: Quest[] };

const STEP_KINDS = ["talk", "listen", "directions", "read", "pickup"] as const;

/** Collects every problem instead of stopping at the first, so one test run shows them all. */
export function validateQuestContent(npcsFile: NpcsFile, questsFile: QuestsFile, itemExists: (id: string) => boolean, mapExists: (key: string) => boolean): string[] {
  const problems: string[] = [];
  const lineIds = new Set<string>();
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
    npc.ambient.forEach((line) => checkLine(line, where));
    for (const state of npc.states ?? []) {
      state.lines?.forEach((line) => checkLine(line, where));
      for (const id of [state.when.quest, state.startQuest, state.continueQuest]) {
        if (id && !questIds.has(id)) problems.push(`${where}: unknown quest "${id}"`);
      }
    }
    const shop = (npc as { shop?: Record<string, VoicedLine | string> }).shop;
    for (const line of Object.values(shop ?? {})) if (typeof line === "object") checkLine(line, `${where} shop`);
  }

  for (const quest of questsFile.quests) {
    const where = `quest ${quest.id}`;
    if (!npcIds.has(quest.giver)) problems.push(`${where}: unknown giver "${quest.giver}"`);
    for (const id of [...quest.requires.quests, ...(quest.onComplete?.startQuests ?? [])]) {
      if (!questIds.has(id)) problems.push(`${where}: unknown quest "${id}"`);
    }
    for (const reward of quest.rewards.items ?? []) checkItem(reward.item, `${where} rewards`);
    const stepIds = new Set<string>();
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
