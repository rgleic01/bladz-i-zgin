import Phaser from "phaser";
import { questById } from "../quests/content";
import { questStatus } from "../quests/engine";
import type { QuestPanelData, QuestPanelResult } from "../scenes/QuestPanelScene";
import type { RelicRevealData } from "../scenes/RelicRevealScene";
import { emit } from "../scenes/events";
import { SceneKey } from "../scenes/keys";
import type { TrialData } from "../scenes/TrialScene";
import type { HaggleData } from "../scenes/HaggleScene";
import { buyBack, soldItems } from "../progression/confiscation";
import { pickHaggle, type Haggle } from "../side/haggle";
import { bank, buybackHaggles, chestsByArea, creatures, duelHaggles, readingById, boardReadingsFor, relicByArea, type BoardReading, type ChestsFile, type Creature, type LootEntry, type RelicFile } from "../side/content";
import { boardPlan, chestLoot, creatureSlots, sideFlags } from "../side/plan";
import { grantRewards, rewardList, type Granted } from "../side/rewards";
import { runSeed } from "../side/run";
import { itemsNeeded } from "../side/trial";
import { gameStore } from "../state/store";
import { mapArea, worldContent } from "./content";
import { claimPurse, type DeathMap } from "../death/corpse";
import { deathContent, deathNote } from "../death/content";
import { objectCentre } from "./exits";
import type { SpriteRef } from "../battle/content";
import { allLooks, PAINTED_CHEST, paintedChest, paintedCreature } from "./looks";
import { mapKey as lookSheet, placePerson, playIdle } from "./paintedCharacters";
import { animateIdle, sheetKey } from "./sprites";
import type { MapObject } from "./tiledMap";

const REACH = 24;
const CHEST_SHEET = "Items/Chest0.png";
/** Chest0 frame 0 is the closed wooden chest; its partner sheet Chest1 has the open one. */
const CHEST_OPEN_SHEET = "Items/Chest1.png";

type Placed = { kind: "creature"; creature: Creature; sprite: Phaser.GameObjects.Sprite }
  | { kind: "chest"; object: MapObject; sprite: Phaser.GameObjects.Sprite }
  | { kind: "relic"; stage: number; object: MapObject; glow: Phaser.GameObjects.Arc; figure?: Phaser.GameObjects.Sprite };

/** Sprite sheets the side content needs (load in preload). */
export function sideSheets(): string[] {
  return [...new Set([CHEST_SHEET, ...creatures.map((creature) => creature.sprite.sheet)])];
}

/**
 * Side content in the world (content/area1/SIDE.md): speaking creatures in their
 * slots, whisper-locked chests, the relic gauntlet's next stage, and the notice
 * board's readings. What stands where comes from the run seed.
 */
/** A map whose area has no relic gauntlet. */
const NO_RELIC: RelicFile = { id: "", item: "", name: "", nameEn: "", requires: { flags: [] }, stages: [], outro: [], reward: {}, lore: "", reviewed: true };

