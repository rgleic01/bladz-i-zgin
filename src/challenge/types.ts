import type { GameStore } from "../state/GameStore";

export type ChallengeResult = {
  /** false when failed or abandoned. */
  passed: boolean;
};

/** What a task gets from ChallengeScene. */
export type TaskContext = {
  /** Empty element to render the task's panel into. */
  root: HTMLElement;
  store: GameStore;
  /** Adds XP/money (grosze) to the player and shows a short notice. */
  grant: (reward: { xp?: number; gold?: number }) => void;
  notify: (message: string) => void;
  /** Ends the challenge and returns to the scene below. Call once. */
  finish: (result: ChallengeResult) => void;
};

export type ChallengeTask = {
  /** Stop audio, timers etc. Called when the challenge closes for any reason. */
  destroy?: () => void;
};

/** Builds a task for one piece of content, e.g. a quest id or encounter id. */
export type TaskFactory = (contentId: string, context: TaskContext) => ChallengeTask;
