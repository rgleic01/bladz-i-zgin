import { nawiaTask } from "../death/trial";
import { gateTask } from "./tasks/gateTask";
import { listeningTask } from "./tasks/ListeningDuel";
import { readingTask } from "./tasks/readingTask";
import type { TaskFactory } from "./types";

/**
 * Challenge task types. A challenge id is "<type>:<contentId>", e.g.
 * "reading:kukuczka" or "listening:strzyga". New task types (dictation,
 * whisper, gate reviews…) are added here.
 */
const TASK_TYPES: Record<string, TaskFactory> = {
  reading: readingTask,
  listening: listeningTask,
  nawia: nawiaTask,
  gate: gateTask,
};

export function parseChallengeId(challengeId: string): { factory: TaskFactory; contentId: string } {
  const separator = challengeId.indexOf(":");
  const type = challengeId.slice(0, separator);
  const contentId = challengeId.slice(separator + 1);
  const factory = TASK_TYPES[type];
  if (separator < 1 || !contentId || !factory) {
    throw new Error(
      `Bad challenge id "${challengeId}": expected "<type>:<contentId>" with type one of ${Object.keys(TASK_TYPES).join(", ")}.`,
    );
  }
  return { factory, contentId };
}
