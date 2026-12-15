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
 *     INTERVALS[box]. Answering it again before it is due counts but does not
 *     promote it, so cramming one quest cannot max a word out.
 *   - missed: back to box 0, due now.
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

/** The player answered a question that depends on these words. Mutates `words`. */
export function applyResult(words: WordMap, lemmas: Iterable<string>, correct: boolean, now: number): void {
  for (const lemma of unique(lemmas)) {
    const isNew = !words[lemma];
    const word = ensure(words, lemma, now);
    if (isNew) word.seen = 1;
    word.lastSeen = now;
    if (correct) {
      word.correct += 1;
      if (now >= word.due) {
        word.box = Math.min(MAX_LEVEL, word.box + 1);
        word.due = now + intervalFor(word.box);
      }
    } else {
      word.wrong += 1;
      word.box = 0;
      word.due = now;
    }
  }
}

function intervalFor(box: number): number {
  return INTERVALS[Math.min(Math.max(0, Math.floor(box)), INTERVALS.length - 1)] ?? 0;
}

function list(words: ReadonlyWordMap): WordEntry[] {
  return Object.entries(words).map(([lemma, word]) => ({ ...word, lemma }));
}

/** Up to n words due for review at `now`: weakest first, then longest overdue. */
export function dueWords(words: ReadonlyWordMap, now: number, n: number): WordEntry[] {
  return list(words)
    .filter((word) => word.due <= now)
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

export function masteryStats(words: ReadonlyWordMap, now: number): MasteryStats {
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
    if (word.due <= now) due += 1;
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
