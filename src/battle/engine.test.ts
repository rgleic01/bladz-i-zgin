import { describe, expect, it } from "vitest";
import { Battle, HERO, type BattleEvent, type BattleSetup, type CompanionSetup, type EnemyDef, type PlayerSetup } from "./engine";

/** rng 0.5 → damage variance ×1.0, so damage = (power + attack) × multipliers − defence. */
const mid = (): number => 0.5;

function enemy(overrides: Partial<EnemyDef> = {}): EnemyDef {
  return {
    id: "wilk",
    name: "Wilk",
    hp: 40,
    attack: 2,
    defence: 0,
    speed: 5,
    shield: 2,
    weaknesses: ["luk", "ogien"],
    attacks: [{ name: "Ugryzienie", type: "kly", power: 4 }],
    xp: 10,
    gold: [3, 3],
    loot: [{ item: "skora", chance: 1 }],
    ...overrides,
  };
}

function player(overrides: Partial<PlayerSetup> = {}): PlayerSetup {
  return {
    name: "Ty",
    hp: 30,
    maxHp: 30,
    attack: 2,
    defence: 1,
    speed: 10,
    energy: 2,
    maxEnergy: 6,
    weapons: [
      { id: "miecz", name: "Miecz", type: "miecz", power: 4 },
      { id: "luk", name: "Łuk", type: "luk", power: 2 },
    ],
    skills: [{ id: "pochodnia", name: "Pochodnia", type: "ogien", power: 6, cost: 2 }],
    items: [{ def: { id: "ziola", name: "Zioła", heal: 10 }, count: 1 }],
    ...overrides,
  };
}

function setup(overrides: Partial<BattleSetup> = {}): BattleSetup {
  return { player: player(), enemies: [enemy()], knownWeaknesses: new Set(), canFlee: true, ...overrides };
}

const types = (events: BattleEvent[]) => events.map((event) => event.type);

describe("turn order", () => {
  it("lets the faster side act first and gives the player energy each turn", () => {
    const battle = new Battle(setup(), mid);
    expect(types(battle.start())).toEqual(["round", "turn", "energy"]);
    expect(battle.isPlayerTurn).toBe(true);
    expect(battle.player.energy).toBe(3);
    expect(battle.upcoming(4)).toEqual(["player", 0, "player", 0]);
  });

  it("runs faster enemies before the player", () => {
    const battle = new Battle(setup({ enemies: [enemy({ speed: 20 })] }), mid);
    const events = battle.start();
    expect(events).toContainEqual({ type: "damage", target: "player", amount: 5, weakness: false, hp: 25 });
    expect(battle.isPlayerTurn).toBe(true);
  });

  it("gives bosses extra actions later in the round", () => {
    const battle = new Battle(setup({ enemies: [enemy({ speed: 12, actionsPerRound: 2 })] }), mid);
    battle.start();
    // Boss at speed 12 goes first; its second action (speed 6) comes after the player (10).
    expect(battle.upcoming(4)).toEqual(["player", 0, 0, "player"]);
  });
});

