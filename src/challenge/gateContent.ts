import { itemById } from "../battle/content";
import type { SaveData } from "../state/save";
import { normalise } from "../side/listening";
import { typedNumber } from "../side/trial";

/*
 * Area gate challenges ("Próba mgły" etc.): typed loader, validation, and the pure
 * draw/score logic. Content lives in content/<area>/gate.json; schema in
 * content/area1/README.md. The UI is src/challenge/tasks/gateTask.ts.
 */

export const GATE_ITEM_TYPES = ["listening", "dictation", "number", "vocab", "grammar"] as const;
export type GateItemType = (typeof GATE_ITEM_TYPES)[number];

/** A voiced line: audio from /audio/{id}.mp3, else browser speech. */
export type GateLine = { id: string; voice: string; text: string; en: string; standard?: string };

type GateItemBase = {
  id: string;
  prompt: string;
  /** answers[0] is correct; the panel shuffles. Always 4. */
  answers: string[];
  explanation: string;
  /** Optional base forms for word mastery. No item has them yet. */
  words: string[];
};
export type GateItem =
  | (GateItemBase & { type: "listening"; line: GateLine; keyPhrase: string })
  /** Type what you hear: answers[0] is the line's text (accept: other right spellings); no options shown. */
  | (GateItemBase & { type: "dictation"; line: GateLine; keyPhrase: string; accept: string[] })
  /** Hear a number, type it in digits (Area 3, „Próba targu”): answers[0] is the number as text; unit is shown after the box. */
  | (GateItemBase & { type: "number"; line: GateLine; keyPhrase: string; unit?: string })
  | (GateItemBase & { type: "vocab" })
  | (GateItemBase & { type: "grammar"; promptEn: string });

export const GATE_LABEL_KEYS = [
  "typeListening", "typeVocab", "typeGrammar", "showText", "hideText", "replay", "listening", "begin",
  "question", "correct", "wrong", "next", "toResult", "passMark", "passTitle", "failTitle", "reward",
  "alreadyPassed", "continue", "retry", "leave", "audioError", "noVoice",
] as const;
/** Labels only gates with dictation items need. */
export const GATE_DICTATION_LABEL_KEYS = ["typeDictation", "check", "typed"] as const;
/** Labels only gates with number items need. */
export const GATE_NUMBER_LABEL_KEYS = ["typeNumber", "check", "typed"] as const;
export type GateLabels = Record<(typeof GATE_LABEL_KEYS)[number], string> &
  Partial<Record<(typeof GATE_DICTATION_LABEL_KEYS)[number] | (typeof GATE_NUMBER_LABEL_KEYS)[number], string>>;

export type Gate = {
  id: string;
  title: string;
  titleEn: string;
  requires: { flags: string[] };
  draw: Record<GateItemType, number>;
  passCorrect: number;
  onPass: { setFlags: string[]; unlockExit?: string };
  rewards: { money: number; xp: number; items: { item: string; count: number }[] };
  intro: GateLine[];
  outro: { pass: GateLine; fail: GateLine };
  labels: GateLabels;
  items: GateItem[];
};

