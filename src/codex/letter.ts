import letterJson from "../../content/letter.json";
import type { DeepReadonly } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { lemmaKey } from "../words/mastery";

/*
 * The letter (WORLD_PLAN §5.2; plan docs/plans/letter-and-book.md §2). Content in content/letter.json.
 * Key words clear when their lemma is inscribed (src/codex/inscribe.ts); frame words (every
 * other word) clear once frameShare of their line's key words have. A locked line stays blurred
 * until its story flag is set; the finale word clears only after every other word.
 */

export type LetterLine = { id: string; text: string; en: string; given?: boolean; lockedUntil?: string };
export type LetterLabels = { title: string; percent: string; read: string; toast: string; hint: string; lineEn: string };
export type LetterFile = {
  reviewed: boolean;
  item: string;
  itemName: string;
  itemDescription: string;
  frameShare: number;
  labels: LetterLabels;
  lines: LetterLine[];
  /** Key words: form in the text → lemma (save key). */
  words: Record<string, string>;
  /** Key lemma → area (1–6) that teaches it. */
  areas: Record<string, number>;
  /** The form that clears last. */
  finale: string;
  /** Always readable, under the text; not counted. */
  signature: string;
};

export const PLACEHOLDER = "TODO_PL";
export const MIN_WORDS = 100;
export const MAX_WORDS = 140;

export type Token = { text: string; word: false } | { text: string; word: true; lemma?: string; finale: boolean };

const WORD = /\p{L}+/gu;
const lower = (text: string): string => text.toLocaleLowerCase("pl");

/** Splits a line into word tokens (runs of letters) and the text between them. */
export function tokenize(letter: Pick<LetterFile, "words" | "finale">, text: string, isLastLine: boolean): Token[] {
  const keys = new Map(Object.entries(letter.words).map(([form, lemma]) => [lower(form), lemmaKey(lemma)]));
  const tokens: Token[] = [];
  let at = 0;
  for (const match of text.matchAll(WORD)) {
    if (match.index > at) tokens.push({ text: text.slice(at, match.index), word: false });
    const form = lower(match[0]);
    tokens.push({ text: match[0], word: true, lemma: keys.get(form), finale: false });
    at = match.index + match[0].length;
  }
  if (at < text.length) tokens.push({ text: text.slice(at), word: false });
  if (isLastLine) {
    const finale = [...tokens].reverse().find((token) => token.word && lower(token.text) === lower(letter.finale));
    if (finale?.word) finale.finale = true;
  }
  return tokens;
}

/** True while the content still has placeholders: the game shows it, the strict checks wait. */
export function isDraft(letter: LetterFile): boolean {
  return JSON.stringify({ ...letter, _spec: undefined }).includes(PLACEHOLDER);
}

export type ViewToken =
  | { text: string; word: false }
  | { text: string; word: true; shown: boolean; isNew: boolean; lemma?: string };
export type ViewLine = { id: string; en: string; tokens: ViewToken[]; complete: boolean };
export type LetterView = { lines: ViewLine[]; shownWords: number; totalWords: number; percent: number };

type State = DeepReadonly<SaveData>;

export function letterView(letter: LetterFile, state: Pick<State, "codex" | "flags">): LetterView {
  const inscribed = state.codex.inscribed;
  const seenAt = state.codex.letterSeenAt;
  const lines = letter.lines.map((line, index) => ({ line, tokens: tokenize(letter, line.text, index === letter.lines.length - 1) }));

  type Draft = { text: string; word: true; shown: boolean; isNew: boolean; lemma?: string; finale: boolean };
  const drafts = lines.map(({ line, tokens }) => {
    const locked = line.lockedUntil !== undefined && !state.flags[line.lockedUntil];
    const keys = tokens.filter((t): t is Extract<Token, { word: true }> => t.word && t.lemma !== undefined && !t.finale);
    const keyShown = (lemma: string): boolean => !locked && inscribed[lemma] !== undefined;
    const shownKeys = keys.filter((t) => keyShown(t.lemma!)).length;
    const needed = Math.ceil(letter.frameShare * keys.length);
    const frameShown = !locked && (line.given === true || (keys.length > 0 && shownKeys >= needed));
    const out = tokens.map((token): ViewToken | Draft => {
      if (!token.word) return token;
      if (line.given) return { ...token, shown: true, isNew: false };
      if (token.lemma !== undefined) {
        const shown = !token.finale && keyShown(token.lemma);
        return { ...token, shown, isNew: shown && (inscribed[token.lemma] ?? 0) > seenAt };
      }
      return { ...token, shown: !token.finale && frameShown, isNew: false };
    });
    return { line, locked, out };
  });

  // The finale clears only once every other word is shown (and, if it is a key word, its lemma is inscribed).
  const words = drafts.flatMap((d) => d.out.filter((t): t is Draft => t.word));
  const rest = words.filter((t) => !t.finale);
  for (const draft of drafts) {
    for (const token of draft.out) {
      if (!token.word || !(token as Draft).finale) continue;
      const lemmaOk = token.lemma === undefined || inscribed[token.lemma] !== undefined;
      token.shown = !draft.locked && lemmaOk && rest.every((t) => t.shown);
      token.isNew = token.shown && token.lemma !== undefined && (inscribed[token.lemma] ?? 0) > seenAt;
    }
  }

  const shownWords = words.filter((t) => t.shown).length;
  const totalWords = words.length;
  const view: ViewLine[] = drafts.map(({ line, out }) => {
    const tokens = out.map((token): ViewToken => {
      if (!token.word) return token;
      const { finale: _finale, ...rest } = token as Draft;
      return rest;
    });
    return { id: line.id, en: line.en, tokens, complete: tokens.every((t) => !t.word || t.shown) };
  });
  return { lines: view, shownWords, totalWords, percent: totalWords === 0 ? 0 : Math.floor((shownWords / totalWords) * 100) };
}

