import { formatMoney } from "../ui/money";
import Phaser from "phaser";
import { sound } from "../audio/sound";
import { battleContent, battleSpriteSheets, damageTypeById, itemById, type BattleLabels, type SpriteRef } from "../battle/content";
import { Battle, type ActorRef, type BattleEvent, type PlayerAction } from "../battle/engine";
import { applyBattleResult, buildBattleSetup, encounterEnemies, ensureStarterKit } from "../battle/session";
import { progressionLabels } from "../progression/content";
import { gameStore } from "../state/store";
import { animateIdle, loadCharacterSheets, sheetKey, useNearestFilter } from "../world/sprites";
import { emit } from "./events";
import { SceneKey } from "./keys";
import { bookLabels, unlockedSpells } from "../codex/book";
import { bookReady } from "./BookScene";

export type BattleStartData = {
  enemyId: string;
  /** Scene to pause during the battle and resume after. Omitted for the ?battle= dev route. */
  returnTo?: SceneKey;
};

const W = 960;
const H = 540;
const FONT = "Nunito, sans-serif";
const STEP_MS = 420;
const DIM = "#5d7177";

type MenuEntry = { label: string; detail?: string; enabled: boolean; run: () => void };

type EnemyView = {
  sprite: Phaser.GameObjects.Sprite;
  hpBar: Phaser.GameObjects.Rectangle;
  hpText: Phaser.GameObjects.Text;
  shieldText: Phaser.GameObjects.Text;
  weakTexts: Phaser.GameObjects.Text[];
  ui: Phaser.GameObjects.Container;
  home: { x: number; y: number };
};

/**
 * Side-view turn-based battle: enemies left, player right (ROADMAP Phase 1).
 * Rules live in battle/engine.ts; this scene only renders and collects input.
 */
/** Where the action menu sits when it fits; renderMenu moves it up/left when it doesn't. */
const MENU_X = 690;
const MENU_Y = 338;

export class BattleScene extends Phaser.Scene {
  private battle!: Battle;
  private data_!: BattleStartData;
  private labels!: BattleLabels;
  private enemyViews: EnemyView[] = [];
  private playerSprite!: Phaser.GameObjects.Sprite;
  private playerHpBar!: Phaser.GameObjects.Rectangle;
  /**
   * What the bars show. The engine resolves a whole round at once (the player's action and the
   * enemies' replies), so its live state is already at the end of the round while the events are
   * still playing. The bars follow the events instead.
   */
  private shown!: { hp: number; energy: number; enemies: Array<{ hp: number; shield: number; broken: boolean }> };
  private playerHpText!: Phaser.GameObjects.Text;
  private energyPips: Phaser.GameObjects.Rectangle[] = [];
  private turnStrip!: Phaser.GameObjects.Container;
  private banner!: Phaser.GameObjects.Text;
  private menu!: Phaser.GameObjects.Container;
  private menuEntries: MenuEntry[] = [];
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private menuIndex = 0;
  private menuStack: (() => MenuEntry[])[] = [];
  private targeting?: { onPick: (target: number) => void; index: number };
  private targetMarker!: Phaser.GameObjects.Text;
  private busy = false;

  constructor() {
    super(SceneKey.Battle);
  }

  init(data: BattleStartData): void {
    this.data_ = data;
    this.labels = battleContent.labels;
    this.enemyViews = [];
    this.energyPips = [];
    this.menuStack = [];
    this.targeting = undefined;
    this.busy = false;
  }

  preload(): void {
    loadCharacterSheets(this, battleSpriteSheets());
  }

  create(): void {
    useNearestFilter(this, battleSpriteSheets());
    if (this.data_.returnTo) this.scene.pause(this.data_.returnTo);
    sound.enterBattle(this.data_.enemyId);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sound.leaveBattle());

    ensureStarterKit(gameStore);
    this.battle = new Battle(buildBattleSetup(this.data_.enemyId, gameStore.state));
    this.shown = {
      hp: this.battle.player.hp,
      energy: this.battle.player.energy,
      enemies: this.battle.enemies.map((enemy) => ({ hp: enemy.hp, shield: enemy.shield, broken: enemy.broken })),
    };

