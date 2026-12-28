import type { DeepReadonly } from "../state/GameStore";
import { gainXp } from "../progression/stats";
import { perkEffects } from "../progression/perks";
import type { SaveData } from "../state/save";
import { joinParty, leaveParty } from "../party/campfire";
import { confiscate, returnConfiscated } from "../progression/confiscation";
import { buybackItems } from "../side/content";
import { rngFor, runSeed } from "../side/run";
import {
  npcById,
  questById,
  quests as allQuests,
  resolveStep,
  variantCount,
  type DirectionsStep,
  type Figure,
  type Npc,
  type NpcState,
  type NpcWhen,
  type Quest,
  type QuestStatus,
  type QuestStep,
  type Spot,
  type VoicedLine,
  type WrongTarget,
} from "./content";

/*
 * Quest engine: pure functions over the save. A quest's progress is stored in
 * save.quests[id] = { status: "active" | "done", step }, so no new save fields;
 * "available" is worked out from `requires`. Mistakes on "directions" steps (for
 * the perfect-run bonus) are counted in the flag "quest-mistakes:<questId>".
 */

type State = DeepReadonly<SaveData> | SaveData;

const mistakesFlag = (questId: string) => `quest-mistakes:${questId}`;

export function questStatus(state: State, quest: Quest): QuestStatus {
  const progress = state.quests[quest.id];
  if (progress?.status === "done") return "done";
  if (progress?.status === "active") return "active";
  const questsDone = quest.requires.quests.every((id) => state.quests[id]?.status === "done");
  const flagsSet = quest.requires.flags.every((flag) => Boolean(state.flags[flag]));
  return questsDone && flagsSet ? "available" : "locked";
}

/** Which of the quest's versions this run plays (0 = as written), from the run seed. */
export function questVariant(state: State, quest: Quest): number {
  const count = variantCount(quest);
  if (count <= 1) return 0;
  return Math.floor(rngFor(runSeed(state.flags), "variant", quest.id)() * count);
}

/** The active quest's current step, in this run's version. */
export function currentStep(state: State, quest: Quest): QuestStep | undefined {
  const progress = state.quests[quest.id];
  if (progress?.status !== "active") return undefined;
  const step = quest.steps[progress.step ?? 0];
  return step && withLinesNow(state, resolveStep(step, questVariant(state, quest)));
}

/**
 * Whether the story has got past a point: "quest" once it is done, "quest:step" once that step is finished
 * (the quest is further on, or done). Painted items use it to appear after a scene (`after`).
 */
export function passed(state: State, point: string): boolean {
  const [questId, stepId] = point.split(":");
  const quest = questById.get(questId);
  const progress = state.quests[questId];
  if (!quest || !progress) return false;
  if (progress.status === "done") return true;
  if (!stepId) return false;
  const index = quest.steps.findIndex((step) => step.id === stepId);
  return index >= 0 && (progress.step ?? 0) > index;
}

/** The step with only the lines (and a choice's `after` lines) whose `when` holds now. */
export function withLinesNow<T extends QuestStep>(state: State, step: T): T {
  const holds = (line: VoicedLine) => !line.when || whenMatches(state, line.when);
  const lines = "lines" in step && step.lines ? step.lines : undefined;
  const conditional = lines?.some((line) => line.when) || (step.kind === "choice" && step.options.some((option) => option.after.some((line) => line.when)));
  if (!conditional) return step;
  const out = { ...step, ...(lines ? { lines: lines.filter(holds) } : {}) } as T;
  if (out.kind === "choice") out.options = out.options.map((option) => ({ ...option, after: option.after.filter(holds) }));
  return out;
}

/** One finished step's spoken lines, for the transcript in the quest log. */
export type HeardStep = { stepId: string; npc?: string; lines: VoicedLine[] };

/**
 * What the player has heard in this quest so far, in this run's version: the spoken lines of every finished step
 * (all steps once the quest is done). A choice step adds the option he picked. Shown free in the quest log (Rob,
 * 2026-12-23: after an activity the text is no longer a test, so its words can be looked up and banked).
 */
export function heardLines(state: State, quest: Quest): HeardStep[] {
  const progress = state.quests[quest.id];
  if (!progress) return [];
  const finished = progress.status === "done" ? quest.steps.length : (progress.step ?? 0);
  const variant = questVariant(state, quest);
  return quest.steps.slice(0, finished).flatMap((raw) => {
    const step = withLinesNow(state, resolveStep(raw, variant));
    const lines: VoicedLine[] = "lines" in step && step.lines ? [...step.lines] : [];
    if (step.kind === "choice") {
      const picked = step.options.find((option) => state.flags[option.flag]);
      if (picked) lines.push(...picked.after);
    }
    if (!lines.length) return [];
    return [{ stepId: step.id, npc: "npc" in step ? step.npc : undefined, lines }];
  });
}