/** Lemmas the letter turns into key words (for toasts). */
export function letterLemmas(letter: LetterFile): Set<string> {
  return new Set(Object.values(letter.words).map(lemmaKey));
}

/** A stable stand-in of the same length for a blurred word, so the real word is never on the page. */
export function scramble(text: string, seed: number): string {
  const letters = "aąbcćdeęfghijklłmnńoóprsśtuwyzźż";
  let h = (seed * 2654435761) >>> 0;
  return [...text]
    .map((ch) => {
      h = (h * 1103515245 + 12345) >>> 0;
      const c = letters[h % letters.length]!;
      return ch === ch.toLocaleUpperCase("pl") && ch !== ch.toLocaleLowerCase("pl") ? c.toLocaleUpperCase("pl") : c;
    })
    .join("");
}

// ---------------------------------------------------------------------------
// Validation. Structure always; the content rules (word count, key words, finale) only when not a draft.

export function validateLetter(letter: LetterFile): string[] {
  const errors: string[] = [];
  const fail = (message: string): void => void errors.push(message);
  if (!Array.isArray(letter.lines) || letter.lines.length === 0) return ["letter has no lines"];
  if (typeof letter.frameShare !== "number" || letter.frameShare < 0 || letter.frameShare > 1) fail("frameShare must be 0–1");
  const ids = new Set<string>();
  for (const line of letter.lines) {
    if (!line.id || ids.has(line.id)) fail(`line id ${line.id} missing or repeated`);
    ids.add(line.id);
    if (typeof line.text !== "string" || typeof line.en !== "string") fail(`line ${line.id} needs text and en`);
    if (line.lockedUntil !== undefined && (typeof line.lockedUntil !== "string" || !line.lockedUntil)) fail(`line ${line.id}: lockedUntil must be a flag name`);
  }
  if (letter.lines.filter((line) => line.given).length !== 1) fail("exactly one line must be given");
  if (!letter.lines[0]?.given) fail("the given line must be the first");
  for (const key of ["title", "percent", "read", "toast", "hint", "lineEn"] as const) {
    if (typeof letter.labels?.[key] !== "string") fail(`label ${key} missing`);
  }
  if (isDraft(letter)) return errors;

  if (!letter.labels.percent.includes("{n}")) fail("label percent must contain {n}");
  const tokenLines = letter.lines.map((line, i) => ({ line, tokens: tokenize(letter, line.text, i === letter.lines.length - 1) }));
  const total = tokenLines.reduce((sum, { tokens }) => sum + tokens.filter((t) => t.word).length, 0);
  if (total < MIN_WORDS || total > MAX_WORDS) fail(`letter has ${total} words, expected ${MIN_WORDS}–${MAX_WORDS}`);
  const allForms = new Set(tokenLines.flatMap(({ tokens }) => tokens.filter((t) => t.word).map((t) => lower(t.text))));
  for (const [form, lemma] of Object.entries(letter.words)) {
    if (!allForms.has(lower(form))) fail(`key word „${form}” is not in the text`);
    if (lemma !== lemmaKey(lemma)) fail(`lemma „${lemma}” must be lowercase and trimmed`);
    const area = letter.areas[lemmaKey(lemma)];
    if (!Number.isInteger(area) || area! < 1 || area! > 6) fail(`lemma „${lemma}” needs an area 1–6`);
  }
  for (const { line, tokens } of tokenLines) {
    // The finale doesn't count: a line whose only key word is the finale could never clear its frame words.
    if (!line.given && !tokens.some((t) => t.word && t.lemma !== undefined && !t.finale)) fail(`line ${line.id} has no key word`);
  }
  const finales = tokenLines.flatMap(({ tokens }) => tokens.filter((t) => t.word && lower(t.text) === lower(letter.finale)));
  if (finales.length !== 1) fail(`the finale „${letter.finale}” must occur exactly once (found ${finales.length})`);
  const last = tokenLines[tokenLines.length - 1]!.tokens.filter((t) => t.word);
  if (!last.at(-1) || lower(last.at(-1)!.text) !== lower(letter.finale)) fail("the letter must end with the finale word");
  return errors;
}

export const letter = letterJson as unknown as LetterFile;
{
  const errors = validateLetter(letter);
  if (errors.length) throw new Error(`content/letter.json: ${errors.join("; ")}`);
}