describe("weaknesses and breaking", () => {
  it("hides weaknesses until hit, then reveals them for this and later battles", () => {
    const battle = new Battle(setup(), mid);
    battle.start();
    expect(battle.enemies[0].weaknesses).toEqual([undefined, undefined]);
    const events = battle.act({ kind: "attack", weaponId: "luk", target: 0 });
    expect(events).toContainEqual({ type: "reveal", enemy: 0, damageType: "luk" });
    // (2 power + 2 attack) × 1.5 − 0 defence = 6
    expect(events).toContainEqual({ type: "damage", target: 0, amount: 6, weakness: true, hp: 34 });
    expect(battle.enemies[0].weaknesses).toEqual(["luk", undefined]);

    const known = new Battle(setup({ knownWeaknesses: new Set(["wilk:ogien"]) }), mid);
    expect(known.enemies[0].weaknesses).toEqual([undefined, "ogien"]);
  });

  it("does not touch the shield on a non-weak hit", () => {
    const battle = new Battle(setup(), mid);
    battle.start();
    const events = battle.act({ kind: "attack", weaponId: "miecz", target: 0 });
    expect(events).toContainEqual({ type: "damage", target: 0, amount: 6, weakness: false, hp: 34 });
    expect(battle.enemies[0].shield).toBe(2);
  });

  it("breaks the shield: enemy skips this and next round, takes ×2, then recovers", () => {
    const battle = new Battle(setup({ enemies: [enemy({ hp: 200 })] }), mid);
    battle.start();
    battle.act({ kind: "attack", weaponId: "luk", target: 0 }); // shield 2 → 1, round 1
    const breaking = battle.act({ kind: "attack", weaponId: "luk", target: 0 }); // round 2: shield 1 → 0
    expect(breaking).toContainEqual({ type: "break", enemy: 0 });
    expect(breaking).toContainEqual({ type: "stunned", enemy: 0 }); // its round-2 turn
    // Now round 3: player, (enemy stunned), then round 4: player, enemy (recovered).
    expect(battle.upcoming(3)).toEqual(["player", "player", 0]);

    // Broken: (4 + 2) × 2 = 12 with the sword.
    const hit = battle.act({ kind: "attack", weaponId: "miecz", target: 0 });
    expect(hit).toContainEqual(expect.objectContaining({ type: "damage", target: 0, amount: 12 }));
    expect(hit).toContainEqual({ type: "stunned", enemy: 0 });
    // Round 4 starts within the same call: the enemy recovers before the player's turn.
    expect(hit).toContainEqual({ type: "recover", enemy: 0, shield: 2 });
    expect(battle.enemies[0].broken).toBe(false);

    // And it attacks again this round (halved by defend).
    const after = battle.act({ kind: "defend" });
    expect(after).toContainEqual(expect.objectContaining({ type: "damage", target: "player" }));
  });

  it("multi-hit attacks chip the shield once per hit", () => {
    const battle = new Battle(
      setup({
        player: player({ weapons: [{ id: "luk", name: "Łuk", type: "luk", power: 1, hits: 2 }] }),
        enemies: [enemy({ hp: 100 })],
      }),
      mid,
    );
    battle.start();
    const events = battle.act({ kind: "attack", weaponId: "luk", target: 0 });
    expect(events.filter((event) => event.type === "shield")).toHaveLength(2);
    expect(events).toContainEqual({ type: "break", enemy: 0 });
  });

  it("shieldHits takes several shield points with one hit, never below 0", () => {
    const spell = { id: "slowo", name: "Slowo", type: "ogien", power: 1, cost: 0, shieldHits: 2 };
    const battle = new Battle(setup({ player: player({ skills: [spell] }), enemies: [enemy({ hp: 100, shield: 2 })] }), mid);
    battle.start();
    const events = battle.act({ kind: "skill", skillId: "slowo", target: 0 });
    expect(events).toContainEqual({ type: "shield", enemy: 0, shield: 0 });
    expect(events).toContainEqual({ type: "break", enemy: 0 });

    const big = new Battle(setup({ player: player({ skills: [{ ...spell, shieldHits: 5 }] }), enemies: [enemy({ hp: 100, shield: 3 })] }), mid);
    big.start();
    expect(big.act({ kind: "skill", skillId: "slowo", target: 0 })).toContainEqual({ type: "shield", enemy: 0, shield: 0 });
    expect(big.enemies[0].shield).toBe(0);
  });

  it("a shieldHits-2 hit on a 3-point shield leaves 1 and does not break", () => {
    const spell = { id: "slowo", name: "Slowo", type: "ogien", power: 1, cost: 0, shieldHits: 2 };
    const battle = new Battle(setup({ player: player({ skills: [spell] }), enemies: [enemy({ hp: 100, shield: 3 })] }), mid);
    battle.start();
    const events = battle.act({ kind: "skill", skillId: "slowo", target: 0 });
    expect(events).toContainEqual({ type: "shield", enemy: 0, shield: 1 });
    expect(events.some((event) => event.type === "break")).toBe(false);
  });
});

