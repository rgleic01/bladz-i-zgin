import { describe, expect, it } from "vitest";
import { applyBattleResult, buildBattleSetup, ensureStarterKit } from "../battle/session";
import type { BattleResult } from "../battle/engine";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { BASE_STATS, SAVE_KEY } from "../state/save";
import { level, xpIntoLevel, xpLevelSpan } from "../state/selectors";
import { LEVELS, MAX_LEVEL, shopById } from "./content";
import { buy, buyPrice, equip, sell, sellable, sellPrice, unequip, useItem } from "./inventory";
import { baseStats, battleWeapons, effectiveStats, equipped, levelForXp, xpProgress } from "./stats";

class MemoryStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const SHOP = "kupiec";

function newStore(gold = 0): GameStore {
  const store = new GameStore(new MemoryStorage(), () => 1);
  ensureStarterKit(store);
  store.update((state) => {
    state.player.gold = gold;
  });
  return store;
}

const win = (xp: number, playerHp: number): BattleResult => ({
  outcome: "won",
  playerHp,
  xp,
  gold: 0,
  loot: {},
  itemsUsed: {},
  revealed: [],
});

describe("levels", () => {
  it("level 1 matches a fresh character", () => {
    expect(baseStats(1)).toEqual(BASE_STATS);
  });

  it("follows the xp curve, capped at the top level", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(LEVELS[2].xp)).toBe(3);
    expect(levelForXp(10_000_000)).toBe(MAX_LEVEL);
    expect(xpProgress(130)).toEqual({ level: 2, into: 30, span: LEVELS[2].xp - LEVELS[1].xp });
    expect(xpProgress(10_000_000).span).toBeUndefined();
  });

  it("every level is at least as strong as the one before", () => {
    for (let lvl = 2; lvl <= MAX_LEVEL; lvl += 1) {
      const [before, after] = [baseStats(lvl - 1), baseStats(lvl)];
      for (const key of ["maxHp", "attack", "defence", "speed"] as const) expect(after[key]).toBeGreaterThanOrEqual(before[key]);
      expect(after.maxHp).toBeGreaterThan(before.maxHp);
    }
  });

  it("the selectors used by the HUD follow the curve", () => {
    const store = newStore();
    store.update((state) => {
      state.player.xp = 130;
    });
    expect(level(store.state)).toBe(2);
    expect(xpIntoLevel(store.state)).toBe(30);
    expect(xpLevelSpan(store.state)).toBe(LEVELS[2].xp - LEVELS[1].xp);
  });

  it("a won battle that levels up raises HP by the max HP gained and reports it", () => {
    const store = newStore();
    store.update((state) => {
      state.player.xp = 95;
    });
    const summary = applyBattleResult(store, win(10, 20));
    expect(summary.levelUp).toMatchObject({ from: 1, to: 2 });
    const gained = baseStats(2).maxHp - baseStats(1).maxHp;
    expect(store.state.player.hp).toBe(20 + gained);
    expect(store.state.player.stats).toEqual(baseStats(2));
    expect(effectiveStats(store.state).maxHp).toBe(baseStats(2).maxHp);
    expect(applyBattleResult(store, win(1, 20)).levelUp).toBeUndefined();
  });

  it("can jump more than one level at once", () => {
    const store = newStore();
    expect(applyBattleResult(store, win(LEVELS[2].xp, 10)).levelUp).toMatchObject({ from: 1, to: 3 });
  });

  it("a lost battle restores HP to the effective maximum, armour included", () => {
    const store = newStore(100);
    buy(store, SHOP, "przeszywanica");
    applyBattleResult(store, { ...win(0, 0), outcome: "lost" });
    expect(store.state.player.hp).toBe(effectiveStats(store.state).maxHp);
    expect(store.state.player.hp).toBeGreaterThan(BASE_STATS.maxHp);
  });
});

describe("equipment", () => {
  it("a fresh character has the sword equipped and the bow as a sidearm", () => {
    const store = newStore();
    expect(store.state.equipment.weapon).toBe("miecz");
    expect(battleWeapons(store.state).map((weapon) => weapon.id)).toEqual(["miecz", "luk"]);
    expect(effectiveStats(store.state)).toEqual(BASE_STATS);
  });

  it("adds bonuses of equipped items to the level stats", () => {
    const store = newStore(1000);
    expect(buy(store, SHOP, "topor")).toEqual({ ok: true });
    expect(equip(store, "topor")).toEqual({ ok: true });
    buy(store, SHOP, "przeszywanica");
    buy(store, SHOP, "wilczy-kiel");
    const stats = effectiveStats(store.state);
    expect(stats).toEqual({
      maxHp: BASE_STATS.maxHp + 6,
      attack: BASE_STATS.attack + 1,
      defence: BASE_STATS.defence + 2,
      speed: BASE_STATS.speed - 1 + 1,
    });
  });

  it("only the equipped weapon (plus the bow) goes into battle", () => {
    const store = newStore(1000);
    buy(store, SHOP, "topor");
    expect(buildBattleSetup("wilk", store.state).player.weapons.map((weapon) => weapon.id)).toEqual(["miecz", "luk"]);
    equip(store, "topor");
    expect(buildBattleSetup("wilk", store.state).player.weapons.map((weapon) => weapon.id)).toEqual(["topor", "luk"]);
  });

  it("refuses to equip the bow, loot or unowned items", () => {
    const store = newStore();
    expect(equip(store, "luk")).toEqual({ ok: false, reason: "notEquippable" });
    expect(equip(store, "ziola")).toEqual({ ok: false, reason: "notEquippable" });
    expect(equip(store, "topor")).toEqual({ ok: false, reason: "notOwned" });
    expect(equip(store, "nope")).toEqual({ ok: false, reason: "unknownItem" });
  });

  it("unequipping armour lowers max HP and clamps current HP", () => {
    const store = newStore(100);
    buy(store, SHOP, "przeszywanica");
    store.update((state) => {
      state.player.hp = effectiveStats(state).maxHp;
    });
    unequip(store, "armour");
    expect(store.state.equipment.armour).toBeUndefined();
    expect(store.state.player.hp).toBe(BASE_STATS.maxHp);
  });

  it("an old save with weapons but nothing equipped still fights with a main weapon", () => {
    const store = new GameStore(new MemoryStorage(), () => 1);
    store.update((state) => {
      state.inventory = { luk: 1, topor: 1 };
      state.flags["starter-kit"] = true;
    });
    expect(equipped(store.state).weapon?.id).toBe("topor");
    expect(battleWeapons(store.state).map((weapon) => weapon.id)).toEqual(["topor", "luk"]);
    ensureStarterKit(store);
    expect(store.state.inventory).toEqual({ luk: 1, topor: 1 });
  });

  it("ignores an equipped id that is not owned any more", () => {
    const store = newStore();
    store.update((state) => {
      state.equipment.charm = "wilczy-kiel";
    });
    expect(effectiveStats(store.state)).toEqual(BASE_STATS);
  });
});

