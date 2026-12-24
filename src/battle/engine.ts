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
 * - Party (docs/plans/party-battles.md): up to 2 companions fight beside the hero, each with
 *   their own HP, energy, weapon and skills, and their own turns (ties: hero, companions, enemies).
 *   Enemies pick a standing member weighted by `threat`. A member at 0 HP is knocked out; the
 *   battle is lost only when the whole party is down. One bag of items, usable on any standing member.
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
  /** Takes the target's grosze (rolled from its range), once per enemy; kept on a win or a flight (Sroka). */
  steals?: boolean;
  /** Lowers the target's attack by `attack` for `rounds` rounds, this one counting (Sroka's sand). */
  weakens?: { attack: number; rounds: number };
};

/** A two-person skill: the hero uses it with a standing companion; both pay the cost; both attacks count. */
export type ComboDef = AttackDef & { with: string; breaks?: boolean; description?: string };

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

/** A Song power (a relic's verse): the hero's, once per battle; stuns every enemy for `rounds` rounds (this one counts). */
/**
 * A Song power. rounds: every enemy is dazed for that many rounds (the bell). light: a burst of Light of that power
 * strikes every enemy (the amber heart: weaknesses count and chip shields). A song may do either or both.
 */
export type SongDef = { id: string; name: string; rounds?: number; light?: number };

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
  /** How likely enemies are to pick this member (default 1). */
  threat?: number;
  /** Combo skills (the hero's; unlocked by trust). */
  combos?: ComboDef[];
  /** Song powers from the relics he holds (the hero's; each once per battle). */
  songs?: SongDef[];
};

/** A companion (content/companions.json): like the hero, but no items of their own (the bag is shared). */
export type CompanionSetup = Omit<PlayerSetup, "items" | "modifiers" | "combos" | "songs"> & { id: string };

/** The hero's id among party members. */
export const HERO = "player";

export type BattleSetup = {
  player: PlayerSetup;
  /** Up to 2 companions, in party order. */
  companions?: CompanionSetup[];
  enemies: EnemyDef[];
  /** Weaknesses already discovered in earlier fights, as "enemyId:damageType". */
  knownWeaknesses: ReadonlySet<string>;
  canFlee: boolean;
  fleeChance?: number;
};

/** A party member id ("player" = the hero, or a companion's id) or an enemy index. */
export type ActorRef = string | number;

/** What the party member whose turn it is does. */
export type PlayerAction =
  | { kind: "attack"; weaponId: string; target: number }
  | { kind: "skill"; skillId: string; target: number }
  /** The hero's turn only: a combo with a standing companion. */
  | { kind: "combo"; comboId: string; target: number }
  /** The hero's turn only: a Song power, once per battle. */
  | { kind: "song"; songId: string }
  /** target: the party member to use it on (default: whoever's turn it is). */
  | { kind: "item"; itemId: string; target?: string }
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
  /** A Song power stunned this enemy (its shield stays). */
  | { type: "dazed"; enemy: number }
  /** A thief's skill took this many grosze from the enemy. */
  | { type: "steal"; enemy: number; gold: number }
  /** The enemy's attack is lowered for a while. */
  | { type: "weakened"; enemy: number }
  | { type: "recover"; enemy: number; shield: number }
  | { type: "defeated"; target: ActorRef }
  | { type: "heal"; target: string; amount: number; hp: number }
  | { type: "energy"; actor: string; energy: number }
  | { type: "defend"; actor: string }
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
  /** A Song power's stun: turns are skipped while round <= this (the shield stays up). */
  dazedUntilRound: number;
  /** Already robbed (steals work once per enemy). */
  robbed: boolean;
  /** Attack lowered by `weakenedBy` while round <= this. */
  weakenedUntilRound: number;
  weakenedBy: number;
  revealed: Set<DamageTypeId>;
};

type MemberState = {
  id: string;
  def: PlayerSetup | CompanionSetup;
  hp: number;
  energy: number;
  defending: boolean;
};

