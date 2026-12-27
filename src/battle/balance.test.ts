import { describe, expect, it } from "vitest";
import { buy, equip } from "../progression/inventory";
import { LEVELS } from "../progression/content";
import { GameStore, type KeyValueStorage } from "../state/GameStore";
import { Battle, type AttackDef, type BattleSetup, type PlayerAction, type Rng } from "./engine";
import { buildBattleSetup, ensureStarterKit } from "./session";
import { bookSets, spellBonus, unlockedSkills } from "../codex/book";
import { newSave } from "../state/save";
import { confiscate } from "../progression/confiscation";

/*
 * Balance guard: simulates each Area 1 fight many times with a fresh level-1
 * character (starter kit, full HP) and checks win rates stay in the intended bands.
 * Also checks that a level-3 character in shop gear (axe, gambeson, wolf fang)
 * handles the leszy, so levelling and shopping visibly pay off.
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

/** weapons: the player's battle weapons, equipped main weapon first. */
type Strategy = (battle: Battle, tried: Map<string, Set<string>>, weapons: AttackDef[]) => PlayerAction;

/** Always the main weapon at the first living enemy; herbs below 30% HP. */
const naive: Strategy = (battle, _tried, weapons) => {
  const p = battle.player;
  if (p.hp < p.maxHp * 0.3 && battle.itemCount("ziola") > 0) return { kind: "item", itemId: "ziola" };
  return { kind: "attack", weaponId: weapons[0].id, target: battle.enemies.findIndex((enemy) => enemy.alive) };
};

/** Probes untried damage types, then exploits revealed weaknesses. */
const smart: Strategy = (battle, tried, weapons) => {
  const p = battle.player;
  if (p.hp < p.maxHp * 0.35 && battle.itemCount("ziola") > 0) return { kind: "item", itemId: "ziola" };
  const target = battle.enemies.findIndex((enemy) => enemy.alive);
  const enemy = battle.enemies[target];
  const triedTypes = tried.get(enemy.def.id) ?? new Set<string>();
  tried.set(enemy.def.id, triedTypes);
  const known = enemy.weaknesses.filter((type): type is string => type !== undefined);

  const weaponFor = (type: string) => weapons.find((weapon) => weapon.type === type)?.id;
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
  return { kind: "attack", weaponId: weapons[0].id, target };
};

type Character = (store: GameStore) => void;

const freshLevel1: Character = () => {};

/** Level 3 at full HP, wearing gear bought from the village kupiec. */
const level3ShopGear: Character = (store) => {
  store.update((state) => {
    state.player.xp = LEVELS[2].xp;
    state.player.gold = 1000;
  });
  for (const id of ["topor", "przeszywanica", "wilczy-kiel"]) expect(buy(store, "kupiec", id).ok).toBe(true);
  equip(store, "topor");
  store.update((state) => {
    state.player.hp = 1000; // clamped to max HP by the battle setup
  });
};

function winRate(
  enemyId: string,
  strategy: Strategy,
  character: Character = freshLevel1,
  adjust: (setup: BattleSetup) => void = () => {},
  party: string[] = [],
): number {
  let wins = 0;
  for (let seed = 1; seed <= RUNS; seed += 1) {
    const store = new GameStore(new MemoryStorage(), () => 1);
    ensureStarterKit(store);
    character(store);
    const setup = buildBattleSetup(enemyId, store.state, party);
    adjust(setup);
    const battle = new Battle(setup, mulberry32(seed));
    battle.start();
    const tried = new Map<string, Set<string>>();
    for (let turn = 0; turn < 200 && !battle.outcome; turn += 1) battle.act(strategy(battle, tried, setup.player.weapons));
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

  it("makes the leszy a wall at level 1 (it is tuned for level 3, reached through language quests)", () => {
    expect(rates["boss-leszy"].smart).toBeLessThanOrEqual(0.1);
    expect(rates["boss-leszy"].naive).toBeLessThan(0.02);
  });
});

/** Level 3 at full HP with only the starting gear, for comparison. */
const level3StarterGear: Character = (store) => {
  store.update((state) => {
    state.player.xp = LEVELS[2].xp;
    state.player.hp = 1000;
  });
};

