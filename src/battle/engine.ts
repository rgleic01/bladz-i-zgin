/*
 * Turn-based battle rules, with no Phaser or DOM: the scene feeds in player actions
 * and plays back the returned events. Deterministic given the rng, so it is unit tested.
 *
 * Rules (ROADMAP Phase 1, "Battle"):
 * - Rounds. Each round every living combatant acts in speed order (highest first;
 *   ties: player first). Bosses can act more than once per round.
 * - Enemies have weaknesses (damage types). Hitting one reveals it, deals ×1.5 and
 *   takes one point off the enemy's shield. At 0 the enemy BREAKS: it loses its turns
 *   for the rest of this round and the whole next round, and takes ×2 damage meanwhile.
 *   It recovers with a full shield at the start of the round after that.
 * - The player gains 1 energy at the start of each of their turns; skills cost energy.
 *   Defend halves incoming damage until the player's next turn and gives +1 energy.
 */

export type DamageTypeId = string;
export type Rng = () => number;

export type AttackDef = {
  id: string;
  name: string;
  type: DamageTypeId;
  power: number;
  /** Number of separate hits; each can chip the shield. Default 1. */
  hits?: number;
  /** Energy cost (skills). */
  cost?: number;
  /** Shield points one weak hit removes (Księga spells). Default 1. */
  shieldHits?: number;
};

export type EnemyAttackDef = { name: string; type: DamageTypeId; power: number; weight?: number };

export type EnemyDef = {
  id: string;
  name: string;
  hp: number;
  attack: number;
  defence: number;
  speed: number;
  shield: number;
  weaknesses: DamageTypeId[];
  attacks: EnemyAttackDef[];
  /** Turns per round (bosses). Default 1. */
  actionsPerRound?: number;
  boss?: boolean;
  xp: number;
  gold: [number, number];
  loot: { item: string; chance: number }[];
};

export type ItemDef = { id: string; name: string; heal?: number; energy?: number };

export type PlayerSetup = {
  name: string;
  hp: number;
  maxHp: number;
  attack: number;
  defence: number;
  speed: number;
  energy: number;
  maxEnergy: number;
  weapons: AttackDef[];
  skills: AttackDef[];
  /** Consumables carried, with counts. */
  items: { def: ItemDef; count: number }[];
  /** Level-up perks: extra damage (fractions) on weak hits / against broken enemies, extra healing from items. */
  modifiers?: { weaknessDamage?: number; brokenDamage?: number; healing?: number };
};

export type BattleSetup = {
  player: PlayerSetup;
  enemies: EnemyDef[];
  /** Weaknesses already discovered in earlier fights, as "enemyId:damageType". */
  knownWeaknesses: ReadonlySet<string>;
  canFlee: boolean;
  fleeChance?: number;
};

export type ActorRef = "player" | number;

export type PlayerAction =
  | { kind: "attack"; weaponId: string; target: number }
  | { kind: "skill"; skillId: string; target: number }
  | { kind: "item"; itemId: string }
  | { kind: "defend" }
  | { kind: "flee" };

export type BattleOutcome = "won" | "lost" | "fled";

export type BattleEvent =
  | { type: "round"; round: number }
  | { type: "turn"; actor: ActorRef }
  | { type: "use"; actor: ActorRef; name: string; damageType?: DamageTypeId }
  | { type: "damage"; target: ActorRef; amount: number; weakness: boolean; hp: number }
  | { type: "reveal"; enemy: number; damageType: DamageTypeId }
  | { type: "shield"; enemy: number; shield: number }
  | { type: "break"; enemy: number }
  | { type: "stunned"; enemy: number }
  | { type: "recover"; enemy: number; shield: number }
  | { type: "defeated"; target: ActorRef }
  | { type: "heal"; amount: number; hp: number }
  | { type: "energy"; energy: number }
  | { type: "defend" }
  | { type: "flee"; success: boolean }
  | { type: "end"; outcome: BattleOutcome };

export type BattleResult = {
  outcome: BattleOutcome;
  playerHp: number;
  xp: number;
  gold: number;
  loot: Record<string, number>;
  itemsUsed: Record<string, number>;
  /** Newly discovered weaknesses, "enemyId:damageType". */
  revealed: string[];
};

export const WEAKNESS_MULTIPLIER = 1.5;
export const BROKEN_MULTIPLIER = 2;
export const DEFEND_MULTIPLIER = 0.5;
export const DEFAULT_FLEE_CHANCE = 0.6;

type EnemyState = {
  def: EnemyDef;
  hp: number;
  shield: number;
  broken: boolean;
  /** Turns are skipped while round <= this. */
  brokenUntilRound: number;
  revealed: Set<DamageTypeId>;
};

