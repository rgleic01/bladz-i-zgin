import type { DeepReadonly } from "./GameStore";
import type { SaveData, WordMastery } from "./save";
import * as mastery from "../words/mastery";

type State = DeepReadonly<SaveData>;

export const XP_PER_LEVEL = 100;

export function level(state: State): number {
  return 1 + Math.floor(state.player.xp / XP_PER_LEVEL);
}

export function xpIntoLevel(state: State): number {
  return state.player.xp % XP_PER_LEVEL;
}

export function isQuestDone(state: State, questId: string): boolean {
  return state.quests[questId]?.status === "done";
}

export function questBestScore(state: State, questId: string): number | undefined {
  return state.quests[questId]?.bestScore;
}

// Word mastery (spaced repetition, src/words/). Words are keyed by base form, lowercase.

export function wordMastery(state: State, lemma: string): Readonly<WordMastery> | undefined {
  return state.words[mastery.lemmaKey(lemma)];
}

/** Up to n words due for review: weakest first, then longest overdue. */
export function dueWords(state: State, now: number, n: number): mastery.WordEntry[] {
  return mastery.dueWords(state.words, now, n);
}

/** Up to n words the player missed the last time they were tested, newest first. */
export function recentlyMissed(state: State, n: number): mastery.WordEntry[] {
  return mastery.recentlyMissed(state.words, n);
}

export function masteryStats(state: State, now: number): mastery.MasteryStats {
  return mastery.masteryStats(state.words, now);
}