export type MemberView = {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  defending: boolean;
  /** Knocked out (0 HP): no turns, not targeted. */
  out: boolean;
};

type TurnEntry = { actor: ActorRef; speed: number };

export class Battle {
  private readonly rng: Rng;
  private readonly setup: BattleSetup;
  private readonly enemyStates: EnemyState[];
  /** The hero first, then companions in party order. */
  private readonly members: MemberState[];
  private readonly itemCounts = new Map<string, number>();
  private readonly itemsUsed: Record<string, number> = {};
  private readonly newlyRevealed: string[] = [];
  private readonly songsUsed = new Set<string>();
  private round = 0;
  private queue: TurnEntry[] = [];
  private current: ActorRef | undefined;
  private finished: BattleOutcome | undefined;
  private rewards?: Pick<BattleResult, "xp" | "gold" | "loot">;
  /** Grosze stolen during the fight (kept unless the battle is lost). */
  private stolenGold = 0;

  /** The skills of whoever's turn it is (the hero's: base skills plus unlocked spells). */
  get skills(): readonly AttackDef[] {
    return this.activeMember().def.skills;
  }

  /** The hero's combos, and whether each can be used now (on the hero's turn, partner standing, both with the energy). */
  get combos(): { def: ComboDef; partner: string; usable: boolean }[] {
    return (this.setup.player.combos ?? []).map((def) => {
      const partner = this.member(def.with);
      return { def, partner: partner?.def.name ?? def.with, usable: this.comboUsable(def) };
    });
  }

  private comboUsable(def: ComboDef): boolean {
    const hero = this.members[0];
    const partner = this.member(def.with);
    const cost = def.cost ?? 0;
    return this.current === HERO && !!partner && partner.hp > 0 && hero.energy >= cost && partner.energy >= cost;
  }

  /** The hero's Song powers, and whether each can be used now (his turn, not yet used this battle). */
  get songs(): { def: SongDef; usable: boolean }[] {
    return (this.setup.player.songs ?? []).map((def) => ({ def, usable: this.current === HERO && !this.songsUsed.has(def.id) }));
  }

  /** The weapons of whoever's turn it is (the hero's: main weapon, then the bow). */
  get weapons(): readonly AttackDef[] {
    return this.activeMember().def.weapons;
  }

  constructor(setup: BattleSetup, rng: Rng = Math.random) {
    if (setup.enemies.length === 0) throw new Error("A battle needs at least one enemy.");
    const companions = setup.companions ?? [];
    if (companions.length > 2) throw new Error("A party has at most 2 companions.");
    const ids = new Set([HERO, ...companions.map((companion) => companion.id)]);
    if (ids.size !== companions.length + 1) throw new Error("Party member ids must be unique and not \"player\".");
    this.setup = setup;
    this.rng = rng;
    this.members = [{ id: HERO, def: setup.player }, ...companions.map((def) => ({ id: def.id, def }))].map(({ id, def }) => ({
      id,
      def,
      hp: Math.min(def.hp, def.maxHp),
      energy: Math.min(def.energy, def.maxEnergy),
      defending: false,
    }));
    for (const { def, count } of setup.player.items) this.itemCounts.set(def.id, count);
    this.enemyStates = setup.enemies.map((def) => ({
      def,
      hp: def.hp,
      shield: def.shield,
      broken: false,
      brokenUntilRound: 0,
      dazedUntilRound: 0,
      robbed: false,
      weakenedUntilRound: 0,
      weakenedBy: 0,
      revealed: new Set(def.weaknesses.filter((type) => setup.knownWeaknesses.has(`${def.id}:${type}`))),
    }));
  }

  // ---- read-only views for the scene ------------------------------------

  /** True while a party member (the hero or a companion) waits for an action. */
  get isPlayerTurn(): boolean {
    return typeof this.current === "string" && !this.finished;
  }

