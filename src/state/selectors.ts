import type { DeepReadonly } from "./GameStore";
import type { SaveData } from "./save";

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