type TurnEntry = { actor: ActorRef; speed: number };

export class Battle {
  private readonly rng: Rng;
  private readonly setup: BattleSetup;
  private readonly enemyStates: EnemyState[];
  private playerHp: number;
  private energy: number;
  private defending = false;
  private readonly itemCounts = new Map<string, number>();
  private readonly itemsUsed: Record<string, number> = {};
  private readonly newlyRevealed: string[] = [];
  private round = 0;
  private queue: TurnEntry[] = [];
  private current: ActorRef | undefined;
  private finished: BattleOutcome | undefined;
  private rewards?: Pick<BattleResult, "xp" | "gold" | "loot">;

  /** The player's skills in this battle (base skills plus unlocked spells). */
  get skills(): readonly AttackDef[] {
    return this.setup.player.skills;
  }

  constructor(setup: BattleSetup, rng: Rng = Math.random) {
    if (setup.enemies.length === 0) throw new Error("A battle needs at least one enemy.");
    this.setup = setup;
    this.rng = rng;
    this.playerHp = Math.min(setup.player.hp, setup.player.maxHp);
    this.energy = Math.min(setup.player.energy, setup.player.maxEnergy);
    for (const { def, count } of setup.player.items) this.itemCounts.set(def.id, count);
    this.enemyStates = setup.enemies.map((def) => ({
      def,
      hp: def.hp,
      shield: def.shield,
      broken: false,
      brokenUntilRound: 0,
      revealed: new Set(def.weaknesses.filter((type) => setup.knownWeaknesses.has(`${def.id}:${type}`))),
    }));
  }

  // ---- read-only views for the scene ------------------------------------

  get isPlayerTurn(): boolean {
    return this.current === "player" && !this.finished;
  }

  get outcome(): BattleOutcome | undefined {
    return this.finished;
  }

  get currentRound(): number {
    return this.round;
  }

  get player(): { hp: number; maxHp: number; energy: number; maxEnergy: number; defending: boolean } {
    const p = this.setup.player;
    return { hp: this.playerHp, maxHp: p.maxHp, energy: this.energy, maxEnergy: p.maxEnergy, defending: this.defending };
  }

  get enemies(): {
    def: EnemyDef;
    hp: number;
    shield: number;
    broken: boolean;
    alive: boolean;
    /** Weakness slots in the enemy's order; undefined = not yet discovered. */
    weaknesses: (DamageTypeId | undefined)[];
  }[] {
    return this.enemyStates.map((enemy) => ({
      def: enemy.def,
      hp: enemy.hp,
      shield: enemy.shield,
      broken: enemy.broken,
      alive: enemy.hp > 0,
      weaknesses: enemy.def.weaknesses.map((type) => (enemy.revealed.has(type) ? type : undefined)),
    }));
  }

  itemCount(itemId: string): number {
    return this.itemCounts.get(itemId) ?? 0;
  }

  /** Who acts next: the rest of this round, then the next round (stunned enemies left out). */
  upcoming(count: number): ActorRef[] {
    const result: ActorRef[] = [];
    if (this.current !== undefined && !this.finished) result.push(this.current);
    for (const entry of this.queue) if (this.canAct(entry.actor, this.round)) result.push(entry.actor);
    for (const entry of this.roundOrder()) if (this.canAct(entry.actor, this.round + 1)) result.push(entry.actor);
    return result.slice(0, count);
  }

  get result(): BattleResult {
    if (!this.finished) throw new Error("The battle is not over.");
    return {
      outcome: this.finished,
      playerHp: this.playerHp,
      xp: this.rewards?.xp ?? 0,
      gold: this.rewards?.gold ?? 0,
      loot: this.rewards?.loot ?? {},
      itemsUsed: { ...this.itemsUsed },
      revealed: [...this.newlyRevealed],
    };
  }

  // ---- flow -------------------------------------------------------------

  /** Runs enemy turns until the player's first turn. */
  start(): BattleEvent[] {
    if (this.round !== 0) throw new Error("The battle has already started.");
    const events: BattleEvent[] = [];
    this.advance(events);
    return events;
  }

  /** Applies the player's action, then runs enemy turns until the player's next turn or the end. */
  act(action: PlayerAction): BattleEvent[] {
    if (!this.isPlayerTurn) throw new Error("It is not the player's turn.");
    const events: BattleEvent[] = [];
    this.playerAction(action, events);
    if (!this.finished) this.checkEnd(events);
    if (!this.finished) this.advance(events);
    return events;
  }

