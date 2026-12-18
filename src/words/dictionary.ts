/*
 * The learner's dictionary (content/dictionary.json, built by `npm run dictionary`): lowercase word form →
 * base form, English, and what the form is. Loaded on first use (it is large), in its own chunk.
 */

export type DictionaryEntry = {
  /** Base form, e.g. "otwierać / otworzyć". */
  b: string;
  /** English for the base form. */
  e: string;
  /** What this form is, e.g. "he/she/it opens (present)". */
  f?: string;
  /** 1 when the gloss comes from the content itself (reviewed with it), not the dictionary build. */
  c?: 1;
};

export type Dictionary = ReadonlyMap<string, DictionaryEntry>;

let loading: Promise<Dictionary> | undefined;

export function loadDictionary(): Promise<Dictionary> {
  loading ??= import("../../content/dictionary.json").then((module) => {
    const file = (module.default ?? module) as { entries: Record<string, DictionaryEntry> };
    return new Map(Object.entries(file.entries));
  });
  return loading;
}

/** Letters a word is made of (as the dictionary build splits text). */
export const WORD_CHAR = /[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż-]/;

/** The word at `offset` in `text` (hyphens inside a word kept), or undefined. */
export function wordAt(text: string, offset: number): { word: string; start: number } | undefined {
  let start = Math.min(offset, text.length);
  let end = start;
  while (start > 0 && WORD_CHAR.test(text[start - 1]!)) start -= 1;
  while (end < text.length && WORD_CHAR.test(text[end]!)) end += 1;
  // Trim hyphens at the edges (dashes in prose are not part of words).
  while (start < end && text[start] === "-") start += 1;
  while (end > start && text[end - 1] === "-") end -= 1;
  return end > start ? { word: text.slice(start, end), start } : undefined;
}

export function lookup(dictionary: Dictionary, word: string): DictionaryEntry | undefined {
  return dictionary.get(word.toLocaleLowerCase("pl"));
}

/** The first headword of a base form ("otwierać / otworzyć" → "otwierać"): what the quiz says aloud. */
export function spokenBase(base: string): string {
  return base.split("/")[0]!.trim();
}