  /** The party member whose turn it is. */
  get active(): string | undefined {
    return typeof this.current === "string" && !this.finished ? this.current : undefined;
  }

  get outcome(): BattleOutcome | undefined {
    return this.finished;
  }

  get currentRound(): number {
    return this.round;
  }

  /** The hero. */
  get player(): MemberView {
    return this.view(this.members[0]);
  }

  /** The hero, then the companions. */
  get party(): MemberView[] {
    return this.members.map((member) => this.view(member));
  }

  /** The party member whose turn it is (the hero between turns). */
  get actor(): MemberView {
    return this.view(this.activeMember());
  }

  private view(member: MemberState): MemberView {
    const { def } = member;
    return {
      id: member.id,
      name: def.name,
      hp: member.hp,
      maxHp: def.maxHp,
      energy: member.energy,
      maxEnergy: def.maxEnergy,
      defending: member.defending,
      out: member.hp <= 0,
    };
  }

  private activeMember(): MemberState {
    return (typeof this.current === "string" && this.member(this.current)) || this.members[0];
  }

  private member(id: string): MemberState | undefined {
    return this.members.find((member) => member.id === id);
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
    const hero = this.members[0].hp;
    return {
      outcome: this.finished,
      // A knocked-out hero in a won (or fled) fight gets up with 1 HP.
      playerHp: this.finished === "lost" ? hero : Math.max(1, hero),
      xp: this.rewards?.xp ?? 0,
      gold: (this.rewards?.gold ?? 0) + (this.finished === "lost" ? 0 : this.stolenGold),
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

  /** Applies the active member's action, then runs turns until a party member's next turn or the end. */
  act(action: PlayerAction): BattleEvent[] {
    if (!this.isPlayerTurn) throw new Error("It is not the player's turn.");
    const events: BattleEvent[] = [];
    this.playerAction(this.activeMember(), action, events);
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
      if (typeof actor === "string") {
        const member = this.member(actor);
        if (!member || member.hp <= 0) continue;
        this.current = actor;
        member.defending = false;
        member.energy = Math.min(member.def.maxEnergy, member.energy + 1);
        events.push({ type: "turn", actor }, { type: "energy", actor, energy: member.energy });
        return;
      }
      const enemy = this.enemyStates[actor];
      if (!enemy || enemy.hp <= 0) continue;
      this.current = actor;
      events.push({ type: "turn", actor });
      if ((enemy.broken && this.round <= enemy.brokenUntilRound) || this.round <= enemy.dazedUntilRound) {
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
    for (const member of this.members) if (member.hp > 0) entries.push({ actor: member.id, speed: member.def.speed });
    this.enemyStates.forEach((enemy, index) => {
      if (enemy.hp <= 0) return;
      const actions = Math.max(1, enemy.def.actionsPerRound ?? 1);
      // Extra actions come later in the round: speed, speed/2, speed/3…
      for (let n = 1; n <= actions; n += 1) entries.push({ actor: index, speed: enemy.def.speed / n });
    });
    return entries.sort((a, b) => b.speed - a.speed || this.order(a.actor) - this.order(b.actor));
  }

  /** Tie-break in the turn order: the hero, then companions in party order, then enemies. */
  private order(actor: ActorRef): number {
    return typeof actor === "string" ? this.members.findIndex((member) => member.id === actor) - this.members.length : actor;
  }

  private canAct(actor: ActorRef, round: number): boolean {
    if (typeof actor === "string") return (this.member(actor)?.hp ?? 0) > 0;
    const enemy = this.enemyStates[actor];
    if (!enemy || enemy.hp <= 0) return false;
    return !(enemy.broken && round <= enemy.brokenUntilRound) && round > enemy.dazedUntilRound;
  }

  // ---- party ------------------------------------------------------------

  private playerAction(member: MemberState, action: PlayerAction, events: BattleEvent[]): void {
    const def = member.def;
    switch (action.kind) {
      case "attack": {
        const weapon = def.weapons.find((candidate) => candidate.id === action.weaponId);
        if (!weapon) throw new Error(`Unknown weapon: ${action.weaponId}`);
        this.strike(member, weapon, action.target, events);
        return;
      }
      case "skill": {
        const skill = def.skills.find((candidate) => candidate.id === action.skillId);
        if (!skill) throw new Error(`Unknown skill: ${action.skillId}`);
        const cost = skill.cost ?? 0;
        if (cost > member.energy) throw new Error(`Not enough energy for ${skill.id}.`);
        member.energy -= cost;
        events.push({ type: "energy", actor: member.id, energy: member.energy });
        this.strike(member, skill, action.target, events);
        return;
      }
      case "combo": {
        const combo = member.id === HERO ? this.setup.player.combos?.find((candidate) => candidate.id === action.comboId) : undefined;
        if (!combo) throw new Error(`Unknown combo: ${action.comboId}`);
        if (!this.comboUsable(combo)) throw new Error(`Combo ${combo.id} cannot be used now.`);
        const partner = this.member(combo.with) as MemberState;
        const cost = combo.cost ?? 0;
        for (const payer of [member, partner]) {
          payer.energy -= cost;
          events.push({ type: "energy", actor: payer.id, energy: payer.energy });
        }
        this.strike(member, combo, action.target, events, { extraAttack: partner.def.attack, breaks: combo.breaks });
        return;
      }
      case "song": {
        const song = member.id === HERO ? this.setup.player.songs?.find((candidate) => candidate.id === action.songId) : undefined;
        if (!song) throw new Error(`Unknown song: ${action.songId}`);
        if (this.songsUsed.has(song.id)) throw new Error(`Song ${song.id} was already used in this battle.`);
        this.songsUsed.add(song.id);
        events.push({ type: "use", actor: member.id, name: song.name, damageType: "swiatlo" });
        if (song.light) {
          const burst: AttackDef = { id: song.id, name: song.name, type: "swiatlo", power: song.light };
          this.enemyStates.forEach((enemy, index) => {
            if (enemy.hp > 0) this.strike(member, burst, index, events, { announce: false });
          });
        }
        if (song.rounds) {
          this.enemyStates.forEach((enemy, index) => {
            if (enemy.hp <= 0) return;
            enemy.dazedUntilRound = Math.max(enemy.dazedUntilRound, this.round + Math.max(1, song.rounds ?? 1) - 1);
            events.push({ type: "dazed", enemy: index });
          });
        }
        return;
      }
      case "item": {
        const count = this.itemCounts.get(action.itemId) ?? 0;
        const item = this.setup.player.items.find((candidate) => candidate.def.id === action.itemId)?.def;
        if (!item || count < 1) throw new Error(`No ${action.itemId} left.`);
        const target = this.member(action.target ?? member.id);
        if (!target || target.hp <= 0) throw new Error(`Invalid item target: ${action.target}`);
        this.itemCounts.set(item.id, count - 1);
        this.itemsUsed[item.id] = (this.itemsUsed[item.id] ?? 0) + 1;
        events.push({ type: "use", actor: member.id, name: item.name });
        if (item.heal) {
          const before = target.hp;
          // The healing perk is the hero's skill with herbs: it counts when he uses the item.
          const bonus = member.id === HERO ? (this.setup.player.modifiers?.healing ?? 0) : 0;
          target.hp = Math.min(target.def.maxHp, target.hp + Math.round(item.heal * (1 + bonus)));
          events.push({ type: "heal", target: target.id, amount: target.hp - before, hp: target.hp });
        }
        if (item.energy) {
          target.energy = Math.min(target.def.maxEnergy, target.energy + item.energy);
          events.push({ type: "energy", actor: target.id, energy: target.energy });
        }
        return;
      }
      case "defend":
        member.defending = true;
        member.energy = Math.min(def.maxEnergy, member.energy + 1);
        events.push({ type: "defend", actor: member.id }, { type: "energy", actor: member.id, energy: member.energy });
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

  private strike(
    member: MemberState,
    attack: AttackDef,
    target: number,
    events: BattleEvent[],
    { extraAttack = 0, breaks = false, announce = true }: { extraAttack?: number; breaks?: boolean; announce?: boolean } = {},
  ): void {
    const enemy = this.enemyStates[target];
    if (!enemy || enemy.hp <= 0) throw new Error(`Invalid target: ${target}`);
    if (announce) events.push({ type: "use", actor: member.id, name: attack.name, damageType: attack.type });
    const weak = enemy.def.weaknesses.includes(attack.type);
    if (weak && !enemy.revealed.has(attack.type)) {
      enemy.revealed.add(attack.type);
      this.newlyRevealed.push(`${enemy.def.id}:${attack.type}`);
      events.push({ type: "reveal", enemy: target, damageType: attack.type });
    }
    const mods = "modifiers" in member.def ? member.def.modifiers : undefined;
    const hits = Math.max(1, attack.hits ?? 1);
    for (let hit = 0; hit < hits && enemy.hp > 0; hit += 1) {
      const bonus = 1 + (weak ? (mods?.weaknessDamage ?? 0) : 0) + (enemy.broken ? (mods?.brokenDamage ?? 0) : 0);
      const amount = this.damage((attack.power + member.def.attack + extraAttack) * bonus, enemy.def.defence, {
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
    if (attack.steals && !enemy.robbed) {
      enemy.robbed = true;
      const [min, max] = enemy.def.gold;
      const gold = min + Math.floor(this.rng() * (max - min + 1));
      this.stolenGold += gold;
      events.push({ type: "steal", enemy: target, gold });
    }
    if (attack.weakens && enemy.hp > 0) {
      enemy.weakenedBy = Math.max(enemy.weakenedUntilRound >= this.round ? enemy.weakenedBy : 0, attack.weakens.attack);
      enemy.weakenedUntilRound = Math.max(enemy.weakenedUntilRound, this.round + Math.max(1, attack.weakens.rounds) - 1);
      events.push({ type: "weakened", enemy: target });
    }
    // A breaking combo shatters the shield outright, weakness or not.
    if (breaks && enemy.hp > 0 && !enemy.broken) {
      enemy.shield = 0;
      enemy.broken = true;
      enemy.brokenUntilRound = this.round + 1;
      events.push({ type: "shield", enemy: target, shield: 0 }, { type: "break", enemy: target });
    }
  }

  // ---- enemies ----------------------------------------------------------

  private enemyTurn(index: number, enemy: EnemyState, events: BattleEvent[]): void {
    const attack = pickWeighted(enemy.def.attacks, this.rng);
    const target = this.pickTarget();
    events.push({ type: "use", actor: index, name: attack.name, damageType: attack.type });
    const weakened = this.round <= enemy.weakenedUntilRound ? enemy.weakenedBy : 0;
    const amount = this.damage(Math.max(0, attack.power + enemy.def.attack - weakened), target.def.defence, {
      weak: false,
      broken: false,
      defending: target.defending,
    });
    target.hp = Math.max(0, target.hp - amount);
    events.push({ type: "damage", target: target.id, amount, weakness: false, hp: target.hp });
    if (target.hp === 0) events.push({ type: "defeated", target: target.id });
  }

  /** A standing party member, weighted by threat. Alone, no roll (so solo fights replay as before). */
  private pickTarget(): MemberState {
    const standing = this.members.filter((member) => member.hp > 0);
    if (standing.length === 1) return standing[0];
    return pickWeighted(
      standing.map((member) => ({ member, weight: Math.max(0, member.def.threat ?? 1) })),
      this.rng,
    ).member;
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
    if (this.members.every((member) => member.hp <= 0)) this.end("lost", events);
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
