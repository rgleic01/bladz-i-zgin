import { xpProgress } from "../progression/stats";
import type { DeepReadonly } from "./GameStore";
import type { SaveData } from "./save";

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
