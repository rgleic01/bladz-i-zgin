import type { ListeningItem } from "./listening";
import { drawItems, normalise, type DrawRule } from "./listening";
import type { Rng } from "./run";

/*
 * One listening trial, as pure state: hp right answers win it, hearts wrong answers
 * lose it. It draws hp + hearts − 1 distinct items, so it always ends before an item
 * could repeat.
 */

export type TrialSetup = { hp: number; hearts: number; draw: DrawRule };

export type Trial = {
  readonly items: ListeningItem[];
  index: number;
  hp: number;
  hearts: number;
  readonly maxHp: number;
  readonly maxHearts: number;
};

export function itemsNeeded(setup: Pick<TrialSetup, "hp" | "hearts">): number {
  return setup.hp + setup.hearts - 1;
}

export function startTrial(bank: readonly ListeningItem[], setup: TrialSetup, rng: Rng, avoid?: ReadonlySet<string>): Trial {
  const items = drawItems(bank, setup.draw, itemsNeeded(setup), rng, avoid);
  return { items, index: 0, hp: setup.hp, hearts: setup.hearts, maxHp: setup.hp, maxHearts: setup.hearts };
}

export function currentItem(trial: Trial): ListeningItem | undefined {
  return trial.items[trial.index];
}

/** Is this answer right? sequence: the options in the order tapped. dictation: the typed text (case, punctuation and spacing ignored; diacritics count). */
export function isCorrect(item: ListeningItem, answer: string | readonly string[]): boolean {
  if (item.format === "dictation") {
    if (typeof answer !== "string") return false;
    const typed = normalise(answer);
    return [String(item.answer ?? ""), ...(item.accept ?? [])].some((text) => normalise(text) === typed);
  }
  if (item.format === "number") return typeof answer === "string" && typedNumber(answer) === item.answer;
  if (item.format === "sequence") {
    return Array.isArray(answer) && answer.length === item.options.length && answer.every((option, i) => option === item.options[i]);
  }
  return answer === item.answer;
}

/** The number in what the player typed: digits only (spaces and dots as thousands separators are fine); NaN otherwise. */
export function typedNumber(text: string): number {
  const digits = text.trim().replace(/[\s.]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
}

export type TrialOutcome = "won" | "lost" | undefined;

export function trialOutcome(trial: Trial): TrialOutcome {
  if (trial.hp <= 0) return "won";
  if (trial.hearts <= 0) return "lost";
  // A bank too small to finish (only with tiny test banks): running out counts as lost.
  if (trial.index >= trial.items.length) return "lost";
  return undefined;
}

/** Applies an answer to the current item; returns whether it was right. Moves to the next item. */
export function answerTrial(trial: Trial, answer: string | readonly string[]): boolean {
  const item = currentItem(trial);
  if (!item || trialOutcome(trial)) return false;
  const right = isCorrect(item, answer);
  if (right) trial.hp -= 1;
  else trial.hearts -= 1;
  trial.index += 1;
  return right;
}
