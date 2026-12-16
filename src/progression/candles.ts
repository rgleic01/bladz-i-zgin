import playbackData from "../../content/playback.json";
import { itemById } from "../battle/content";
import type { DeepReadonly, GameStore } from "../state/GameStore";
import type { SaveData } from "../state/save";

/*
 * Candles: burnt to show a recording's text before answering (content/playback.json).
 * Replay and slow playback are always free.
 */

export const CANDLE_ITEM = "swieca";
export const playbackLabels = playbackData.labels;
/** Playback rate of the "slower" button. */
export const SLOW_RATE: number = playbackData.slowRate;

if (itemById.get(CANDLE_ITEM)?.kind !== "candle") throw new Error(`content/items.json: "${CANDLE_ITEM}" must exist with kind "candle".`);
if (!(SLOW_RATE > 0 && SLOW_RATE < 1)) throw new Error("content/playback.json: slowRate must be between 0 and 1.");

export function candleCount(state: DeepReadonly<SaveData>): number {
  return state.inventory[CANDLE_ITEM] ?? 0;
}

/**
 * What showing the text costs now:
 * - "free": practice (the parish school), nothing at stake;
 * - "candle": one candle burns, nothing else is lost;
 * - "penalty": no candle, so it costs the quest's perfect bonus (quests only);
 * - "unavailable": no candle where there is no bonus to give up (trials).
 */
export type RevealCost = "free" | "candle" | "penalty" | "unavailable";

export function revealCost(state: DeepReadonly<SaveData>, where: { free?: boolean; penaltyAllowed: boolean }): RevealCost {
  if (where.free) return "free";
  if (candleCount(state) > 0) return "candle";
  return where.penaltyAllowed ? "penalty" : "unavailable";
}

/** Burns one candle. Returns false (and changes nothing) without one. */
export function burnCandle(store: GameStore): boolean {
  if (candleCount(store.state) < 1) return false;
  store.update((state) => {
    const left = (state.inventory[CANDLE_ITEM] ?? 0) - 1;
    if (left > 0) state.inventory[CANDLE_ITEM] = left;
    else delete state.inventory[CANDLE_ITEM];
  });
  return true;
}

/** Label for a "show text" button at this cost. */
export function showTextLabel(cost: RevealCost, state: DeepReadonly<SaveData>): string {
  if (cost === "candle" || cost === "unavailable") return playbackLabels.showTextCandle.replace("{count}", String(candleCount(state)));
  if (cost === "penalty") return playbackLabels.showTextPenalty;
  return playbackLabels.showText;
}
