import { INSCRIBE_LEVEL, type SaveData } from "../state/save";
import type { DeepReadonly } from "../state/GameStore";
import { lemmaKey } from "../words/mastery";

/*
 * Inscribed words: the shared base of the letter and Księga Słów (docs/plans/letter-and-book.md §0).
 * A word is inscribed the first time its review box reaches INSCRIBE_LEVEL, and stays inscribed
 * after later misses. Only Weles's bargain (uninscribe) takes one back. Pure, over the save.
 */

type State = DeepReadonly<SaveData>;

/** Inscribes any of these lemmas that reached INSCRIBE_LEVEL and aren't inscribed yet. Mutates `draft`. Returns the new ones. */
export function inscribe(draft: SaveData, lemmas: Iterable<string>, now: number): string[] {
  const added: string[] = [];
  for (const lemma of new Set([...lemmas].map(lemmaKey))) {
    const word = draft.words[lemma];
    if (!word || word.box < INSCRIBE_LEVEL || draft.codex.inscribed[lemma] !== undefined) continue;
    draft.codex.inscribed[lemma] = now;
    added.push(lemma);
  }
  return added;
}

/** Takes a word back out of the codex (Weles's bargain). Mutates `draft`. */
export function uninscribe(draft: SaveData, lemma: string): boolean {
  const key = lemmaKey(lemma);
  if (draft.codex.inscribed[key] === undefined) return false;
  delete draft.codex.inscribed[key];
  return true;
}

export function isInscribed(state: State, lemma: string): boolean {
  return state.codex.inscribed[lemmaKey(lemma)] !== undefined;
}

/** Lemmas inscribed after `since` (ms), oldest first. */
export function inscribedSince(state: State, since: number): string[] {
  return Object.entries(state.codex.inscribed)
    .filter(([, at]) => at > since)
    .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0], "pl"))
    .map(([lemma]) => lemma);
}
