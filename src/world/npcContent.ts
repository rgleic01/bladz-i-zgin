import npcsJson from "../../content/area1/npcs.json";

/*
 * Reads NPC content (content/area1/npcs.json, schema in content/area1/README.md).
 * For now only what the world needs: the line an NPC says when it blocks an exit.
 * The full NPC/quest engine will replace this.
 */

export type VoicedLine = { id: string; voice: string; text: string; en: string; standard?: string };

type NpcState = { when?: { flag?: string; flagNot?: string }; blocksExit?: string; lines?: VoicedLine[] };
type Npc = { id: string; name: string; states?: NpcState[] };

const npcs = (npcsJson as unknown as { npcs: Npc[] }).npcs;

function matches(when: NpcState["when"], flags: Readonly<Record<string, unknown>>): boolean {
  if (!when) return true;
  if (when.flag && !flags[when.flag]) return false;
  if (when.flagNot && flags[when.flagNot]) return false;
  return true;
}

/** What `npcId` says when the player tries the exit named `exitName` (first matching state that blocks it). */
export function exitBlockLine(npcId: string, exitName: string, flags: Readonly<Record<string, unknown>>): { speaker: string; line: VoicedLine } | undefined {
  const npc = npcs.find((candidate) => candidate.id === npcId);
  const state = npc?.states?.find((candidate) => candidate.blocksExit === exitName && matches(candidate.when, flags));
  const line = state?.lines?.[0];
  return npc && line ? { speaker: npc.name, line } : undefined;
}