export class SideDirector {
  private placed: Placed[] = [];
  /** This map's area's chests (none: no chests appear) and relic gauntlet. */
  private readonly chests?: ChestsFile;
  private readonly relic: RelicFile;
  /** Every creature placed on this map this run, beaten or not (what a death here resets). */
  private creatureKeys: string[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapKey: string,
    objects: readonly MapObject[],
  ) {
    const area = mapArea(mapKey);
    this.chests = chestsByArea.get(area);
    this.relic = relicByArea.get(area) ?? NO_RELIC;
    const flags = gameStore.state.flags;
    const seed = runSeed(flags);
    // A creature object with a `fixed` property is that creature's own spot (Boruta's stall), never a drawn slot.
    const creatureObjects = objects.filter((object) => object.type === "creature" && !object.properties.fixed);
    const plan = creatureSlots(seed, mapKey, creatureObjects.map((object) => object.name), creatures);
    this.creatureKeys = [...plan.values()].map((creature) => creature.key);
    for (const object of creatureObjects) {
      const creature = plan.get(object.name);
      if (!creature || flags[sideFlags.creature(creature.key)]) continue;
      const { x, y } = objectCentre(object);
      const sprite = creatureSprite(scene, x, y, creature);
      // A faint shimmer marks it as something to talk to, not something to fight.
      scene.tweens.add({ targets: sprite, alpha: { from: 1, to: 0.65 }, duration: 1400, yoyo: true, repeat: -1 });
      this.placed.push({ kind: "creature", creature, sprite });
    }
    for (const object of objects.filter((candidate) => candidate.type === "creature" && candidate.properties.fixed)) {
      const area = mapArea(mapKey);
      const creature = creatures.find((candidate) => candidate.id === object.properties.fixed && candidate.area === area && candidate.maps.includes(mapKey));
      // A haggling creature waits until its haggles exist (content/area<N>/haggles.json). Boruta also stays,
      // duel won or not, while he holds gear the guards sold him (bought back by haggling).
      if (!creature) continue;
      const duelOpen = !flags[sideFlags.creature(creature.key)] && (creature.duel !== "haggle" || duelHaggles(creature).length > 0);
      if (!duelOpen && this.buyback(creature).length === 0) continue;
      const { x, y } = objectCentre(object);
      const sprite = creatureSprite(scene, x, y, creature);
      scene.tweens.add({ targets: sprite, alpha: { from: 1, to: 0.65 }, duration: 1400, yoyo: true, repeat: -1 });
      this.placed.push({ kind: "creature", creature, sprite });
    }
    // Chests appear only once the bank can fill their lock's trial.
    const lock = this.chests?.lock;
    const chestsReady = Boolean(lock) && bank.length >= itemsNeeded(lock!);
    for (const object of chestsReady ? objects.filter((candidate) => candidate.type === "chest") : []) {
      const { x, y } = objectCentre(object);
      const opened = Boolean(flags[sideFlags.chest(mapKey, object.name)]);
      const sprite = paintedChest()
        ? scene.add.sprite(x, y + 1, lookSheet(PAINTED_CHEST), opened ? 1 : 0).setDepth(90)
        : scene.add.sprite(x, y, sheetKey(opened ? CHEST_OPEN_SHEET : CHEST_SHEET), 0).setDepth(90);
      this.placed.push({ kind: "chest", object, sprite });
    }
    for (const object of objects.filter((candidate) => candidate.type === "relic")) {
      const stage = Number(object.properties.stage);
      const { x, y } = objectCentre(object);
      const glow = scene.add.circle(x, y, 6, 0xb8f0a0, 0.55).setDepth(90).setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({ targets: glow, scale: { from: 0.8, to: 1.5 }, alpha: { from: 0.6, to: 0.2 }, duration: 1100, yoyo: true, repeat: -1 });
      // The stage's painted figure stands in the glow while it's the next stage (ghosts see-through).
      const id = this.relic.stages[stage - 1]?.id;
      const painted = id ? paintedCreature(id) : undefined;
      const look = painted ? allLooks.characters[painted] : undefined;
      let figure: Phaser.GameObjects.Sprite | undefined;
      if (look?.map) {
        figure = scene.add.sprite(x, y, lookSheet(painted!), 0).setDepth(95).setData("painted", painted);
        placePerson(figure, look);
        playIdle(figure);
        if (look.ghost) figure.setAlpha(0.8);
      }
      this.placed.push({ kind: "relic", stage, object, glow, figure });
    }
    this.refreshRelic();
  }

  /** E near something of ours; true when handled. */
  interact(px: number, py: number, tileX: number, tileY: number): boolean {
    const near = this.placed
      .map((placed) => ({ placed, distance: Phaser.Math.Distance.Between(px, py, ...this.position(placed)) }))
      .filter(({ placed, distance }) => distance <= REACH && this.visible(placed))
      .sort((a, b) => a.distance - b.distance)[0];
    if (near) {
      if (near.placed.kind === "creature") {
        if (this.buyback(near.placed.creature).length) this.buyBack(near.placed);
        else if (near.placed.creature.duel === "haggle") this.haggleDuel(near.placed);
        else this.duel(near.placed);
      }
      else if (near.placed.kind === "chest") this.openChest(near.placed);
      else this.relicStage(near.placed);
      return true;
    }
    return this.noticeBoard(tileX, tileY);
  }

  private position(placed: Placed): [number, number] {
    const target = placed.kind === "relic" ? placed.glow : placed.sprite;
    return [target.x, target.y];
  }

  private visible(placed: Placed): boolean {
    return placed.kind === "relic" ? placed.glow.visible : placed.sprite.active;
  }

  /** What dying on this map resets: its creatures, and the relic gauntlet if it has stages here. */
  deathMap(): DeathMap {
    const hasRelic = this.placed.some((placed) => placed.kind === "relic");
    return { creatureKeys: [...this.creatureKeys], relic: hasRelic ? { id: this.relic.id, stages: this.relic.stages.length } : undefined };
  }

  // ---- creatures ----------------------------------------------------------------