class GateContentError extends Error {
  constructor(gateId: string, message: string) {
    super(`Gate ${gateId}: ${message}`);
    this.name = "GateContentError";
  }
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** Validates raw gate JSON and returns it typed. Throws a GateContentError naming the bad entry. */
export function parseGate(raw: unknown): Gate {
  const gateId = isObject(raw) && typeof raw.id === "string" && raw.id ? raw.id : "(no id)";
  const fail = (message: string): never => {
    throw new GateContentError(gateId, message);
  };
  const text = (value: unknown, where: string): string =>
    typeof value === "string" && value.trim() ? value : fail(`${where} must be a non-empty string`);
  const object = (value: unknown, where: string): Json => (isObject(value) ? value : fail(`${where} must be an object`));
  const strings = (value: unknown, where: string): string[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value)) return fail(`${where} must be an array of strings`);
    return value.map((entry, index) => text(entry, `${where}[${index}]`));
  };
  const line = (value: unknown, where: string): GateLine => {
    const data = object(value, where);
    return {
      id: text(data.id, `${where}.id`),
      voice: text(data.voice, `${where}.voice`),
      text: text(data.text, `${where}.text`),
      en: text(data.en, `${where}.en`),
    };
  };

  if (!isObject(raw)) return fail("content must be an object");
  text(raw.id, "id");

  const drawData = object(raw.draw, "draw");
  for (const key of Object.keys(drawData)) {
    if (!(GATE_ITEM_TYPES as readonly string[]).includes(key)) fail(`draw has unknown item type "${key}"`);
  }
  const draw = Object.fromEntries(GATE_ITEM_TYPES.map((type) => {
    const count = drawData[type] ?? 0;
    return [type, isCount(count) ? count : fail(`draw.${type} must be a whole number ≥ 0`)];
  })) as Record<GateItemType, number>;
  const drawTotal = GATE_ITEM_TYPES.reduce((sum, type) => sum + draw[type], 0);
  if (drawTotal === 0) fail("draw must ask at least one item");

  const passCorrect = raw.passCorrect;
  if (!isCount(passCorrect) || passCorrect < 1 || passCorrect > drawTotal) {
    fail(`passCorrect must be between 1 and the ${drawTotal} items drawn (got ${String(passCorrect)})`);
  }

  const itemsData = Array.isArray(raw.items) ? raw.items : fail("items must be an array");
  const items = itemsData.map((value, index): GateItem => {
    const data = object(value, `items[${index}]`);
    const id = text(data.id, `items[${index}].id`);
    const where = `item ${id}`;
    if (data.type === "dictation") {
      const voiced = line(data.line, `${where} line`);
      if (voiced.id !== id) fail(`${where}: line.id must equal the item id (got "${voiced.id}")`);
      const answer = text(data.answer, `${where} answer`);
      if (normalise(answer) !== normalise(voiced.text)) fail(`${where}: answer must be the line's text`);
      const keyPhrase = text(data.keyPhrase, `${where} keyPhrase`);
      if (!voiced.text.includes(keyPhrase)) fail(`${where}: keyPhrase "${keyPhrase}" is not in the line text`);
      return {
        id,
        type: "dictation",
        prompt: "",
        answers: [answer],
        accept: strings(data.accept, `${where} accept`),
        explanation: text(data.explanation, `${where} explanation`),
        words: strings(data.words, `${where} words`),
        line: voiced,
        keyPhrase,
      };
    }
    if (data.type === "number") {
      const voiced = line(data.line, `${where} line`);
      if (voiced.id !== id) fail(`${where}: line.id must equal the item id (got "${voiced.id}")`);
      const answer = data.answer;
      if (!isCount(answer)) fail(`${where}: answer must be a whole number ≥ 0`);
      const keyPhrase = text(data.keyPhrase, `${where} keyPhrase`);
      if (!voiced.text.includes(keyPhrase)) fail(`${where}: keyPhrase "${keyPhrase}" is not in the line text`);
      return {
        id,
        type: "number",
        prompt: text(data.prompt, `${where} prompt`),
        answers: [String(answer)],
        unit: data.unit === undefined ? undefined : text(data.unit, `${where} unit`),
        explanation: text(data.explanation, `${where} explanation`),
        words: strings(data.words, `${where} words`),
        line: voiced,
        keyPhrase,
      };
    }
    const answers = Array.isArray(data.answers) ? data.answers.map((answer, n) => text(answer, `${where} answers[${n}]`)) : [];
    if (answers.length !== 4) fail(`${where} needs exactly 4 answers (answers[0] is the correct one)`);
    if (new Set(answers).size !== answers.length) fail(`${where} has duplicate answers`);
    const base = {
      id,
      prompt: text(data.prompt, `${where} prompt`),
      answers,
      explanation: text(data.explanation, `${where} explanation`),
      words: strings(data.words, `${where} words`),
    };
    switch (data.type) {
      case "listening": {
        const voiced = line(data.line, `${where} line`);
        if (voiced.id !== id) fail(`${where}: line.id must equal the item id (got "${voiced.id}")`);
        const keyPhrase = text(data.keyPhrase, `${where} keyPhrase`);
        if (!voiced.text.includes(keyPhrase)) fail(`${where}: keyPhrase "${keyPhrase}" is not in the line text`);
        return { ...base, type: "listening", line: voiced, keyPhrase };
      }
      case "vocab":
        return { ...base, type: "vocab" };
      case "grammar":
        if (!base.prompt.includes("___")) fail(`${where}: a grammar prompt needs a ___ gap`);
        return { ...base, type: "grammar", promptEn: text(data.promptEn, `${where} promptEn`) };
      default:
        return fail(`${where} has unknown type "${String(data.type)}" (expected ${GATE_ITEM_TYPES.join(", ")})`);
    }
  });

  const seenIds = new Set<string>();
  for (const item of items) {
    if (seenIds.has(item.id)) fail(`duplicate item id "${item.id}"`);
    seenIds.add(item.id);
  }
  for (const type of GATE_ITEM_TYPES) {
    const available = items.filter((item) => item.type === type).length;
    if (draw[type] > available) fail(`draw.${type} is ${draw[type]} but the bank has only ${available} ${type} items`);
  }

  const intro = Array.isArray(raw.intro) ? raw.intro.map((value, index) => line(value, `intro[${index}]`)) : fail("intro must be an array");
  const outroData = object(raw.outro, "outro");
  const outro = { pass: line(outroData.pass, "outro.pass"), fail: line(outroData.fail, "outro.fail") };
  const lineIds = new Set<string>(seenIds);
  for (const voiced of [...intro, outro.pass, outro.fail]) {
    if (lineIds.has(voiced.id)) fail(`duplicate line id "${voiced.id}"`);
    lineIds.add(voiced.id);
  }

  const rewardsData = object(raw.rewards, "rewards");
  const money = rewardsData.money ?? 0;
  const xp = rewardsData.xp ?? 0;
  if (!isCount(money) || !isCount(xp)) fail("rewards.money and rewards.xp must be whole numbers ≥ 0");
  const rewardItems = (Array.isArray(rewardsData.items) ? rewardsData.items : []).map((value, index) => {
    const data = object(value, `rewards.items[${index}]`);
    const item = text(data.item, `rewards.items[${index}].item`);
    if (!itemById.has(item)) fail(`reward item "${item}" is not in content/items.json`);
    const count = data.count ?? 1;
    if (!isCount(count) || count < 1) fail(`reward item "${item}" needs a count ≥ 1`);
    return { item, count: count as number };
  });

  const onPassData = object(raw.onPass, "onPass");
  const setFlags = strings(onPassData.setFlags, "onPass.setFlags");
  // The flags also mark "already passed", so rewards are given once: they can't be empty.
  if (setFlags.length === 0) fail("onPass.setFlags needs at least one flag");
  const unlockExit = onPassData.unlockExit === undefined ? undefined : text(onPassData.unlockExit, "onPass.unlockExit");
  const requiresData = raw.requires === undefined ? {} : object(raw.requires, "requires");

  const labelsData = object(raw.labels, "labels");
  const labels = Object.fromEntries(GATE_LABEL_KEYS.map((key) => [key, text(labelsData[key], `labels.${key}`)])) as GateLabels;
  if (items.some((item) => item.type === "dictation")) {
    for (const key of GATE_DICTATION_LABEL_KEYS) labels[key] = text(labelsData[key], `labels.${key} (needed for dictation items)`);
  }
  if (items.some((item) => item.type === "number")) {
    for (const key of GATE_NUMBER_LABEL_KEYS) labels[key] = text(labelsData[key], `labels.${key} (needed for number items)`);
  }

  return {
    id: gateId,
    title: text(raw.title, "title"),
    titleEn: text(raw.titleEn, "titleEn"),
    requires: { flags: strings(requiresData.flags, "requires.flags") },
    draw,
    passCorrect: passCorrect as number,
    onPass: { setFlags, unlockExit },
    rewards: { money: money as number, xp: xp as number, items: rewardItems },
    intro,
    outro,
    labels,
    items,
  };
}