describe("shop", () => {
  it("buys with grosze and refuses when the purse is too light", () => {
    const store = newStore(50);
    expect(buy(store, SHOP, "topor")).toEqual({ ok: true });
    expect(store.state.player.gold).toBe(5);
    expect(store.state.inventory.topor).toBe(1);
    expect(buy(store, SHOP, "topor")).toEqual({ ok: false, reason: "notEnoughGold" });
    expect(store.state.player.gold).toBe(5);
    expect(buy(store, SHOP, "serce-debu")).toEqual({ ok: false, reason: "notForSale" });
    expect(buy(store, "nope", "topor")).toEqual({ ok: false, reason: "unknownShop" });
  });

  it("puts bought armour or a charm on when the slot is empty, but not over existing gear", () => {
    const store = newStore(1000);
    buy(store, SHOP, "kozuch");
    expect(store.state.equipment.armour).toBe("kozuch");
    buy(store, SHOP, "przeszywanica");
    expect(store.state.equipment.armour).toBe("kozuch");
    buy(store, SHOP, "topor");
    expect(store.state.equipment.weapon).toBe("miecz");
  });

  it("buys loot at its listed price and stock at the sell rate", () => {
    expect(sellPrice(SHOP, "wilcza-skora")).toBe(6);
    expect(sellPrice(SHOP, "topor")).toBe(22);
    const store = newStore();
    store.update((state) => {
      state.inventory["wilcza-skora"] = 2;
    });
    expect(sell(store, SHOP, "wilcza-skora")).toEqual({ ok: true });
    expect(store.state.player.gold).toBe(6);
    expect(store.state.inventory["wilcza-skora"]).toBe(1);
    sell(store, SHOP, "wilcza-skora");
    expect(store.state.inventory["wilcza-skora"]).toBeUndefined();
    expect(sell(store, SHOP, "wilcza-skora")).toEqual({ ok: false, reason: "notOwned" });
  });

  it("won't sell equipped gear, but will sell a spare copy", () => {
    const store = newStore(1000);
    expect(sell(store, SHOP, "miecz")).toEqual({ ok: false, reason: "equipped" });
    buy(store, SHOP, "topor");
    equip(store, "topor");
    expect(sell(store, SHOP, "miecz")).toEqual({ ok: true });
    buy(store, SHOP, "topor");
    expect(sell(store, SHOP, "topor")).toEqual({ ok: true });
    expect(store.state.inventory.topor).toBe(1);
    expect(sellable(store.state, SHOP).find((entry) => entry.itemId === "topor")?.equipped).toBe(true);
  });

  it("a hostile shop (its flag set, the Area 3 riot) charges more, rounded up", () => {
    const shop = shopById.get(SHOP)!;
    shop.hostile = { flag: "test-riot", factor: 1.5 };
    try {
      expect(buyPrice(SHOP, "topor", {})).toBe(45);
      expect(buyPrice(SHOP, "topor", { "test-riot": true })).toBe(68);
      const store = newStore(60);
      store.update((state) => {
        state.flags["test-riot"] = true;
      });
      expect(buy(store, SHOP, "topor")).toEqual({ ok: false, reason: "notEnoughGold" });
      store.update((state) => {
        state.player.gold = 68;
      });
      expect(buy(store, SHOP, "topor")).toEqual({ ok: true });
      expect(store.state.player.gold).toBe(0);
    } finally {
      delete shop.hostile;
    }
  });

  it("a refused action doesn't write the save", () => {
    const storage = new MemoryStorage();
    const store = new GameStore(storage, () => 1);
    ensureStarterKit(store);
    const before = storage.getItem(SAVE_KEY);
    buy(store, SHOP, "przeszywanica");
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });
});

describe("using items outside battle", () => {
  it("herbs heal up to max HP; mead is for battle only", () => {
    const store = newStore();
    store.update((state) => {
      state.player.hp = 20;
    });
    expect(useItem(store, "ziola")).toEqual({ ok: true });
    expect(store.state.player.hp).toBe(BASE_STATS.maxHp);
    expect(store.state.inventory.ziola).toBe(1);
    expect(useItem(store, "ziola")).toEqual({ ok: false, reason: "fullHp" });
    expect(useItem(store, "miod")).toEqual({ ok: false, reason: "battleOnly" });
    expect(useItem(store, "topor")).toEqual({ ok: false, reason: "notOwned" });
  });
});
