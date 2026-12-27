import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { enemyById } from "./content";
import { Battle } from "./engine";
import { equip } from "../progression/inventory";
import { LEVELS } from "../progression/content";
import { applyBattleResult, buildBattleSetup, encounterEnemies, ensureStarterKit, mirrorPlayer, weaknessFlag } from "./session";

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
  it("has enemies and a boss for each built area, all with sprites and weaknesses", () => {
    const enemies = [...enemyById.values()];
    expect(enemies.filter((enemy) => enemy.boss).map((enemy) => enemy.id)).toEqual(["boss-wodnik", "boss-wilkolak", "boss-leszy", "boss-smetek", "boss-zmij"]);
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

describe("mirrorPlayer (the upiór grows with you)", () => {
  const upior = enemyById.get("upior");
  if (!upior) throw new Error("content has no upior");

  it("leaves a fresh character's upiór at its content stats, and other enemies always", () => {
    const store = newStore();
    ensureStarterKit(store);
    expect(mirrorPlayer(upior, store.state)).toEqual(upior);
    expect(buildBattleSetup("upior", store.state).enemies[0]).toEqual(upior);
    const wilk = enemyById.get("wilk");
    store.update((state) => void (state.player.xp = LEVELS[5].xp));
    expect(wilk && mirrorPlayer(wilk, store.state)).toBe(wilk);
  });

  it("follows the player's gains over a fresh character, as content/enemies.json says", () => {
    const store = newStore();
    ensureStarterKit(store);
    store.update((state) => {
      state.player.xp = LEVELS[2].xp; // level 3: 38 HP, attack 6, defence 4, speed 6
      Object.assign(state.inventory, { topor: 1, przeszywanica: 1, "wilczy-kiel": 1 });
      state.equipment = { weapon: "topor", armour: "przeszywanica", charm: "wilczy-kiel" };
    });
    // vs fresh (30 HP, attack 5 + sword 5, defence 3, speed 5):
    // HP +14 (44), attack +4 (7 + axe 7), defence +3 (6), speed +1 (6 - 1 + 1).
    const grown = mirrorPlayer(upior, store.state);
    expect(grown.hp).toBe(upior.hp + Math.round(3.5 * 4));
    expect(grown.attack).toBe(upior.attack + Math.round(1 * 3 + 0.15 * 14));
    expect(grown.defence).toBe(upior.defence);
    expect(grown.speed).toBe(upior.speed + 1);
    expect(buildBattleSetup("upior", store.state).enemies[0].hp).toBe(grown.hp);
  });

  it("never shrinks below its content stats", () => {
    const store = newStore();
    ensureStarterKit(store);
    store.update((state) => {
      state.inventory.topor = 1; // speed -1
    });
    equip(store, "topor");
    expect(mirrorPlayer(upior, store.state).speed).toBe(upior.speed);
  });
});

describe("weakenedBy (Smętek and the coast's charms)", () => {
  it("held items take from the listed stats, never below the floor", async () => {
    const { weakenedByItems } = await import("./session");
    const smetek = enemyById.get("boss-smetek")!;
    const store = newStore();
    expect(weakenedByItems(smetek, store.state)).toEqual(smetek);
    store.update((state) => {
      state.inventory["latarnia-sztormowa"] = 1;
      state.inventory["bursztynowy-amulet"] = 1;
    });
    const weak = weakenedByItems(smetek, store.state);
    expect(weak.defence).toBe(smetek.defence - 2);
    expect(weak.attack).toBe(smetek.attack - 2);
    expect(weak.shield).toBe(smetek.shield);
  });
});