  private duel(placed: Extract<Placed, { kind: "creature" }>): void {
    const { creature, sprite } = placed;
    this.trial({
      name: creature.name,
      portrait: creature.sprite,
      figure: creature.id,
      intro: creature.intro,
      win: creature.win,
      lose: creature.lose,
      hp: creature.hp,
      hearts: creature.hearts,
      draw: { formats: creature.formats, tags: creature.tags, difficulty: creature.difficulty, creature: creature.id, area: creature.area },
      onWin: () => {
        let granted: Granted | undefined;
        let purse = 0;
        gameStore.update((draft) => {
          draft.flags[sideFlags.creature(creature.key)] = true;
          granted = grantRewards(draft, creature.reward);
          // Grosze scattered here by an earlier death come back with the win.
          purse = claimPurse(draft, creature.key);
          granted.money += purse;
        });
        const note = purse > 0 ? deathNote(deathContent.toll.labels.recovered, { gold: purse }) : "";
        if (note) this.notice(note);
        return granted && this.trialReward(granted);
      },
      onDone: (outcome) => {
        if (outcome !== "won") return;
        this.scene.tweens.add({ targets: sprite, alpha: 0, duration: 700, onComplete: () => sprite.destroy() });
        this.notice(worldContent.side.creatureGone.replace("{name}", creature.name));
      },
    });
  }

  /** Haggles for buying back what the creature holds from the arrest (only Boruta has any). */
  private buyback(creature: Creature): Haggle[] {
    return buybackHaggles(creature, soldItems(gameStore.state));
  }

  /**
   * Buying back an item the guards sold to Boruta: a haggle in buy mode, the item he holds first in the list.
   * He leaves once he holds nothing more and his duel is done.
   */
  private buyBack(placed: Extract<Placed, { kind: "creature" }>): void {
    const { creature, sprite } = placed;
    const candidates = this.buyback(creature);
    const item = candidates[0]?.item;
    const haggle = pickHaggle(runSeed(gameStore.state.flags), `${creature.key}:buyback:${item}`, candidates.filter((candidate) => candidate.item === item));
    if (!haggle || !item) return;
    const data: HaggleData = {
      haggle,
      name: creature.name,
      portrait: creature.sprite,
      figure: creature.id,
      mode: "buy",
      returnTo: SceneKey.World,
      buy: (price) => {
        if (gameStore.state.player.gold < price) return false;
        let bought = false;
        gameStore.update((draft) => {
          bought = buyBack(draft, item);
          if (bought) draft.player.gold -= price;
        });
        return bought;
      },
      onDone: (result) => {
        if (!result.paid) return;
        const flags = gameStore.state.flags;
        const duelOpen = !flags[sideFlags.creature(creature.key)] && duelHaggles(creature).length > 0;
        if (duelOpen || this.buyback(creature).length) return;
        this.scene.tweens.add({ targets: sprite, alpha: 0, duration: 700, onComplete: () => sprite.destroy() });
      },
    };
    this.scene.scene.launch(SceneKey.Haggle, data);
  }

  /** Boruta: the duel is a haggle (one of his duel haggles, drawn per run), won at or below its target. No money changes hands. */
  private haggleDuel(placed: Extract<Placed, { kind: "creature" }>): void {
    const { creature, sprite } = placed;
    const haggle = pickHaggle(runSeed(gameStore.state.flags), creature.key, duelHaggles(creature));
    if (!haggle) return;
    const data: HaggleData = {
      haggle,
      name: creature.name,
      portrait: creature.sprite,
      figure: creature.id,
      intro: creature.intro,
      won: creature.win,
      lost: creature.lose,
      mode: "duel",
      returnTo: SceneKey.World,
      onWin: () => {
        let granted: Granted | undefined;
        gameStore.update((draft) => {
          draft.flags[sideFlags.creature(creature.key)] = true;
          granted = grantRewards(draft, creature.reward);
        });
        return granted && this.trialReward(granted);
      },
      onDone: (result) => {
        if (!result.good) return;
        this.scene.tweens.add({ targets: sprite, alpha: 0, duration: 700, onComplete: () => sprite.destroy() });
        this.notice(worldContent.side.creatureGone.replace("{name}", creature.name));
      },
    };
    this.scene.scene.launch(SceneKey.Haggle, data);
  }

  // ---- chests -------------------------------------------------------------------

