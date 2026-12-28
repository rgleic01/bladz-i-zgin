import Phaser from "phaser";
import { sound } from "../audio/sound";
import { speak } from "../audio/speech";
import { companionById, itemById } from "../battle/content";
import { inscriptionById, inscriptionFlag, inscriptionNear, type Inscription } from "../codex/inscription";
import { npcById, type DirectionsStep, type Figure, type HaggleStep, type InscriptionStep, type Npc, type Quest, type QuestStep } from "../quests/content";
import type { InscriptionData } from "../scenes/InscriptionScene";
import { grantRewards, rewardList, type Granted } from "../side/rewards";
import type { HaggleData } from "../scenes/HaggleScene";
import { haggleById } from "../side/content";
import { pickHaggle, type Haggle } from "../side/haggle";
import { runSeed } from "../side/run";
import { activeQuests, ambientLines, choose, currentStep, echoSpotsOn, figuresOn, finishStep, giveItem, goneScenery, npcPosition, npcVisible, questsStartingAt, npcAction, npcMarker, recordMistake, spotAction, startQuest, type QuestCompletion, type SpotAction } from "../quests/engine";
import { emit, on } from "../scenes/events";
import { enemyById } from "../battle/content";
import { SceneKey } from "../scenes/keys";
import type { QuestPanelData, QuestPanelResult } from "../scenes/QuestPanelScene";
import type { SaveData } from "../state/save";
import { gameStore } from "../state/store";
import { formatMoney } from "../ui/money";
import { worldContent } from "./content";
import { humLevel } from "./hum";
import { memoryOn } from "./memory";
import { placeNear, places } from "./places";
import { allLooks, paintedCompanion, paintedNpc } from "./looks";
import { mapKey, markerY, placePerson, playIdle } from "./paintedCharacters";
import { animateIdle, sheetKey } from "./sprites";

const TILE = 16;

/**
 * Connects the quest engine to a map: talking to NPCs, interacting with quest
 * spots (notice board, graves, anvil…), walking onto "wrong turn" tiles of a
 * directions quest, quest markers over NPCs, and completion notices.
 */
