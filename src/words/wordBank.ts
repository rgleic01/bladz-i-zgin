import type { BankedWord, SaveData } from "../state/save";
import type { DictionaryEntry } from "./dictionary";
import { applySeen, isDue, lemmaKey } from "./mastery";

/*
 * The word bank (Rob, 2026-12-18): words the player stars from the dictionary popup. Banked words join
 * spaced repetition (save.words, by base form like everything else); due ones come back as the
 * kapliczka quiz (WordQuizScene). Pure functions on the save, so they're unit tested.
 */

export function bankKey(entry: Pick<DictionaryEntry, "b">): string {
  return lemmaKey(entry.b);
}

export function isBanked(state: Pick<SaveData, "wordBank">, entry: Pick<DictionaryEntry, "b">): boolean {
  return bankKey(entry) in state.wordBank;
}

/** Stars a word: it is banked and met (so spaced repetition has it, due at once). */
export function bankWord(state: Pick<SaveData, "wordBank" | "words">, form: string, entry: DictionaryEntry, now: number): void {
  const key = bankKey(entry);
  state.wordBank[key] = { form: form.toLocaleLowerCase("pl"), base: entry.b, english: entry.e, at: now };
  applySeen(state.words, [key], now);
}

export function unbankWord(state: Pick<SaveData, "wordBank">, entry: Pick<DictionaryEntry, "b">): void {
  delete state.wordBank[bankKey(entry)];
}

export type QuizWord = BankedWord & { key: string };

/** Up to `n` banked words that are due (or never reviewed), the longest-waiting first. */
export function quizWords(state: Pick<SaveData, "wordBank" | "words">, now: number, play: number, n = 3): QuizWord[] {
  return Object.entries(state.wordBank)
    .filter(([key]) => {
      const word = state.words[key];
      return !word || isDue(word, now, play);
    })
    .sort(([a, x], [b, y]) => (state.words[a]?.due ?? x.at) - (state.words[b]?.due ?? y.at))
    .slice(0, n)
    .map(([key, word]) => ({ ...word, key }));
}

/**
 * Four meanings to choose from: the right one and three wrong ones, close in kind (verbs with verbs:
 * glosses starting with "to "), other banked words first, then the dictionary. Shuffled by `random`.
 */
export function meaningOptions(word: QuizWord, bank: Iterable<BankedWord>, dictionary: Iterable<DictionaryEntry>, random: () => number = Math.random): string[] {
  const verb = word.english.startsWith("to ");
  const right = word.english.toLocaleLowerCase();
  const seen = new Set([right]);
  const pick = (pool: string[], count: number, into: string[]): void => {
    const shuffled = pool.map((text) => ({ text, key: random() })).sort((a, b) => a.key - b.key);
    for (const { text } of shuffled) {
      if (into.length >= count) return;
      const lower = text.toLocaleLowerCase();
      if (seen.has(lower)) continue;
      seen.add(lower);
      into.push(text);
    }
  };
  const sameKind = (english: string) => english.startsWith("to ") === verb;
  const wrong: string[] = [];
  pick([...bank].map((other) => other.english).filter(sameKind), 3, wrong);
  if (wrong.length < 3) {
    const pool = [...dictionary].map((entry) => entry.e).filter((english) => sameKind(english) && english.length <= 40);
    pick(pool, 3, wrong);
  }
  return [word.english, ...wrong].map((text) => ({ text, key: random() })).sort((a, b) => a.key - b.key).map(({ text }) => text);
}

/** Pass: at least two thirds right (all of one or two words). */
export function quizPassed(right: number, total: number): boolean {
  return total === 0 || right >= Math.ceil((total * 2) / 3);
}

/** HP after resting: full on a pass (or no quiz), else half of what is missing comes back (Rob: fail heals halfway). */
export function restHp(hp: number, maxHp: number, passed: boolean): number {
  return passed ? maxHp : Math.min(maxHp, hp + Math.ceil((maxHp - hp) / 2));
}
