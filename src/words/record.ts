import type { GameStore } from "../state/GameStore";
import { inscribe } from "../codex/inscribe";
import { playNow } from "../state/playClock";
import { applyResult, applySeen } from "./mastery";

/*
 * Store-facing word-mastery API: every change goes through store.update(), so it
 * is saved like any other state. Tasks call these; reads go through
 * src/state/selectors.ts (dueWords, recentlyMissed, masteryStats, wordMastery).
 */

/** The player met these words (by base form): shown in a text or heard in a line. */
export function recordSeen(store: GameStore, lemmas: Iterable<string>, now = Date.now()): void {
  const list = [...lemmas];
  if (list.length === 0) return;
  store.update((state) => applySeen(state.words, list, now));
}

/** The player answered a question that tests these words. `play`: the play clock (src/state/playClock.ts). */
export function recordResult(store: GameStore, lemmas: Iterable<string>, correct: boolean, now = Date.now(), play = playNow(store)): void {
  const list = [...lemmas];
  if (list.length === 0) return;
  store.update((state) => {
    applyResult(state.words, list, correct, now, play);
    // A word that reached the inscribe level is written into the letter and the Księga (src/codex/).
    if (correct) inscribe(state, list, now);
  });
}