export class QuestDirector {
  private readonly ambientIndex = new Map<string, number>();
  private readonly markers = new Map<string, Phaser.GameObjects.Text>();
  private lastTile = "";
  /** A quest step waiting on its fight (`fight`). */
  private pendingFight?: { quest: Quest; enemyId: string };
  private playerTile = { x: -99, y: -99 };
  /** Figures standing for current quest steps, by "questId:x,y". */
  private readonly figures = new Map<string, { figure: Figure; sprite: Phaser.GameObjects.Sprite }>();
  /** Where each NPC's map object put it (px), to go back to when no `positions` entry matches. */
  private readonly homes = new Map<string, { x: number; y: number }>();
  /** Wisps of mist where the current echo steps play (Powrót), by "questId:x,y". */
  private readonly echoes = new Map<string, Phaser.GameObjects.Sprite>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapKey: string,
    private readonly npcSprites: ReadonlyMap<string, Phaser.GameObjects.Sprite>,
    private readonly tilemap?: Phaser.Tilemaps.Tilemap,
  ) {
    for (const [npcId, sprite] of npcSprites) this.homes.set(npcId, { x: sprite.x, y: sprite.y });
    // A step's fight (`fight`): the step finishes when that battle is won.
    on(scene, "battle:ended", (enemyId, outcome) => {
      const pending = this.pendingFight;
      if (!pending || pending.enemyId !== enemyId) return;
      this.pendingFight = undefined;
      // Directly, not on the world's clock: another panel (help, a perk pick) may hold the world paused.
      if (outcome === "won") this.completeStep(pending.quest);
    });
    for (const [npcId, sprite] of npcSprites) {
      const marker = scene.add
        .text(sprite.x, markerY(sprite), "", { fontFamily: "Nunito, sans-serif", fontSize: "11px", fontStyle: "bold", color: "#e8a417", stroke: "#10191c", strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setResolution(3)
        .setDepth(150);
      scene.tweens.add({ targets: marker, y: marker.y - 2, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.markers.set(npcId, marker);
    }
    this.refreshWorld();
    const unsubscribe = gameStore.subscribe(() => this.refreshWorld());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe();
      sound.setNearby(undefined);
    });
  }

  /** Every frame: the nearest shown NPC that hums (`hum`) is heard, louder the closer the player is (px). */
  updateHum(playerX: number, playerY: number): void {
    let best: { track: string; level: number } | undefined;
    for (const [npcId, sprite] of this.npcSprites) {
      const hum = npcById.get(npcId)?.hum;
      if (!hum || !sprite.active || !sprite.visible) continue;
      const tiles = Phaser.Math.Distance.Between(playerX, playerY, sprite.x, sprite.y) / TILE;
      const level = humLevel(tiles, hum.radius ?? 8);
      if (level > 0 && (!best || level > best.level)) best = { track: hum.track, level };
    }
    sound.setNearby(best?.track, best?.level ?? 0);
  }

  /** E next to an NPC. Returns false for NPCs without content (old test NPCs). */
  talk(npcId: string): boolean {
    const npc = npcById.get(npcId);
    if (!npc) return false;
    const action = npcAction(gameStore.state, npcId);
    switch (action.kind) {
      case "start": {
        gameStore.update((draft) => startQuest(draft, action.quest.id));
        this.notice(worldContent.quests.received.replace("{title}", action.quest.title));
        const step = currentStep(gameStore.state, action.quest);
        if (step && "npc" in step && step.npc === npcId) this.runStep(action.quest, step);
        return true;
      }
      case "step":
        this.runStep(action.quest, action.step);
        return true;
      case "lines":
        this.openPanel({ speaker: npc.name, lines: action.lines, glossary: npc.glossary, onDone: () => undefined });
        return true;
      case "ambient":
        if (npc.shop) this.scene.scene.launch(SceneKey.Shop, { shopId: npc.id, returnTo: SceneKey.World });
        else if (npc.bank) {
          const openBank = () => this.scene.scene.launch(SceneKey.Bank, { returnTo: SceneKey.World });
          if (npc.bank.open) void speak(npc.bank.open.text, { rate: 0.95, voice: npc.bank.open.voice }).catch(() => undefined);
          // A treasurer who can't speak (Powrót): what he does first, then his ledger.
          if (!npc.bank.open && npc.narration?.length) {
            this.openPanel({ speaker: npc.name, narration: npc.narration.map((part) => part.text).join(" "), onDone: () => this.scene.time.delayedCall(60, openBank) });
          } else openBank();
        }
        else if (npc.school) {
          if (npc.school.open) void speak(npc.school.open.text, { rate: 0.95, voice: npc.school.open.voice }).catch(() => undefined);
          this.scene.scene.launch(SceneKey.School, { returnTo: SceneKey.World });
        }
        else this.sayAmbient(npc);
        return true;
    }
  }

  /** The quest spot E would use from this tile, if any. */
  spotNear(tileX: number, tileY: number): SpotAction | undefined {
    return spotAction(gameStore.state, this.mapKey, tileX, tileY, "interact");
  }

  /** E with no NPC in reach: a quest spot next to the player's tile. */
  interactAt(tileX: number, tileY: number): boolean {
    const action = spotAction(gameStore.state, this.mapKey, tileX, tileY, "interact");
    if (!action) {
      const inscription = inscriptionNear(this.mapKey, tileX, tileY);
      if (inscription) {
        this.readInscription(inscription);
        return true;
      }
      const place = placeNear(places, this.mapKey, tileX, tileY);
      if (place) this.openPanel({ narration: place.text, onDone: () => undefined });
      return Boolean(place);
    }
    if (action.kind === "target") this.foundTarget(action.quest, action.step);
    else if (action.kind === "wrong") this.wrongTurn(action.quest.id, action.wrong.feedback);
    else this.runStep(action.quest, action.step);
    return true;
  }

  /** Called every frame with the player's tile; reacts once per tile entered. */
  onTile(tileX: number, tileY: number): void {
    const key = `${tileX},${tileY}`;
    if (key === this.lastTile) return;
    this.lastTile = key;
    this.playerTile = { x: tileX, y: tileY };
    this.refreshFigureVisibility();
    // A quest that starts on walking in (Benedykt stopping the stranger in the yard).
    const starting = questsStartingAt(gameStore.state, this.mapKey, tileX, tileY)[0];
    if (starting) {
      gameStore.update((draft) => startQuest(draft, starting.id));
      this.notice(worldContent.quests.received.replace("{title}", starting.title));
      // In a memory (Pamięć I) the quest starts quietly as he walks in: the marker shows where.
      const step = currentStep(gameStore.state, starting);
      if (step && !memoryOn(this.mapKey)) this.runStep(starting, step);
      return;
    }
    const action = spotAction(gameStore.state, this.mapKey, tileX, tileY, "enter");
    if (action?.kind === "wrong") this.wrongTurn(action.quest.id, action.wrong.feedback);
  }

  /** Replays a step's lines (quest log). */
  replay(quest: Quest, step: QuestStep): void {
    if (step.kind !== "dictation" && step.kind !== "choice" && "lines" in step && step.lines?.length && "npc" in step) {
      // Replaying from the quest log: showing the text costs the same as during the step.
      const penalised = step.kind === "listen" || step.kind === "directions";
      this.openPanel({
        speaker: step.npc ? npcById.get(step.npc)?.name : undefined,
        lines: step.lines,
        hideText: true,
        freeText: !penalised,
        glossary: step.glossary,
        onDone: (result) => {
          if (penalised && result.revealed) gameStore.update((draft) => recordMistake(draft, quest.id));
        },
      });
    } else {
      this.runStep(quest, step);
    }
  }

  /** The step's fight, if it still has to be fought (not yet beaten). */
  private fightFor(step: QuestStep): string | undefined {
    const flag = step.fight ? enemyById.get(step.fight)?.defeatFlag : undefined;
    return step.fight && !(flag && gameStore.state.flags[flag]) ? step.fight : undefined;
  }

  runStep(quest: Quest, step: QuestStep): void {
    // A step with a fight (`fight`): where its panel would finish it, the battle starts; winning finishes it.
    const fight = this.fightFor(step);
    const advance = (): void => {
      if (!fight) return this.completeStep(quest);
      this.pendingFight = { quest, enemyId: fight };
      this.scene.time.delayedCall(60, () => emit(this.scene.game, "world:battle", fight));
    };
    const speaker = "npc" in step && step.npc ? npcById.get(step.npc)?.name : undefined;
    const done = (handler: (result: QuestPanelResult) => void) => (result: QuestPanelResult) => {
      if (result.completed) handler(result);
    };
    switch (step.kind) {
      case "talk":
        this.openPanel({ speaker, lines: step.lines, narration: step.narration, glossary: step.glossary, onDone: done(advance) });
        break;
      case "listen":
        this.openPanel({
          speaker,
          lines: step.lines,
          hideText: true,
          questions: step.questions,
          pass: step.pass,
          glossary: step.glossary,
          // Testimony at the trial: one try; failing sets the step's failFlags and the story moves on.
          oneTry: Boolean(step.failFlags?.length),
          onDone: (result) => {
            // Showing the text without a candle costs the perfect bonus, even if the panel is closed early.
            if (result.revealed) gameStore.update((draft) => recordMistake(draft, quest.id));
            if (result.completed && result.passed) advance();
            else if (result.completed && step.failFlags?.length) {
              const flags = step.failFlags;
              this.completeStep(quest, (draft) => {
                for (const flag of flags) draft.flags[flag] = true;
                return finishStep(draft, quest.id);
              });
            }
          },
        });
        break;
      case "directions":
        // Hearing the directions does not finish the step: finding the target does.
        this.openPanel({
          speaker,
          lines: step.lines,
          hideText: true,
          glossary: step.glossary,
          onDone: (result) => {
            if (result.revealed) gameStore.update((draft) => recordMistake(draft, quest.id));
          },
        });
        break;
      case "read":
        this.openPanel({
          reading: step.reading,
          pass: step.pass,
          onDone: done((result) => {
            if (result.passed) this.completeStep(quest);
          }),
        });
        break;
      case "dictation":
        this.openPanel({
          speaker,
          lines: step.lines,
          hideText: true,
          dictation: { accept: step.accept, pass: step.pass },
          glossary: step.glossary,
          onDone: done((result) => {
            if (result.passed) this.completeStep(quest);
          }),
        });
        break;
      case "choice":
        this.openPanel({
          speaker,
          lines: step.lines,
          choices: step.options,
          glossary: step.glossary,
          onDone: done((result) => {
            const option = step.options.find((candidate) => candidate.id === result.choice);
            if (!option) return;
            // Saved before anything else plays: the choice is for good.
            this.completeStep(quest, (draft) => choose(draft, quest.id, option.id));
            this.scene.time.delayedCall(60, () => this.openPanel({ speaker, lines: option.after, glossary: step.glossary, onDone: () => undefined }));
          }),
        });
        break;
      case "haggle":
        // The stallholder's lines first (if any), then the haggle.
        if (step.lines?.length) this.openPanel({ speaker, lines: step.lines, glossary: step.glossary, onDone: done(() => this.scene.time.delayedCall(60, () => this.haggle(quest, step))) });
        else this.haggle(quest, step);
        break;
      case "letter": {
        const open = () => {
          this.completeStep(quest, (draft) => {
            if (step.flag) draft.flags[step.flag] = true;
            return finishStep(draft, quest.id);
          });
          this.scene.scene.launch(SceneKey.Letter, { returnTo: SceneKey.World });
        };
        if (step.narration) this.openPanel({ narration: step.narration, onDone: () => this.scene.time.delayedCall(60, open) });
        else open();
        break;
      }
      case "inscription":
        // Whoever is there speaks first (if anyone), then the stone.
        if (step.lines?.length) this.openPanel({ speaker, lines: step.lines, glossary: step.glossary, onDone: done(() => this.scene.time.delayedCall(60, () => this.inscriptionStep(quest, step, advance))) });
        else this.inscriptionStep(quest, step, advance);
        break;
      case "pickup":
        this.openPanel({
          speaker,
          lines: step.lines,
          narration: step.foundText,
          glossary: step.glossary,
          onDone: done(() => this.completeStep(quest)),
        });
        break;
    }
  }

  /** An inscription step: done once every ending is right; a wrong ending costs the perfect bonus. */
  private inscriptionStep(quest: Quest, step: InscriptionStep, advance: () => void): void {
    const inscription = inscriptionById.get(step.inscription);
    if (!inscription) return;
    const data: InscriptionData = {
      inscription,
      returnTo: SceneKey.World,
      onDone: (result) => {
        if (!result.solved) return;
        gameStore.update((draft) => {
          draft.flags[inscriptionFlag(inscription.id)] = true;
          if (result.mistakes > 0) recordMistake(draft, quest.id);
        });
        this.scene.time.delayedCall(60, advance);
      },
    };
    this.scene.scene.launch(SceneKey.Inscription, data);
  }

  /** An inscription on its own map spot: read any time; the first full reading pays its rewards. */
  private readInscription(inscription: Inscription): void {
    const flag = inscriptionFlag(inscription.id);
    const data: InscriptionData = {
      inscription,
      solved: Boolean(gameStore.state.flags[flag]),
      returnTo: SceneKey.World,
      onDone: (result) => {
        if (!result.solved || gameStore.state.flags[flag]) return;
        let granted: Granted | undefined;
        gameStore.update((draft) => {
          draft.flags[flag] = true;
          granted = grantRewards(draft, inscription.rewards ?? {});
        });
        const labels = worldContent.quests;
        const list = granted ? rewardList(granted) : "";
        const messages = [list ? labels.rewards.replace("{rewards}", list) : "", granted?.levelUp ? labels.levelUp.replace("{level}", String(granted.levelUp)) : ""].filter(Boolean);
        if (messages.length) this.notice(messages.join(" · "));
      },
    };
    this.scene.scene.launch(SceneKey.Inscription, data);
  }

  /** A haggle step: one of its haggles for this run; paying for the deal finishes the step. */
  private haggle(quest: Quest, step: HaggleStep): void {
    const candidates = step.haggles.map((id) => haggleById.get(id)).filter((haggle): haggle is Haggle => Boolean(haggle));
    const haggle = pickHaggle(runSeed(gameStore.state.flags), `${quest.id}:${step.id}`, candidates);
    const npc = npcById.get(step.npc);
    if (!haggle || !npc) return;
    const data: HaggleData = {
      haggle,
      name: npc.name,
      portrait: npc.sprite,
      mode: "buy",
      returnTo: SceneKey.World,
      buy: (price) => {
        if (gameStore.state.player.gold < price) return false;
        gameStore.update((draft) => {
          draft.player.gold -= price;
          if (haggle.item) giveItem(draft, haggle.item);
        });
        return true;
      },
      onDone: (result) => {
        if (result.paid) this.scene.time.delayedCall(60, () => this.completeStep(quest));
      },
    };
    this.scene.scene.launch(SceneKey.Haggle, data);
  }

  private completeStep(quest: Quest, finish: (draft: SaveData) => QuestCompletion | undefined = (draft) => finishStep(draft, quest.id)): void {
    const before = { ...gameStore.state.inventory };
    let completion: QuestCompletion | undefined;
    gameStore.update((draft) => {
      completion = finish(draft);
    });
    const after = gameStore.state.inventory;
    const arrest = completion?.arrested ? completion.quest.onComplete?.arrest : undefined;
    if (completion && arrest) {
      // One line for the arrest, not one per item taken; the notice shows in the jail.
      const notice = [worldContent.quests.completed.replace("{title}", completion.quest.title), worldContent.quests.confiscated].join(" · ");
      emit(this.scene.game, "world:travel", arrest.map, arrest.entry, notice);
      return;
    }
    const changes = new Set([...Object.keys(before), ...Object.keys(after)]);
    const messages: string[] = [];
    if (completion?.returned) {
      messages.push(worldContent.quests.returned);
      if (completion.returned.gold > 0) messages.push(worldContent.quests.returnedGold.replace("{money}", formatMoney(completion.returned.gold)));
      const sold = completion.returned.sold.map((id) => itemById.get(id)?.name ?? id);
      if (sold.length) messages.push(worldContent.quests.soldToBoruta.replace("{items}", sold.join(", ")));
      for (const id of Object.keys(after)) changes.delete(id);
    }
    for (const id of changes) {
      const delta = (after[id] ?? 0) - (before[id] ?? 0);
      const name = itemById.get(id)?.name ?? id;
      if (delta > 0 && !completion?.items.some((reward) => reward.item === id)) messages.push(worldContent.quests.got.replace("{item}", name));
      if (delta < 0) messages.push(worldContent.quests.taken.replace("{item}", name));
    }
    if (completion) messages.push(...this.completionMessages(completion));
    if (messages.length) this.notice(messages.join(" · "));

    // A letter you just picked up is read straight away (step "read" at an item).
    const next = currentStep(gameStore.state, quest);
    if ((next?.kind === "read" && "item" in next.at) || next?.kind === "letter") {
      this.scene.time.delayedCall(50, () => this.runStep(quest, next));
    }
  }

  /** L pressed: a quest waiting on the letter plays its letter step (true), else the letter just opens. */
  openLetter(): boolean {
    const pending = activeQuests(gameStore.state).find(({ step }) => step.kind === "letter");
    if (!pending) return false;
    this.runStep(pending.quest, pending.step);
    return true;
  }

  private completionMessages(completion: QuestCompletion): string[] {
    const labels = worldContent.quests;
    const rewards = [
      completion.money ? formatMoney(completion.money) : "",
      completion.xp ? `${completion.xp} XP` : "",
      ...completion.items.map(({ item, count }) => `${itemById.get(item)?.name ?? item}${count > 1 ? ` ×${count}` : ""}`),
    ].filter(Boolean);
    return [
      labels.completed.replace("{title}", completion.quest.title),
      rewards.length ? labels.rewards.replace("{rewards}", rewards.join(", ")) : "",
      completion.perfect ? labels.perfect : "",
      completion.levelUp ? labels.levelUp.replace("{level}", String(completion.levelUp)) : "",
    ].filter(Boolean);
  }

  private wrongTurn(questId: string, feedback: string): void {
    gameStore.update((draft) => recordMistake(draft, questId));
    this.notice(feedback);
  }

  private sayAmbient(npc: Npc): void {
    const lines = ambientLines(gameStore.state, npc);
    if (!lines.length) {
      if (npc.narration?.length) this.openPanel({ speaker: npc.name, narration: npc.narration.map((part) => part.text).join(" "), onDone: () => undefined });
      return;
    }
    const index = this.ambientIndex.get(npc.id) ?? 0;
    this.ambientIndex.set(npc.id, index + 1);
    const line = lines[index % lines.length];
    this.openPanel({ speaker: npc.name, lines: [line], glossary: npc.glossary, onDone: () => undefined });
  }

  /**
   * A directions target reached. If a figure waits there with a `found` moment (Jan in the reeds):
   * a „!” over him, a short narration, then he fades away into the party (Rob, 2026-12-18).
   */
  private foundTarget(quest: Quest, step: DirectionsStep): void {
    const entry = [...this.figures.entries()].find(([key, placed]) => key.startsWith(`${quest.id}:`) && placed.figure.found && placed.figure === step.figure);
    if (!entry) {
      this.completeStep(quest);
      return;
    }
    const [key, { figure, sprite }] = entry;
    // Keep the sprite out of refreshFigures, which would drop it the moment the step is done.
    this.figures.delete(key);
    sprite.setVisible(true);
    const mark = this.scene.add.text(sprite.x, sprite.y - 14, "!", { fontFamily: "Nunito, sans-serif", fontSize: "16px", fontStyle: "800", color: "#e8a417" })
      .setOrigin(0.5, 1).setDepth(130).setResolution(4).setScale(0.1);
    this.scene.tweens.add({ targets: mark, scale: 1, y: sprite.y - 18, duration: 220, ease: "Back.easeOut" });
    this.scene.time.delayedCall(900, () => {
      mark.destroy();
      this.completeStep(quest);
      const name = figure.companion ? companionById.get(figure.companion)?.name : undefined;
      this.openPanel({
        speaker: name,
        narration: figure.found!.narration,
        onDone: () => this.scene.tweens.add({ targets: sprite, alpha: 0, duration: 700, onComplete: () => sprite.destroy() }),
      });
    });
  }

  private openPanel(data: Omit<QuestPanelData, "returnTo">): void {
    // In a memory everyone is understood: showing the text is free there.
    const memory = memoryOn(this.mapKey);
    const free = memory ? { freeText: true } : {};
    // A memory lived as someone else (its own walk sheet): the singer is the player, and her lines are marked.
    const singer = memory?.player ? memory.content?.singer ?? memory.singer : undefined;
    const selfVoice = singer ? npcById.get(singer)?.voice : undefined;
    this.scene.scene.launch(SceneKey.QuestPanel, { ...data, ...free, selfVoice, returnTo: SceneKey.World });
  }

  private notice(text: string): void {
    emit(this.scene.game, "ui:notice", text);
  }

  /** Brings the map in line with quest state: markers, NPC positions, cleared props, figures. */
  private refreshWorld(): void {
    const state = gameStore.state;
    for (const [npcId, sprite] of this.npcSprites) {
      const npc = npcById.get(npcId);
      const spot = npc && npcPosition(state, npc, this.mapKey);
      const home = this.homes.get(npcId)!;
      const x = spot ? spot.x * TILE + TILE / 2 : home.x;
      const y = spot ? spot.y * TILE + TILE / 2 : home.y;
      const visible = !npc || npcVisible(state, npc);
      if (sprite.active && sprite.visible !== visible) {
        sprite.setVisible(visible);
        const body = sprite.body as Phaser.Physics.Arcade.StaticBody | null;
        if (body) body.enable = visible;
        this.markers.get(npcId)?.setVisible(visible);
      }
      if (sprite.active && (sprite.x !== x || sprite.y !== y)) {
        sprite.setPosition(x, y);
        const painted = sprite.getData("painted") as string | undefined;
        if (painted) placePerson(sprite, allLooks.characters[painted]);
        else (sprite.body as Phaser.Physics.Arcade.StaticBody | null)?.updateFromGameObject();
        const marker = this.markers.get(npcId);
        if (marker) marker.setPosition(x, markerY(sprite));
      }
    }
    for (const [npcId, marker] of this.markers) {
      if (marker.active) marker.setText(npcMarker(state, npcId) ?? "");
    }
    for (const spot of goneScenery(state, this.mapKey)) {
      for (const layer of ["Props", "Collision"]) {
        if (this.tilemap?.getLayer(layer) && this.tilemap.getTileAt(spot.x, spot.y, false, layer)) this.tilemap.removeTileAt(spot.x, spot.y, true, true, layer);
      }
    }
    this.refreshFigures();
    this.refreshEchoes();
  }

  /** A faint, drifting wisp (the echo NPC's look) on each spot where an echo step waits; gone once it's heard. */
  private refreshEchoes(): void {
    const wanted = new Map(echoSpotsOn(gameStore.state, this.mapKey).map((spot) => [`${spot.questId}:${spot.x},${spot.y}`, spot]));
    for (const [key, sprite] of this.echoes) {
      if (wanted.has(key)) continue;
      this.scene.tweens.killTweensOf(sprite);
      this.scene.tweens.add({ targets: sprite, alpha: 0, duration: 900, onComplete: () => sprite.destroy() });
      this.echoes.delete(key);
    }
    for (const [key, spot] of wanted) {
      if (this.echoes.has(key)) continue;
      const painted = paintedNpc(spot.npc);
      const look = painted ? allLooks.characters[painted] : undefined;
      if (!look?.map || !this.scene.textures.exists(mapKey(painted!))) continue;
      const sprite = this.scene.add.sprite(spot.x * TILE + TILE / 2, spot.y * TILE + TILE / 2, mapKey(painted!), 0).setDepth(95).setAlpha(0);
      placePerson(sprite, look);
      playIdle(sprite);
      this.scene.tweens.add({ targets: sprite, alpha: 0.9, duration: 1200 });
      this.scene.tweens.add({ targets: sprite, y: sprite.y - 2, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.echoes.set(key, sprite);
    }
  }

  private refreshFigures(): void {
    const wanted = new Map(figuresOn(gameStore.state, this.mapKey).map((entry) => [`${entry.questId}:${entry.figure.x},${entry.figure.y}`, entry.figure]));
    for (const [key, placed] of this.figures) {
      if (wanted.has(key)) continue;
      placed.sprite.destroy();
      this.figures.delete(key);
    }
    for (const [key, figure] of wanted) {
      if (this.figures.has(key)) continue;
      const painted = figure.companion ? paintedCompanion(figure.companion) : undefined;
      const look = painted ? allLooks.characters[painted] : undefined;
      if (look?.map) {
        const sprite = this.scene.add.sprite(figure.x * TILE + TILE / 2, figure.y * TILE + TILE / 2, mapKey(painted!), 0).setDepth(95);
        sprite.setData("painted", painted);
        placePerson(sprite, look);
        playIdle(sprite);
        this.figures.set(key, { figure, sprite });
        continue;
      }
      const ref = figure.companion ? companionById.get(figure.companion)?.sprite : figure.sheet ? { sheet: figure.sheet, frame: figure.frame ?? 0 } : undefined;
      if (!ref || !this.scene.textures.exists(sheetKey(ref.sheet))) continue;
      const sprite = this.scene.add.sprite(figure.x * TILE + TILE / 2, figure.y * TILE + TILE / 2, sheetKey(ref.sheet), ref.frame).setDepth(95);
      animateIdle(this.scene, sprite, ref, 600);
      this.figures.set(key, { figure, sprite });
    }
    this.refreshFigureVisibility();
  }

  /** A figure with `near` shows only when the player is that close (Jan hidden in the reeds). */
  private refreshFigureVisibility(): void {
    for (const { figure, sprite } of this.figures.values()) {
      const distance = Math.max(Math.abs(figure.x - this.playerTile.x), Math.abs(figure.y - this.playerTile.y));
      sprite.setVisible(figure.near === undefined || distance <= figure.near);
    }
  }
}

export const tileOf = (x: number, y: number): { x: number; y: number } => ({ x: Math.floor(x / TILE), y: Math.floor(y / TILE) });
