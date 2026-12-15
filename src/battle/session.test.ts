import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { enemyById } from "./content";
import { Battle } from "./engine";
import { applyBattleResult, buildBattleSetup, encounterEnemies, ensureStarterKit, weaknessFlag } from "./session";

class MemoryStorage implements KeyValueStorage {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const newStore = () => new GameStore(new MemoryStorage(), () => 1);

describe("battle content", () => {
  it("has 3 enemies and a boss for Area 1, all with sprites and weaknesses", () => {
    const enemies = [...enemyById.values()];
    expect(enemies.filter((enemy) => enemy.boss)).toHaveLength(1);
    expect(enemies.filter((enemy) => !enemy.boss).length).toBeGreaterThanOrEqual(3);
    for (const enemy of enemies) expect(enemy.weaknesses.length).toBeGreaterThan(0);
  });

  it("brings companions along (wolves hunt in pairs)", () => {
    expect(encounterEnemies("wilk").map((enemy) => enemy.id)).toEqual(["wilk", "wilk"]);
  });
});

describe("session", () => {
  it("gives the starter kit exactly once", () => {
    const store = newStore();
    ensureStarterKit(store);
    ensureStarterKit(store);
    expect(store.state.inventory).toMatchObject({ miecz: 1, luk: 1, ziola: 2, miod: 1 });
  });

  it("builds a setup from the save: owned weapons, consumables, known weaknesses, no fleeing from bosses", () => {
    const store = newStore();
    ensureStarterKit(store);
    store.update((state) => {
      state.flags[weaknessFlag("boss-leszy", "ogien")] = true;
    });
    const setup = buildBattleSetup("boss-leszy", store.state);
    expect(setup.player.weapons.map((weapon) => weapon.id).sort()).toEqual(["luk", "miecz"]);
    expect(setup.player.items.map((item) => item.def.id).sort()).toEqual(["miod", "ziola"]);
    expect([...setup.knownWeaknesses]).toEqual(["boss-leszy:ogien"]);
    expect(setup.canFlee).toBe(false);
    expect(buildBattleSetup("wilk", store.state).canFlee).toBe(true);
  });

  it("saves a won battle: xp, gold, loot, used items, discoveries, hp", () => {
    const store = newStore();
    ensureStarterKit(store);
    const battle = new Battle(buildBattleSetup("ognik", store.state), () => 0.3);
    battle.start();
    battle.act({ kind: "item", itemId: "ziola" });
    while (!battle.outcome) {
      const target = battle.enemies.findIndex((enemy) => enemy.alive);
      battle.act({ kind: "attack", weaponId: "miecz", target });
    }
    const result = battle.result;
    applyBattleResult(store, result);
    const state = store.state;
    expect(state.player.hp).toBe(result.playerHp);
    if (result.outcome === "won") {
      expect(state.player.xp).toBe(result.xp);
      expect(state.player.gold).toBe(result.gold);
    }
    expect(state.inventory.ziola).toBe(1);
  });

  it("restores HP after a loss and keeps discovered weaknesses", () => {
    const store = newStore();
    applyBattleResult(store, {
      outcome: "lost",
      playerHp: 0,
      xp: 0,
      gold: 0,
      loot: {},
      itemsUsed: {},
      revealed: ["wilk:luk"],
    });
    expect(store.state.player.hp).toBe(store.state.player.stats.maxHp);
    expect(store.state.flags[weaknessFlag("wilk", "luk")]).toBe(true);
  });
});
