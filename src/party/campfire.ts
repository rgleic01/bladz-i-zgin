import campfireJson from "../../content/campfire.json";
import type { GlossaryEntry } from "../challenge/content";
import type { Question, VoicedLine } from "../quests/content";
import { companionById } from "../battle/content";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";

/*
 * Companions in the save and campfire talks (WORLD_PLAN §4.3, docs/plans/party-battles.md).
 * Resting at a kapliczka with a companion may start a talk: a short voiced story, or for Jan
 * (mute) a birch-bark note, then one question. Understood → trust +1 and the talk is done;
 * missed → nothing lost, it comes back at a later rest. Trust sets the flags in
 * companions.json `trust` (a combo skill, a quest step, an ending line).
 * Content: content/campfire.json. Talks holding TODO_PL/TODO_EN are skipped.
 */

export const PLACEHOLDER = "TODO_PL";
const PLACEHOLDER_EN = "TODO_EN";
export const MAX_COMPANIONS = 2;

type State = DeepReadonly<SaveData> | SaveData;

export type CampfireTalk = {
  id: string;
  companion: string;
  kind: "listen" | "note";
  when?: { flag?: string; flagNot?: string };
  lines?: VoicedLine[];
  note?: { title: string; level: string; text: string; en?: string; glossary: GlossaryEntry[] };
  question: Question;
  /** Jan's freed voice (choice 2): played as listening instead of the note when `when` holds. */
  spoken?: { when: { flag?: string; flagNot?: string }; lines: VoicedLine[]; question: Question };
  reviewed?: boolean;
};

/** What the player actually gets: the talk as written, or its spoken version once that applies. */
export type TalkForm =
  | { kind: "listen"; lines: VoicedLine[]; question: Question }
  | { kind: "note"; note: NonNullable<CampfireTalk["note"]>; question: Question };

type CampfireLabels = { trustUp: string; unlocked: string; missed: string };

const content = campfireJson as unknown as {
  gapMinutes: number;
  labels: CampfireLabels & Record<string, string>;
  talks: CampfireTalk[];
};

export const campfireTalks: readonly CampfireTalk[] = content.talks;
export const campfireLabels: CampfireLabels = content.labels;
export const TALK_GAP_MS = content.gapMinutes * 60_000;

const unwritten = (value: unknown): boolean => {
  const text = JSON.stringify(value);
  return text.includes(PLACEHOLDER) || text.includes(PLACEHOLDER_EN);
};

/** The notices are written: without them no talk is offered. */
export function campfireReady(): boolean {
  return !unwritten({ trustUp: content.labels.trustUp, unlocked: content.labels.unlocked, missed: content.labels.missed });
}

/** A talk can be played once all its text is in. */
export function talkWritten(talk: CampfireTalk): boolean {
  return !unwritten({ lines: talk.lines, note: talk.note, question: talk.question });
}

function whenHolds(state: State, when: CampfireTalk["when"]): boolean {
  if (!when) return true;
  if (when.flag && !state.flags[when.flag]) return false;
  if (when.flagNot && state.flags[when.flagNot]) return false;
  return true;
}

export function talkForm(state: State, talk: CampfireTalk): TalkForm {
  const spoken = talk.spoken;
  if (spoken && whenHolds(state, spoken.when) && !unwritten(spoken)) return { kind: "listen", lines: spoken.lines, question: spoken.question };
  if (talk.kind === "note" && talk.note) return { kind: "note", note: talk.note, question: talk.question };
  return { kind: "listen", lines: talk.lines ?? [], question: talk.question };
}

/** A companion's next talk: the first one not yet understood, if it can be played now. */
function nextTalk(state: State, companion: string, talks: readonly CampfireTalk[]): CampfireTalk | undefined {
  const next = talks.find((talk) => talk.companion === companion && !state.party.talks[talk.id]);
  return next && whenHolds(state, next.when) && talkWritten(next) ? next : undefined;
}

/**
 * The talk to offer at a rest now, if any: the first party member (in party order) with a talk
 * ready, once `TALK_GAP_MS` of play has passed since the last one was offered.
 */
export function dueTalk(state: State, talks: readonly CampfireTalk[] = campfireTalks, ready = campfireReady()): CampfireTalk | undefined {
  if (!ready) return undefined;
  const { party, counters } = state;
  if (party.lastTalkPlayMs > 0 && counters.playMs - party.lastTalkPlayMs < TALK_GAP_MS) return undefined;
  for (const companion of party.members) {
    const talk = nextTalk(state, companion, talks);
    if (talk) return talk;
  }
  return undefined;
}

/** Call when a talk starts, so the next one waits its turn. */
export function markOffered(draft: SaveData): void {
  // max(1, …): 0 means "never offered".
  draft.party.lastTalkPlayMs = Math.max(1, draft.counters.playMs);
}

export type TalkOutcome = {
  /** Trust after the talk. */
  trust: number;
  /** Flags newly set by this talk's trust (companions.json `trust`). */
  unlocked: string[];
};

/** Records a talk's answer. Understood: done, trust +1, unlocks applied. Missed: nothing changes. */
export function recordTalk(draft: SaveData, talk: CampfireTalk, understood: boolean, now: number): TalkOutcome {
  const id = talk.companion;
  if (!understood || draft.party.talks[talk.id]) return { trust: draft.party.trust[id] ?? 0, unlocked: [] };
  draft.party.talks[talk.id] = now;
  const trust = (draft.party.trust[id] ?? 0) + 1;
  draft.party.trust[id] = trust;
  return { trust, unlocked: applyTrust(draft, id) };
}

/** Sets every trust flag the companion has reached; returns the ones that were new. */
export function applyTrust(draft: SaveData, companionId: string): string[] {
  const trust = draft.party.trust[companionId] ?? 0;
  const fresh: string[] = [];
  for (const step of companionById.get(companionId)?.trust ?? []) {
    if (trust >= step.at && !draft.flags[step.flag]) {
      draft.flags[step.flag] = true;
      fresh.push(step.flag);
    }
  }
  return fresh;
}

/** A companion joins the party (story events; the dev route ?join=jan). False when unknown or full. */
export function joinParty(draft: SaveData, companionId: string): boolean {
  if (!companionById.has(companionId) || draft.party.members.includes(companionId)) return false;
  if (draft.party.members.length >= MAX_COMPANIONS) return false;
  draft.party.members.push(companionId);
  return true;
}

export function leaveParty(draft: SaveData, companionId: string): void {
  draft.party.members = draft.party.members.filter((id) => id !== companionId);
}

/** The companions who fight: party members that exist in companions.json. */
export function partyMembers(state: State): string[] {
  return state.party.members.filter((id) => companionById.has(id));
}