  private openChest(placed: Extract<Placed, { kind: "chest" }>): void {
    const { object, sprite } = placed;
    const flag = sideFlags.chest(this.mapKey, object.name);
    if (gameStore.state.flags[flag]) {
      this.notice(worldContent.side.chestEmpty);
      return;
    }
    if (!this.chests) return;
    const loot = chestLoot(runSeed(gameStore.state.flags), `${this.mapKey}:${object.name}`, this.chests.loot, this.chests.rolls);
    const lock = this.chests.lock;
    let reading: BoardReading | undefined;
    this.trial({
      name: lock.name,
      title: worldContent.side.chestName,
      intro: lock.intro,
      win: lock.win,
      lose: lock.lose,
      hp: lock.hp,
      hearts: lock.hearts,
      draw: { formats: lock.formats, tags: lock.tags, difficulty: lock.difficulty, area: mapArea(this.mapKey) },
      onWin: () => {
        let granted: Granted | undefined;
        gameStore.update((draft) => {
          draft.flags[flag] = true;
          granted = grantRewards(draft, lootRewards(loot));
        });
        reading = loot.map((entry) => entry.reading && readingById.get(entry.reading)).find(Boolean) || undefined;
        const text = granted ? this.trialReward(granted) : "";
        return [text, reading ? worldContent.side.foundReading : ""].filter(Boolean).join(" · ") || undefined;
      },
      onDone: (outcome) => {
        if (outcome !== "won") return;
        if (paintedChest()) sprite.setFrame(1);
        else sprite.setTexture(sheetKey(CHEST_OPEN_SHEET), 0);
        if (reading) {
          const found = reading;
          this.scene.time.delayedCall(60, () => this.read(found));
        }
      },
    });
  }

  // ---- relic --------------------------------------------------------------------

  private relicCleared(): number {
    return Number(gameStore.state.flags[sideFlags.relicStage(this.relic.id)] ?? 0);
  }

  private relicOpen(): boolean {
    return this.relic.stages.length > 0 && this.relic.requires.flags.every((flag) => gameStore.state.flags[flag]);
  }

  /** Only the next stage glows (and only once the relic's requirements are met). */
  private refreshRelic(): void {
    const next = this.relicCleared() + 1;
    for (const placed of this.placed) {
      if (placed.kind !== "relic") continue;
      placed.glow.setVisible(this.relicOpen() && placed.stage === next && next <= this.relic.stages.length);
      placed.figure?.setVisible(placed.glow.visible);
    }
  }

  /** The relic's verse as spoken lines (in its own voice, else the outro's). */
  private verseLines(fallbackVoice: string) {
    const voice = this.relic.outro[0]?.voice ?? fallbackVoice;
    return (this.relic.verse ?? []).map((line) => ({ voice: line.voice ?? voice, text: line.text, en: line.en }));
  }

    private relicStage(placed: Extract<Placed, { kind: "relic" }>): void {
    const stage = this.relic.stages[placed.stage - 1];
    if (!stage || !this.relicOpen() || placed.stage !== this.relicCleared() + 1) {
      this.notice(worldContent.side.relicLocked);
      return;
    }
    const found = this.relic.found;
    const flag = sideFlags.relicFound(this.relic.id);
    if (placed.stage === 1 && found && !gameStore.state.flags[flag]) {
      // First time at the gauntlet: what draws the player in, then the first stage.
      this.scene.scene.launch(SceneKey.QuestPanel, {
        narration: found.narration,
        returnTo: SceneKey.World,
        onDone: (result: QuestPanelResult) => {
          if (!result.completed) return;
          gameStore.update((draft) => {
            draft.flags[flag] = true;
          });
          this.relicStage(placed);
        },
      });
      return;
    }
    const last = placed.stage === this.relic.stages.length;
    let reward: string | undefined;
    this.trial({
      name: stage.name,
      figure: stage.id,
      title: `${stage.title} · ${worldContent.side.relicStage.replace("{n}", String(placed.stage)).replace("{total}", String(this.relic.stages.length))}`,
      intro: stage.intro,
      // The last stage ends with the relic's outro, then its carved verse of the Song, spoken.
      win: last ? [...stage.win, ...this.relic.outro, ...this.verseLines(stage.voice)] : stage.win,
      lose: stage.lose,
      hp: stage.hp,
      hearts: stage.hearts,
      draw: { formats: stage.formats, tags: stage.tags, difficulty: stage.difficulty, creature: stage.id, area: mapArea(this.mapKey) },
      onWin: () => {
        let granted: Granted | undefined;
        gameStore.update((draft) => {
          draft.flags[sideFlags.relicStage(this.relic.id)] = placed.stage;
          if (last) {
            draft.flags[this.relic.id] = true;
            granted = grantRewards(draft, { ...this.relic.reward, items: [...(this.relic.reward.items ?? []), { item: this.relic.item, count: 1 }] });
          }
        });
        reward = granted && rewardList(granted);
        return granted && this.trialReward(granted);
      },
      onDone: (outcome) => {
        this.refreshRelic();
        if (outcome !== "won" || !last) return;
        const reveal: RelicRevealData = { name: this.relic.name, nameEn: this.relic.nameEn, sprite: this.relic.sprite, reward, returnTo: SceneKey.World };
        this.scene.scene.launch(SceneKey.RelicReveal, reveal);
      },
    });
  }

