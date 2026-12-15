import bankData from "../../content/bank.json";
import type { GameStore } from "../state/GameStore";

/*
 * Skarbiec: move grosze between the purse (player.gold, spendable, lost on a failed
 * death trial) and the strongbox (player.banked, never lost). Labels in content/bank.json.
 */

export type BankLabels = typeof bankData.labels;
export const bankLabels: BankLabels = bankData.labels;
/** The fixed amounts offered besides "all". */
export const bankAmounts: readonly number[] = bankData.amounts;

for (const amount of bankAmounts) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error(`content/bank.json: bad amount ${amount}`);
}

export type BankResult = { ok: true; moved: number } | { ok: false; reason: "nothingCarried" | "nothingBanked" };

/** Amount to move: a fixed amount (capped at what there is) or everything. */
export type BankAmount = number | "all";

function move(store: GameStore, amount: BankAmount, from: "gold" | "banked"): BankResult {
  const available = store.state.player[from];
  const moved = amount === "all" ? available : Math.min(Math.max(0, Math.floor(amount)), available);
  if (moved <= 0) return { ok: false, reason: from === "gold" ? "nothingCarried" : "nothingBanked" };
  const to = from === "gold" ? "banked" : "gold";
  store.update((state) => {
    state.player[from] -= moved;
    state.player[to] += moved;
  });
  return { ok: true, moved };
}

/** Purse → strongbox. Asking for more than you carry deposits what you carry. */
export function deposit(store: GameStore, amount: BankAmount): BankResult {
  return move(store, amount, "gold");
}

/** Strongbox → purse. Asking for more than is banked withdraws what is banked. */
export function withdraw(store: GameStore, amount: BankAmount): BankResult {
  return move(store, amount, "banked");
}