    this.drawBackdrop();
    this.createEnemies();
    this.createPlayer();
    this.turnStrip = this.add.container(0, 0);
    this.banner = this.add
      .text(W / 2, 96, "", { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#f0d7c2", stroke: "#10191c", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(50);
    this.targetMarker = this.add
      .text(0, 0, "▼", { fontFamily: FONT, fontSize: "22px", color: "#e8a417", stroke: "#10191c", strokeThickness: 4 })
      .setOrigin(0.5)
      .setVisible(false)
      .setDepth(40);
    this.menu = this.add.container(MENU_X, MENU_Y).setDepth(30);

    const keyboard = this.input.keyboard;
    // Capture so arrows/Space drive the menu instead of scrolling the page.
    keyboard?.addCapture("UP,DOWN,LEFT,RIGHT,SPACE,ENTER,BACKSPACE");
    keyboard?.on("keydown-UP", () => this.moveCursor(-1));
    keyboard?.on("keydown-DOWN", () => this.moveCursor(1));
    keyboard?.on("keydown-LEFT", () => this.moveCursor(-1));
    keyboard?.on("keydown-RIGHT", () => this.moveCursor(1));
    keyboard?.on("keydown-W", () => this.moveCursor(-1));
    keyboard?.on("keydown-S", () => this.moveCursor(1));
    keyboard?.on("keydown-A", () => this.moveCursor(-1));
    keyboard?.on("keydown-D", () => this.moveCursor(1));
    keyboard?.on("keydown-ENTER", () => this.confirm());
    keyboard?.on("keydown-SPACE", () => this.confirm());
    keyboard?.on("keydown-ESC", () => this.back());
    keyboard?.on("keydown-BACKSPACE", () => this.back());

    void this.play(this.battle.start());
  }

  // ---- layout -------------------------------------------------------------

  private createEnemies(): void {
    const enemies = encounterEnemies(this.data_.enemyId);
    const slots = [[{ x: 250, y: 250 }], [{ x: 200, y: 185 }, { x: 320, y: 345 }], [{ x: 190, y: 160 }, { x: 330, y: 270 }, { x: 190, y: 385 }]][
      Math.min(enemies.length, 3) - 1
    ];
    enemies.forEach((enemy, index) => {
      const home = slots[index] ?? { x: 250, y: 250 };
      // DawnLike creatures face left; flip them to face the player on the right.
      const sprite = this.makeSprite(enemy.sprite, home.x, home.y, enemy.boss ? 8 : 5).setFlipX(true);
      sprite.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.pickTarget(index));
      const ui = this.add.container(home.x, home.y + (enemy.boss ? 78 : 52));
      const name = this.add.text(0, 0, enemy.name, { fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: "#eaf3f3", stroke: "#10191c", strokeThickness: 4 }).setOrigin(0.5, 0);
      const hpBack = this.add.rectangle(-60, 24, 120, 8, 0x18272a).setOrigin(0, 0.5).setStrokeStyle(1, 0x4b5d61);
      const hpBar = this.add.rectangle(-60, 24, 120, 8, 0xa43d37).setOrigin(0, 0.5);
      const hpText = this.add.text(66, 24, "", { fontFamily: FONT, fontSize: "12px", color: "#d8e2de" }).setOrigin(0, 0.5);
      const shieldText = this.add
        .text(-74, 24, "", { fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#10191c", backgroundColor: "#9bb9c3", padding: { x: 5, y: 1 } })
        .setOrigin(1, 0.5);
      const weakTexts = enemy.weaknesses.map((_, slot, all) =>
        this.add
          .text((slot - (all.length - 1) / 2) * 66, 42, "?", { fontFamily: FONT, fontSize: "13px", fontStyle: "bold", color: DIM, backgroundColor: "#0e1a1d", padding: { x: 6, y: 2 } })
          .setOrigin(0.5, 0),
      );
      ui.add([name, hpBack, hpBar, hpText, shieldText, ...weakTexts]);
      this.enemyViews.push({ sprite, hpBar, hpText, shieldText, weakTexts, ui, home });
    });
    this.refreshEnemies();
  }

  private createPlayer(): void {
    this.playerSprite = this.makeSprite(battleContent.player.sprite, 760, 220, 5);
    const x = 690;
    this.add.text(x, 272, battleContent.player.name, { fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: "#eaf3f3" });
    this.add.rectangle(x, 300, 160, 10, 0x18272a).setOrigin(0, 0.5).setStrokeStyle(1, 0x4b5d61);
    this.playerHpBar = this.add.rectangle(x, 300, 160, 10, 0x1f9a62).setOrigin(0, 0.5);
    this.playerHpText = this.add.text(x + 168, 300, "", { fontFamily: FONT, fontSize: "13px", color: "#d8e2de" }).setOrigin(0, 0.5);
    this.add.text(x, 318, this.labels.energy, { fontFamily: FONT, fontSize: "11px", color: "#9bb9c3" });
    for (let pip = 0; pip < this.battle.player.maxEnergy; pip += 1) {
      this.energyPips.push(this.add.rectangle(x + 60 + pip * 16, 325, 11, 11, 0xe8a417).setOrigin(0, 0.5));
    }
    this.refreshPlayer();
  }

  private makeSprite(ref: SpriteRef, x: number, y: number, scale: number): Phaser.GameObjects.Sprite {
    const sprite = this.add.sprite(x, y, sheetKey(ref.sheet), ref.frame).setScale(scale);
    animateIdle(this, sprite, ref);
    return sprite;
  }

  private drawBackdrop(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0d1d21, 0x0d1d21, 0x223836, 0x223836);
    g.fillRect(0, 0, W, H);
    g.fillStyle(0x111d20, 0.9);
    g.fillPoints(
      [
        [0, 300], [150, 235], [290, 305], [450, 220], [660, 290], [820, 215], [960, 290], [960, 540], [0, 540],
      ].map(([x, y]) => new Phaser.Geom.Point(x, y)),
      true,
    );
    g.fillStyle(0x0b1417, 0.75);
    g.fillRect(0, 470, W, 70);
    const fog = this.add.ellipse(380, 420, 560, 90, 0xb9c9c4, 0.08);
    this.tweens.add({ targets: fog, x: 560, alpha: 0.15, duration: 5200, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    const light = this.add.circle(520, 452, 12, 0xe8a417, 0.8);
    this.add.circle(520, 452, 30, 0xe8a417, 0.12);
    this.tweens.add({ targets: light, alpha: { from: 0.45, to: 0.95 }, scale: { from: 0.9, to: 1.12 }, duration: 180, yoyo: true, repeat: -1, repeatDelay: 100 });
  }

  // ---- refresh ------------------------------------------------------------

  private refreshEnemies(): void {
    this.battle.enemies.forEach((enemy, index) => {
      const view = this.enemyViews[index];
      if (!view) return;
      const shown = this.shown.enemies[index] ?? enemy;
      view.hpBar.width = 120 * (shown.hp / enemy.def.hp);
      view.hpText.setText(`${shown.hp}`);
      view.shieldText.setText(shown.broken ? "✕" : `${shown.shield}`);
      view.shieldText.setBackgroundColor(shown.broken ? "#a43d37" : "#9bb9c3");
      enemy.weaknesses.forEach((type, slot) => {
        const text = view.weakTexts[slot];
        const def = type ? damageTypeById.get(type) : undefined;
        text?.setText(def ? def.name : "?").setColor(def ? def.color : DIM);
      });
    });
  }

  private refreshPlayer(): void {
    const { maxHp } = this.battle.player;
    const { hp, energy } = this.shown;
    this.playerHpBar.width = 160 * (hp / maxHp);
    this.playerHpBar.setFillStyle(hp / maxHp < 0.3 ? 0xa43d37 : 0x1f9a62);
    this.playerHpText.setText(`${hp} / ${maxHp}`);
    this.energyPips.forEach((pip, index) => pip.setFillStyle(index < energy ? 0xe8a417 : 0x2a3a3d));
  }

  private refreshTurnStrip(): void {
    this.turnStrip.removeAll(true);
    const label = this.add.text(20, 14, `${this.labels.round} ${this.battle.currentRound}`, { fontFamily: FONT, fontSize: "13px", fontStyle: "bold", color: "#9bb9c3" });
    this.turnStrip.add(label);
    let x = 110;
    this.battle.upcoming(8).forEach((actor, index) => {
      const isPlayer = actor === "player";
      const name = isPlayer ? battleContent.player.name : (this.battle.enemies[actor]?.def.name ?? "?");
      const tag = this.add.text(x, 12, name, {
        fontFamily: FONT,
        fontSize: "13px",
        fontStyle: "bold",
        color: isPlayer ? "#10191c" : "#eaf3f3",
        backgroundColor: isPlayer ? "#e8a417" : "#3a2a28",
        padding: { x: 7, y: 3 },
      });
      if (index === 0) tag.setScale(1.12);
      this.turnStrip.add(tag);
      x += tag.displayWidth + 8;
    });
  }

  // ---- event playback -----------------------------------------------------

  private async play(events: BattleEvent[]): Promise<void> {
    this.busy = true;
    this.hideMenu();
    for (const event of events) await this.show(event);
    // After the events the shown state equals the engine's; sync anyway so nothing can drift.
    this.shown = {
      hp: this.battle.player.hp,
      energy: this.battle.player.energy,
      enemies: this.battle.enemies.map((enemy) => ({ hp: enemy.hp, shield: enemy.shield, broken: enemy.broken })),
    };
    this.refreshPlayer();
    this.refreshEnemies();
    this.refreshTurnStrip();
    this.busy = false;
    if (this.battle.outcome) this.showResult();
    else if (this.battle.isPlayerTurn) this.openMenu(() => this.rootMenu());
  }

  /** Moves the shown bars to the moment this event happened. */
  private track(event: BattleEvent): void {
    const shown = this.shown;
    switch (event.type) {
      case "damage":
        if (event.target === "player") shown.hp = event.hp;
        else if (shown.enemies[event.target]) shown.enemies[event.target].hp = event.hp;
        return;
      case "heal":
        shown.hp = event.hp;
        return;
      case "energy":
        shown.energy = event.energy;
        return;
      case "shield":
        if (shown.enemies[event.enemy]) shown.enemies[event.enemy].shield = event.shield;
        return;
      case "break":
        if (shown.enemies[event.enemy]) Object.assign(shown.enemies[event.enemy], { broken: true, shield: 0 });
        return;
      case "recover":
        if (shown.enemies[event.enemy]) Object.assign(shown.enemies[event.enemy], { broken: false, shield: event.shield });
        return;
      default:
        return;
    }
  }

  private async show(event: BattleEvent): Promise<void> {
    this.track(event);
    switch (event.type) {
      case "round":
      case "energy":
        this.refreshPlayer();
        this.refreshTurnStrip();
        return;
      case "turn":
        this.refreshTurnStrip();
        if (event.actor === "player") this.flash(this.labels.yourTurn, "#e8a417");
        return;
      case "use":
        this.flash(event.name, typeColor(event.damageType));
        await this.lunge(event.actor);
        return;
      case "damage":
        this.floatNumber(event.target, `−${event.amount}`, event.weakness ? "#e8a417" : "#ffffff");
        this.hitFlash(event.target);
        this.refreshEnemies();
        this.refreshPlayer();
        await this.wait(STEP_MS * 0.6);
        return;
      case "reveal":
        this.refreshEnemies();
        this.flash(this.labels.weakness, "#e8a417");
        await this.wait(STEP_MS);
        return;
      case "shield":
        this.refreshEnemies();
        return;
      case "break":
        this.refreshEnemies();
        this.cameras.main.shake(260, 0.012);
        this.flash(this.labels.break, "#ffb4ae", 38);
        this.enemyViews[event.enemy]?.sprite.setTint(0x8899aa);
        await this.wait(STEP_MS * 1.4);
        return;
      case "stunned":
        this.floatNumber(event.enemy, this.labels.stunned, "#9bb9c3");
        await this.wait(STEP_MS);
        return;
      case "recover":
        this.enemyViews[event.enemy]?.sprite.clearTint();
        this.refreshEnemies();
        this.floatNumber(event.enemy, this.labels.recover, "#9bb9c3");
        await this.wait(STEP_MS);
        return;
      case "defeated":
        if (event.target !== "player") {
          const view = this.enemyViews[event.target];
          if (view) this.tweens.add({ targets: [view.sprite, view.ui], alpha: 0, duration: 500 });
        }
        await this.wait(STEP_MS);
        return;
      case "heal":
        this.floatNumber("player", `+${event.amount}`, "#76d2a4");
        this.refreshPlayer();
        await this.wait(STEP_MS);
        return;
      case "defend":
        this.flash(this.labels.defend, "#9bb9c3");
        await this.wait(STEP_MS * 0.6);
        return;
      case "flee":
        if (!event.success) {
          this.flash(this.labels.fleeFailed, "#ffb4ae");
          await this.wait(STEP_MS);
        }
        return;
      case "end":
        return;
    }
  }

  private flash(text: string, color: string, size = 30): void {
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setColor(color).setFontSize(size).setAlpha(1).setScale(1);
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 700, duration: 400 });
  }

  private async lunge(actor: ActorRef): Promise<void> {
    const sprite = actor === "player" ? this.playerSprite : this.enemyViews[actor]?.sprite;
    if (!sprite) return;
    const dx = actor === "player" ? -40 : 40;
    await new Promise<void>((resolve) =>
      this.tweens.add({ targets: sprite, x: sprite.x + dx, duration: 120, yoyo: true, ease: "Quad.easeOut", onComplete: () => resolve() }),
    );
    await this.wait(STEP_MS * 0.3);
  }

  private hitFlash(target: ActorRef): void {
    const sprite = target === "player" ? this.playerSprite : this.enemyViews[target]?.sprite;
    if (!sprite) return;
    this.tweens.add({ targets: sprite, alpha: 0.25, duration: 70, yoyo: true, repeat: 1 });
  }

  private floatNumber(target: ActorRef, text: string, color: string): void {
    const sprite = target === "player" ? this.playerSprite : this.enemyViews[target]?.sprite;
    if (!sprite) return;
    const label = this.add
      .text(sprite.x, sprite.y - sprite.displayHeight / 2 - 6, text, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color, stroke: "#10191c", strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(45);
    this.tweens.add({ targets: label, y: label.y - 34, alpha: 0, delay: 350, duration: 650, onComplete: () => label.destroy() });
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  // ---- menu ---------------------------------------------------------------

  private rootMenu(): MenuEntry[] {
    const p = this.battle.player;
    const anyItems = this.itemEntries().length > 0;
    return [
      { label: this.labels.attack, enabled: true, run: () => this.openMenu(() => this.weaponMenu()) },
      { label: this.labels.skill, detail: `${p.energy}`, enabled: true, run: () => this.openMenu(() => this.skillMenu()) },
      { label: this.labels.item, enabled: anyItems, run: () => this.openMenu(() => this.itemEntries()) },
      { label: this.labels.defend, enabled: true, run: () => this.submit({ kind: "defend" }) },
      {
        label: this.labels.flee,
        detail: this.canFlee() ? undefined : this.labels.cannotFlee,
        enabled: this.canFlee(),
        run: () => this.submit({ kind: "flee" }),
      },
    ];
  }

  private weaponMenu(): MenuEntry[] {
    return buildBattleSetup(this.data_.enemyId, gameStore.state).player.weapons.map((weapon) => ({
      label: weapon.name,
      // "Miecz · Miecz" says nothing: show the damage type only when it differs from the name.
      detail: [damageTypeById.get(weapon.type)?.name].find((type) => type && type !== weapon.name),
      enabled: true,
      run: () => this.chooseTarget((target) => this.submit({ kind: "attack", weaponId: weapon.id, target })),
    }));
  }

  private skillMenu(): MenuEntry[] {
    const energy = this.battle.player.energy;
    // The battle's own list: the base skills plus spells unlocked in the Księga Słów (src/codex/book.ts).
    const spellIds = new Set(unlockedSpells(gameStore.state).map((spell) => spell.id));
    return this.battle.skills.map((skill) => {
      const cost = skill.cost ?? 0;
      return {
        label: spellIds.has(skill.id) && bookReady() ? `${skill.name} · ${bookLabels.spellTag}` : skill.name,
        detail: `${damageTypeById.get(skill.type)?.name ?? ""} · ${cost}`,
        enabled: cost <= energy,
        run: () => this.chooseTarget((target) => this.submit({ kind: "skill", skillId: skill.id, target })),
      };
    });
  }

  private itemEntries(): MenuEntry[] {
    return Object.keys(gameStore.state.inventory)
      .filter((id) => itemById.get(id)?.kind === "consumable" && this.battle.itemCount(id) > 0)
      .map((id) => ({
        label: itemById.get(id)?.name ?? id,
        detail: `×${this.battle.itemCount(id)}`,
        enabled: true,
        run: () => this.submit({ kind: "item", itemId: id }),
      }));
  }

  private canFlee(): boolean {
    return !encounterEnemies(this.data_.enemyId).some((enemy) => enemy.boss);
  }

  private openMenu(build: () => MenuEntry[]): void {
    this.menuStack.push(build);
    this.renderMenu(build());
  }

  private renderMenu(entries: MenuEntry[]): void {
    this.targeting = undefined;
    this.targetMarker.setVisible(false);
    this.menu.removeAll(true);
    // In a submenu "Wróć" is the last entry, so the cursor (arrows/WASD) can reach it.
    if (this.menuStack.length > 1) entries = [...entries, { label: `← ${this.labels.back}`, enabled: true, run: () => this.back() }];
    this.menuEntries = entries;
    this.menuIndex = Math.max(0, entries.findIndex((entry) => entry.enabled));
    const height = 24 + entries.length * 30;
    const frame = this.add.rectangle(0, 0, 250, height, 0x10191c, 0.92).setOrigin(0).setStrokeStyle(2, 0xc3a97a);
    this.menu.add(frame);
    this.menuTexts = entries.map((entry, index) => {
      const text = this.add
        .text(16, 12 + index * 30, entryText(entry), { fontFamily: FONT, fontSize: "17px", color: entry.enabled ? "#eaf3f3" : DIM })
        .setInteractive({ useHandCursor: entry.enabled });
      text.on("pointerover", () => entry.enabled && this.setCursor(index));
      text.on("pointerdown", () => {
        if (!entry.enabled || this.busy) return;
        this.setCursor(index);
        entry.run();
      });
      this.menu.add(text);
      return text;
    });
    // Long lists (Księga spells) grow upwards and wide labels widen the box, so it stays on screen.
    const width = Math.max(250, ...this.menuTexts.map((text) => text.width + 52)); // + room for the "▶ " cursor
    frame.setSize(width, height);
    this.menu.setPosition(Math.min(MENU_X, this.scale.width - 8 - width), Math.min(MENU_Y, this.scale.height - 8 - height));
    this.menu.setVisible(true);
    this.setCursor(this.menuIndex);
  }

  private setCursor(index: number): void {
    this.menuIndex = index;
    this.menuTexts.forEach((text, i) => {
      const entry = this.menuEntries[i];
      text.setText(`${i === index ? "▶ " : "  "}${entryText(entry)}`);
      text.setColor(!entry.enabled ? DIM : i === index ? "#e8a417" : "#eaf3f3");
    });
  }

  private moveCursor(delta: number): void {
    if (this.busy) return;
    if (this.targeting) {
      const alive = this.aliveTargets();
      const at = alive.indexOf(this.targeting.index);
      this.targeting.index = alive[(at + delta + alive.length) % alive.length];
      this.placeTargetMarker();
      return;
    }
    if (!this.menu.visible || this.menuEntries.length === 0) return;
    let index = this.menuIndex;
    for (let step = 0; step < this.menuEntries.length; step += 1) {
      index = (index + delta + this.menuEntries.length) % this.menuEntries.length;
      if (this.menuEntries[index].enabled) break;
    }
    this.setCursor(index);
  }

  private confirm(): void {
    if (this.busy) return;
    if (this.targeting) {
      this.targeting.onPick(this.targeting.index);
      return;
    }
    const entry = this.menuEntries[this.menuIndex];
    if (this.menu.visible && entry?.enabled) entry.run();
  }

  private back(): void {
    if (this.busy) return;
    if (this.targeting) {
      this.targeting = undefined;
      this.targetMarker.setVisible(false);
      const current = this.menuStack[this.menuStack.length - 1];
      if (current) this.renderMenu(current());
      return;
    }
    if (this.menuStack.length <= 1) return;
    this.menuStack.pop();
    const previous = this.menuStack[this.menuStack.length - 1];
    if (previous) this.renderMenu(previous());
  }

  private aliveTargets(): number[] {
    return this.battle.enemies.flatMap((enemy, index) => (enemy.alive ? [index] : []));
  }

  private chooseTarget(onPick: (target: number) => void): void {
    const alive = this.aliveTargets();
    if (alive.length === 1) {
      onPick(alive[0]);
      return;
    }
    this.targeting = { onPick, index: alive[0] };
    this.flash(this.labels.chooseTarget, "#eaf3f3", 22);
    this.placeTargetMarker();
  }

  private pickTarget(index: number): void {
    if (this.busy || !this.targeting || !this.battle.enemies[index]?.alive) return;
    this.targeting.onPick(index);
  }

  private placeTargetMarker(): void {
    const view = this.targeting ? this.enemyViews[this.targeting.index] : undefined;
    if (!view) return;
    this.targetMarker.setPosition(view.sprite.x, view.sprite.y - view.sprite.displayHeight / 2 - 18).setVisible(true);
  }

  private hideMenu(): void {
    this.menu.setVisible(false);
    this.targetMarker.setVisible(false);
  }

  private submit(action: PlayerAction): void {
    if (this.busy || !this.battle.isPlayerTurn) return;
    this.targeting = undefined;
    this.menuStack = [];
    void this.play(this.battle.act(action));
  }

  // ---- end ----------------------------------------------------------------

  private showResult(): void {
    const result = this.battle.result;
    // Saved as soon as the result shows, so closing the tab here keeps the rewards.
    const summary = applyBattleResult(gameStore, result);
    const title = { won: this.labels.won, lost: this.labels.lost, fled: this.labels.fled }[result.outcome];
    const lines: string[] = [];
    if (result.outcome === "won") {
      lines.push(`${this.labels.reward}: +${result.xp} XP, +${formatMoney(result.gold)}`);
      const loot = Object.entries(result.loot).map(([id, count]) => `${itemById.get(id)?.name ?? id}${count > 1 ? ` ×${count}` : ""}`);
      if (loot.length > 0) lines.push(`${this.labels.loot}: ${loot.join(", ")}`);
    }
    const levelUp = summary.levelUp;
    const panelHeight = levelUp ? 250 : 190;
    const panel = this.add.container(W / 2, H / 2).setDepth(60);
    panel.add(this.add.rectangle(0, 0, 440, panelHeight, 0x10191c, 0.95).setStrokeStyle(2, 0xc3a97a));
    panel.add(this.add.text(0, -panelHeight / 2 + 37, title, { fontFamily: FONT, fontSize: "32px", fontStyle: "bold", color: result.outcome === "won" ? "#e8a417" : "#eaf3f3" }).setOrigin(0.5));
    panel.add(this.add.text(0, levelUp ? -44 : -6, lines.join("\n"), { fontFamily: FONT, fontSize: "17px", color: "#eaf3f3", align: "center" }).setOrigin(0.5));
    if (levelUp) {
      const stats = progressionLabels.stats;
      const changes = (["maxHp", "attack", "defence", "speed"] as const)
        .filter((key) => levelUp.after[key] !== levelUp.before[key])
        .map((key) => `${stats[key]} ${levelUp.after[key]}`);
      const heading = this.add
        .text(0, 6, progressionLabels.levelUp.replace("{level}", String(levelUp.to)), { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#e8a417", stroke: "#10191c", strokeThickness: 4 })
        .setOrigin(0.5);
      panel.add(heading);
      panel.add(this.add.text(0, 38, changes.join("  ·  "), { fontFamily: FONT, fontSize: "15px", color: "#d8e2de", align: "center" }).setOrigin(0.5));
      this.tweens.add({ targets: heading, scale: { from: 0.6, to: 1 }, duration: 380, ease: "Back.easeOut" });
    }
    const button = this.add
      .text(0, panelHeight / 2 - 33, `▶ ${this.labels.continue}`, { fontFamily: FONT, fontSize: "19px", fontStyle: "bold", color: "#e8a417" })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    panel.add(button);

    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      emit(this.game, "battle:ended", this.data_.enemyId, result.outcome);
      if (this.data_.returnTo) {
        this.scene.resume(this.data_.returnTo);
        this.scene.stop();
      } else {
        // Dev route (?battle=…): fight again.
        this.scene.restart(this.data_);
      }
    };
    button.on("pointerdown", finish);
    this.input.keyboard?.once("keydown-ENTER", finish);
    this.input.keyboard?.once("keydown-SPACE", finish);
  }
}

function entryText(entry: MenuEntry): string {
  return entry.detail ? `${entry.label}  ·  ${entry.detail}` : entry.label;
}

function typeColor(type: string | undefined): string {
  return (type && damageTypeById.get(type)?.color) || "#f0d7c2";
}