describe("actions", () => {
  it("skills cost energy and cannot be used without it", () => {
    const battle = new Battle(setup({ player: player({ energy: 0 }) }), mid);
    battle.start(); // +1 → 1 energy
    expect(() => battle.act({ kind: "skill", skillId: "pochodnia", target: 0 })).toThrow(/energy/);
    battle.act({ kind: "defend" }); // +1 defend, +1 next turn → 3
    expect(battle.player.energy).toBe(3);
    battle.act({ kind: "skill", skillId: "pochodnia", target: 0 });
    expect(battle.player.energy).toBe(2); // 3 − 2 + 1
  });

  it("defend halves the next hit", () => {
    const battle = new Battle(setup(), mid);
    battle.start();
    const events = battle.act({ kind: "defend" });
    // (4 + 2) − 1 defence = 5, halved → 3 (rounded)
    expect(events).toContainEqual({ type: "damage", target: "player", amount: 3, weakness: false, hp: 27 });
  });

  it("items heal, are counted and run out", () => {
    const battle = new Battle(setup({ player: player({ hp: 10 }) }), mid);
    battle.start();
    const events = battle.act({ kind: "item", itemId: "ziola" });
    expect(events).toContainEqual({ type: "heal", target: "player", amount: 10, hp: 20 });
    expect(battle.itemCount("ziola")).toBe(0);
    expect(() => battle.act({ kind: "item", itemId: "ziola" })).toThrow(/No ziola left/);
  });

  it("flee can fail, succeeds on a good roll, and is refused against bosses", () => {
    const failing = new Battle(setup(), () => 0.9);
    failing.start();
    expect(failing.act({ kind: "flee" })).toContainEqual({ type: "flee", success: false });
    expect(failing.outcome).toBeUndefined();

    const fleeing = new Battle(setup(), () => 0.1);
    fleeing.start();
    fleeing.act({ kind: "flee" });
    expect(fleeing.result.outcome).toBe("fled");

    const boss = new Battle(setup({ canFlee: false }), mid);
    boss.start();
    expect(() => boss.act({ kind: "flee" })).toThrow(/flee/);
  });
});

describe("ending", () => {
  it("wins with rewards and reports what was discovered and used", () => {
    const battle = new Battle(setup({ enemies: [enemy({ hp: 5 })], player: player({ hp: 20 }) }), mid);
    battle.start();
    battle.act({ kind: "attack", weaponId: "luk", target: 0 });
    expect(battle.result).toEqual({
      outcome: "won",
      playerHp: 20,
      xp: 10,
      gold: 3,
      loot: { skora: 1 },
      itemsUsed: {},
      revealed: ["wilk:luk"],
    });
  });

  it("loses when the player falls", () => {
    const battle = new Battle(setup({ player: player({ hp: 3 }), enemies: [enemy({ speed: 20 })] }), mid);
    const events = battle.start();
    expect(events.at(-1)).toEqual({ type: "end", outcome: "lost" });
    expect(battle.result.outcome).toBe("lost");
    expect(battle.isPlayerTurn).toBe(false);
  });

  it("handles several enemies and skips the dead", () => {
    const battle = new Battle(setup({ enemies: [enemy({ hp: 5 }), enemy({ hp: 40 })] }), mid);
    battle.start();
    battle.act({ kind: "attack", weaponId: "miecz", target: 0 });
    expect(battle.enemies[0].alive).toBe(false);
    expect(battle.upcoming(3)).toEqual(["player", 1, "player"]);
    expect(() => battle.act({ kind: "attack", weaponId: "miecz", target: 0 })).toThrow(/Invalid target/);
  });
});

describe("perk modifiers", () => {
  const damageTo = (events: BattleEvent[], target: number) =>
    events.flatMap((event) => (event.type === "damage" && event.target === target ? [event.amount] : []));

  it("weaknessDamage adds to weak hits only", () => {
    const plain = new Battle(setup(), mid);
    plain.start();
    expect(damageTo(plain.act({ kind: "attack", weaponId: "luk", target: 0 }), 0)).toEqual([6]); // (2+2) × 1.5
    const perk = new Battle(setup({ player: player({ modifiers: { weaknessDamage: 0.5 } }) }), mid);
    perk.start();
    expect(damageTo(perk.act({ kind: "attack", weaponId: "luk", target: 0 }), 0)).toEqual([9]); // (2+2) × 1.5 × 1.5
    const sword = new Battle(setup({ player: player({ modifiers: { weaknessDamage: 0.5 } }) }), mid);
    sword.start();
    expect(damageTo(sword.act({ kind: "attack", weaponId: "miecz", target: 0 }), 0)).toEqual([6]); // not weak: unchanged
  });

  it("brokenDamage adds to hits on a broken enemy", () => {
    const run = (brokenDamage: number) => {
      const battle = new Battle(setup({ player: player({ modifiers: { brokenDamage } }), enemies: [enemy({ hp: 100, shield: 1 })] }), mid);
      battle.start();
      battle.act({ kind: "attack", weaponId: "luk", target: 0 }); // breaks the shield; the enemy loses its turns
      return damageTo(battle.act({ kind: "attack", weaponId: "miecz", target: 0 }), 0);
    };
    expect(run(0)).toEqual([12]); // (4+2) × 2
    expect(run(0.25)).toEqual([15]); // (4+2) × 1.25 × 2
  });

  it("healing makes items heal more", () => {
    const battle = new Battle(setup({ player: player({ hp: 10, modifiers: { healing: 0.3 } }) }), mid);
    battle.start();
    expect(battle.act({ kind: "item", itemId: "ziola" })).toContainEqual({ type: "heal", target: "player", amount: 13, hp: 23 });
  });
});

