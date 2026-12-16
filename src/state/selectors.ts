import { xpProgress } from "../progression/stats";
import type { DeepReadonly } from "./GameStore";
import type { SaveData, WordMastery } from "./save";
import * as mastery from "../words/mastery";

type State = DeepReadonly<SaveData>;

/** Level from xp, using the curve in content/progression.json. */
export function level(state: State): number {
  return xpProgress(state.player.xp).level;
}

/** XP earned since the current level was reached. */
export function xpIntoLevel(state: State): number {
  return xpProgress(state.player.xp).into;
}

/** XP between the current level and the next; undefined at the maximum level. */
export function xpLevelSpan(state: State): number | undefined {
  return xpProgress(state.player.xp).span;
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

/** Up to n words due for review (by the wall clock, or the play clock `play`): weakest first, then longest overdue. */
export function dueWords(state: State, now: number, n: number, play?: number): mastery.WordEntry[] {
  return mastery.dueWords(state.words, now, n, play);
}

/** Up to n words the player missed the last time they were tested, newest first. */
export function recentlyMissed(state: State, n: number): mastery.WordEntry[] {
  return mastery.recentlyMissed(state.words, n);
}

export function masteryStats(state: State, now: number, play?: number): mastery.MasteryStats {
  return mastery.masteryStats(state.words, now, play);
}