const gateFiles = import.meta.glob("../../content/area*/gate.json", { eager: true, import: "default" });
export const gates: Gate[] = Object.keys(gateFiles).sort().map((path) => parseGate(gateFiles[path]));
export const gateById = new Map(gates.map((gate) => [gate.id, gate]));

/** A random number in [0, 1), like Math.random. */
export type Rng = () => number;

/** Small deterministic generator (mulberry32) for tests and reproducible draws. */
export function seededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWith<T>(values: readonly T[], rng: Rng): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(rng() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

/**
 * Draws one attempt: draw[type] random items of each type, then shuffles them together.
 * Items whose ids are in `avoid` (e.g. the previous attempt) are only used when a type
 * has too few other items, so a retry gets as fresh a set as the bank allows.
 */
export function drawGateItems(gate: Pick<Gate, "draw" | "items">, rng: Rng, avoid: ReadonlySet<string> = new Set()): GateItem[] {
  const drawn = GATE_ITEM_TYPES.flatMap((type) => {
    const ofType = gate.items.filter((item) => item.type === type);
    const fresh = shuffleWith(ofType.filter((item) => !avoid.has(item.id)), rng);
    const repeats = shuffleWith(ofType.filter((item) => avoid.has(item.id)), rng);
    return [...fresh, ...repeats].slice(0, gate.draw[type]);
  });
  return shuffleWith(drawn, rng);
}

export type GateScore = { correct: number; total: number; passed: boolean };

/** The right answer as shown after a reply (a number item adds its unit). */
export function gateAnswerText(item: GateItem): string {
  return item.type === "number" && item.unit ? `${item.answers[0]} ${item.unit}` : item.answers[0];
}

/** Is this answer right? Dictation compares the typed text (case, punctuation and spacing ignored; diacritics count). */
export function isGateAnswerCorrect(item: GateItem, answer: string): boolean {
  // Number: digits only (spaces and dots between thousands allowed), compared as a number.
  if (item.type === "number") return typedNumber(answer) === Number(item.answers[0]);
  if (item.type !== "dictation") return answer === item.answers[0];
  const typed = normalise(answer);
  return [item.answers[0], ...item.accept].some((text) => normalise(text) === typed);
}

/** Scores an attempt from one right/wrong result per item. */
export function scoreGate(results: readonly boolean[], passCorrect: number): GateScore {
  const correct = results.filter(Boolean).length;
  return { correct, total: results.length, passed: correct >= passCorrect };
}

/** "{n} z {total}" → filled from vars; unknown placeholders stay as they are. */
export function fillLabel(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}

/** True once the gate's onPass flags are all set (the gate was passed before). */
export function isGatePassed(state: Pick<SaveData, "flags">, gate: Pick<Gate, "onPass">): boolean {
  return gate.onPass.setFlags.every((flag) => Boolean(state.flags[flag]));
}

/**
 * Records a pass inside a store.update(): sets the onPass flags and, on the first pass
 * only, adds the reward items. Returns whether this was the first pass, i.e. whether the
 * caller should also grant the XP and money (through gainXp / TaskContext.grant).
 */
export function applyGatePass(draft: Pick<SaveData, "flags" | "inventory">, gate: Pick<Gate, "onPass" | "rewards">): boolean {
  const firstPass = !isGatePassed(draft, gate);
  for (const flag of gate.onPass.setFlags) draft.flags[flag] = true;
  if (firstPass) {
    for (const { item, count } of gate.rewards.items) draft.inventory[item] = (draft.inventory[item] ?? 0) + count;
  }
  return firstPass;
}
