import type { WordMastery } from "../state/save";

/*
 * Word mastery: a Leitner-style spaced-repetition schedule for every glossary word
 * the player meets. Pure functions over the save's `words` map (keyed by base form,
 * lowercase), so they can run inside gameStore.update() and be unit tested.
 *
 * Schedule: a word sits in a box 0–5 (= its mastery level).
 *   - seen (met in a text or heard in a line): creates the word in box 0, due now;
 *     later sightings only count, they never move the word.
 *   - correct: if the word is due, it moves up one box and is next due after
 *     INTERVALS[box] of wall-clock time OR PLAY_INTERVALS[box] of play time
 *     (counters.playMs, src/state/playClock.ts), whichever comes first. Answering it
 *     again before it is due counts but does not promote it, so cramming one quest
 *     cannot max a word out.
 *   - missed: back to box 0, due now.
 *
 * Two clocks (Rob, 2026-12-16): spacing by play time lets one long session unlock
 * letter words and Księga spells (box 3 after ~35 minutes of play), while a player
 * who plays a little every day still gets the calendar spacing. The play clock only
 * runs while the player is active, so an idle tab doesn't age words.
 * A word with wrong > 0 that is still in box 0 was missed last time it was tested:
 * that is what recentlyMissed() returns (newest first).
 */

export const MAX_LEVEL = 5;
/** A word at this level or above counts as mastered. */
export const MASTERED_LEVEL = 4;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Wait before a word in box i is due again, after a correct answer moved it there. */
export const INTERVALS: readonly number[] = [0, 10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 21 * DAY];
const HOUR = 60 * MINUTE;
/**
 * Play time before a word in box i is due again. Shorter than the calendar steps because
 * play time is dense: 30 minutes of play holds many other questions in between, which is
 * the spacing that makes a word stick. Box 3 (INSCRIBE_LEVEL) after 5 + 30 minutes of play.
 */
export const PLAY_INTERVALS: readonly number[] = [0, 5 * MINUTE, 30 * MINUTE, 2 * HOUR, 5 * HOUR, 12 * HOUR];

/** Due by the wall clock or, if it has a play due point and a play time is given, by the play clock. */
export function isDue(word: Readonly<WordMastery>, now: number, play?: number): boolean {
  return now >= word.due || (play !== undefined && word.duePlay !== undefined && play >= word.duePlay);
}

export type WordMap = Record<string, WordMastery>;
export type ReadonlyWordMap = { readonly [lemma: string]: Readonly<WordMastery> };
export type WordEntry = Readonly<WordMastery> & { lemma: string };

/** Normalises a base form into a save key. */
export function lemmaKey(base: string): string {
  return base.trim().toLocaleLowerCase("pl");
}

function unique(lemmas: Iterable<string>): string[] {
  return [...new Set([...lemmas].map(lemmaKey).filter(Boolean))];
}

function ensure(words: WordMap, lemma: string, now: number): WordMastery {
  let word = words[lemma];
  if (!word) {
    word = { box: 0, due: now, seen: 0, correct: 0, wrong: 0, lastSeen: now };
    words[lemma] = word;
  }
  return word;
}

/** The player met these words (shown in a text, or heard). Mutates `words`. */
export function applySeen(words: WordMap, lemmas: Iterable<string>, now: number): void {
  for (const lemma of unique(lemmas)) {
    const word = ensure(words, lemma, now);
    word.seen += 1;
    word.lastSeen = now;
  }
}

/**
 * The player answered a question that depends on these words. Mutates `words`.
 * `play`: the play clock (counters.playMs) now; without it only the wall clock counts.
 */
export function applyResult(words: WordMap, lemmas: Iterable<string>, correct: boolean, now: number, play?: number): void {
  for (const lemma of unique(lemmas)) {
    const isNew = !words[lemma];
    const word = ensure(words, lemma, now);
    if (isNew) word.seen = 1;
    word.lastSeen = now;
    if (correct) {
      word.correct += 1;
      if (isDue(word, now, play)) {
        word.box = Math.min(MAX_LEVEL, word.box + 1);
        word.due = now + intervalFor(INTERVALS, word.box);
        if (play !== undefined) word.duePlay = play + intervalFor(PLAY_INTERVALS, word.box);
      }
    } else {
      word.wrong += 1;
      word.box = 0;
      word.due = now;
      if (play !== undefined) word.duePlay = play;
    }
  }
}

function intervalFor(table: readonly number[], box: number): number {
  return table[Math.min(Math.max(0, Math.floor(box)), table.length - 1)] ?? 0;
}

function list(words: ReadonlyWordMap): WordEntry[] {
  return Object.entries(words).map(([lemma, word]) => ({ ...word, lemma }));
}

/** Up to n words due for review at `now` (or by the play clock `play`): weakest first, then longest overdue. */
export function dueWords(words: ReadonlyWordMap, now: number, n: number, play?: number): WordEntry[] {
  return list(words)
    .filter((word) => isDue(word, now, play))
    .sort((a, b) => a.box - b.box || a.due - b.due || a.lemma.localeCompare(b.lemma, "pl"))
    .slice(0, Math.max(0, n));
}

/** Up to n words whose last test was a miss, most recently met first. */
export function recentlyMissed(words: ReadonlyWordMap, n: number): WordEntry[] {
  return list(words)
    .filter((word) => word.wrong > 0 && word.box === 0)
    .sort((a, b) => b.lastSeen - a.lastSeen || a.lemma.localeCompare(b.lemma, "pl"))
    .slice(0, Math.max(0, n));
}

export type MasteryStats = {
  /** Words the player has met. */
  total: number;
  /** byLevel[i] = number of words at mastery level i (0–5). */
  byLevel: number[];
  /** Words at MASTERED_LEVEL or above. */
  mastered: number;
  /** Words due for review now. */
  due: number;
  /** Words tested at least once. */
  tested: number;
  /** correct / (correct + wrong) over all answers, or null before any answer. */
  accuracy: number | null;
};

export function masteryStats(words: ReadonlyWordMap, now: number, play?: number): MasteryStats {
  const byLevel = new Array<number>(MAX_LEVEL + 1).fill(0);
  let mastered = 0;
  let due = 0;
  let tested = 0;
  let correct = 0;
  let wrong = 0;
  const all = list(words);
  for (const word of all) {
    const levelIndex = Math.min(MAX_LEVEL, Math.max(0, Math.floor(word.box)));
    byLevel[levelIndex] = (byLevel[levelIndex] ?? 0) + 1;
    if (levelIndex >= MASTERED_LEVEL) mastered += 1;
    if (isDue(word, now, play)) due += 1;
    if (word.correct + word.wrong > 0) tested += 1;
    correct += word.correct;
    wrong += word.wrong;
  }
  return {
    total: all.length,
    byLevel,
    mastered,
    due,
    tested,
    accuracy: correct + wrong > 0 ? correct / (correct + wrong) : null,
  };
}
