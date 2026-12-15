import { encounters, quests, type GlossaryEntry } from "../challenge/content";
import { glossaryLemma } from "./mapping";

/*
 * Everything the content says about each word, keyed like the save: base form,
 * lowercase. Lets review screens (and the Nawia death trial) turn a missed lemma
 * back into its forms, English, and the listening lines it was heard in.
 */

export type WordInfo = {
  lemma: string;
  /** Forms as they appear in texts/lines. */
  forms: string[];
  english: string[];
  /** Challenge ids the word appears in, e.g. "reading:kukuczka", "listening:strzyga". */
  challenges: string[];
  /** Encounter line ids the word is heard in (for audio replay). */
  lines: string[];
};

function buildCatalog(): Map<string, WordInfo> {
  const catalog = new Map<string, WordInfo>();
  const add = (entry: GlossaryEntry, challenge: string, lineId?: string): void => {
    const lemma = glossaryLemma(entry);
    let info = catalog.get(lemma);
    if (!info) {
      info = { lemma, forms: [], english: [], challenges: [], lines: [] };
      catalog.set(lemma, info);
    }
    if (!info.forms.includes(entry.form)) info.forms.push(entry.form);
    if (!info.english.includes(entry.english)) info.english.push(entry.english);
    if (!info.challenges.includes(challenge)) info.challenges.push(challenge);
    if (lineId && !info.lines.includes(lineId)) info.lines.push(lineId);
  };
  for (const quest of quests) for (const entry of quest.glossary) add(entry, `reading:${quest.id}`);
  for (const encounter of encounters) {
    for (const line of encounter.lines) {
      for (const entry of line.glossary ?? []) add(entry, `listening:${encounter.id}`, line.id);
    }
  }
  return catalog;
}

export const wordCatalog: ReadonlyMap<string, WordInfo> = buildCatalog();