function companion(overrides: Partial<CompanionSetup> = {}): CompanionSetup {
  return {
    id: "jan",
    name: "Jan",
    hp: 40,
    maxHp: 40,
    attack: 3,
    defence: 2,
    speed: 10,
    energy: 1,
    maxEnergy: 4,
    weapons: [{ id: "jan-topor", name: "Topór", type: "topor", power: 6 }],
    skills: [{ id: "podkowa", name: "Żelazna podkowa", type: "zelazo", power: 5, cost: 2 }],
    ...overrides,
  };
}

describe("party", () => {
  it("gives companions their own turns: ties go hero, companion, enemy", () => {
    const battle = new Battle(setup({ companions: [companion()], enemies: [enemy({ speed: 10 })] }), mid);
    battle.start();
    expect(battle.upcoming(6)).toEqual(["player", "jan", 0, "player", "jan", 0]);
    expect(battle.active).toBe("player");
    battle.act({ kind: "defend" });
    expect(battle.active).toBe("jan");
    expect(battle.actor.energy).toBe(2);
    expect(battle.weapons.map((weapon) => weapon.id)).toEqual(["jan-topor"]);
    expect(battle.skills.map((skill) => skill.id)).toEqual(["podkowa"]);
  });

  it("companions strike with their own attack and spend their own energy", () => {
    const battle = new Battle(setup({ companions: [companion({ speed: 20, energy: 1 })] }), mid);
    battle.start();
    expect(battle.active).toBe("jan");
    const events = battle.act({ kind: "skill", skillId: "podkowa", target: 0 });
    // (5 power + 3 attack) − 0 defence
    expect(events).toContainEqual({ type: "damage", target: 0, amount: 8, weakness: false, hp: 32 });
    expect(events).toContainEqual({ type: "energy", actor: "jan", energy: 0 });
    expect(battle.player.energy).toBe(3); // the hero's own pool is untouched
  });

  it("enemies pick standing members by threat", () => {
    const battle = new Battle(setup({ player: player({ threat: 0 }), companions: [companion()] }), mid);
    battle.start();
    battle.act({ kind: "defend" });
    const events = battle.act({ kind: "defend" }); // Jan defends, then the wolf bites
    const hit = events.find((event) => event.type === "damage");
    // (4 power + 2 attack) − 2 defence, halved by defending
    expect(hit).toEqual({ type: "damage", target: "jan", amount: 2, weakness: false, hp: 38 });
  });

  it("a knocked-out member loses turns and is not targeted; the fight goes on", () => {
    const battle = new Battle(setup({ companions: [companion({ hp: 1, speed: 1, threat: 100 })] }), mid);
    battle.start();
    const events = battle.act({ kind: "defend" });
    expect(events).toContainEqual({ type: "defeated", target: "jan" });
    expect(battle.outcome).toBeUndefined();
    expect(battle.party[1].out).toBe(true);
    expect(battle.upcoming(4)).toEqual(["player", 0, "player", 0]);
    const next = battle.act({ kind: "defend" });
    expect(next.filter((event) => event.type === "damage").map((event) => "target" in event && event.target)).toEqual(["player"]);
  });

  it("is lost only when the whole party is down", () => {
    const strong = enemy({ attack: 100, speed: 20 });
    const battle = new Battle(setup({ companions: [companion()], enemies: [strong, { ...strong, id: "wilk2" }] }), mid);
    battle.start();
    expect(battle.outcome).toBe("lost");
    expect(battle.result.playerHp).toBe(0);
  });

  it("a hero knocked out in a won fight gets up with 1 HP", () => {
    const battle = new Battle(
      setup({
        player: player({ hp: 1, speed: 1 }),
        companions: [companion({ speed: 20, attack: 100 })],
        enemies: [enemy({ hp: 200, speed: 15 })],
      }),
      () => 0.01, // the wolf always picks the hero
    );
    battle.start();
    battle.act({ kind: "attack", weaponId: "jan-topor", target: 0 });
    expect(battle.party[0].out).toBe(true);
    for (let turn = 0; turn < 10 && !battle.outcome; turn += 1) battle.act({ kind: "attack", weaponId: "jan-topor", target: 0 });
    expect(battle.outcome).toBe("won");
    expect(battle.result.playerHp).toBe(1);
  });

  it("shares the bag: items can be used on another standing member", () => {
    const battle = new Battle(setup({ companions: [companion({ hp: 20 })] }), mid);
    battle.start();
    const events = battle.act({ kind: "item", itemId: "ziola", target: "jan" });
    expect(events).toContainEqual({ type: "heal", target: "jan", amount: 10, hp: 30 });
    expect(battle.itemCount("ziola")).toBe(0);
  });

  it("refuses more than 2 companions and clashing ids", () => {
    const three = [companion({ id: "a" }), companion({ id: "b" }), companion({ id: "c" })];
    expect(() => new Battle(setup({ companions: three }))).toThrow(/at most 2/);
    expect(() => new Battle(setup({ companions: [companion({ id: "player" })] }))).toThrow(/unique/);
  });
});