/** Level 3 with the axe from quest a1-q5 (content/area1), nothing else bought. */
const level3Axe: Character = (store) => {
  store.update((state) => {
    state.player.xp = LEVELS[2].xp;
    state.inventory.topor = 1;
    state.player.hp = 1000;
  });
  equip(store, "topor");
};

describe("Area 1 balance (leszy at level 3)", () => {
  const starter = { naive: winRate("boss-leszy", naive, level3StarterGear), smart: winRate("boss-leszy", smart, level3StarterGear) };
  const axe = { naive: winRate("boss-leszy", naive, level3Axe), smart: winRate("boss-leszy", smart, level3Axe) };
  const shop = { naive: winRate("boss-leszy", naive, level3ShopGear), smart: winRate("boss-leszy", smart, level3ShopGear) };

  it("prints the current win rates", () => {
    console.table({ "leszy L3 starter gear": starter, "leszy L3 axe (quest)": axe, "leszy L3 shop gear": shop });
  });

  it("is out of reach with only the starting gear", () => {
    expect(Math.max(starter.naive, starter.smart)).toBeLessThanOrEqual(0.4);
  });

  it("is a real fight with the quest axe", () => {
    const best = Math.max(axe.naive, axe.smart);
    expect(best).toBeGreaterThanOrEqual(0.4);
    expect(best).toBeLessThanOrEqual(0.8);
  });

  it("is usually won with full shop gear", () => {
    // With the axe equipped, "main weapon only" already hits a weakness, so take the better strategy.
    // No upper bound: buying everything at level 3 is earned (subtractive damage makes armour strong).
    expect(Math.max(shop.naive, shop.smart)).toBeGreaterThanOrEqual(0.75);
  });
});

/** Level 6, every piece of village shop gear: well past Area 1. */
const level6ShopGear: Character = (store) => {
  level3ShopGear(store);
  store.update((state) => {
    state.player.xp = LEVELS[5].xp;
    state.player.hp = 1000;
  });
};