export function activeQuests(state: State): Array<{ quest: Quest; step: QuestStep }> {
  return allQuests.flatMap((quest) => {
    const step = currentStep(state, quest);
    return step ? [{ quest, step }] : [];
  });
}

/** Whether a `when` condition (npcs.json) holds now. */
export function whenMatches(state: State, when: NpcWhen): boolean {
  if (when.flag && !state.flags[when.flag]) return false;
  if (when.flagNot && state.flags[when.flagNot]) return false;
  if (when.quest) {
    const quest = questById.get(when.quest);
    if (!quest) return false;
    if (when.status && questStatus(state, quest) !== when.status) return false;
    if (when.step && currentStep(state, quest)?.id !== when.step) return false;
  }
  return true;
}

/** The NPC's ambient lines in rotation now: those without `when`, plus those whose `when` holds. */
export function ambientLines(state: State, npc: Npc): Npc["ambient"] {
  return npc.ambient.filter((line) => !line.when || whenMatches(state, line.when));
}

function stateMatches(state: State, npcState: NpcState): boolean {
  if (!whenMatches(state, npcState.when)) return false;
  if (npcState.startQuest) {
    const quest = questById.get(npcState.startQuest);
    if (!quest || questStatus(state, quest) !== "available") return false;
  }
  return true;
}

export type NpcAction =
  | { kind: "step"; quest: Quest; step: QuestStep }
  | { kind: "start"; quest: Quest }
  | { kind: "lines"; lines: VoicedLine[] }
  | { kind: "ambient" };

/**
 * What talking to an NPC does, in this order:
 * 1. the current step of an active quest that belongs to this NPC (report back, follow-up dialogue),
 * 2. the NPC's first matching state (start a quest, continue one, or say its lines),
 * 3. an ambient line.
 */
export function npcAction(state: State, npcId: string): NpcAction {
  for (const { quest, step } of activeQuests(state)) {
    // A step played at a spot (`at`) is done there, not by talking to its NPC.
    if ("npc" in step && step.npc === npcId && !("at" in step && step.at)) return { kind: "step", quest, step };
  }
  const npc = npcById.get(npcId);
  for (const npcState of npc?.states ?? []) {
    if (!stateMatches(state, npcState)) continue;
    if (npcState.startQuest) return { kind: "start", quest: questById.get(npcState.startQuest)! };
    if (npcState.continueQuest) {
      const quest = questById.get(npcState.continueQuest)!;
      const step = currentStep(state, quest);
      if (step) return { kind: "step", quest, step };
    }
    if (npcState.lines?.length) return { kind: "lines", lines: npcState.lines };
  }
  return { kind: "ambient" };
}

/** Quest marker over an NPC: "!" = has a quest for you, "?" = you have something to do with them. */
export function npcMarker(state: State, npcId: string): "!" | "?" | undefined {
  const action = npcAction(state, npcId);
  if (action.kind === "start") return "!";
  if (action.kind === "step") return "?";
  return undefined;
}

/** Tile distance (Chebyshev) from a tile to a spot area; Infinity on another map. */
function spotDistance(spot: Spot, map: string, tileX: number, tileY: number): number {
  if (spot.map !== map) return Infinity;
  const dx = Math.max(spot.x - tileX, 0, tileX - (spot.x + (spot.w ?? 1) - 1));
  const dy = Math.max(spot.y - tileY, 0, tileY - (spot.y + (spot.h ?? 1) - 1));
  return Math.max(dx, dy);
}

type SpotFound =
  | { kind: "target"; quest: Quest; step: DirectionsStep }
  | { kind: "wrong"; quest: Quest; step: DirectionsStep; wrong: WrongTarget }
  | { kind: "read"; quest: Quest; step: Extract<QuestStep, { kind: "read" }> }
  | { kind: "pickup"; quest: Quest; step: Extract<QuestStep, { kind: "pickup" }> }
  | { kind: "dictation"; quest: Quest; step: Extract<QuestStep, { kind: "dictation" }> }
  | { kind: "choice"; quest: Quest; step: Extract<QuestStep, { kind: "choice" }> }
  | { kind: "talk"; quest: Quest; step: Extract<QuestStep, { kind: "talk" }> }
  | { kind: "listen"; quest: Quest; step: Extract<QuestStep, { kind: "listen" }> }
  | { kind: "inscription"; quest: Quest; step: Extract<QuestStep, { kind: "inscription" }> };
export type SpotAction = SpotFound & { distance: number; spot: Spot };

