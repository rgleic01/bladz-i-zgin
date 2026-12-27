import type { GlossaryEntry } from "../challenge/content";
import { shuffleWith, type Rng } from "./run";

/*
 * The Area 1 listening bank: content/area1/listening/*.json (schema in content/area1/SIDE.md).
 * One bank feeds every listening trial: speaking creatures, whisper-locked chests,
 * the relic gauntlet and Weles's trial in Nawia.
 */

export const LISTENING_FORMATS = ["gist", "detail", "heard", "response", "gap", "notSaid", "who", "tone", "sequence", "dictation", "crier", "number", "echo"] as const;
export type ListeningFormat = (typeof LISTENING_FORMATS)[number];

/** Formats whose question is written per item (in English, so it tests listening, not reading). */
const NEEDS_QUESTION: ReadonlySet<ListeningFormat> = new Set(["gist", "detail", "who", "tone", "crier", "number"]);
/** Formats the player types into (no options). */
export const TYPED_FORMATS: ReadonlySet<ListeningFormat> = new Set(["dictation", "number"]);
/** The town crier's voice (Area 3): his items play over crowd noise. */
export const CRIER_VOICE = "crier";
/** Formats whose options are Polish words or sentences. */
export const POLISH_OPTIONS: ReadonlySet<ListeningFormat> = new Set(["heard", "response", "gap", "echo"]);
/** echo (Powrót): the word the mist took. One line holds it as this mark; the recording has a pause there. */
export const ECHO_GAP = "___";

/** A line as it reads once the word is back: the echo's gap filled with the answer. */
export function filledLine(text: string, item: Pick<ListeningItem, "format" | "answer">): string {
  return item.format === "echo" && typeof item.answer === "string" ? text.replace(ECHO_GAP, item.answer) : text;
}

export type BankLine = { voice: string; text: string; en: string; standard?: string };

export type ListeningItem = {
  id: string;
  format: ListeningFormat;
  /** 1–4 lines; more than one voice makes a dialogue. */
  lines: BankLine[];
  /** English question; required for gist/detail/who/tone, optional otherwise (a default prompt per format). */
  question?: string;
  /** 4 options (sequence: 3–4 events in the right order; the panel shuffles; dictation: none). */
  options: string[];
  /** The right option (every format but sequence); dictation: the line's text exactly; number: a whole number. */
  answer?: string | number;
  /** number: shown after the input box (Polish, in the form that fits the answer, e.g. „groszy”). */
  unit?: string;
  /** dictation: other spellings that also count as right (rare). */
  accept?: string[];
  /** Language of the question and options (the answer-language ramp); unset = "en". "pl": no English help under the prompt. */
  lang?: "pl" | "en";
  /** gap: one line's text with the answer replaced by "___". */
  gapText?: string;
  explanation: string;
  keyPhrase: string;
  glossary: GlossaryEntry[];
  tags: string[];
  /** Within B1: 1 short and plain, 2 typical, 3 long, fast or idiomatic. */
  difficulty: 1 | 2 | 3;
  /** Only this creature (or relic stage) uses the item, in this item's area. */
  creature?: string;
  /** The area whose content folder holds the item (content/area<N>/); stamped on load. */
  area?: number;
  reviewed: boolean;
  /** Anything uncertain, for the reviewer. */
  _note?: string;
};

export type BankFile = { items: ListeningItem[] };

