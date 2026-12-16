import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { burnCandle, candleCount, CANDLE_ITEM, revealCost, showTextLabel } from "./candles";
import { buy } from "./inventory";
import { battleContent } from "../battle/content";
import { buildBattleSetup, ensureStarterKit } from "../battle/session";

class MemoryStorage implements KeyValueStorage {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const storeWithCandles = (n: number) => {
  const store = new GameStore(new MemoryStorage(), () => 1);
  if (n) store.update((state) => void (state.inventory[CANDLE_ITEM] = n));
  return store;
};

describe("candles", () => {
  it("decides what showing the text costs", () => {
    const none = storeWithCandles(0).state;
    const two = storeWithCandles(2).state;
    expect(revealCost(two, { free: true, penaltyAllowed: true })).toBe("free");
    expect(revealCost(two, { penaltyAllowed: true })).toBe("candle");
    expect(revealCost(two, { penaltyAllowed: false })).toBe("candle");
    expect(revealCost(none, { penaltyAllowed: true })).toBe("penalty");
    expect(revealCost(none, { penaltyAllowed: false })).toBe("unavailable");
  });

  it("burns one candle at a time and never goes below zero", () => {
    const store = storeWithCandles(2);
    expect(burnCandle(store)).toBe(true);
    expect(candleCount(store.state)).toBe(1);
    expect(burnCandle(store)).toBe(true);
    expect(store.state.inventory[CANDLE_ITEM]).toBeUndefined();
    expect(burnCandle(store)).toBe(false);
  });

  it("shows the candle count on the button", () => {
    const store = storeWithCandles(3);
    expect(showTextLabel("candle", store.state)).toContain("3");
  });

  it("is sold by the kupiec and never offered in battle", () => {
    const store = storeWithCandles(0);
    ensureStarterKit(store);
    store.update((state) => void (state.player.gold = 50));
    expect(buy(store, "kupiec", CANDLE_ITEM).ok).toBe(true);
    expect(candleCount(store.state)).toBe(1);
    expect(buildBattleSetup("wilk", store.state).player.items.map((item) => item.def.id)).not.toContain(CANDLE_ITEM);
    expect(battleContent.player.starterItems[CANDLE_ITEM]).toBeUndefined();
  });
});