/**
 * The nearest quest spot for the active quests' current steps.
 * mode "interact": the player pressed E; spots on or next to (1 tile) the player's tile count.
 * mode "enter": the player walked onto the tile (only wrong targets with trigger "enter").
 * On a tie the right target wins over a wrong one.
 */
export function spotAction(state: State, map: string, tileX: number, tileY: number, mode: "interact" | "enter"): SpotAction | undefined {
  const reach = mode === "interact" ? 1 : 0;
  const found: SpotAction[] = [];
  const consider = (spot: Spot, action: SpotFound) => {
    const distance = spotDistance(spot, map, tileX, tileY);
    if (distance <= reach) found.push({ ...action, distance, spot });
  };
  for (const { quest, step } of activeQuests(state)) {
    if (step.kind === "directions") {
      if (mode === "interact") consider(step.target, { kind: "target", quest, step });
      for (const wrong of step.wrongTargets) {
        if ((wrong.trigger ?? "interact") === mode) consider(wrong, { kind: "wrong", quest, step, wrong });
      }
    }
    if (mode !== "interact") continue;
    if (step.kind === "read" && "map" in step.at) consider(step.at, { kind: "read", quest, step });
    if (step.kind === "pickup") consider(step.at, { kind: "pickup", quest, step });
    if (step.kind === "dictation" && step.at) consider(step.at, { kind: "dictation", quest, step });
    if (step.kind === "choice" && step.at) consider(step.at, { kind: "choice", quest, step });
    if (step.kind === "talk" && step.at) consider(step.at, { kind: "talk", quest, step });
    if (step.kind === "listen" && step.at) consider(step.at, { kind: "listen", quest, step });
    if (step.kind === "inscription") consider(step.at, { kind: "inscription", quest, step });
  }
  return found.sort((a, b) => a.distance - b.distance || Number(a.kind === "wrong") - Number(b.kind === "wrong"))[0];
}

function inSpot(spot: Spot, map: string, tileX: number, tileY: number): boolean {
  return spotDistance(spot, map, tileX, tileY) === 0;
}

/** Whether the quest's step `stepId` is behind the player (the quest is done or has moved past it). */
export function stepFinished(state: State, quest: Quest, stepId: string): boolean {
  const progress = state.quests[quest.id];
  if (progress?.status === "done") return true;
  if (progress?.status !== "active") return false;
  const index = quest.steps.findIndex((step) => step.id === stepId);
  return index >= 0 && (progress.step ?? 0) > index;
}

/** Prop tiles on this map that quests have cleared away. */
export function goneScenery(state: State, map: string): Spot[] {
  return allQuests.flatMap((quest) => (quest.scenery ?? []).filter((spot) => spot.map === map && stepFinished(state, quest, spot.goneAfter)));
}

/** Available quests that start when the player walks onto this tile. */
export function questsStartingAt(state: State, map: string, tileX: number, tileY: number): Quest[] {
  return allQuests.filter((quest) => quest.startsOn && inSpot(quest.startsOn, map, tileX, tileY) && questStatus(state, quest) === "available");
}

/**
 * Echo spots on this map: the current steps that play at a spot (`at`) and whose lines are all echoes (`muffled`).
 * The world shows the speaking NPC's look there, faint, so the player can find where the voice hangs.
 */
export function echoSpotsOn(state: State, map: string): Array<{ questId: string; npc: string; x: number; y: number }> {
  return activeQuests(state).flatMap(({ quest, step }) => {
    if ((step.kind !== "listen" && step.kind !== "talk") || !step.at || step.at.map !== map) return [];
    if (!step.lines.length || !step.lines.every((line) => line.muffled)) return [];
    return [{ questId: quest.id, npc: step.npc, x: step.at.x, y: step.at.y }];
  });
}

/** Figures standing on this map for the current steps of active quests. */
export function figuresOn(state: State, map: string): Array<{ questId: string; figure: Figure }> {
  return activeQuests(state).flatMap(({ quest, step }) => (step.figure && step.figure.map === map ? [{ questId: quest.id, figure: step.figure }] : []));
}

/** Whether the NPC is on the map at all now (`visibleWhen`). */
export function npcVisible(state: State, npc: Npc): boolean {
  return !npc.visibleWhen || whenMatches(state, npc.visibleWhen);
}

/** Where an NPC stands now: its first matching `positions` entry on this map, else undefined (its map object). */
export function npcPosition(state: State, npc: Npc, map: string): Spot | undefined {
  return npc.positions?.find((position) => position.map === map && whenMatches(state, position.when));
}

export function startQuest(draft: SaveData, questId: string): void {
  if (draft.quests[questId]) return;
  draft.quests[questId] = { status: "active", step: 0 };
}