  private advance(events: BattleEvent[]): void {
    for (;;) {
      if (this.finished) return;
      if (this.queue.length === 0) this.startRound(events);
      const entry = this.queue.shift();
      if (!entry) continue;
      const { actor } = entry;
      if (actor === "player") {
        if (this.playerHp <= 0) continue;
        this.current = "player";
        this.defending = false;
        this.energy = Math.min(this.setup.player.maxEnergy, this.energy + 1);
        events.push({ type: "turn", actor: "player" }, { type: "energy", energy: this.energy });
        return;
      }
      const enemy = this.enemyStates[actor];
      if (!enemy || enemy.hp <= 0) continue;
      this.current = actor;
      events.push({ type: "turn", actor });
      if (enemy.broken && this.round <= enemy.brokenUntilRound) {
        events.push({ type: "stunned", enemy: actor });
        continue;
      }
      this.enemyTurn(actor, enemy, events);
      this.checkEnd(events);
    }
  }

  private startRound(events: BattleEvent[]): void {
    this.round += 1;
    events.push({ type: "round", round: this.round });
    this.enemyStates.forEach((enemy, index) => {
      if (enemy.hp > 0 && enemy.broken && this.round > enemy.brokenUntilRound) {
        enemy.broken = false;
        enemy.shield = enemy.def.shield;
        events.push({ type: "recover", enemy: index, shield: enemy.shield });
      }
    });
    this.queue = this.roundOrder();
  }

  private roundOrder(): TurnEntry[] {
    const entries: TurnEntry[] = [];
    if (this.playerHp > 0) entries.push({ actor: "player", speed: this.setup.player.speed });
    this.enemyStates.forEach((enemy, index) => {
      if (enemy.hp <= 0) return;
      const actions = Math.max(1, enemy.def.actionsPerRound ?? 1);
      // Extra actions come later in the round: speed, speed/2, speed/3…
      for (let n = 1; n <= actions; n += 1) entries.push({ actor: index, speed: enemy.def.speed / n });
    });
    return entries.sort((a, b) => b.speed - a.speed || order(a.actor) - order(b.actor));
  }

  private canAct(actor: ActorRef, round: number): boolean {
    if (actor === "player") return this.playerHp > 0;
    const enemy = this.enemyStates[actor];
    if (!enemy || enemy.hp <= 0) return false;
    return !(enemy.broken && round <= enemy.brokenUntilRound);
  }

  // ---- player -----------------------------------------------------------

  private playerAction(action: PlayerAction, events: BattleEvent[]): void {
    const player = this.setup.player;
    switch (action.kind) {
      case "attack": {
        const weapon = player.weapons.find((candidate) => candidate.id === action.weaponId);
        if (!weapon) throw new Error(`Unknown weapon: ${action.weaponId}`);
        this.playerStrike(weapon, action.target, events);
        return;
      }
      case "skill": {
        const skill = player.skills.find((candidate) => candidate.id === action.skillId);
        if (!skill) throw new Error(`Unknown skill: ${action.skillId}`);
        const cost = skill.cost ?? 0;
        if (cost > this.energy) throw new Error(`Not enough energy for ${skill.id}.`);
        this.energy -= cost;
        events.push({ type: "energy", energy: this.energy });
        this.playerStrike(skill, action.target, events);
        return;
      }
      case "item": {
        const count = this.itemCounts.get(action.itemId) ?? 0;
        const item = player.items.find((candidate) => candidate.def.id === action.itemId)?.def;
        if (!item || count < 1) throw new Error(`No ${action.itemId} left.`);
        this.itemCounts.set(item.id, count - 1);
        this.itemsUsed[item.id] = (this.itemsUsed[item.id] ?? 0) + 1;
        events.push({ type: "use", actor: "player", name: item.name });
        if (item.heal) {
          const before = this.playerHp;
          const heal = Math.round(item.heal * (1 + (player.modifiers?.healing ?? 0)));
          this.playerHp = Math.min(player.maxHp, this.playerHp + heal);
          events.push({ type: "heal", amount: this.playerHp - before, hp: this.playerHp });
        }
        if (item.energy) {
          this.energy = Math.min(player.maxEnergy, this.energy + item.energy);
          events.push({ type: "energy", energy: this.energy });
        }
        return;
      }
      case "defend":
        this.defending = true;
        this.energy = Math.min(player.maxEnergy, this.energy + 1);
        events.push({ type: "defend" }, { type: "energy", energy: this.energy });
        return;
      case "flee": {
        if (!this.setup.canFlee) throw new Error("Cannot flee from this battle.");
        const success = this.rng() < (this.setup.fleeChance ?? DEFAULT_FLEE_CHANCE);
        events.push({ type: "flee", success });
        if (success) this.end("fled", events);
        return;
      }
    }
  }

