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
  /** Areas whose content glosses it (the prototype encounters and quests count as none). */
  areas: number[];
};

/** Every JSON file of every area folder: content/area<N>/**. */
const areaFiles = import.meta.glob<unknown>("../../content/area*/**/*.json", { eager: true, import: "default" });

type Glossed = { id?: unknown; glossary?: unknown };

/** Calls visit(glossary, nearest id) for every glossary array anywhere in a content tree. */
function walkGlossaries(node: unknown, id: string, visit: (glossary: GlossaryEntry[], id: string) => void): void {
  if (Array.isArray(node)) {
    for (const child of node) walkGlossaries(child, id, visit);
    return;
  }
  if (typeof node !== "object" || node === null) return;
  const record = node as Glossed & Record<string, unknown>;
  const here = typeof record.id === "string" ? record.id : id;
  if (Array.isArray(record.glossary)) {
    visit(record.glossary.filter((entry): entry is GlossaryEntry => typeof entry?.form === "string" && typeof entry?.english === "string"), here);
  }
  for (const [key, value] of Object.entries(record)) if (key !== "glossary") walkGlossaries(value, here, visit);
}

function buildCatalog(): Map<string, WordInfo> {
  const catalog = new Map<string, WordInfo>();
  const add = (entry: GlossaryEntry, challenge: string, lineId?: string, area?: number): void => {
    const lemma = glossaryLemma(entry);
    let info = catalog.get(lemma);
    if (!info) {
      info = { lemma, forms: [], english: [], challenges: [], lines: [], areas: [] };
      catalog.set(lemma, info);
    }
    if (!info.forms.includes(entry.form)) info.forms.push(entry.form);
    if (!info.english.includes(entry.english)) info.english.push(entry.english);
    if (!info.challenges.includes(challenge)) info.challenges.push(challenge);
    if (lineId && !info.lines.includes(lineId)) info.lines.push(lineId);
    if (area !== undefined && !info.areas.includes(area)) info.areas.push(area);
  };
  for (const quest of quests) for (const entry of quest.glossary) add(entry, `reading:${quest.id}`);
  for (const encounter of encounters) {
    for (const line of encounter.lines) {
      for (const entry of line.glossary ?? []) add(entry, `listening:${encounter.id}`, line.id);
    }
  }
  for (const [path, json] of Object.entries(areaFiles)) {
    const area = Number(/content\/area(\d+)(?:-[^/]+)?\//.exec(path)?.[1]); // area4-powrot counts as Area 4
    if (!Number.isInteger(area)) continue;
    walkGlossaries(json, "", (glossary, id) => {
      for (const entry of glossary) add({ ...entry, base: entry.base ?? "" }, `area${area}:${id}`, undefined, area);
    });
  }
  for (const info of catalog.values()) info.areas.sort((a, b) => a - b);
  return catalog;
}

/** Lemmas glossed in one area's content. */
export function areaLemmas(area: number, catalog: ReadonlyMap<string, WordInfo> = wordCatalog): Set<string> {
  return new Set([...catalog.values()].filter((info) => info.areas.includes(area)).map((info) => info.lemma));
}

export const wordCatalog: ReadonlyMap<string, WordInfo> = buildCatalog();
