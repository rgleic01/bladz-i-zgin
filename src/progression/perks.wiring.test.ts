import { describe, expect, it } from "vitest";
import { battleContent } from "../battle/content";
import { buildBattleSetup, ensureStarterKit } from "../battle/session";
import { finishStep, startQuest } from "../quests/engine";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { newSave } from "../state/save";
import { useItem } from "./inventory";
import { effectiveStats } from "./stats";

/*
 * Chosen perks reach the game: stats, battle setup, healing outside battle, quest pay.
 * Effects apply even while perks.json is a draft (nothing can be chosen then, so none are).
 */

class MemoryStorage implements KeyValueStorage {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

describe("perk effects in the game", () => {
  it("adds stat bonuses to effective stats", () => {
    const save = newSave(0);
    const before = effectiveStats(save);
    save.perks["thick-blood"] = 1;
    save.perks["strong-arm"] = 2;
    const after = effectiveStats(save);
    expect(after.maxHp - before.maxHp).toBe(8);
    expect(after.attack - before.attack).toBe(1);
  });

  it("gives battles start energy and damage/healing modifiers", () => {
    const store = new GameStore(new MemoryStorage(), () => 0);
    ensureStarterKit(store);
    store.update((draft) => {
      draft.perks["deep-breath"] = 1;
      draft.perks["weak-spot"] = 2;
      draft.perks["finishing-blow"] = 3;
      draft.perks["herb-lore"] = 4;
    });
    const setup = buildBattleSetup("wilk", store.state);
    expect(setup.player.energy).toBe(battleContent.player.startEnergy + 1);
    expect(setup.player.modifiers).toEqual({ weaknessDamage: 0.15, brokenDamage: 0.25, healing: 0.3 });
  });

  it("makes herbs heal more outside battle", () => {
    const store = new GameStore(new MemoryStorage(), () => 0);
    store.update((draft) => {
      draft.inventory.ziola = 1;
      draft.player.hp = 1;
      draft.perks["herb-lore"] = 1;
    });
    useItem(store, "ziola");
    expect(store.state.player.hp).toBe(1 + Math.round(15 * 1.3));
  });

  it("makes quests pay more grosze", () => {
    const plain = newSave(0);
    startQuest(plain, "a1-q1");
    const perk = newSave(0);
    perk.perks["fair-pay"] = 1;
    startQuest(perk, "a1-q1");
    const base = finishStep(plain, "a1-q1")!.money;
    expect(finishStep(perk, "a1-q1")!.money).toBe(Math.round(base * 1.15));
  });
});
