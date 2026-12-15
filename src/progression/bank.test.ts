import { describe, expect, it } from "vitest";
import { dropGold } from "../death/corpse";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { bankAmounts, deposit, withdraw } from "./bank";

class MemoryStorage implements KeyValueStorage {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

function storeWith(gold: number, banked: number, storage: KeyValueStorage = new MemoryStorage()): GameStore {
  const store = new GameStore(storage, () => 1);
  store.update((state) => {
    state.player.gold = gold;
    state.player.banked = banked;
  });
  return store;
}

const purse = (store: GameStore) => ({ gold: store.state.player.gold, banked: store.state.player.banked });

describe("skarbiec", () => {
  it("offers positive fixed amounts from content", () => {
    expect(bankAmounts.length).toBeGreaterThan(0);
  });

  it("deposits and withdraws, capped at what there is", () => {
    const store = storeWith(35, 0);
    expect(deposit(store, 10)).toEqual({ ok: true, moved: 10 });
    expect(purse(store)).toEqual({ gold: 25, banked: 10 });
    expect(deposit(store, 50)).toEqual({ ok: true, moved: 25 });
    expect(purse(store)).toEqual({ gold: 0, banked: 35 });
    expect(withdraw(store, 10)).toEqual({ ok: true, moved: 10 });
    expect(withdraw(store, "all")).toEqual({ ok: true, moved: 25 });
    expect(purse(store)).toEqual({ gold: 35, banked: 0 });
  });

  it("refuses with nothing to move, without touching the save", () => {
    const store = storeWith(0, 0);
    const before = store.state;
    expect(deposit(store, "all")).toEqual({ ok: false, reason: "nothingCarried" });
    expect(withdraw(store, 10)).toEqual({ ok: false, reason: "nothingBanked" });
    expect(deposit(storeWith(5, 0), -3)).toEqual({ ok: false, reason: "nothingCarried" });
    expect(store.state).toBe(before); // every update makes a new state object
  });

  it("keeps banked grosze through a failed death trial and a reload", () => {
    const storage = new MemoryStorage();
    const store = storeWith(80, 0, storage);
    deposit(store, 50);
    store.update((state) => void dropGold(state, { mapKey: "forest", x: 1, y: 1 }));
    expect(purse(new GameStore(storage, () => 2))).toEqual({ gold: 0, banked: 50 });
  });
});