/** Lowercase, no punctuation, single spaces: for "does this phrase occur in the line". Diacritics stay. */
export function normalise(text: string): string {
  return ` ${text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}

function includesPhrase(text: string, phrase: string): boolean {
  return normalise(text).includes(normalise(phrase));
}

/** Problems in the bank, as readable strings (empty = fine). */
export function validateBank(files: Record<string, BankFile>, voices: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const [file, data] of Object.entries(files)) {
    if (!Array.isArray(data.items)) {
      problems.push(`${file}: no "items" array`);
      continue;
    }
    for (const item of data.items) {
      const where = `${file} ${item.id ?? "(no id)"}`;
      const fail = (message: string) => problems.push(`${where}: ${message}`);
      if (!item.id) fail("missing id");
      if (ids.has(item.id)) fail("duplicate id");
      ids.add(item.id);
      if (!LISTENING_FORMATS.includes(item.format)) {
        fail(`unknown format "${item.format}"`);
        continue;
      }
      if (!Array.isArray(item.lines) || item.lines.length < 1 || item.lines.length > 4) fail("needs 1–4 lines");
      for (const line of item.lines ?? []) {
        if (!voices.has(line.voice)) fail(`unknown voice "${line.voice}"`);
        if (!line.text || !line.en) fail("a line needs text and en");
      }
      // An echo's glossary and key phrase may hold the missing word: check them against the filled line.
      const allText = (item.lines ?? []).map((line) => filledLine(line.text, item)).join(" ");
      if (NEEDS_QUESTION.has(item.format) && !item.question) fail(`format ${item.format} needs a question`);
      if (!item.explanation) fail("missing explanation");
      if (![1, 2, 3].includes(item.difficulty)) fail("difficulty must be 1, 2 or 3");
      if (!Array.isArray(item.tags) || item.tags.length === 0) fail("needs tags");
      if (!Array.isArray(item.glossary) || item.glossary.length === 0) fail("needs a glossary");
      for (const entry of item.glossary ?? []) {
        if (!entry.form || entry.base === undefined || !entry.english) fail(`glossary entry ${JSON.stringify(entry)} needs form, base, english`);
        else if (!includesPhrase(allText, entry.form)) fail(`glossary form "${entry.form}" is not in the lines`);
      }
      if (!item.keyPhrase || !includesPhrase(allText, item.keyPhrase)) fail(`keyPhrase "${item.keyPhrase}" is not in the lines`);
      if (item.lang !== undefined && item.lang !== "pl" && item.lang !== "en") fail('lang must be "pl" or "en"');
      const options = item.options ?? [];
      if (item.format === "dictation") {
        if (item.lines?.length !== 1) fail("dictation needs exactly one line");
        if (options.length) fail("dictation has no options");
        if (typeof item.answer !== "string" || normalise(item.answer) !== normalise(item.lines?.[0]?.text ?? "")) fail("dictation: answer must be the line's text");
        if (item.accept !== undefined && (!Array.isArray(item.accept) || item.accept.some((text) => typeof text !== "string" || !normalise(text).trim()))) {
          fail("dictation: accept must be a list of spellings");
        }
        continue;
      }
      if (item.format === "number") {
        if (options.length) fail("number has no options");
        if (typeof item.answer !== "number" || !Number.isInteger(item.answer) || item.answer < 0) fail("number: answer must be a whole number");
        if (item.unit !== undefined && (typeof item.unit !== "string" || !item.unit.trim())) fail("number: unit must be text");
        continue;
      }
      if (item.format === "crier" && (item.lines ?? []).some((line) => line.voice !== CRIER_VOICE)) fail(`crier: every line is spoken by "${CRIER_VOICE}"`);
      if (new Set(options).size !== options.length) fail("options repeat");
      if (item.format === "sequence") {
        if (options.length < 3 || options.length > 4) fail("sequence needs 3–4 options");
        if (item.answer !== undefined) fail("sequence has no answer (options are in order)");
        continue;
      }
      if (options.length !== 4) fail("needs 4 options");
      if (typeof item.answer !== "string" || !options.includes(item.answer)) fail("answer must be one of the options");
      if (item.format === "heard") {
        if (typeof item.answer === "string" && !includesPhrase(allText, item.answer)) fail(`heard: answer "${item.answer}" is not in the lines`);
        for (const option of options) {
          if (option !== item.answer && includesPhrase(allText, option)) fail(`heard: wrong option "${option}" is also in the lines`);
        }
      }
      if (item.format === "echo") {
        const gaps = (item.lines ?? []).reduce((sum, line) => sum + line.text.split(ECHO_GAP).length - 1, 0);
        if (gaps !== 1) fail(`echo needs exactly one "${ECHO_GAP}" in its lines (found ${gaps})`);
        if (item.gapText !== undefined) fail("echo has no gapText (the gap is in the line itself)");
        if (typeof item.answer === "string" && /\s{2,}|^\s|\s$/.test(item.answer)) fail("echo: answer has stray spaces");
      } else if ((item.lines ?? []).some((line) => line.text.includes(ECHO_GAP))) {
        fail(`only echo lines may hold "${ECHO_GAP}"`);
      }
      if (item.format === "gap") {
        if (!item.gapText || item.gapText.split("___").length !== 2) fail('gap needs gapText with exactly one "___"');
        else if (typeof item.answer === "string" && !item.lines.some((line) => normalise(line.text) === normalise(item.gapText!.replace("___", item.answer as string)))) {
          fail("gap: gapText with the answer filled in is not one of the lines");
        }
        for (const option of options) {
          if (option !== item.answer && item.gapText && item.lines.some((line) => normalise(line.text) === normalise(item.gapText!.replace("___", option)))) {
            fail(`gap: wrong option "${option}" also fits the line`);
          }
        }
      }
    }
  }
  return problems;
}

export type DrawRule = {
  formats?: readonly ListeningFormat[];
  tags?: readonly string[];
  difficulty?: readonly [number, number];
  /** Items written for this creature or stage come first. */
  creature?: string;
  /** Only items from this area (unset: every area, e.g. the parish school and Weles's trial). */
  area?: number;
  /** Only items from areas up to this one (the parish school: areas the player has reached). */
  maxArea?: number;
};

/**
 * Draws count distinct items for one trial. Items for the creature come first, then
 * items matching the formats, tags and difficulty, then (if the bank runs short) any
 * item matching the formats, then anything. Never repeats; avoid is skipped while possible.
 */
export function drawItems(
  bank: readonly ListeningItem[],
  rule: DrawRule,
  count: number,
  rng: Rng,
  avoid: ReadonlySet<string> = new Set(),
): ListeningItem[] {
  const inArea = bank.filter(
    (item) => (rule.area === undefined || (item.area ?? 1) === rule.area) && (rule.maxArea === undefined || (item.area ?? 1) <= rule.maxArea),
  );
  const general = inArea.filter((item) => !item.creature);
  const matches = (item: ListeningItem, strict: boolean) =>
    (!rule.formats || rule.formats.includes(item.format)) &&
    (!strict || !rule.tags?.length || item.tags.some((tag) => rule.tags!.includes(tag))) &&
    (!strict || !rule.difficulty || (item.difficulty >= rule.difficulty[0] && item.difficulty <= rule.difficulty[1]));
  const tiers = [
    rule.creature ? inArea.filter((item) => item.creature === rule.creature) : [],
    general.filter((item) => matches(item, true)),
    general.filter((item) => matches(item, false)),
    general,
  ];
  const picked: ListeningItem[] = [];
  const taken = new Set<string>();
  for (const pass of [true, false]) {
    for (const tier of tiers) {
      for (const item of shuffleWith(tier, rng)) {
        if (picked.length >= count) break;
        if (taken.has(item.id) || (pass && avoid.has(item.id))) continue;
        picked.push(item);
        taken.add(item.id);
      }
    }
  }
  // Creature items first is a draw rule, not a play order.
  return shuffleWith(picked, rng);
}
