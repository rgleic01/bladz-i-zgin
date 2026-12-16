import { bookSets } from "../codex/book";
import { uninscribe } from "../codex/inscribe";
import { letter, letterLemmas } from "../codex/letter";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { shuffleWith, type Rng } from "../side/run";
import { lemmaKey } from "../words/mastery";
import type { BankLine } from "../side/listening";

/*
 * Weles's bargain (WORLD_PLAN §5.8; reworked with Rob, 2026-12-16): a ransom after a FAILED
 * Nawia trial. Weles names the words he takes, preferring the ones that hurt (in the letter, or
 * in a finished Księga set); the price grows with each bargain in the same area (1, 2, 3 words).
 * Paying keeps the purse, as a passed trial would; refusing leaves it with the corpse. Taken
 * words leave the codex (they blur again in the letter and drop out of their Księga set) and their
 * review box resets, so they must be learnt again.
 */

export type BargainContent = {
  reviewed: boolean;
  /** The most words one ransom costs. */
  maxPrice: number;
  /** Weles's offer, voiced, after a failed trial. */
  offer: BankLine[];
  /** Weles after taking the words. */
  taken: BankLine[];
  labels: Record<"accept" | "refuse" | "takes" | "inLetter" | "inBook" | "breaksSpell" | "wokeUp", string>;
};

const PLACEHOLDER = "TODO_PL";

export function bargainReady(content: BargainContent | undefined): content is BargainContent {
  // Only what the player sees: the _spec describing the block mentions TODO_PL itself.
  if (!content) return false;
  return !JSON.stringify([content.offer, content.taken, content.labels]).includes(PLACEHOLDER);
}

type State = DeepReadonly<SaveData>;

/** Save flag: ransoms paid in an area (the price grows with each). */
export const debtFlag = (area: number): string => `weles-debt:a${area}`;

/** Words the next ransom in this area costs: 1, 2, 3 … up to maxPrice. */
export function welesPrice(state: Pick<State, "flags">, area: number, maxPrice: number): number {
  return Math.min(maxPrice, 1 + Number(state.flags[debtFlag(area)] ?? 0));
}

/**
 * The words Weles takes: up to n inscribed words, those that hurt most first (in a finished
 * Księga set, then in the letter), at random within each group. Fewer than n if the player has
 * fewer; empty means no ransom is possible.
 */
export function welesTakes(state: Pick<State, "codex">, n: number, rng: Rng): string[] {
  const words = shuffleWith(Object.keys(state.codex.inscribed).sort(), rng);
  const hurt = (lemma: string): number => {
    const stakes = wordStakes(state, lemma);
    return stakes.bookSet?.complete ? 2 : stakes.inLetter ? 1 : 0;
  };
  return words
    .map((lemma, index) => ({ lemma, index, hurt: hurt(lemma) }))
    .sort((a, b) => b.hurt - a.hurt || a.index - b.index)
    .slice(0, Math.max(0, n))
    .map(({ lemma }) => lemma);
}

export type WordStakes = {
  /** The letter shows this word (it would blur again). */
  inLetter: boolean;
  /** The Księga set it belongs to, if any. */
  bookSet?: { id: string; name: string; spell: string; complete: boolean };
};

/** What giving up a word would cost, for the choice screen. */
export function wordStakes(state: Pick<State, "codex">, lemma: string): WordStakes {
  const key = lemmaKey(lemma);
  const set = bookSets.find((candidate) => candidate.words.includes(key));
  return {
    inLetter: letterLemmas(letter).has(key),
    bookSet: set && {
      id: set.id,
      name: set.name,
      spell: set.spell.name,
      complete: set.words.every((word) => state.codex.inscribed[word] !== undefined),
    },
  };
}

/** Pays a whole ransom: every word, and the area's debt grows. Mutates `draft`. */
export function payRansom(draft: SaveData, lemmas: readonly string[], area: number, now: number): void {
  for (const lemma of lemmas) payWord(draft, lemma, now);
  draft.flags[debtFlag(area)] = Number(draft.flags[debtFlag(area)] ?? 0) + 1;
}

/** Pays Weles with one inscribed word. Mutates `draft`. Returns false if the word isn't inscribed. */
export function payWord(draft: SaveData, lemma: string, now: number): boolean {
  const key = lemmaKey(lemma);
  if (!uninscribe(draft, key)) return false;
  const word = draft.words[key];
  if (word) {
    word.box = 0;
    word.due = now;
  }
  return true;
}
