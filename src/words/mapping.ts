import { escapeRegExp } from "../ui/html";
import { lemmaKey } from "./mastery";

/*
 * Which words a task "contains" and which words a question tests. Pure, so the
 * mapping rules are unit tested; the tasks in src/challenge/ call these.
 */

type GlossaryLike = { readonly form: string; readonly base: string };
type QuestionLike = { readonly prompt: string; readonly answers: readonly string[]; readonly words?: readonly string[] };

/** The word-mastery key for a glossary entry: its base form (or the form, if base is ""), lowercase. */
export function glossaryLemma(entry: GlossaryLike): string {
  return lemmaKey(entry.base || entry.form);
}

export function glossaryLemmas(glossary: readonly GlossaryLike[]): string[] {
  return [...new Set(glossary.map(glossaryLemma))];
}

function containsWord(text: string, word: string): boolean {
  if (!word.trim()) return false;
  return new RegExp(`(?<![\\p{L}])${escapeRegExp(word.trim())}(?![\\p{L}])`, "iu").test(text);
}

/**
 * The glossary words a reading question tests: its explicit `words` if given,
 * otherwise every glossary word whose form or base form appears in the prompt or
 * the correct answer (answers[0]). May be empty.
 */
export function questionLemmas(glossary: readonly GlossaryLike[], question: QuestionLike): string[] {
  if (question.words) return [...new Set(question.words.map(lemmaKey))];
  const text = `${question.prompt}\n${question.answers[0] ?? ""}`;
  const lemmas = glossary
    .filter((entry) => containsWord(text, entry.form) || containsWord(text, entry.base))
    .map(glossaryLemma);
  return [...new Set(lemmas)];
}

/** Share of questions right at or above which untested words count as known. */
export const PASS_SHARE = 0.75;
/** Share of questions right below which untested words count as missed. */
export const FAIL_SHARE = 0.5;

/**
 * Task-level outcome for the glossary words no question tested. A strong score
 * marks them correct (except words the player looked up, which stay merely seen);
 * a weak score marks them missed; in between, they stay merely seen.
 */
export function untestedOutcome(options: {
  glossary: readonly GlossaryLike[];
  questions: readonly QuestionLike[];
  score: number;
  lookedUp: ReadonlySet<string>;
}): { correct: string[]; missed: string[] } {
  const { glossary, questions, score, lookedUp } = options;
  const tested = new Set(questions.flatMap((question) => questionLemmas(glossary, question)));
  const untested = glossaryLemmas(glossary).filter((lemma) => !tested.has(lemma));
  const share = questions.length > 0 ? score / questions.length : 0;
  if (share >= PASS_SHARE) return { correct: untested.filter((lemma) => !lookedUp.has(lemma)), missed: [] };
  if (share < FAIL_SHARE) return { correct: [], missed: untested };
  return { correct: [], missed: [] };
}
