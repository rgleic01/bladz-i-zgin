import { describe, expect, it } from "vitest";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { Battle, type PlayerAction, type Rng } from "./engine";
import { buildBattleSetup, ensureStarterKit } from "./session";

/*
 * Balance guard: simulates each Area 1 fight many times with a fresh level-1
 * character (starter kit, full HP) and checks win rates stay in the intended bands.
 * If you retune content/enemies.json and this fails, either the change is
 * intended (update the bands here) or it isn't.
 */

const RUNS = 400;

function mulberry32(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class MemoryStorage implements KeyValueStorage {
  private readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

type Strategy = (battle: Battle, tried: Map<string, Set<string>>) => PlayerAction;

/** Always the sword at the first living enemy; herbs below 30% HP. */
const naive: Strategy = (battle) => {
  const p = battle.player;
  if (p.hp < p.maxHp * 0.3 && battle.itemCount("ziola") > 0) return { kind: "item", itemId: "ziola" };
  return { kind: "attack", weaponId: "miecz", target: battle.enemies.findIndex((enemy) => enemy.alive) };
};

/** Probes untried damage types, then exploits revealed weaknesses. */
const smart: Strategy = (battle, tried) => {
  const p = battle.player;
  if (p.hp < p.maxHp * 0.35 && battle.itemCount("ziola") > 0) return { kind: "item", itemId: "ziola" };
  const target = battle.enemies.findIndex((enemy) => enemy.alive);
  const enemy = battle.enemies[target];
  const triedTypes = tried.get(enemy.def.id) ?? new Set<string>();
  tried.set(enemy.def.id, triedTypes);
  const known = enemy.weaknesses.filter((type): type is string => type !== undefined);

  const weaponFor = (type: string) => ({ miecz: "miecz", luk: "luk" })[type as "miecz" | "luk"];
  const skillFor = (type: string) =>
    ({ ogien: "pochodnia", zelazo: "podkowa", srebro: "srebrny-noz", swiatlo: "gromnica" })[
      type as "ogien" | "zelazo" | "srebro" | "swiatlo"
    ];
  const cost = (skill: string) => (skill === "gromnica" ? 3 : 2);
  const use = (type: string): PlayerAction | undefined => {
    const weapon = weaponFor(type);
    if (weapon) return { kind: "attack", weaponId: weapon, target };
    const skill = skillFor(type);
    if (skill && cost(skill) <= p.energy) return { kind: "skill", skillId: skill, target };
    return undefined;
  };

  // Exploit: prefer a known weak weapon (free), else a known weak skill.
  for (const type of known.filter((t) => weaponFor(t))) return use(type) as PlayerAction;
  for (const type of known) {
    const action = use(type);
    if (action) return action;
  }
  if (known.length === 0) {
    // Probe one untried type per turn: bow first (free), then skills.
    for (const type of ["luk", "ogien", "zelazo", "srebro", "swiatlo"]) {
      if (triedTypes.has(type)) continue;
      const action = use(type);
      if (action) {
        triedTypes.add(type);
        return action;
      }
    }
  }
  if (known.length > 0 && p.energy < 2) return { kind: "defend" };
  return { kind: "attack", weaponId: "miecz", target };
};

function winRate(enemyId: string, strategy: Strategy): number {
  let wins = 0;
  for (let seed = 1; seed <= RUNS; seed += 1) {
    const store = new GameStore(new MemoryStorage(), () => 1);
    ensureStarterKit(store);
    const battle = new Battle(buildBattleSetup(enemyId, store.state), mulberry32(seed));
    battle.start();
    const tried = new Map<string, Set<string>>();
    for (let turn = 0; turn < 200 && !battle.outcome; turn += 1) battle.act(strategy(battle, tried));
    if (battle.outcome === "won") wins += 1;
  }
  return wins / RUNS;
}

describe("Area 1 balance (fresh level-1 character)", () => {
  const rates = Object.fromEntries(
    ["wilk", "ognik", "utopiec", "boss-leszy"].map((id) => [id, { naive: winRate(id, naive), smart: winRate(id, smart) }]),
  );

  it("prints the current win rates", () => {
    console.table(rates);
  });

  it("rewards using weaknesses in ordinary fights", () => {
    for (const id of ["wilk", "ognik", "utopiec"]) {
      expect(rates[id].smart, `${id} smart`).toBeGreaterThanOrEqual(0.85);
      expect(rates[id].naive, `${id} naive`).toBeLessThan(rates[id].smart);
    }
  });

  it("keeps the leszy a real boss: hard at level 1, but not hopeless with weaknesses", () => {
    expect(rates["boss-leszy"].smart).toBeGreaterThanOrEqual(0.2);
    expect(rates["boss-leszy"].smart).toBeLessThanOrEqual(0.75);
    expect(rates["boss-leszy"].naive).toBeLessThan(0.1);
  });
});
