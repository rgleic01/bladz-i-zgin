import { bookSets } from "../codex/book";
import { uninscribe } from "../codex/inscribe";
import { letter, letterLemmas } from "../codex/letter";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { shuffleWith, type Rng } from "../side/run";
import { lemmaKey } from "../words/mastery";
import type { BankLine } from "../side/listening";

/*
 * Weles's bargain (WORLD_PLAN §5.8): on death, instead of the trial, give Weles one inscribed
 * word. It leaves the codex (it blurs again in the letter and drops out of its Księga set) and
 * its review box resets, so it must be learnt again. In exchange you wake at the kapliczka with
 * everything, as if the trial were passed.
 */

export type BargainContent = {
  reviewed: boolean;
  /** How many inscribed words Weles offers to take; the player chooses one. */
  choices: number;
  /** Weles's offer, voiced, before the choice. */
  offer: BankLine[];
  /** Weles after taking the word. */
  taken: BankLine[];
  labels: Record<"trial" | "bargain" | "choose" | "inLetter" | "inBook" | "breaksSpell" | "back" | "wokeUp", string>;
};

const PLACEHOLDER = "TODO_PL";

export function bargainReady(content: BargainContent | undefined): content is BargainContent {
  return Boolean(content) && !JSON.stringify(content).includes(PLACEHOLDER);
}

type State = DeepReadonly<SaveData>;

/** Up to n inscribed words for Weles to offer, drawn at random. Empty: no bargain. */
export function bargainCandidates(state: Pick<State, "codex">, n: number, rng: Rng): string[] {
  return shuffleWith(Object.keys(state.codex.inscribed).sort(), rng).slice(0, Math.max(0, n));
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
