import type { BankLine } from "./listening";
import { rngFor } from "./run";

/*
 * Haggling (Area 3, brief: docs/plans/polish-brief-area3.md): a merchant names prices out loud
 * (the number is never shown) and the player picks Polish replies. Each reply moves the price;
 * rounds may branch, so the price said in a round's lines is always the price the last reply led to.
 * Pure: the scene (HaggleScene) and the directors only call these functions.
 */

export const HAGGLE_USES = ["duel", "quest", "buyback"] as const;
export type HaggleUse = (typeof HAGGLE_USES)[number];

export type HaggleOption = {
  text: string;
  en: string;
  /** English: why this reply moved the price the way it did. */
  feedback: string;
  /** The price after this reply (not needed with `leave`). */
  result?: number;
  /** The deal closes at `result`. */
  end?: boolean;
  /** The merchant ends the talk: no deal. */
  leave?: boolean;
  /** The round that follows (its id); default: the next round in the list. */
  next?: string;
};

export type HaggleRound = {
  /** Needed only when an option's `next` points here. */
  id?: string;
  lines: BankLine[];
  /** The price the merchant names in these lines (said aloud, never shown before the reply). */
  price: number;
  options: HaggleOption[];
};

export type Haggle = {
  id: string;
  /** Who sells: a creature id (Boruta) or an NPC id (a market stallholder). */
  merchant: string;
  /** duel: Boruta's duel, won at or below `target`; quest: a quest step buys `item`; buyback: buying back confiscated gear. */
  use: HaggleUse;
  item?: string;
  intro?: BankLine[];
  rounds: HaggleRound[];
  outro: { won: BankLine[]; lost: BankLine[] };
  /** A good deal: at or below this price (Boruta's duel is won with it). */
  target: number;
  reviewed: boolean;
  /** The area whose content folder holds it; stamped on load. */
  area?: number;
  _note?: string;
};

export type HagglesFile = { haggles: Haggle[] };

export type HaggleEnd = { kind: "deal"; price: number } | { kind: "walked" };

export type HaggleState = {
  haggle: Haggle;
  /** Index of the current round. */
  round: number;
  /** The price on the table: the last named or agreed price. */
  price: number;
  /** Replies so far: [round index, option index]. */
  picks: Array<[number, number]>;
  end?: HaggleEnd;
};

export function startHaggle(haggle: Haggle): HaggleState {
  return { haggle, round: 0, price: haggle.rounds[0]?.price ?? 0, picks: [] };
}

export function currentRound(state: HaggleState): HaggleRound | undefined {
  return state.end ? undefined : state.haggle.rounds[state.round];
}

/** The round an option leads to, or undefined when it closes the haggle. */
export function nextRoundIndex(haggle: Haggle, roundIndex: number, option: HaggleOption): number | undefined {
  if (option.end || option.leave) return undefined;
  if (option.next !== undefined) {
    const index = haggle.rounds.findIndex((round) => round.id === option.next);
    return index >= 0 ? index : undefined;
  }
  return roundIndex + 1 < haggle.rounds.length ? roundIndex + 1 : undefined;
}

/** The player's reply in the current round. */
export function chooseReply(state: HaggleState, optionIndex: number): HaggleState {
  const round = currentRound(state);
  const option = round?.options[optionIndex];
  if (!round || !option) return state;
  const picks: Array<[number, number]> = [...state.picks, [state.round, optionIndex]];
  if (option.leave) return { ...state, picks, end: { kind: "walked" } };
  const price = option.result ?? state.price;
  const next = nextRoundIndex(state.haggle, state.round, option);
  if (next === undefined) return { ...state, picks, price, end: { kind: "deal", price } };
  return { ...state, picks, price, round: next };
}

/** A deal at or below the target. */
export function goodDeal(state: HaggleState): boolean {
  return state.end?.kind === "deal" && state.end.price <= state.haggle.target;
}

/** One haggle of a set for this run (Boruta's duel, the cure for Jan): the same on every reload. */
export function pickHaggle<T extends { id: string }>(seed: number, key: string, candidates: readonly T[]): T | undefined {
  if (candidates.length === 0) return undefined;
  return candidates[Math.floor(rngFor(seed, "haggle", key)() * candidates.length)];
}

/** Every deal price the haggle can end on (walking away excluded), for validation and tests. */
export function reachablePrices(haggle: Haggle): number[] {
  const prices = new Set<number>();
  const visit = (index: number, depth: number) => {
    const round = haggle.rounds[index];
    if (!round || depth > haggle.rounds.length) return;
    for (const option of round.options) {
      if (option.leave) continue;
      const next = nextRoundIndex(haggle, index, option);
      if (next === undefined) prices.add(option.result ?? round.price);
      else visit(next, depth + 1);
    }
  };
  visit(0, 0);
  return [...prices].sort((a, b) => a - b);
}