export function recordMistake(draft: SaveData, questId: string): void {
  draft.flags[mistakesFlag(questId)] = Number(draft.flags[mistakesFlag(questId)] ?? 0) + 1;
}

export function giveItem(draft: SaveData, itemId: string, count = 1): void {
  draft.inventory[itemId] = (draft.inventory[itemId] ?? 0) + count;
}

export function takeItem(draft: SaveData, itemId: string): void {
  const left = (draft.inventory[itemId] ?? 0) - 1;
  if (left > 0) draft.inventory[itemId] = left;
  else delete draft.inventory[itemId];
}

/**
 * The player picks an option of the current choice step: its flag is set for good and the step finishes.
 * Ignored if the step isn't a choice, the option is unknown, or an option of it was already picked.
 */
export function choose(draft: SaveData, questId: string, optionId: string): QuestCompletion | undefined {
  const quest = questById.get(questId);
  const step = quest && currentStep(draft, quest);
  if (step?.kind !== "choice") return undefined;
  const option = step.options.find((candidate) => candidate.id === optionId);
  if (!option || step.options.some((candidate) => draft.flags[candidate.flag])) return undefined;
  draft.flags[option.flag] = true;
  for (const companion of option.leaveParty ?? []) leaveParty(draft, companion);
  return finishStep(draft, questId);
}

export type QuestCompletion = {
  quest: Quest;
  money: number;
  xp: number;
  items: Array<{ item: string; count: number }>;
  perfect: boolean;
  levelUp?: number;
  /** The arrest happened: what was taken (the world then moves the player to onComplete.arrest). */
  arrested?: { items: number; gold: number };
  /** The heist gave the gear back; these items stay with Boruta (bought back by haggling). */
  returned?: { sold: string[]; gold: number };
};

/**
 * Finishes the current step: takes/gives its items, moves to the next step,
 * and completes the quest after the last one. Returns the rewards when it completes.
 */
export function finishStep(draft: SaveData, questId: string): QuestCompletion | undefined {
  const quest = questById.get(questId);
  const progress = draft.quests[questId];
  if (!quest || progress?.status !== "active") return undefined;
  const step = currentStep(draft, quest);
  if (step?.kind === "talk" && step.takesItem) takeItem(draft, step.takesItem);
  if (step?.kind === "pickup") giveItem(draft, step.givesItem);
  if (step?.kind === "directions" && step.target.givesItem) giveItem(draft, step.target.givesItem);
  const next = (progress.step ?? 0) + 1;
  if (next < quest.steps.length) {
    progress.step = next;
    return undefined;
  }
  return completeQuest(draft, quest);
}

function completeQuest(draft: SaveData, quest: Quest): QuestCompletion {
  draft.quests[quest.id] = { status: "done" };
  const hadDirections = quest.steps.some((step) => step.kind === "directions");
  const perfect = Boolean(quest.perfectBonus) && hadDirections && !draft.flags[mistakesFlag(quest.id)];
  delete draft.flags[mistakesFlag(quest.id)];
  const base = (quest.rewards.money ?? 0) + (perfect ? (quest.perfectBonus?.money ?? 0) : 0);
  // Level-up perk "questMoney": quests pay a share more (rounded).
  const money = Math.round(base * (1 + perkEffects(draft).questMoney));
  const xp = (quest.rewards.xp ?? 0) + (perfect ? (quest.perfectBonus?.xp ?? 0) : 0);
  draft.player.gold += money;
  const levelUp = xp > 0 ? gainXp(draft, xp) : undefined;
  const items = quest.rewards.items ?? [];
  for (const { item, count } of items) giveItem(draft, item, count);
  for (const flag of quest.onComplete?.setFlags ?? []) draft.flags[flag] = true;
  for (const { when, flags } of quest.onComplete?.setFlagsWhen ?? []) {
    if (whenMatches(draft, when)) for (const flag of flags) draft.flags[flag] = true;
  }
  for (const id of quest.onComplete?.leaveParty ?? []) leaveParty(draft, id);
  for (const id of quest.onComplete?.joinParty ?? []) joinParty(draft, id);
  // The arrest quest pays no reward (validated); the purse goes with everything else.
  const arrested = quest.onComplete?.arrest ? confiscate(draft, buybackItems()) : undefined;
  const returned = quest.onComplete?.returnGear ? returnConfiscated(draft) : undefined;
  for (const id of quest.onComplete?.startQuests ?? []) {
    const next = questById.get(id);
    if (next && questStatus(draft, next) === "available") startQuest(draft, id);
  }
  return { quest, money, xp, items, perfect, levelUp: levelUp?.to, arrested, returned };
}
