import prologJson from "../../content/prolog.json";

/*
 * The prolog „Granica” (content/prolog.json, WORLD_PLAN §3.3): a misty road to the village.
 * Voices with no transcript, something following, and Zbyszko at the gate.
 */

export type PrologLine = { voice: string; text: string; en: string };

export type PrologContent = {
  /** The road map (content/maps/<map>.tmj). */
  map: string;
  /** Where the prolog ends: this map, arriving at its exit back to `from`. */
  arrive: { map: string; from: string };
  title: { text: string; en: string };
  whispers: PrologLine[];
  follower: PrologLine[];
  gate: PrologLine[];
};

/** Save flag: the prolog has been played (it never plays again). */
export const PROLOG_DONE_FLAG = "prolog-done";

const PLACEHOLDER = "TODO_PL";

export const prologContent = prologJson as unknown as PrologContent;

/** Whether the prolog can be played: every line written (the _spec may mention TODO_PL). */
export function prologReady(content: PrologContent = prologContent): boolean {
  return !JSON.stringify([content.title, content.whispers, content.follower, content.gate]).includes(PLACEHOLDER);
}

/**
 * The map to open when the world would start on `mapKey`: the prolog only for a player who
 * hasn't played it, and only once its text is in; otherwise where it ends.
 */
export function startingMap(mapKey: string, flags: Readonly<Record<string, unknown>>, content: PrologContent = prologContent): { mapKey: string; from?: string } {
  if (mapKey !== content.map) return { mapKey };
  if (flags[PROLOG_DONE_FLAG] || !prologReady(content)) return { mapKey: content.arrive.map, from: content.arrive.from };
  return { mapKey };
}

/** Trigger names on the road map, in the order the lines play: prolog-N (whispers), follower-N, gate. */
export function triggerLine(name: string, content: PrologContent = prologContent): { kind: "whisper" | "follower"; index: number; line: PrologLine } | undefined {
  const match = /^(prolog|follower)-(\d+)$/.exec(name);
  if (!match) return undefined;
  const index = Number(match[2]) - 1;
  const kind = match[1] === "prolog" ? "whisper" : "follower";
  const line = (kind === "whisper" ? content.whispers : content.follower)[index];
  return line ? { kind, index, line } : undefined;
}