  // ---- notice board -------------------------------------------------------------

  private noticeBoard(tileX: number, tileY: number): boolean {
    const board = worldContent.side.noticeBoards.find(
      (candidate) => candidate.map === this.mapKey && Math.max(Math.abs(tileX - candidate.x), Math.abs(tileY - candidate.y)) <= 1,
    );
    const readings = board && boardReadingsFor(board.area, this.mapKey);
    if (!board || !readings) return false;
    const after = board.afterQuest ? questById.get(board.afterQuest) : undefined;
    if (after && questStatus(gameStore.state, after) !== "done") return false;
    const flags = gameStore.state.flags;
    const next = boardPlan(runSeed(flags), readings, board.area)
      .map((id) => readingById.get(id))
      .find((entry) => entry && !flags[sideFlags.board(entry.id)]);
    if (!next) {
      this.notice(worldContent.side.boardEmpty);
      return true;
    }
    this.read(next);
    return true;
  }

  /** A board or chest reading; passing pays its reward once. */
  private read(entry: BoardReading): void {
    const data: Omit<QuestPanelData, "returnTo"> = {
      speaker: entry.where === "board" ? worldContent.side.boardTitle : undefined,
      reading: entry.reading,
      questions: entry.reading.questions,
      pass: entry.pass,
      glossary: entry.reading.glossary,
      onDone: (result) => {
        if (!result.completed || !result.passed || gameStore.state.flags[sideFlags.board(entry.id)]) return;
        let granted: Granted | undefined;
        gameStore.update((draft) => {
          draft.flags[sideFlags.board(entry.id)] = true;
          granted = grantRewards(draft, entry.reward);
        });
        if (granted) this.notice(this.rewardText(granted));
      },
    };
    this.scene.scene.launch(SceneKey.QuestPanel, { ...data, returnTo: SceneKey.World });
  }

  // ---- shared -------------------------------------------------------------------

  private trial(data: Omit<TrialData, "returnTo">): void {
    // Creature, chest and relic trials: level-up perks (extra hearts, free text looks) apply.
    this.scene.scene.launch(SceneKey.Trial, { ...data, perks: true, returnTo: SceneKey.World });
  }

  /** For the trial's win screen, which adds "Nagroda:" itself. */
  private trialReward(granted: Granted): string | undefined {
    const level = granted.levelUp ? worldContent.quests.levelUp.replace("{level}", String(granted.levelUp)) : "";
    return [rewardList(granted), level].filter(Boolean).join(" · ") || undefined;
  }

  private rewardText(granted: Granted): string {
    const list = rewardList(granted);
    const level = granted.levelUp ? ` · ${worldContent.quests.levelUp.replace("{level}", String(granted.levelUp))}` : "";
    return list ? `${worldContent.quests.rewards.replace("{rewards}", list)}${level}` : level.slice(3);
  }

  private notice(text: string): void {
    emit(this.scene.game, "ui:notice", text);
  }
}

function lootRewards(loot: readonly LootEntry[]): { money: number; xp: number; items: Array<{ item: string; count: number }> } {
  return {
    money: loot.reduce((sum, entry) => sum + (entry.money ?? 0), 0),
    xp: loot.reduce((sum, entry) => sum + (entry.xp ?? 0), 0),
    items: loot.filter((entry) => entry.item).map((entry) => ({ item: entry.item!, count: entry.count ?? 1 })),
  };
}

/** A speaking creature on the map: its painted figure, standing on the tile like a person, or the DawnLike one. */
function creatureSprite(scene: Phaser.Scene, x: number, y: number, creature: { id: string; sprite: SpriteRef }): Phaser.GameObjects.Sprite {
  const painted = paintedCreature(creature.id);
  const look = painted ? allLooks.characters[painted] : undefined;
  if (look?.map) {
    const sprite = scene.add.sprite(x, y, lookSheet(painted!), 0).setDepth(95).setData("painted", painted);
    placePerson(sprite, look);
    playIdle(sprite);
    return sprite;
  }
  const sprite = scene.add.sprite(x, y, sheetKey(creature.sprite.sheet), creature.sprite.frame).setDepth(95);
  animateIdle(scene, sprite, creature.sprite, 600);
  return sprite;
}
