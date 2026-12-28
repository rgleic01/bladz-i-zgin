import voicesJson from "../../content/voices.json";
import type { GlossaryEntry } from "../challenge/content";
import type { Rewards, Spot } from "../quests/content";

/*
 * Carved inscriptions (Area 5, docs/plans/polish-brief-area5.md "Format inscription"): a short worn text whose
 * endings are gone, marked {1}, {2}… in `text`. For each gap the player picks one of a few endings; when all are
 * right, the voice reads the whole inscription aloud. Files: content/area<N>/inscriptions.json.
 *
 * Two ways to meet one: a quest step `{ "kind": "inscription", "inscription": id, "at": spot }` (a5-q4 at the forge),
 * or the inscription's own `at`: a spot on a map anyone can read (the cave, the waymark). Those pay `rewards` once.
 */

export type InscriptionGap = { options: string[]; answer: string; why: string };
export type Inscription = {
  id: string;
  title: string;
  text: string;
  gaps: InscriptionGap[];
  en: string;
  voice: string;
  glossary: GlossaryEntry[];
  difficulty: number;
  lang?: string;
  reviewed?: boolean;
  /** A readable spot on a map, for an inscription no quest step uses. */
  at?: Spot;
  /** Paid the first time an inscription with `at` is read. */
  rewards?: Pick<Rewards, "money" | "xp">;
};
export type InscriptionsFile = { inscriptions: Inscription[] };

/** A piece of the carved text: plain text, or gap n (0-based) with the word stem before it. */
export type InscriptionPart = { text: string } | { gap: number; stem: string };

const MARK = /\{(\d+)\}/g;
const STEM = /[\p{L}\p{M}'-]*$/u;

/** The text split at its gaps; each gap carries the letters of its word before it (the part still legible). */
export function inscriptionParts(text: string): InscriptionPart[] {
  const parts: InscriptionPart[] = [];
  let last = 0;
  for (const match of text.matchAll(MARK)) {
    const before = text.slice(last, match.index);
    const stem = STEM.exec(before)?.[0] ?? "";
    if (before.length > stem.length) parts.push({ text: before.slice(0, before.length - stem.length) });
    parts.push({ gap: Number(match[1]) - 1, stem });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** The text with gaps filled by `endings` (by gap index); a missing ending leaves the gap as `blank`. */
export function fillInscription(text: string, endings: ReadonlyArray<string | undefined>, blank = "…"): string {
  return text.replace(MARK, (_, n: string) => endings[Number(n) - 1] ?? blank);
}

/** The whole inscription as carved, every gap filled right: what the voice reads. */
export function solvedText(inscription: Pick<Inscription, "text" | "gaps">): string {
  return fillInscription(
    inscription.text,
    inscription.gaps.map((gap) => gap.answer),
  );
}

/** Which picked endings are right (undefined: nothing picked yet). */
export function checkEndings(inscription: Pick<Inscription, "gaps">, picked: ReadonlyArray<string | undefined>): Array<boolean | undefined> {
  return inscription.gaps.map((gap, i) => (picked[i] === undefined ? undefined : picked[i] === gap.answer));
}

/** The flag set once an inscription has been read in full. */
export const inscriptionFlag = (id: string): string => `inscription:${id}`;

const knownVoices = new Set(Object.keys((voicesJson as { voices: Record<string, unknown> }).voices));

/** Every problem in the inscriptions (empty: fine). `mapExists` is checked by the test, where maps are known. */
export function validateInscriptions(list: readonly Inscription[], voices: ReadonlySet<string> = knownVoices, mapExists: (key: string) => boolean = () => true): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const inscription of list) {
    const at = `inscription ${inscription.id ?? "?"}`;
    if (!inscription.id) problems.push(`${at}: needs an id`);
    if (ids.has(inscription.id)) problems.push(`${at}: duplicate id`);
    ids.add(inscription.id);
    for (const key of ["title", "text", "en"] as const) if (typeof inscription[key] !== "string" || !inscription[key].trim()) problems.push(`${at}: needs ${key}`);
    if (!voices.has(inscription.voice)) problems.push(`${at}: unknown voice "${inscription.voice}"`);
    if (![1, 2, 3].includes(inscription.difficulty)) problems.push(`${at}: difficulty must be 1, 2 or 3`);
    const gaps = Array.isArray(inscription.gaps) ? inscription.gaps : [];
    if (gaps.length < 2 || gaps.length > 4) problems.push(`${at}: needs 2–4 gaps`);
    const text = inscription.text ?? "";
    const marks = [...text.matchAll(MARK)].map((match) => Number(match[1]));
    if (marks.join(",") !== gaps.map((_, i) => i + 1).join(",")) problems.push(`${at}: the text must mark {1}…{${gaps.length}} once each, in order (found ${marks.map((n) => `{${n}}`).join(" ") || "none"})`);
    inscriptionParts(text).forEach((part) => {
      if ("gap" in part && !part.stem) problems.push(`${at}: gap {${part.gap + 1}} must follow the start of its word (an ending, not a whole word)`);
    });
    gaps.forEach((gap, i) => {
      const where = `${at} gap {${i + 1}}`;
      const options = Array.isArray(gap.options) ? gap.options : [];
      if (options.length < 3 || options.length > 4) problems.push(`${where}: needs 3–4 options`);
      if (options.some((option) => typeof option !== "string")) problems.push(`${where}: options must be strings`);
      if (new Set(options).size !== options.length) problems.push(`${where}: options must differ`);
      if (!options.includes(gap.answer)) problems.push(`${where}: the answer "${gap.answer}" is not one of the options`);
      if (typeof gap.why !== "string" || !gap.why.trim()) problems.push(`${where}: needs a why (English: which case and why)`);
    });
    const words = solvedText({ text, gaps }).split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;
    if (words < 10 || words > 25) problems.push(`${at}: ${words} words; an inscription has 10–25`);
    if (!Array.isArray(inscription.glossary)) problems.push(`${at}: needs a glossary (may be empty)`);
    for (const entry of inscription.glossary ?? []) if (!entry.form || !entry.base || !entry.english) problems.push(`${at}: glossary entries need form, base and english`);
    if (inscription.at) {
      if (!mapExists(inscription.at.map)) problems.push(`${at}: unknown map "${inscription.at.map}"`);
      if (!Number.isInteger(inscription.at.x) || !Number.isInteger(inscription.at.y)) problems.push(`${at}: tile x/y must be integers`);
    }
    if (inscription.rewards && !inscription.at) problems.push(`${at}: rewards are only for an inscription with its own at (a quest pays its own)`);
  }
  return problems;
}

const files = import.meta.glob<InscriptionsFile>("../../content/area*/inscriptions.json", { eager: true, import: "default" });

export const inscriptions: readonly Inscription[] = Object.entries(files)
  .sort(([a], [b]) => a.localeCompare(b))
  .flatMap(([, file]) => file.inscriptions ?? []);
export const inscriptionById: ReadonlyMap<string, Inscription> = new Map(inscriptions.map((inscription) => [inscription.id, inscription]));

const problems = validateInscriptions(inscriptions);
if (problems.length) throw new Error(`Inscription content problems:\n${problems.join("\n")}`);

/** The inscription readable on its own at this tile (or next to it), if any. */
export function inscriptionNear(map: string, tileX: number, tileY: number): Inscription | undefined {
  return inscriptions.find(({ at }) => at && at.map === map && Math.abs(at.x - tileX) <= 1 && Math.abs(at.y - tileY) <= 1);
}
