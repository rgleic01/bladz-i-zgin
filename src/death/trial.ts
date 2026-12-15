import { encounters } from "../challenge/content";
import type { EncounterLine } from "../challenge/listeningTypes";
import { ListeningDuel } from "../challenge/tasks/ListeningDuel";
import type { TaskFactory } from "../challenge/types";
import { wordCatalog, type WordInfo } from "../words/catalog";
import { dueWords, recentlyMissed, type ReadonlyWordMap } from "../words/mastery";
import { recordResult, recordSeen } from "../words/record";
import { deathContent } from "./content";

const lineById = new Map<string, EncounterLine>(encounters.flatMap((encounter) => encounter.lines.map((line) => [line.id, line] as const)));

/**
 * Lines for Weles's trial: lines containing recently missed words first, then
 * words due for review, then any word the player has met. Empty for a player
 * who has met no words yet (then there is no trial).
 */
export function pickTrialLines(
  words: ReadonlyWordMap,
  now: number,
  count: number,
  catalog: ReadonlyMap<string, WordInfo> = wordCatalog,
  lines: ReadonlyMap<string, EncounterLine> = lineById,
): EncounterLine[] {
  const lemmas = [
    ...recentlyMissed(words, 50).map((entry) => entry.lemma),
    ...dueWords(words, now, 50).map((entry) => entry.lemma),
    ...Object.keys(words),
  ];
  const picked: EncounterLine[] = [];
  for (const lemma of lemmas) {
    for (const lineId of catalog.get(lemma)?.lines ?? []) {
      const line = lines.get(lineId);
      if (line && !picked.includes(line)) {
        picked.push(line);
        break;
      }
    }
    if (picked.length >= count) break;
  }
  return picked;
}

/** Challenge "nawia:trial": a listening duel with Weles. No rewards; passing only lets you back. */
export const nawiaTask: TaskFactory = (_contentId, context) => {
  const lines = pickTrialLines(context.store.state.words, Date.now(), deathContent.trial.lines);
  if (lines.length === 0) throw new Error("Nawia trial started without any lines; check pickTrialLines first.");
  const duel = new ListeningDuel({
    root: context.root,
    encounter: { id: "nawia", name: deathContent.trial.name, tier: 1, hp: deathContent.trial.hp, lines },
    onWin: () => context.finish({ passed: true }),
    onLoss: () => context.finish({ passed: false }),
    words: {
      seen: (lemmas) => recordSeen(context.store, lemmas),
      result: (lemmas, correct) => recordResult(context.store, lemmas, correct),
    },
  });
  return { destroy: () => duel.destroy() };
};