describe("upiór (your corpse) grows with you", () => {
  const characters = { "L1 fresh": freshLevel1, "L3 starter": level3StarterGear, "L3 axe": level3Axe, "L3 shop": level3ShopGear, "L6 shop": level6ShopGear };
  const rates = Object.fromEntries(
    Object.entries(characters).map(([name, character]) => [name, { naive: winRate("upior", naive, character), smart: winRate("upior", smart, character) }]),
  );

  it("prints the current win rates", () => {
    console.table(rates);
  });

  it("stays a real threat at every level if you only attack, and is won by using its weaknesses", () => {
    for (const [name, rate] of Object.entries(rates)) {
      expect(rate.naive, `${name} naive`).toBeGreaterThanOrEqual(0.25);
      expect(rate.naive, `${name} naive`).toBeLessThanOrEqual(0.7);
      expect(rate.smart, `${name} smart`).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("feels about the same at every level (gear doesn't trivialise it)", () => {
    const naive = Object.values(rates).map((rate) => rate.naive);
    expect(Math.max(...naive) - Math.min(...naive)).toBeLessThanOrEqual(0.3);
  });
});

/*
 * Księga Słów spells (src/codex/book.ts): every Area 1 set in content/book.json complete, so
 * changing a spell there reruns this check. They should help, not trivialise the leszy.
 * Measured 2026-12-16 (level 3, quest axe; best strategy): no spells 0.47; with the six reviewed Area 1 spells 0.72.
 * Defence is subtracted from every hit, so it is very strong: a +1 defence passive alone took the
 * same fight to 0.92. Keep Area 1 passives off defence (or retune) unless this test says otherwise.
 */
const AREA1_SETS = bookSets.filter((set) => set.area === 1);
const allArea1Inscribed = (() => {
  const save = newSave(0);
  for (const set of AREA1_SETS) for (const lemma of set.words) save.codex.inscribed[lemma] = 1;
  return save;
})();
const AREA1_SPELLS: AttackDef[] = unlockedSkills(allArea1Inscribed, AREA1_SETS);
const AREA1_BONUS = spellBonus(allArea1Inscribed, AREA1_SETS);

const withArea1Spells = (setup: BattleSetup): void => {
  setup.player.skills.push(...AREA1_SPELLS);
  setup.player.maxHp += AREA1_BONUS.maxHp;
  setup.player.hp += AREA1_BONUS.maxHp;
  setup.player.attack += AREA1_BONUS.attack;
  setup.player.defence += AREA1_BONUS.defence;
  setup.player.speed += AREA1_BONUS.speed;
};

/** smart, but casts a spell on a known weakness whenever there is energy for it. */
const smartWithSpells: Strategy = (battle, tried, weapons) => {
  const target = battle.enemies.findIndex((enemy) => enemy.alive);
  const enemy = battle.enemies[target];
  const p = battle.player;
  if (!(p.hp < p.maxHp * 0.35 && battle.itemCount("ziola") > 0) && enemy && !enemy.broken) {
    for (const spell of AREA1_SPELLS) {
      if (enemy.weaknesses.includes(spell.type) && (spell.cost ?? 0) <= p.energy) return { kind: "skill", skillId: spell.id, target };
    }
  }
  return smart(battle, tried, weapons);
};

describe("Area 1 balance (leszy at level 3 with every Area 1 spell)", () => {
  const axe = { naive: winRate("boss-leszy", naive, level3Axe), smart: winRate("boss-leszy", smart, level3Axe) };
  const spells = {
    naive: winRate("boss-leszy", naive, level3Axe, withArea1Spells),
    smart: winRate("boss-leszy", smart, level3Axe, withArea1Spells),
    smartWithSpells: winRate("boss-leszy", smartWithSpells, level3Axe, withArea1Spells),
  };

  it("prints the current win rates", () => {
    console.table({ "leszy L3 axe": axe, "leszy L3 axe + spells": spells });
  });

  it("helps, but keeps the fight meaningful", () => {
    const before = Math.max(axe.naive, axe.smart);
    const after = Math.max(spells.naive, spells.smart, spells.smartWithSpells);
    expect(after).toBeGreaterThanOrEqual(before);
    expect(after).toBeLessThanOrEqual(0.8);
  });
});


/*
 * Level-up perks (src/progression/perks.ts, content/perks.json). A player meets the leszy at
 * about level 3, so only the level-2 offer can be chosen by then: its battle perk must keep the
 * fight meaningful. The later battle perks are printed for reference (they arrive at levels 4–10).
 */
describe("Area 1 balance (leszy at level 3 with a level-up perk)", () => {
  const withPerk =
    (perkId: string): Character =>
    (store) => {
      level3Axe(store);
      store.update((state) => {
        state.perks[perkId] = 1;
      });
    };
  const rates = (perkId: string) => ({
    naive: winRate("boss-leszy", naive, withPerk(perkId)),
    smart: winRate("boss-leszy", smart, withPerk(perkId)),
  });
  const level2 = { "weak-spot": rates("weak-spot") };
  const later = Object.fromEntries(["deep-breath", "finishing-blow", "thick-blood", "strong-arm"].map((id) => [id, rates(id)]));

  it("prints the current win rates", () => {
    console.table({ ...level2, ...later });
  });

  it("the level-2 battle perk helps but keeps the fight meaningful", () => {
    const best = Math.max(level2["weak-spot"].naive, level2["weak-spot"].smart);
    expect(best).toBeLessThanOrEqual(0.8);
  });
});

/*
 * Party battles (docs/plans/party-battles.md). Area 1 is tuned for the hero alone; Jan joins in
 * Area 2 (a steady tank, Rob 2026-12-17). This prints what he would do to Area 1 fights and checks
 * he helps; Area 2's bands are below.
 */

/** Any member's turn: herbs for whoever is low, then the active member's weak weapon or skill, probing first. */
/** Rings the bell (a Song power) on the hero's first turn, then plays smart. */
const partySmartSong: Strategy = (battle, tried, weapons) => {
  const song = battle.songs.find(({ usable }) => usable);
  if (song) return { kind: "song", songId: song.def.id };
  return partySmart(battle, tried, weapons);
};

/** Smart play: known weaknesses first, else try new types. `exploreWhenStuck`: also keep trying when no known weakness can be used. */
const smartWith = (exploreWhenStuck: boolean): Strategy => (battle, tried) => {
  const low = battle.party.find((member) => !member.out && member.hp < member.maxHp * 0.35);
  if (low && battle.itemCount("ziola") > 0) return { kind: "item", itemId: "ziola", target: low.id };
  const target = battle.enemies.findIndex((enemy) => enemy.alive);
  const enemy = battle.enemies[target];
  const me = battle.actor;
  const triedTypes = tried.get(enemy.def.id) ?? new Set<string>();
  tried.set(enemy.def.id, triedTypes);
  const known = enemy.weaknesses.filter((type): type is string => type !== undefined);
  const use = (type: string): PlayerAction | undefined => {
    const weapon = battle.weapons.find((candidate) => candidate.type === type);
    if (weapon) return { kind: "attack", weaponId: weapon.id, target };
    const skill = battle.skills.find((candidate) => candidate.type === type && (candidate.cost ?? 0) <= me.energy);
    return skill && { kind: "skill", skillId: skill.id, target };
  };
  for (const type of known) {
    const action = use(type);
    if (action) return action;
  }
  if (known.length === 0 || (exploreWhenStuck && !known.some((type) => use(type)))) {
    for (const type of ["luk", "topor", "ogien", "zelazo", "srebro", "swiatlo"]) {
      if (triedTypes.has(type)) continue;
      const action = use(type);
      if (action) {
        triedTypes.add(type);
        return action;
      }
    }
  }
  return { kind: "attack", weaponId: battle.weapons[0].id, target };
};
const partySmart = smartWith(false);
/** Area 4 on: a player who keeps looking after the amber heart's Light reveals a weakness he has no weapon for. */
const partyThorough = smartWith(true);
const partyThoroughSong: Strategy = (battle, tried, weapons) => {
  const song = battle.songs.find(({ usable }) => usable);
  if (song) return { kind: "song", songId: song.def.id };
  return partyThorough(battle, tried, weapons);
};

describe("party battles (Jan)", () => {
  const fights = { "wilk L1": ["wilk", freshLevel1], "utopiec L1": ["utopiec", freshLevel1], "leszy L1": ["boss-leszy", freshLevel1], "leszy L3 axe": ["boss-leszy", level3Axe] } as const;
  const rates = Object.fromEntries(
    Object.entries(fights).map(([name, [enemyId, character]]) => [
      name,
      { alone: winRate(enemyId, partySmart, character), withJan: winRate(enemyId, partySmart, character, undefined, ["jan"]) },
    ]),
  );

  it("prints the current win rates", () => {
    console.table(rates);
  });

  it("Jan helps", () => {
    for (const [name, rate] of Object.entries(rates)) expect(rate.withJan, name).toBeGreaterThanOrEqual(rate.alone);
  });
});

/*
 * Area 2 (Bagna): tuned for the hero AND Jan (docs/plans/party-battles.md). The player reaches the
 * swamp at about level 4 in village shop gear; the Wodnik is meant for about level 5.
 */
const partyNaive: Strategy = (battle) => {
  const low = battle.party.find((member) => !member.out && member.hp < member.maxHp * 0.3);
  if (low && battle.itemCount("ziola") > 0) return { kind: "item", itemId: "ziola", target: low.id };
  return { kind: "attack", weaponId: battle.weapons[0].id, target: battle.enemies.findIndex((enemy) => enemy.alive) };
};

/** The Area 3 shop's best pieces (a3-kupiec): battle axe, mail, the silver charm. */
const area3ShopGearAt =
  (levelIndex: number): Character =>
  (store) => {
    store.update((state) => {
      state.player.xp = LEVELS[levelIndex].xp;
      state.player.gold = 1000;
    });
    for (const id of ["topor-bojowy", "kolczuga", "srebrna-zawieszka"]) expect(buy(store, "a3-kupiec", id).ok).toBe(true);
    equip(store, "topor-bojowy");
    store.update((state) => {
      state.player.hp = 1000;
    });
  };

const shopGearAt =
  (levelIndex: number): Character =>
  (store) => {
    level3ShopGear(store);
    store.update((state) => {
      state.player.xp = LEVELS[levelIndex].xp;
      state.player.hp = 1000;
    });
  };

describe("Area 2 balance (hero + Jan)", () => {
  const level4 = shopGearAt(3);
  const level5 = shopGearAt(4);
  const rate = (enemyId: string, character: Character) => ({
    naive: winRate(enemyId, partyNaive, character, undefined, ["jan"]),
    smart: winRate(enemyId, partySmart, character, undefined, ["jan"]),
    smartAlone: winRate(enemyId, partySmart, character),
  });
  const ordinary = ["topielica", "zmija-bagienna", "blotnik", "stary-utopiec", "roj-ognikow"];
  const rates = Object.fromEntries(ordinary.map((id) => [id, rate(id, level4)]));
  const wodnik = { "L4 shop": rate("boss-wodnik", level4), "L5 shop": rate("boss-wodnik", level5) };

  it("prints the current win rates", () => {
    console.table({ ...rates, ...Object.fromEntries(Object.entries(wodnik).map(([k, v]) => [`wodnik ${k}`, v])) });
  });

  it("ordinary swamp fights are won by a party that uses weaknesses", () => {
    // Measured 2026-12-16 (L4 shop gear + Jan; naive / smart): topielica 0.61/1, żmije 0.84/0.94, błotnik 0.32/1,
    // stary utopiec 1/1 (the axe is his weakness, like the leszy's), ogniki 1/0.97.
    for (const [id, r] of Object.entries(rates)) expect(Math.max(r.naive, r.smart), id).toBeGreaterThanOrEqual(0.85);
  });

  it("just attacking loses some swamp fights (the topielica and the błotnik punish it)", () => {
    expect(rates.topielica.naive).toBeLessThanOrEqual(0.8);
    expect(rates.blotnik.naive).toBeLessThanOrEqual(0.6);
  });

  it("the Wodnik is a real fight for the party at level 5, and a wall alone", () => {
    const best = Math.max(wodnik["L5 shop"].naive, wodnik["L5 shop"].smart);
    expect(best).toBeGreaterThanOrEqual(0.4);
    expect(best).toBeLessThanOrEqual(0.8);
    expect(wodnik["L5 shop"].smartAlone).toBeLessThanOrEqual(0.1);
  });
});

/*
 * Area 3 (Gościniec i Miasteczko): the hero and Jan at about level 6 for ordinary fights, the Wilkołak at about level 7
 * (Sroka, the third companion, joins in the jail; retune the boss once she can fight). Gear is still the village shop's
 * (Area 3 shop items come with round 8).
 */
describe("Area 3 balance (hero + Jan; Sroka from the jail on)", () => {
  const level6 = shopGearAt(5);
  const level7 = shopGearAt(6);
  const trio = ["jan", "sroka"];
  const rate = (enemyId: string, character: Character) => ({
    naive: winRate(enemyId, partyNaive, character, undefined, ["jan"]),
    smart: winRate(enemyId, partySmart, character, undefined, ["jan"]),
    smartAlone: winRate(enemyId, partySmart, character),
  });
  const ordinary = ["zboj", "czarny-pies", "kruki", "wilk-wilkolaka"];
  /** In the jail after the arrest: level 6, everything taken (bare fists, nothing to heal with). */
  const jailed: Character = (store) => {
    store.update((state) => {
      state.player.xp = LEVELS[5].xp;
      confiscate(state, new Set());
      state.player.hp = 1000; // clamped to max HP by the battle setup
    });
  };
  /** The riot (Round 7): fists and Sroka; Jan waits at the inn (a3-q5 leaveParty). */
  const straz = {
    sroka: winRate("straz-miejska", partySmart, jailed, undefined, ["sroka"]),
    alone: winRate("straz-miejska", partySmart, jailed),
  };
  /** With the Sygnaturka (the relic before the boss, Rob 2026-12-22): its Song stuns everything once. */
  const withBell =
    (character: Character): Character =>
    (store) => {
      character(store);
      store.update((state) => {
        state.inventory.sygnaturka = 1;
      });
    };
  /** The gate needs the escape too, so the boss is meant for the party of three; Jan alone (before the arrest) is a wall. */
  const wilkolak = {
    "L6 shop": winRate("boss-wilkolak", partySmart, level6, undefined, trio),
    "L7 shop": winRate("boss-wilkolak", partySmart, level7, undefined, trio),
    "L7 shop + bell": winRate("boss-wilkolak", partySmartSong, withBell(level7), undefined, trio),
    "L7 A3 shop": winRate("boss-wilkolak", partySmart, area3ShopGearAt(6), undefined, trio),
    "L7 shop, Jan only": winRate("boss-wilkolak", partySmart, level7, undefined, ["jan"]),
    "L7 shop + bell, alone": winRate("boss-wilkolak", partySmartSong, withBell(level7)),
  };
  const rates = Object.fromEntries(ordinary.map((id) => [id, rate(id, level6)]));
  const a3rates = Object.fromEntries(ordinary.map((id) => [`${id} (A3 shop)`, rate(id, area3ShopGearAt(5))]));

  it("prints the current win rates", () => {
    console.table({ ...rates, ...a3rates });
    console.table({ ...Object.fromEntries(Object.entries(wilkolak).map(([k, v]) => [`wilkołak ${k}`, v])), "straż, fists + Sroka": straz.sroka, "straż alone": straz.alone });
  });

  it("ordinary road fights are won by a party that uses weaknesses, and punish just attacking", () => {
    // Measured 2026-12-22 (L6 shop gear + Jan; naive / smart): zbój 0.21/1, czarne psy 0.01/0.95, kruki 0.75/1,
    // wilki z rozstajów 0/0.87. The straż is fought in the jail, without gear (below).
    for (const [id, r] of Object.entries(rates)) expect(Math.max(r.naive, r.smart), id).toBeGreaterThanOrEqual(0.85);
    for (const id of ["zboj", "czarny-pies", "wilk-wilkolaka"]) expect(rates[id].naive, id).toBeLessThanOrEqual(0.5);
  });

  it("the town guard is beaten barehanded in the riot with Sroka, never alone", () => {
    // Measured 2026-12-23 (L6, everything confiscated, fists + Sroka; guard 100 HP, attack 9): 0.935; alone 0.
    // There are two guards, fought one after the other without healing, so each fight is kept well above even.
    expect(straz.sroka).toBeGreaterThanOrEqual(0.85);
    expect(straz.sroka).toBeLessThanOrEqual(0.98);
    expect(straz.alone).toBeLessThanOrEqual(0.1);
  });

  it("the Wilkołak is a real fight for the party of three at level 7, and a wall at level 6, with Jan only or alone", () => {
    // Measured 2026-12-23 (260 HP, attack 11, 3 actions): L6 0.25, L7 0.455, Jan only 0, alone 0.
    expect(wilkolak["L7 shop"]).toBeGreaterThanOrEqual(0.35);
    expect(wilkolak["L7 shop"]).toBeLessThanOrEqual(0.7);
    expect(wilkolak["L6 shop"]).toBeLessThanOrEqual(0.35);
    expect(wilkolak["L7 shop, Jan only"]).toBeLessThanOrEqual(0.1);
    expect(wilkolak["L7 shop + bell, alone"]).toBeLessThanOrEqual(0.1);
  });

  it("the Sygnaturka's bell and the Area 3 kit help against the Wilkołak but don't make him easy", () => {
    // Measured 2026-12-23: bell 0.69, A3 kit (topór bojowy + kolczuga + srebrny wisior) 0.63.
    expect(wilkolak["L7 shop + bell"]).toBeGreaterThan(wilkolak["L7 shop"]);
    expect(wilkolak["L7 shop + bell"]).toBeLessThanOrEqual(0.85);
    expect(wilkolak["L7 A3 shop"]).toBeGreaterThan(wilkolak["L7 shop"]);
    expect(wilkolak["L7 A3 shop"]).toBeLessThanOrEqual(0.85);
  });
});

describe("Area 4 balance (hero + Jan + Sroka)", () => {
  const trio = ["jan", "sroka"];
  /** Arriving from Area 3 with its kit; the port shop adds the kord and the brygantyna. */
  const a3kit = area3ShopGearAt;
  const a4kit =
    (levelIndex: number): Character =>
    (store) => {
      area3ShopGearAt(levelIndex)(store);
      store.update((state) => {
        state.player.gold = 1000;
      });
      for (const id of ["kord", "brygantyna"]) expect(buy(store, "a4-kupiec-portowy", id).ok).toBe(true);
      equip(store, "kord");
      equip(store, "brygantyna");
      store.update((state) => {
        state.player.hp = 1000;
      });
    };
  /** Extra things held: the storm lantern (a4-q6), the gaff and amulet (a4-q7, equipped), the amber heart (relic). */
  const holding =
    (character: Character, items: string[], wear: string[] = []): Character =>
    (store) => {
      character(store);
      store.update((state) => {
        for (const id of [...items, ...wear]) state.inventory[id] = (state.inventory[id] ?? 0) + 1;
      });
      for (const id of wear) equip(store, id);
      store.update((state) => {
        state.player.hp = 1000;
      });
    };
  const ordinary = ["morski-upior", "przemytnik", "topielica-morska"];
  const rate = (enemyId: string, character: Character) => ({
    naive: winRate(enemyId, partyNaive, character, undefined, trio),
    smart: winRate(enemyId, partyThorough, character, undefined, trio),
    smartAlone: winRate(enemyId, partyThorough, character),
  });
  const rates = Object.fromEntries([...ordinary, "stolem"].map((id) => [id, rate(id, a3kit(7))]));
  const smetek = {
    "L8 A3 kit": winRate("boss-smetek", partyThorough, a3kit(7), undefined, trio),
    "L9 A4 kit": winRate("boss-smetek", partyThorough, a4kit(8), undefined, trio),
    "L9 A4 kit + lantern": winRate("boss-smetek", partyThorough, holding(a4kit(8), ["latarnia-sztormowa"]), undefined, trio),
    "L9 A4 kit + amulet": winRate("boss-smetek", partyThorough, holding(a4kit(8), [], ["bursztynowy-amulet"]), undefined, trio),
    "L9 A4 kit + gaff": winRate("boss-smetek", partyThorough, holding(a4kit(8), [], ["bosak"]), undefined, trio),
    "L9 A4 kit + heart": winRate("boss-smetek", partyThoroughSong, holding(a4kit(8), ["bursztynowe-serce"]), undefined, trio),
    "L9 everything": winRate("boss-smetek", partyThoroughSong, holding(a4kit(8), ["latarnia-sztormowa", "bursztynowe-serce"], ["bursztynowy-amulet", "bosak"]), undefined, trio),
    "L9 A4 kit, alone": winRate("boss-smetek", partyThorough, a4kit(8)),
  };

  it("prints the current win rates", () => {
    console.table(rates);
    console.table(Object.fromEntries(Object.entries(smetek).map(([k, v]) => [`smętek ${k}`, v])));
  });

  it("coast fights are won by a party that uses weaknesses, and punish just attacking", () => {
    // Measured 2026-12-25 (L8, Area 3 kit, trio; naive / smart): morski upiór 0.66/1, przemytnicy 0.59/1,
    // topielica morska 0.47/1, Stolem (elite) 0.03/1.
    for (const [id, r] of Object.entries(rates)) expect(r.smart, id).toBeGreaterThanOrEqual(0.9);
    for (const id of ordinary) expect(rates[id].naive, id).toBeLessThanOrEqual(0.75);
    expect(rates.stolem.naive).toBeLessThanOrEqual(0.2);
  });

  it("Smętek is a real fight for the trio at level 9, and every optional coast item helps", () => {
    // Measured 2026-12-25 (240 HP, attack 12, 3 actions, shield 6): A4 kit 0.32; + lantern 0.68, + amulet 0.70,
    // + gaff 0.58, + amber heart 0.51; everything 1; L8 Area 3 kit 0.02; alone 0.
    expect(smetek["L9 A4 kit"]).toBeGreaterThanOrEqual(0.2);
    expect(smetek["L9 A4 kit"]).toBeLessThanOrEqual(0.45);
    for (const key of ["L9 A4 kit + lantern", "L9 A4 kit + amulet", "L9 A4 kit + gaff", "L9 A4 kit + heart"] as const) {
      expect(smetek[key], key).toBeGreaterThan(smetek["L9 A4 kit"]);
      expect(smetek[key], key).toBeLessThanOrEqual(0.85);
    }
    expect(smetek["L8 A3 kit"]).toBeLessThanOrEqual(0.1);
    expect(smetek["L9 A4 kit, alone"]).toBeLessThanOrEqual(0.05);
  });
});

describe("Area 5 balance (hero + Jan + Sroka, Area 4 kit)", () => {
  const trio = ["jan", "sroka"];
  /** Arriving from Area 4 with the port's kit (Area 5's shop and the cold-iron spearhead come later). */
  const kit =
    (levelIndex: number): Character =>
    (store) => {
      area3ShopGearAt(levelIndex)(store);
      store.update((state) => {
        state.player.gold = 1000;
      });
      for (const id of ["kord", "brygantyna"]) expect(buy(store, "a4-kupiec-portowy", id).ok).toBe(true);
      equip(store, "kord");
      equip(store, "brygantyna");
      store.update((state) => {
        state.player.hp = 1000;
      });
    };
  /** The port's harpoon (a spear) in hand instead of the kord: the Żmij is weak to spears. */
  const withHarpoon =
    (character: Character): Character =>
    (store) => {
      character(store);
      expect(buy(store, "a4-kupiec-portowy", "harpun").ok).toBe(true);
      equip(store, "harpun");
      store.update((state) => {
        state.player.hp = 1000;
      });
    };
  const ordinary = ["niedzwiedz", "zbojnik-gorski", "halny"];
  const rates = Object.fromEntries(
    [...ordinary, "stolem-gorski"].map((id) => [
      id,
      { naive: winRate(id, partyNaive, kit(9), undefined, trio), smart: winRate(id, partyThorough, kit(9), undefined, trio) },
    ]),
  );
  const zmij = {
    "L10 A4 kit": winRate("boss-zmij", partyThorough, kit(9), undefined, trio),
    "L11 A4 kit": winRate("boss-zmij", partyThorough, kit(10), undefined, trio),
    "L11 A4 kit + harpun": winRate("boss-zmij", partyThorough, withHarpoon(kit(10)), undefined, trio),
    "L11 A4 kit, alone": winRate("boss-zmij", partyThorough, kit(10)),
  };

  it("prints the current win rates", () => {
    console.table(rates);
    console.table(zmij);
  });

  it("mountain fights are won by a party that uses weaknesses, and punish just attacking", () => {
    // Measured 2026-12-27 (L10, Area 4 kit, trio; naive / smart): niedźwiedź 0.23/1, zbójnicy (pair) 0.50/1,
    // halny 0.68/1, Stolem górski (elite) 0/0.95.
    for (const [id, r] of Object.entries(rates)) expect(r.smart, id).toBeGreaterThanOrEqual(0.9);
    for (const id of ordinary) expect(rates[id].naive, id).toBeLessThanOrEqual(0.75);
    expect(rates["stolem-gorski"].naive).toBeLessThanOrEqual(0.2);
  });

  it("the Żmij is hard with the Area 4 kit, and a spear helps a lot", () => {
    // Measured 2026-12-27 (235 HP, attack 14, 3 actions, shield 7): L10 0.00, L11 0.10, L11 + harpun 0.42, alone 0.
    // Room left on purpose for the Area 5 shop, the cold-iron spearhead (a5-q6) and Mścisław: retune once they exist.
    expect(zmij["L10 A4 kit"]).toBeLessThanOrEqual(0.1);
    expect(zmij["L11 A4 kit"]).toBeGreaterThanOrEqual(0.03);
    expect(zmij["L11 A4 kit"]).toBeLessThanOrEqual(0.3);
    expect(zmij["L11 A4 kit + harpun"]).toBeGreaterThan(zmij["L11 A4 kit"] + 0.15);
    expect(zmij["L11 A4 kit + harpun"]).toBeLessThanOrEqual(0.6);
    expect(zmij["L11 A4 kit, alone"]).toBeLessThanOrEqual(0.05);
  });
});