describe("combo skills", () => {
  const combo = { id: "zelazo-i-ogien", name: "Żelazo i ogień", with: "jan", type: "zelazo", power: 8, cost: 3, breaks: true };

  it("uses both attacks, charges both members and breaks the shield outright", () => {
    const battle = new Battle(
      setup({ player: player({ combos: [combo], energy: 3 }), companions: [companion({ energy: 3, speed: 1 })], enemies: [enemy({ hp: 100, shield: 3 })] }),
      mid,
    );
    battle.start();
    expect(battle.combos[0]).toMatchObject({ partner: "Jan", usable: true });
    const events = battle.act({ kind: "combo", comboId: combo.id, target: 0 });
    // (8 power + 2 hero attack + 3 Jan's attack) − 0 defence; zelazo is not a weakness
    expect(events).toContainEqual({ type: "damage", target: 0, amount: 13, weakness: false, hp: 87 });
    expect(events).toContainEqual({ type: "energy", actor: "player", energy: 1 });
    expect(events).toContainEqual({ type: "energy", actor: "jan", energy: 0 });
    expect(events).toContainEqual({ type: "break", enemy: 0 });
    expect(battle.enemies[0].broken).toBe(true);
  });

  it("needs the partner standing and both with the energy, on the hero's turn", () => {
    const poor = new Battle(setup({ player: player({ combos: [combo] }), companions: [companion({ energy: 0 })] }), mid);
    poor.start();
    expect(poor.combos[0].usable).toBe(false);
    expect(() => poor.act({ kind: "combo", comboId: combo.id, target: 0 })).toThrow(/cannot be used/);
    const alone = new Battle(setup({ player: player({ combos: [combo], energy: 5 }) }), mid);
    alone.start();
    expect(alone.combos[0]).toMatchObject({ partner: "jan", usable: false });
  });
});

