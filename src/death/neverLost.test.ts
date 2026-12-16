import { describe, expect, it } from "vitest";
import { applyBattleResult, ensureStarterKit, weaknessFlag } from "../battle/session";
import { LEVELS } from "../progression/content";
import { effectiveStats } from "../progression/stats";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import type { SaveData } from "../state/save";
import { CORPSE_FLAG, readCorpse, settleDeath, type TrialOutcome } from "./corpse";

/*
 * Roadmap rule: "XP, items and quest progress are never lost." A death costs at most
 * the carried grosze (failed Nawia trial). This walks the same steps as WorldScene:
 * the lost battle is saved, then the trial outcome is settled, then the game reloads.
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

/** A mid-game character: level 3, shop gear, quest items, the relic, quests, flags, words, banked grosze. */
function midGame(storage: KeyValueStorage): GameStore {
  const store = new GameStore(storage, () => 1);
  ensureStarterKit(store);
  store.update((state) => {
    state.player.xp = LEVELS[2].xp + 40;
    state.player.gold = 57;
    state.player.banked = 120;
    state.player.hp = 3;
    Object.assign(state.inventory, { topor: 1, przeszywanica: 1, "wilczy-kiel": 1, "kwiat-paproci": 1, "list-jana": 1, "wilcza-skora": 2, nalewka: 1 });
    state.equipment = { weapon: "topor", armour: "przeszywanica", charm: "wilczy-kiel" };
    state.quests = { "a1-q1": { status: "done", bestScore: 4 }, "a1-q2": { status: "done", bestScore: 3 }, "a1-q3": { status: "active", step: 2 } };
    Object.assign(state.flags, { "a1-gate-open": true, "a1-leszy-defeated": true, respawn: "forest:kamienna-baba", [weaknessFlag("wilk", "ogien")]: true });
    state.words = { las: { box: 3, due: 9, seen: 5, correct: 4, wrong: 1, lastSeen: 8 } };
    state.counters.battlesWon = 7;
  });
  return store;
}

/** Loses a battle (nothing used, nothing found) and settles the trial, as WorldScene does. */
function die(store: GameStore, outcome: TrialOutcome, at = { mapKey: "forest", x: 300, y: 140 }): void {
  applyBattleResult(store, { outcome: "lost", playerHp: 0, xp: 0, gold: 0, loot: {}, itemsUsed: {}, revealed: [] });
  store.update((state) => void settleDeath(state, outcome, at, FOREST));
}

/** The forest's creatures this run (what a death there resets and scatters grosze among). */
const FOREST = { creatureKeys: ["licho", "bies"] };

/** Everything that must survive any death. */
function kept(state: Readonly<SaveData>) {
  return {
    xp: state.player.xp,
    banked: state.player.banked,
    inventory: state.inventory,
    equipment: state.equipment,
    quests: state.quests,
    // The corpse, the scattered purses and the map's beaten creatures are what a death is allowed to change.
    flags: Object.fromEntries(
      Object.entries(state.flags).filter(([key]) => key !== CORPSE_FLAG && !key.startsWith("creature-purse:") && !key.startsWith("creature-beaten:")),
    ),
    words: state.words,
    counters: state.counters,
  };
}

describe("death never takes XP, items or quest progress", () => {
  for (const outcome of ["passed", "failed", "none"] as const) {
    it(`keeps everything but carried grosze (trial ${outcome}), across a reload`, () => {
      const storage = new MemoryStorage();
      const store = midGame(storage);
      const before = structuredClone(kept(store.state as SaveData));

      die(store, outcome);

      const reloaded = new GameStore(storage, () => 2);
      for (const state of [store.state, reloaded.state] as SaveData[]) {
        expect(kept(state)).toEqual(before);
        expect(state.player.hp).toBe(effectiveStats(state).maxHp);
        // Failed: all 57 stay with the corpse. Otherwise 20% (12) is scattered among the forest's creatures.
        expect(state.player.gold).toBe(outcome === "failed" ? 0 : 45);
        expect(readCorpse(state.flags)?.gold).toBe(outcome === "failed" ? 57 : undefined);
        const scattered = Number(state.flags["creature-purse:licho"] ?? 0) + Number(state.flags["creature-purse:bies"] ?? 0);
        expect(scattered).toBe(outcome === "failed" ? 0 : 12);
      }
    });
  }

  it("dying twice loses only the first corpse's grosze", () => {
    const store = midGame(new MemoryStorage());
    const before = structuredClone(kept(store.state as SaveData));
    die(store, "failed");
    store.update((state) => void (state.player.gold = 9));
    die(store, "failed", { mapKey: "village", x: 10, y: 10 });
    expect(kept(store.state as SaveData)).toEqual(before);
    expect(readCorpse(store.state.flags)).toEqual({ mapKey: "village", x: 10, y: 10, gold: 9 });
  });

  it("only takes consumables actually used in the lost fight", () => {
    const store = midGame(new MemoryStorage());
    applyBattleResult(store, { outcome: "lost", playerHp: 0, xp: 0, gold: 0, loot: {}, itemsUsed: { ziola: 1 }, revealed: ["utopiec:srebro"] });
    expect(store.state.inventory.ziola).toBe(1);
    expect(store.state.inventory.topor).toBe(1);
    expect(store.state.flags[weaknessFlag("utopiec", "srebro")]).toBe(true);
  });
});