  private playerStrike(attack: AttackDef, target: number, events: BattleEvent[]): void {
    const enemy = this.enemyStates[target];
    if (!enemy || enemy.hp <= 0) throw new Error(`Invalid target: ${target}`);
    events.push({ type: "use", actor: "player", name: attack.name, damageType: attack.type });
    const weak = enemy.def.weaknesses.includes(attack.type);
    if (weak && !enemy.revealed.has(attack.type)) {
      enemy.revealed.add(attack.type);
      this.newlyRevealed.push(`${enemy.def.id}:${attack.type}`);
      events.push({ type: "reveal", enemy: target, damageType: attack.type });
    }
    const hits = Math.max(1, attack.hits ?? 1);
    for (let hit = 0; hit < hits && enemy.hp > 0; hit += 1) {
      const mods = this.setup.player.modifiers;
      const bonus = 1 + (weak ? (mods?.weaknessDamage ?? 0) : 0) + (enemy.broken ? (mods?.brokenDamage ?? 0) : 0);
      const amount = this.damage((attack.power + this.setup.player.attack) * bonus, enemy.def.defence, {
        weak,
        broken: enemy.broken,
        defending: false,
      });
      enemy.hp = Math.max(0, enemy.hp - amount);
      events.push({ type: "damage", target, amount, weakness: weak, hp: enemy.hp });
      if (weak && !enemy.broken && enemy.hp > 0) {
        enemy.shield = Math.max(0, enemy.shield - Math.max(1, attack.shieldHits ?? 1));
        events.push({ type: "shield", enemy: target, shield: enemy.shield });
        if (enemy.shield === 0) {
          enemy.broken = true;
          enemy.brokenUntilRound = this.round + 1;
          events.push({ type: "break", enemy: target });
        }
      }
      if (enemy.hp === 0) events.push({ type: "defeated", target });
    }
  }

  // ---- enemies ----------------------------------------------------------

  private enemyTurn(index: number, enemy: EnemyState, events: BattleEvent[]): void {
    const attack = pickWeighted(enemy.def.attacks, this.rng);
    events.push({ type: "use", actor: index, name: attack.name, damageType: attack.type });
    const amount = this.damage(attack.power + enemy.def.attack, this.setup.player.defence, {
      weak: false,
      broken: false,
      defending: this.defending,
    });
    this.playerHp = Math.max(0, this.playerHp - amount);
    events.push({ type: "damage", target: "player", amount, weakness: false, hp: this.playerHp });
    if (this.playerHp === 0) events.push({ type: "defeated", target: "player" });
  }

  // ---- shared -----------------------------------------------------------

  private damage(
    base: number,
    defence: number,
    { weak, broken, defending }: { weak: boolean; broken: boolean; defending: boolean },
  ): number {
    const variance = 0.9 + this.rng() * 0.2;
    let amount = base * variance;
    if (weak) amount *= WEAKNESS_MULTIPLIER;
    if (broken) amount *= BROKEN_MULTIPLIER;
    amount -= defence;
    if (defending) amount *= DEFEND_MULTIPLIER;
    return Math.max(1, Math.round(amount));
  }

  private checkEnd(events: BattleEvent[]): void {
    if (this.playerHp <= 0) this.end("lost", events);
    else if (this.enemyStates.every((enemy) => enemy.hp <= 0)) this.end("won", events);
  }

  private end(outcome: BattleOutcome, events: BattleEvent[]): void {
    this.finished = outcome;
    this.current = undefined;
    this.queue = [];
    if (outcome === "won") {
      const loot: Record<string, number> = {};
      let gold = 0;
      let xp = 0;
      for (const { def } of this.enemyStates) {
        xp += def.xp;
        const [min, max] = def.gold;
        gold += min + Math.floor(this.rng() * (max - min + 1));
        for (const drop of def.loot) if (this.rng() < drop.chance) loot[drop.item] = (loot[drop.item] ?? 0) + 1;
      }
      this.rewards = { xp, gold, loot };
    }
    events.push({ type: "end", outcome });
  }
}

function order(actor: ActorRef): number {
  return actor === "player" ? -1 : actor;
}

function pickWeighted<T extends { weight?: number }>(options: T[], rng: Rng): T {
  if (options.length === 0) throw new Error("Enemy has no attacks.");
  const total = options.reduce((sum, option) => sum + (option.weight ?? 1), 0);
  let roll = rng() * total;
  for (const option of options) {
    roll -= option.weight ?? 1;
    if (roll < 0) return option;
  }
  return options[options.length - 1];
}