const isPrice = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;

export function validateHaggles(haggles: readonly Haggle[], voiceIds: ReadonlySet<string>, itemExists: (id: string) => boolean): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const checkLines = (where: string, lines: unknown, required: boolean) => {
    if (lines === undefined && !required) return;
    if (!Array.isArray(lines) || lines.length === 0) {
      problems.push(`${where}: needs a list of lines`);
      return;
    }
    for (const line of lines as BankLine[]) {
      if (!voiceIds.has(line.voice)) problems.push(`${where}: unknown voice "${line.voice}"`);
      if (!line.text || !line.en) problems.push(`${where}: a line needs text and en`);
    }
  };
  for (const haggle of haggles) {
    const where = `haggles.json ${haggle.id}`;
    const before = problems.length;
    if (!haggle.id) problems.push(`haggles.json: a haggle needs an id`);
    if (ids.has(haggle.id)) problems.push(`${where}: duplicate id`);
    ids.add(haggle.id);
    if (!haggle.merchant) problems.push(`${where}: needs a merchant`);
    if (!(HAGGLE_USES as readonly string[]).includes(haggle.use)) problems.push(`${where}: use must be ${HAGGLE_USES.join(" / ")}`);
    if (haggle.item !== undefined && !itemExists(haggle.item)) problems.push(`${where}: unknown item "${haggle.item}"`);
    if (haggle.use !== "duel" && !haggle.item) problems.push(`${where}: a ${haggle.use} haggle needs the item it sells`);
    if (!isPrice(haggle.target)) problems.push(`${where}: target must be a whole number above 0`);
    checkLines(`${where} intro`, haggle.intro, false);
    checkLines(`${where} outro.won`, haggle.outro?.won, true);
    checkLines(`${where} outro.lost`, haggle.outro?.lost, true);
    const rounds = Array.isArray(haggle.rounds) ? haggle.rounds : [];
    if (rounds.length === 0) problems.push(`${where}: needs rounds`);
    const roundIds = new Set<string>();
    for (const round of rounds) {
      if (round.id === undefined) continue;
      if (roundIds.has(round.id)) problems.push(`${where}: duplicate round id "${round.id}"`);
      roundIds.add(round.id);
    }
    const reached = new Set<number>([0]);
    rounds.forEach((round, index) => {
      const at = `${where} round ${round.id ?? index + 1}`;
      checkLines(at, round.lines, true);
      if (!isPrice(round.price)) problems.push(`${at}: price must be a whole number above 0`);
      if (!Array.isArray(round.options) || round.options.length < 2 || round.options.length > 4) problems.push(`${at}: needs 2–4 options`);
      for (const [o, option] of (round.options ?? []).entries()) {
        const oat = `${at} option ${o + 1}`;
        if (!option.text || !option.en || !option.feedback) problems.push(`${oat}: needs text, en and feedback`);
        if (option.leave) {
          if (option.end || option.next !== undefined) problems.push(`${oat}: leave can't go with end or next`);
          continue;
        }
        if (!isPrice(option.result)) problems.push(`${oat}: result must be a whole number above 0`);
        if (option.end && option.next !== undefined) problems.push(`${oat}: end can't go with next`);
        if (option.next !== undefined) {
          const target = rounds.findIndex((candidate) => candidate.id === option.next);
          if (target < 0) problems.push(`${oat}: next round "${option.next}" doesn't exist`);
          // Forward only: a haggle always ends.
          else if (target <= index) problems.push(`${oat}: next must point to a later round`);
          if (target <= index) continue;
        }
        const next = nextRoundIndex(haggle, index, option);
        if (next !== undefined) {
          reached.add(next);
          // The merchant says the price aloud in the next round: it must be the price this reply led to.
          if (isPrice(option.result) && rounds[next].price !== option.result) {
            problems.push(`${oat}: result ${option.result} but the next round (${rounds[next].id ?? next + 1}) names ${rounds[next].price}`);
          }
        }
      }
    });
    rounds.forEach((round, index) => {
      if (!reached.has(index)) problems.push(`${where}: round ${round.id ?? index + 1} can't be reached`);
    });
    if (problems.length === before && isPrice(haggle.target)) {
      const prices = reachablePrices(haggle);
      if (!prices.some((price) => price <= haggle.target)) problems.push(`${where}: no way to reach the target ${haggle.target} (best deal ${prices[0]})`);
    }
  }
  return problems;
}