describe("Song powers", () => {
  const bell = { id: "glos-dzwonu", name: "Głos dzwonu", rounds: 1 };

  it("stuns every enemy for the rest of the round, keeps their shields, and works once per battle", () => {
    // Boss at speed 12 acts first; its second action (speed 6) would come after the player (10).
    const battle = new Battle(setup({ player: player({ songs: [bell] }), enemies: [enemy({ speed: 12, actionsPerRound: 2 }), enemy({ id: "wilk-2", speed: 3 })] }), mid);
    battle.start();
    expect(battle.songs).toEqual([{ def: bell, usable: true }]);
    const events = battle.act({ kind: "song", songId: bell.id });
    expect(events).toContainEqual({ type: "dazed", enemy: 0 });
    expect(events).toContainEqual({ type: "dazed", enemy: 1 });
    // Both enemies lose their remaining turns this round, and nobody is hurt before the next round.
    const thisRound = events.slice(0, events.findIndex((event) => event.type === "round"));
    expect(thisRound.filter((event) => event.type === "stunned")).toHaveLength(2);
    expect(thisRound.some((event) => event.type === "damage")).toBe(false);
    // Next round the boss acts again (speed 12, before the hero).
    expect(events.slice(thisRound.length).some((event) => event.type === "damage")).toBe(true);
    expect(battle.enemies.map((e) => e.shield)).toEqual([2, 2]);
    // Next round they act again, and the bell is spent.
    expect(battle.songs[0].usable).toBe(false);
    expect(() => battle.act({ kind: "song", songId: bell.id })).toThrow();
  });

  it("a light Song strikes every enemy with Light, counts weaknesses and chips shields, once per battle", () => {
    const heart = { id: "swiatlo-pamieci", name: "Światło pamięci", light: 6 };
    const battle = new Battle(
      setup({ player: player({ speed: 20, songs: [heart] }), enemies: [enemy({ weaknesses: ["swiatlo"] }), enemy({ id: "wilk-2" })] }),
      mid,
    );
    battle.start();
    const events = battle.act({ kind: "song", songId: heart.id });
    const hits = events.filter((event) => event.type === "damage" && typeof event.target === "number");
    expect(hits.map((event) => event.type === "damage" && event.target)).toEqual([0, 1]);
    expect(hits[0].type === "damage" && hits[0].weakness).toBe(true);
    expect(events.filter((event) => event.type === "use" && event.name === heart.name)).toHaveLength(1);
    expect(events.some((event) => event.type === "dazed")).toBe(false);
    expect(battle.enemies[0].shield).toBe(1);
    expect(battle.enemies[1].shield).toBe(2);
    expect(battle.songs[0].usable).toBe(false);
  });

  it("is the hero's alone", () => {
    const battle = new Battle(setup({ player: player({ speed: 1 }), companions: [{ ...player({ speed: 20 }), id: "jan", name: "Jan" }] }), mid);
    battle.start();
    expect(battle.active).toBe("jan");
    expect(battle.songs).toEqual([]);
    expect(() => battle.act({ kind: "song", songId: bell.id })).toThrow();
  });
});

describe("thief skills (Sroka)", () => {
  const steal = { id: "lepkie-palce", name: "Lepkie palce", type: "miecz" as const, power: 1, cost: 0, steals: true };
  const sand = { id: "piasek-w-oczy", name: "Piasek w oczy", type: "miecz" as const, power: 1, cost: 0, weakens: { attack: 5, rounds: 2 } };

  it("steals the enemy's grosze once, and keeps them on a win on top of the reward", () => {
    const battle = new Battle(setup({ player: player({ skills: [steal] }), enemies: [enemy({ hp: 40, gold: [7, 7], attack: 0, attacks: [{ name: "Nic", type: "kly", power: 0 }] })] }), mid);
    battle.start();
    const first = battle.act({ kind: "skill", skillId: steal.id, target: 0 });
    expect(first).toContainEqual({ type: "steal", enemy: 0, gold: 7 });
    const second = battle.act({ kind: "skill", skillId: steal.id, target: 0 });
    expect(second.some((event) => event.type === "steal")).toBe(false);
    for (let i = 0; i < 300 && !battle.outcome; i += 1) battle.act({ kind: "attack", weaponId: "miecz", target: 0 });
    expect(battle.outcome).toBe("won");
    expect(battle.result.gold).toBe(14); // 7 stolen + 7 dropped
  });

  it("lowers the enemy's attack for the given rounds", () => {
    const hits = (withSand: boolean): number[] => {
      const battle = new Battle(setup({ player: player({ skills: [sand], hp: 300, maxHp: 300, defence: 0 }), enemies: [enemy({ hp: 500, attack: 6, speed: 1 })] }), mid);
      battle.start();
      const damage: number[] = [];
      for (let round = 0; round < 3; round += 1) {
        const events = battle.act(withSand && round === 0 ? { kind: "skill", skillId: sand.id, target: 0 } : { kind: "attack", weaponId: "miecz", target: 0 });
        for (const event of events) if (event.type === "damage" && event.target === HERO) damage.push(event.amount);
      }
      return damage;
    };
    const plain = hits(false);
    const sanded = hits(true);
    expect(sanded[0]).toBeLessThan(plain[0]);
    expect(sanded[1]).toBeLessThan(plain[1]);
    expect(sanded[2]).toBe(plain[2]);
  });
});
