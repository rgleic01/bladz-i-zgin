import memoryJson from "../../content/area2-pamiec1/memory.json";
import type { BankLine } from "../side/listening";

/*
 * Pamięć I (WORLD_PLAN §3.3; content/area2-pamiec1/): after Area 2, the next kapliczka rest sinks the player into
 * a memory: the village 25 years ago (map pamiec1), lived as a small child. Its quests (pm1-q1, pm1-q2) end by
 * setting pm1-done; then the woman sings the lullaby and he wakes at the kapliczka where he fell asleep.
 */

type Narration = { text: string; en: string };
export type MemoryContent = {
  title: string;
  subtitle: string;
  subtitleEn: string;
  intro: Narration[];
  lullaby: BankLine[];
  outro: Narration[];
};

export const memoryContent: MemoryContent = memoryJson;

export const MEMORY_MAP = "pamiec1";
/** Area 2 finished: its gate passed. */
export const MEMORY_AFTER_FLAG = "a2-gate-passed";
export const MEMORY_DONE_FLAG = "pm1-done";
/** The woman who sings (her NPC's name is shown over the lullaby). */
export const MEMORY_SINGER = "pm1-kobieta";
/** Everything a little bigger than it should be: a child's eye view. */
export const MEMORY_ZOOM_FACTOR = 1.3;

type Flags = Readonly<Record<string, boolean | number | string>>;

/** The memory waits for the next kapliczka rest once Area 2 is done, until it has been lived. */
export function memoryDue(flags: Flags, mapKey: string): boolean {
  return mapKey !== MEMORY_MAP && Boolean(flags[MEMORY_AFTER_FLAG]) && !flags[MEMORY_DONE_FLAG];
}

/** Narration parts as one panel text. */
export function narrationText(parts: readonly Narration[]): string {
  return parts.map((part) => part.text).join(" ");
}
