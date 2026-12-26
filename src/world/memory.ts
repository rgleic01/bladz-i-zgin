import type { BankLine } from "../side/listening";

/*
 * Memories (WORLD_PLAN §3.3): chapters lived in the past, on their own map, from a frame in content/area<N>-pamiec<N>/
 * memory.json (title card, intro, the lullaby's stanza, outro). Each memory's quests end by setting its done flag;
 * then the lullaby plays and the player wakes up.
 *
 * - Pamięć I (content/area2-pamiec1/, map pamiec1): after Area 2, the next kapliczka rest sinks the player into the
 *   village 25 years ago, lived as a small child (the camera a little closer). He wakes at that kapliczka.
 * - Pamięć II (content/area4-pamiec2/, map pamiec2): in Powrót, picking up the toy in the herbwoman's hut (pw-toy-found)
 *   sinks him at once into the night his mother gives him away, lived as her (Dobrawa's walk sheet). He wakes in the
 *   hut (powrot's object "chata"). Waits for its memory.json: until the content is in, nothing happens.
 */

type Narration = { text: string; en: string };
export type MemoryContent = {
  title: string;
  subtitle: string;
  subtitleEn: string;
  intro: Narration[];
  lullaby: BankLine[];
  outro: Narration[];
  /** The NPC whose name is shown over the lullaby (else the memory's default singer). */
  singer?: string;
};

export type Memory = {
  id: string;
  map: string;
  /** "rest": at the next kapliczka rest once `after` is set. "flag": as soon as `after` is set, on map `on`. */
  start: { kind: "rest"; after: string } | { kind: "flag"; after: string; on: string };
  done: string;
  singer?: string;
  /** Camera zoom relative to the normal one (a child's eye view is closer). */
  zoom: number;
  /** A painted look's walk sheet the player wears here (looks.json `characters`), else the hero. */
  player?: string;
  /** Where he wakes: at the kapliczka he fell asleep at (the respawn point), or a named object on a map. */
  wake: "respawn" | { mapKey: string; entry: string };
  content?: MemoryContent;
};

const files = import.meta.glob<MemoryContent>("../../content/area*-pamiec*/memory.json", { eager: true, import: "default" });
const contentOf = (folder: string): MemoryContent | undefined => Object.entries(files).find(([path]) => path.includes(`/${folder}/`))?.[1];

export const memories: Memory[] = [
  { id: "pm1", map: "pamiec1", start: { kind: "rest", after: "a2-gate-passed" }, done: "pm1-done", singer: "pm1-kobieta", zoom: 1.3, wake: "respawn", content: contentOf("area2-pamiec1") },
  { id: "pm2", map: "pamiec2", start: { kind: "flag", after: "pw-toy-found", on: "powrot" }, done: "pm2-done", zoom: 1, player: "dobrawa", wake: { mapKey: "powrot", entry: "chata" }, content: contentOf("area4-pamiec2") },
];

type Flags = Readonly<Record<string, boolean | number | string>>;

/** The memory lived on this map, if it is one. */
export function memoryOn(mapKey: string): Memory | undefined {
  return memories.find((memory) => memory.map === mapKey);
}

const waiting = (memory: Memory, flags: Flags, mapKey: string): boolean =>
  Boolean(memory.content) && !memoryOn(mapKey) && Boolean(flags[memory.start.after]) && !flags[memory.done];

/** A memory that waits for the next kapliczka rest (Pamięć I once Area 2 is done, until it has been lived). */
export function memoryDueAtRest(flags: Flags, mapKey: string): Memory | undefined {
  return memories.find((memory) => memory.start.kind === "rest" && waiting(memory, flags, mapKey));
}

/** A memory that starts now, where the player stands (Pamięć II once the toy is picked up in Powrót). */
export function memoryDueNow(flags: Flags, mapKey: string): Memory | undefined {
  return memories.find((memory) => memory.start.kind === "flag" && memory.start.on === mapKey && waiting(memory, flags, mapKey));
}

/** Narration parts as one panel text. */
export function narrationText(parts: readonly Narration[]): string {
  return parts.map((part) => part.text).join(" ");
}
