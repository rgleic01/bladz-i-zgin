import { SideDirector, sideSheets } from "../world/SideDirector";
import Phaser from "phaser";
import { sound, tracksForMap } from "../audio/sound";
import { playSfx } from "../audio/sfx";
import { memoryDueAtRest, memoryDueNow, memoryOn, narrationText, type Memory } from "../world/memory";
import { loadDictionary } from "../words/dictionary";
import { meaningOptions, quizWords, restHp } from "../words/wordBank";
import type { WordQuizData } from "./WordQuizScene";
import { speak } from "../audio/speech";
import { deathContent, deathNote } from "../death/content";
import { readCorpse, recoverGold, settleDeath, type DeathCost, type TrialOutcome as DeathOutcome } from "../death/corpse";
import { pickNawiaItems } from "../death/trial";
import { bargainReady, payRansom, welesPrice, welesTakes } from "../death/bargain";
import type { WelesBargainData } from "./WelesBargainScene";
import { bank as sideBank } from "../side/content";
import { itemsNeeded } from "../side/trial";
import type { TrialData } from "./TrialScene";
import { effectiveStats } from "../progression/stats";
import { playNow } from "../state/playClock";
import { gameStore } from "../state/store";
import { Atmosphere } from "../world/atmosphere";
import { allLooks, paintedMap, paintedNpc, placePlayerBody, walkSheetKey } from "../world/looks";
import { mapKey, placePerson, playIdle } from "../world/paintedCharacters";
import { PaintedLook, preloadPaintedLook } from "../world/PaintedLook";
import { campfireLabels, dueTalk, markOffered, recordTalk, talkForm, type TalkOutcome } from "../party/campfire";
import { mapArea, worldContent } from "../world/content";
import { arrivalPoint, challengeOpen, containsPoint, exitInfo, objectCentre, type Point } from "../world/exits";
import { gateById } from "../challenge/gateContent";
import { exitBlockLine } from "../world/npcContent";
import { QuestDirector, tileOf } from "../world/QuestDirector";
import { animateIdle, loadCharacterSheets, sheetKey, useNearestFilter } from "../world/sprites";
import { npcById, npcs as npcContent, questById } from "../quests/content";
import { currentStep } from "../quests/engine";
import { HELP_SEEN_FLAG, helpContent } from "./HelpScene";
import { battleContent, companionById, enemyById } from "../battle/content";
import { createTiledMap, mapKeys, mapPixelSize, preloadTiledMap, type MapObject } from "../world/tiledMap";
import { WorldEnemies } from "../world/WorldEnemies";
import { PROLOG_SPEED, PrologDirector } from "../world/PrologDirector";
import { prologContent, startingMap } from "../prolog/content";
import { ASSET, PLAYER_FACINGS, type Facing } from "./BootScene";
import { emit, on } from "./events";
import { SceneKey } from "./keys";
import { letterReady } from "./LetterScene";
import { pendingOffer } from "../progression/perks";
import { bookReady } from "./BookScene";

/**
 * mapKey: map to load (default: the saved location's map, else content/world.json startMap).
 * from:   the map the player walked in from (arrive at the exit leading back there).
 * entry:  object name to arrive at instead.
 */
export type WorldStartData = {
  mapKey?: string;
  from?: string;
  entry?: string;
  /** Waking up after death: arrive at `entry` (a kapliczka) or the spawn, never the saved spot. */
  respawn?: boolean;
  /** Shown once the map is up (a notice sent before a restart would be lost). */
  notice?: string;
};


const FADE_MS = 250;
const npcSheets = () => npcContent.map((npc) => npc.sprite.sheet);
/** Companions can stand in the world as quest figures (Jan in the reeds). */
const companionSheets = () => [...companionById.values()].map((companion) => companion.sprite.sheet);
/** Save flag holding the last kapliczka: "<mapKey>:<object name>". */
const RESPAWN_FLAG = "respawn";
/** The map the player was taken to (the arrest): leaving it clears the respawn point there. */
const TAKEN_FLAG = "taken-to";

const PLAYER_SPEED = 80;
const ZOOM = 3;
/** How close (px, centre to centre) the player must be to talk to an NPC. */
const INTERACT_RANGE = 24;

/**
 * Walkable Tiled map: player, collisions, camera follow, visible enemies, and exits
 * to other maps (the scene restarts with the new map, which also brings beaten enemies back).
 * E/Space next to an NPC still opens a test dialogue followed by a stub challenge.
 * Open with ?world in the URL (optionally ?world=<map-key>).
 */
export class WorldScene extends Phaser.Scene {
  private mapKey = "";
  private from?: string;
  private entry?: string;
  private exits: MapObject[] = [];
  /** Exits only fire after the player has stood outside all of them (no bouncing back on arrival). */
  private exitsArmed = false;
  private leaving = false;
  private respawning = false;
  private pendingNotice?: string;
  private facing: Facing = "down";
  /** The walk animations' prefix: the hero's, or a walk sheet worn in a memory. */
  private walkPrefix = "player-walk";
  private player?: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  private npcs: MapObject[] = [];
  /** Content NPCs' sprites: where they stand now (`positions`) and whether they're there (`visibleWhen`). */
  private npcSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private shrines: MapObject[] = [];
  private side?: SideDirector;
  private quests?: QuestDirector;
  private enemies?: WorldEnemies;
  /** Only on the prolog road. */
  private prolog?: PrologDirector;
  /** A memory (Pamięć I, II): its intro is open (starting) or its lullaby and outro are playing (ending). */
  private memoryStarting = false;
  private memoryEnding = false;
  /** Darkness, lights, fog and camera effects (content/atmosphere.json). */
  private atmosphere?: Atmosphere;
  /** Painted art in place of the tiles (content/looks.json). */
  private painted?: PaintedLook;

  constructor() {
    super(SceneKey.World);
  }

  init(data: WorldStartData): void {
    const saved = gameStore.state.location;
    const known = mapKeys();
    const savedMap = saved && known.includes(saved.mapKey) ? saved.mapKey : undefined;
    // A new game starts on the prolog road, unless it was played (or its text isn't in yet).
    const start = startingMap(data.mapKey ?? savedMap ?? worldContent.startMap, gameStore.state.flags);
    this.mapKey = start.mapKey;
    this.from = data.from ?? start.from;
    this.prolog = undefined;
    this.memoryStarting = false;
    this.memoryEnding = false;
    this.entry = data.entry;
    this.respawning = data.respawn ?? false;
    this.pendingNotice = data.notice;
    this.exits = [];
    this.exitsArmed = false;
    this.leaving = false;
  }

  preload(): void {
    preloadTiledMap(this, this.mapKey);
    if (paintedMap(this.mapKey)) preloadPaintedLook(this, this.mapKey, mapPixelSize(this.mapKey));
    loadCharacterSheets(this, [...npcSheets(), ...sideSheets(), ...companionSheets()]);
  }

  create(): void {
    const { tilemap, collision, objects } = createTiledMap(this, this.mapKey);
    sound.setScene(tracksForMap(this.mapKey));

    this.physics.world.setBounds(0, 0, tilemap.widthInPixels, tilemap.heightInPixels);
    const mapSize = { width: tilemap.widthInPixels, height: tilemap.heightInPixels };
    const start = this.startPoint(objects, mapSize);
    // In a memory the player may walk as someone else (Pamięć II: Dobrawa's walk sheet).
    const wearing = memoryOn(this.mapKey)?.player;
    this.walkPrefix = wearing && this.textures.exists(walkSheetKey(wearing)) ? walkSheetKey(wearing) : "player-walk";
    const player = this.physics.add.sprite(start.x, start.y, this.walkPrefix === "player-walk" ? ASSET.playerSheet : this.walkPrefix, 0);
    player.setDepth(100);
    player.setCollideWorldBounds(true);
    this.atmosphere = new Atmosphere(this, this.mapKey, mapSize, player, paintedMap(this.mapKey)?.atmosphere);
    const look = paintedMap(this.mapKey);
    this.painted = look && new PaintedLook(this, this.mapKey, look, tilemap, player);
    // Smaller body at the feet so the player can slip past corners.
    placePlayerBody(player);
    this.player = player;
    if (collision) this.physics.add.collider(player, collision);

    this.npcs = objects.filter((object) => object.type === "npc");
    this.exits = objects.filter((object) => object.type === "exit");
    this.shrines = objects.filter((object) => object.type === "shrine");
    this.saveLocation(start);
    // NPCs with content (content/area1/npcs.json) get their sprite; others (test NPCs) a debug marker.
    useNearestFilter(this, [...npcSheets(), ...sideSheets(), ...companionSheets()]);
    const npcSprites = new Map<string, Phaser.GameObjects.Sprite>();
    this.npcSprites = npcSprites;
    for (const object of this.npcs) {
      const npc = npcById.get(String(object.properties.npc ?? object.name));
      if (!npc) continue;
      const centre = objectCentre(object);
      const painted = paintedNpc(npc.id);
      const look = painted ? allLooks.characters[painted] : undefined;
      const sprite = look?.map
        ? this.physics.add.staticSprite(centre.x, centre.y, mapKey(painted!), 0).setDepth(95)
        : this.physics.add.staticSprite(centre.x, centre.y, sheetKey(npc.sprite.sheet), npc.sprite.frame).setDepth(95);
      if (look?.map) {
        sprite.setData("painted", painted);
        placePerson(sprite, look);
        playIdle(sprite);
      } else animateIdle(this, sprite, npc.sprite, 520 + Math.random() * 120);
      this.physics.add.collider(player, sprite);
      npcSprites.set(npc.id, sprite);
    }
    this.quests = new QuestDirector(this, this.mapKey, npcSprites, tilemap);
    this.side = new SideDirector(this, this.mapKey, objects);
    if (this.mapKey === prologContent.map) {
      this.prolog = new PrologDirector(this, player, objects, (next) => {
        this.leaving = true;
        player.body.enable = false;
        this.cameras.main.fadeOut(1200);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ mapKey: next.map, from: next.from }));
      });
    }
    const drawnBySide = new Set(["creature", "chest", "relic", "trigger", "arrival"]); // arrival: a named spot to wake at
    objects
      .filter((object) => object.type !== "spawn" && object.type !== "enemy" && !drawnBySide.has(object.type) && !(object.type === "npc" && npcById.has(String(object.properties.npc ?? object.name))))
      .forEach((object) => this.addObjectMarker(object));

    // Your corpse rises as an upiór where you died (failed Nawia trial), carrying your grosze.
    const corpse = readCorpse(gameStore.state.flags);
    const enemyObjects =
      corpse && corpse.mapKey === this.mapKey
        ? [...objects, { type: "enemy" as const, name: "upior", x: corpse.x - 8, y: corpse.y - 8, width: 16, height: 16, properties: { enemy: deathContent.upiorEnemy } }]
        : objects;

    // Touching a visible enemy starts a battle over the (paused) world.
    let fighting: Phaser.GameObjects.Sprite | undefined;
    let deathSpot: Point = start;
    this.enemies = new WorldEnemies(
      this,
      player,
      collision,
      enemyObjects,
      (enemy, sprite) => {
        fighting = sprite;
        deathSpot = { x: player.x, y: player.y };
        player.setVelocity(0, 0);
        this.scene.launch(SceneKey.Battle, { enemyId: enemy.id, returnTo: SceneKey.World });
      },
      this.mapKey,
      () => gameStore.state.flags,
    );
    // A quest step's fight (a4-q8: Smętek at the lamp) starts where the player stands.
    on(this, "world:battle", (enemyId) => {
      fighting = undefined;
      deathSpot = { x: player.x, y: player.y };
      player.setVelocity(0, 0);
      this.scene.launch(SceneKey.Battle, { enemyId, returnTo: SceneKey.World });
    });
    on(this, "battle:ended", (enemyId, outcome) => {
      if (fighting) this.enemies?.settle(fighting, outcome);
      fighting = undefined;
      // Bosses (and others) can set a story flag when beaten, e.g. "a1-leszy-defeated".
      const defeatFlag = enemyById.get(enemyId)?.defeatFlag;
      if (outcome === "won" && defeatFlag) gameStore.update((state) => void (state.flags[defeatFlag] = true));
      // Some enemies say something as they fall (the leszy: the mist isn't from his forest).
      const defeatLine = outcome === "won" ? enemyById.get(enemyId)?.defeatLine : undefined;
      if (defeatLine) {
        emit(this.game, "ui:notice", `${enemyById.get(enemyId)?.name}: ${defeatLine.text}`);
        void speak(defeatLine.text, { rate: 0.85, voice: defeatLine.voice }).catch(() => undefined);
      }
      if (outcome === "won" && enemyId === deathContent.upiorEnemy) {
        let gold = 0;
        gameStore.update((state) => {
          gold = recoverGold(state);
        });
        emit(this.game, "ui:notice", deathContent.labels.goldRecovered.replace("{gold}", String(gold)));
      }
      if (outcome !== "lost") return;
      // Death (Rob, 2026-12-16): the map resets; a passed trial costs a share of the purse (scattered
      // among the map's creatures), a failed one all of it, unless Weles's ransom is paid in words.
      const spot = deathSpot;
      const map = this.side?.deathMap() ?? { creatureKeys: [] };
      const toll = deathContent.toll;
      const settle = (result: DeathOutcome): DeathCost => {
        let cost: DeathCost = { lost: 0, scattered: 0 };
        gameStore.update((state) => {
          cost = settleDeath(state, result, { mapKey: this.mapKey, ...spot }, map, toll.share);
        });
        return cost;
      };
      const wake = (first: string, cost: DeathCost): void => {
        const notes = [
          first,
          cost.lost > 0 ? deathContent.labels.goldLost : "",
          cost.scattered > 0 ? deathNote(toll.labels.scattered, { gold: cost.scattered }) : "",
          deathNote(toll.labels.mapReset),
        ];
        sound.leaveMoment();
        this.respawn(notes.filter(Boolean).join(" "));
      };
      // Nawia: Weles tests your listening, starting with words you recently missed.
      const rule = deathContent.trial.listening;
      const items = pickNawiaItems(gameStore.state.words, Date.now(), sideBank, itemsNeeded(rule), Math.random, playNow(gameStore));
      if (items.length < itemsNeeded(rule)) {
        wake(deathContent.labels.noTrial, settle("none"));
        return;
      }
      const fail = (): void => wake(deathContent.labels.trialFailed, settle("failed"));
      const trial: Omit<TrialData, "returnTo"> = {
        name: deathContent.trial.name,
        ...rule,
        draw: {},
        items,
        noRetry: true,
        onDone: (result) => {
          if (this.leaving) return;
          if (result === "won") {
            wake(deathContent.labels.trialPassed, settle("passed"));
            return;
          }
          // Failed: Weles may give the purse back for words he chooses (src/death/bargain.ts).
          const bargain = deathContent.bargain;
          const area = mapArea(this.mapKey);
          const words = bargainReady(bargain) ? welesTakes(gameStore.state, welesPrice(gameStore.state, area, bargain.maxPrice), Math.random) : [];
          if (!bargainReady(bargain) || words.length === 0 || gameStore.state.player.gold <= 0) {
            fail();
            return;
          }
          const offer: Omit<WelesBargainData, "returnTo"> = {
            content: bargain,
            words,
            onPay: () => {
              if (this.leaving) return;
              gameStore.update((state) => payRansom(state, words, area, Date.now()));
              wake(bargain.labels.wokeUp, settle("passed"));
            },
            onRefuse: () => {
              if (!this.leaving) fail();
            },
          };
          this.scene.launch(SceneKey.WelesBargain, { ...offer, returnTo: SceneKey.World });
        },
      };
      sound.enterMoment("nawia");
      this.scene.launch(SceneKey.Trial, { ...trial, returnTo: SceneKey.World });
    });

    const camera = this.cameras.main;
    camera.setBounds(0, 0, tilemap.widthInPixels, tilemap.heightInPixels);
    const memory = memoryOn(this.mapKey);
    camera.setZoom(ZOOM * (memory?.zoom ?? 1));
    camera.setRoundPixels(true);
    camera.startFollow(player, true);
    camera.fadeIn(FADE_MS);
    if (memory?.content) this.memoryTitle(memory.content.title, memory.content.subtitle);

    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error("Keyboard input is not available.");
    this.cursors = keyboard.createCursorKeys();
    this.wasd = {
      up: keyboard.addKey("W"),
      down: keyboard.addKey("S"),
      left: keyboard.addKey("A"),
      right: keyboard.addKey("D"),
    };
    keyboard.on("keydown-E", () => this.interact());
    keyboard.on("keydown-SPACE", () => this.interact());
    keyboard.on("keydown-Q", () => this.scene.launch(SceneKey.QuestLog, { returnTo: SceneKey.World }));
    keyboard.on("keydown-H", () => this.scene.launch(SceneKey.Help, { returnTo: SceneKey.World }));
    // First time in the world: show how to play once. Not on the prolog road (its mood comes first):
    // the help opens on the first map after it, the village.
    if (helpContent.showOnFirstVisit && !this.prolog && !gameStore.state.flags[HELP_SEEN_FLAG]) {
      gameStore.update((draft) => {
        draft.flags[HELP_SEEN_FLAG] = true;
      });
      this.time.delayedCall(300, () => this.scene.launch(SceneKey.Help, { returnTo: SceneKey.World }));
    }
    on(this, "world:travel", (mapKey, entry, notice) => this.travel(mapKey, entry, notice));
    on(this, "quest:replay", (questId) => {
      const quest = questById.get(questId);
      const step = quest && currentStep(gameStore.state, quest);
      if (quest && step) this.time.delayedCall(50, () => this.quests?.replay(quest, step));
    });
    keyboard.on("keydown-I", () => this.scene.launch(SceneKey.Inventory, { returnTo: SceneKey.World })); // inventory (progression)
    keyboard.on("keydown-T", () => this.scene.launch(SceneKey.Stats, { returnTo: SceneKey.World })); // progress / stats
    keyboard.on("keydown-L", () => {
      if (this.quests?.openLetter()) return;
      if (letterReady()) this.scene.launch(SceneKey.Letter, { returnTo: SceneKey.World });
    });
    keyboard.on("keydown-K", () => {
      if (bookReady()) this.scene.launch(SceneKey.Book, { returnTo: SceneKey.World });
    });
    // Keys released while an overlay had the keyboard would otherwise stay "down".
    this.events.on(Phaser.Scenes.Events.RESUME, () => keyboard.resetKeys());
    // A level-up perk choice waits (after a battle or a quest panel closes, or on arrival).
    this.events.on(Phaser.Scenes.Events.RESUME, () => this.offerPerks());
    this.offerPerks();

    on(this, "dialogue:closed", (npcId) => {
      // Test wiring until NPCs and quests come from content in Phase 1:
      // an npc object's "challenge" property (set in Tiled) starts that challenge.
      const challengeId = this.npcs.find((npc) => String(npc.properties.npc ?? npc.name) === npcId)?.properties.challenge;
      if (typeof challengeId === "string" && challengeId) {
        this.scene.launch(SceneKey.Challenge, { challengeId, returnTo: SceneKey.World });
      }
    });
    on(this, "challenge:closed", (challengeId, passed) => {
      emit(this.game, "ui:status", `challenge ${challengeId}: ${passed ? "passed" : "closed"}`);
    });

    this.scene.launch(SceneKey.UI);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(SceneKey.UI));
    // UI's create() runs on the next step, so send the first status once it exists.
    this.time.delayedCall(0, () => {
      emit(this.game, "ui:status", `map: ${this.mapKey}`);
      if (this.pendingNotice) emit(this.game, "ui:notice", this.pendingNotice);
    });
  }

  update(time: number, delta: number): void {
    this.enemies?.update(time);
    this.atmosphere?.update(time, delta);
    this.painted?.update(time);
    const player = this.player;
    const cursors = this.cursors;
    const wasd = this.wasd;
    if (!player || !cursors || !wasd) return;

    const x = Number(cursors.right.isDown || wasd.right.isDown) - Number(cursors.left.isDown || wasd.left.isDown);
    const y = Number(cursors.down.isDown || wasd.down.isDown) - Number(cursors.up.isDown || wasd.up.isDown);
    const frozen = this.prolog?.frozen || this.leaving;
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(frozen ? 0 : this.prolog ? PROLOG_SPEED : PLAYER_SPEED);
    player.setVelocity(velocity.x, velocity.y);
    this.animateWalk(player, frozen ? 0 : x, frozen ? 0 : y);
    this.prolog?.update({ x: player.body.center.x, y: player.body.center.y });
    const feet = tileOf(player.body.center.x, player.body.center.y);
    this.quests?.onTile(feet.x, feet.y);
    this.quests?.updateHum(player.x, player.y);
    this.checkExits(player);
    this.checkMemoryStart();
    this.checkMemoryEnd();
  }

  /** Faces the way the player moves (horizontal wins on diagonals); stands on the first frame when still. */
  private animateWalk(player: Phaser.GameObjects.Sprite, x: number, y: number): void {
    if (x === 0 && y === 0) {
      player.anims.stop();
      player.setFrame(PLAYER_FACINGS.indexOf(this.facing) * 4);
      return;
    }
    this.facing = x < 0 ? "left" : x > 0 ? "right" : y < 0 ? "up" : "down";
    player.anims.play(`${this.walkPrefix}-${this.facing}`, true);
  }

  /** Kapliczka: full HP, and this becomes the respawn point. */
  private rest(shrine: MapObject): void {
    gameStore.update((state) => {
      state.flags[RESPAWN_FLAG] = `${this.mapKey}:${shrine.name}`;
    });
    const due = quizWords(gameStore.state, Date.now(), playNow(gameStore));
    if (due.length === 0) {
      this.restHeal(true);
      return;
    }
    // Banked words that are due come back first, heard aloud (Rob, 2026-12-18): a pass heals fully, a miss halfway.
    void loadDictionary().then((dictionary) => {
      const bank = Object.values(gameStore.state.wordBank);
      const items = due.map((word) => ({ word, options: meaningOptions(word, bank, dictionary.values()) }));
      const data: WordQuizData = { items, returnTo: SceneKey.World, onDone: (passed) => this.restHeal(passed) };
      this.scene.launch(SceneKey.WordQuiz, data);
    });
  }

  private restHeal(passed: boolean): void {
    gameStore.update((state) => {
      state.player.hp = restHp(state.player.hp, effectiveStats(state).maxHp, passed);
    });
    emit(this.game, "ui:notice", worldContent.labels.shrineRest);
    playSfx("heal");
    const memory = memoryDueAtRest(gameStore.state.flags, this.mapKey);
    if (memory) {
      this.enterMemory(memory);
      return;
    }
    this.campfire();
  }

  // ---- Memories: Pamięć I, II (src/world/memory.ts) ----------------------------------------

  /** Sinking into a memory (asleep at the kapliczka, or the toy in the hand): the intro, then the memory's map. */
  private enterMemory(memory: Memory): void {
    if (!memory.content) return;
    this.memoryStarting = true;
    sound.enterMoment("campfire");
    this.scene.launch(SceneKey.QuestPanel, {
      narration: narrationText(memory.content.intro),
      returnTo: SceneKey.World,
      onDone: () => {
        this.leaving = true;
        if (this.player) this.player.body.enable = false;
        this.cameras.main.fadeOut(FADE_MS * 3, 40, 26, 8);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ mapKey: memory.map }));
      },
    });
  }

  /** A memory that starts where the player stands (Pamięć II: the toy picked up), once nothing else is open. */
  private checkMemoryStart(): void {
    if (this.memoryStarting || this.leaving) return;
    const memory = memoryDueNow(gameStore.state.flags, this.mapKey);
    if (!memory || this.panelOpen()) return;
    this.player?.setVelocity(0, 0);
    this.enterMemory(memory);
  }

  private panelOpen(): boolean {
    return this.scene.manager.getScenes(true).some((scene) => scene.scene.key !== SceneKey.World && scene.scene.key !== SceneKey.UI);
  }

  /** The title card over the memory's first seconds. */
  private memoryTitle(titleText: string, subtitleText: string): void {
    const { width, height } = this.scale;
    const style = { fontFamily: "Nunito, sans-serif", color: "#fff3d6", stroke: "#3a2410", strokeThickness: 6 };
    const title = this.add.text(width / 2, height / 2 - 18, titleText, { ...style, fontSize: "44px", fontStyle: "800" });
    const subtitle = this.add.text(width / 2, height / 2 + 26, subtitleText, { ...style, fontSize: "20px", strokeThickness: 4 });
    for (const text of [title, subtitle]) text.setOrigin(0.5).setScrollFactor(0).setDepth(2000).setAlpha(0).setResolution(2);
    // The camera is zoomed in: counter-scale so the card keeps its screen size.
    const scale = 1 / this.cameras.main.zoom;
    for (const text of [title, subtitle]) text.setScale(scale).setPosition(width / 2 + (text.x - width / 2) * scale, height / 2 + (text.y - height / 2) * scale);
    this.tweens.add({ targets: [title, subtitle], alpha: 1, duration: 1400, delay: 400, hold: 2600, yoyo: true, onComplete: () => [title, subtitle].forEach((text) => text.destroy()) });
  }

  /** Once the last quest of the memory is done and nothing else is open: the lullaby, the outro, waking up. */
  private checkMemoryEnd(): void {
    const memory = memoryOn(this.mapKey);
    if (!memory?.content || this.memoryEnding || !gameStore.state.flags[memory.done] || this.panelOpen()) return;
    this.memoryEnding = true;
    const content = memory.content;
    const singerId = content.singer ?? memory.singer;
    const singer = singerId ? npcById.get(singerId)?.name : undefined;
    this.scene.launch(SceneKey.QuestPanel, {
      speaker: singer,
      lines: content.lullaby,
      returnTo: SceneKey.World,
      onDone: () =>
        this.scene.launch(SceneKey.QuestPanel, {
          narration: narrationText(content.outro),
          returnTo: SceneKey.World,
          onDone: () => {
            gameStore.update((state) => {
              state.player.hp = effectiveStats(state).maxHp;
            });
            if (memory.wake === "respawn") this.respawn("");
            else this.wakeAt(memory.wake.mapKey, memory.wake.entry);
          },
        }),
    });
  }

  /** Out of a memory to a named spot (Pamięć II: back in the herbwoman's hut, the toy in his hand). */
  private wakeAt(mapKey: string, entry: string): void {
    this.leaving = true;
    if (this.player) this.player.body.enable = false;
    this.cameras.main.fadeOut(FADE_MS * 3);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ mapKey, entry }));
  }

  /** At a kapliczka a companion may share a story or a note, then ask one question (src/party/campfire.ts). */
  private campfire(): void {
    const talk = dueTalk(gameStore.state);
    if (!talk) return;
    gameStore.update((state) => markOffered(state));
    const name = companionById.get(talk.companion)?.name ?? talk.companion;
    const onDone = ({ completed, passed }: { completed: boolean; passed: boolean }): void => {
      sound.leaveMoment();
      if (!completed) return; // closed early: it comes back at a later rest
      let outcome: TalkOutcome = { trust: 0, unlocked: [] };
      gameStore.update((state) => {
        outcome = recordTalk(state, talk, passed, Date.now());
      });
      if (!passed) {
        emit(this.game, "ui:notice", campfireLabels.missed.replace("{name}", name));
        return;
      }
      emit(this.game, "ui:notice", campfireLabels.trustUp.replace("{name}", name));
      for (const flag of outcome.unlocked) {
        const combo = battleContent.combos.find((candidate) => candidate.needsFlag === flag);
        if (combo) emit(this.game, "ui:notice", campfireLabels.unlocked.replace("{skill}", combo.name));
      }
    };
    const form = talkForm(gameStore.state, talk);
    const common = { speaker: name, oneTry: true, onDone, returnTo: SceneKey.World };
    sound.enterMoment("campfire");
    this.time.delayedCall(400, () =>
      this.scene.launch(
        SceneKey.QuestPanel,
        form.kind === "note"
          ? { ...common, reading: { ...form.note, questions: [form.question] } }
          : { ...common, lines: form.lines, hideText: true, questions: [form.question] },
      ),
    );
  }

  /**
   * Wake up at the last kapliczka (flag "respawn" = "<mapKey>:<object name>"), else this map's spawn.
   * Always reloads the map: the area's enemies reset, and an upiór appears if your corpse is there.
   */
  private respawn(notice: string): void {
    const [savedMap, entry] = String(gameStore.state.flags[RESPAWN_FLAG] ?? "").split(":");
    const mapKey = savedMap && mapKeys().includes(savedMap) ? savedMap : this.mapKey;
    const next: WorldStartData = { mapKey, entry: mapKey === savedMap ? entry : undefined, respawn: true, notice };
    this.leaving = true;
    if (this.player) this.player.body.enable = false;
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart(next));
  }

  /**
   * Taken somewhere (the Area 3 arrest): wake at `entry` on `mapKey`. That spot becomes the respawn point too,
   * so dying in the jail doesn't let the player out.
   */
  private travel(mapKey: string, entry: string, notice: string): void {
    if (this.leaving || !mapKeys().includes(mapKey)) return;
    gameStore.update((state) => {
      state.flags[RESPAWN_FLAG] = `${mapKey}:${entry}`;
      state.flags[TAKEN_FLAG] = mapKey;
    });
    this.leaving = true;
    if (this.player) this.player.body.enable = false;
    this.cameras.main.fadeOut(FADE_MS * 3);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ mapKey, entry, notice }));
  }

  private startPoint(objects: MapObject[], mapSize: { width: number; height: number }): Point {
    if (this.from || this.entry || this.respawning) return arrivalPoint(objects, mapSize, this.from, this.entry);
    const saved = gameStore.state.location;
    if (saved && saved.mapKey === this.mapKey) return { x: saved.x, y: saved.y };
    return arrivalPoint(objects, mapSize);
  }

  private saveLocation(point: Point): void {
    gameStore.update((state) => {
      state.location = { mapKey: this.mapKey, x: Math.round(point.x), y: Math.round(point.y) };
    });
  }

  private checkExits(player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody): void {
    if (this.leaving) return;
    const feet = { x: player.body.center.x, y: player.body.center.y };
    const exit = this.exits.find((candidate) => containsPoint(candidate, feet));
    if (!exit) {
      this.exitsArmed = true;
      return;
    }
    if (!this.exitsArmed) return;
    this.exitsArmed = false;
    const info = exitInfo(exit, gameStore.state.flags);
    if (info.locked) {
      // An exit may open a challenge (the area gate) once its requirements are met (exits.ts challengeOpen).
      if (challengeOpen(exit, gameStore.state.flags, (id) => gateById.get(id)?.requires.flags ?? [])) {
        player.setVelocity(0, 0);
        this.scene.launch(SceneKey.Challenge, { challengeId: String(exit.properties.challenge), returnTo: SceneKey.World });
        return;
      }
      // An NPC may guard the exit (Tiled property lockedBy = npc id): it says its line aloud.
      const guard = exit.properties.lockedBy ? exitBlockLine(String(exit.properties.lockedBy), exit.name, gameStore.state.flags) : undefined;
      if (guard) {
        emit(this.game, "ui:notice", `${guard.speaker}: ${guard.line.text}`);
        void speak(guard.line.text, { rate: 0.9, voice: guard.line.voice }).catch(() => undefined);
      } else {
        emit(this.game, "ui:notice", worldContent.labels.exitLocked);
      }
      return;
    }
    if (!mapKeys().includes(info.target)) {
      // Open, but the next area is not built yet.
      emit(this.game, "ui:notice", worldContent.labels.exitUnbuilt);
      return;
    }
    this.leaving = true;
    player.setVelocity(0, 0);
    player.body.enable = false;
    // Walking out of the place you were taken to (the jail): you no longer wake up there.
    if (String(gameStore.state.flags[RESPAWN_FLAG] ?? "").startsWith(`${this.mapKey}:`) && gameStore.state.flags[TAKEN_FLAG] === this.mapKey) {
      gameStore.update((state) => {
        delete state.flags[RESPAWN_FLAG];
        delete state.flags[TAKEN_FLAG];
      });
    }
    const next: WorldStartData = { mapKey: info.target, from: this.mapKey, entry: info.entry };
    this.cameras.main.fadeOut(FADE_MS);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart(next));
  }

  /** Opens the perk choice if one waits and nothing else is open. Nothing while perks.json is a draft. */
  private offerPerks(): void {
    this.time.delayedCall(400, () => {
      if (!this.scene.isActive() || this.scene.isActive(SceneKey.Dialogue) || document.body.classList.contains("challenge-open")) return;
      if (pendingOffer(gameStore.state)) this.scene.launch(SceneKey.Perk, { returnTo: SceneKey.World });
    });
  }

  private interact(): void {
    const player = this.player;
    if (!player) return;
    // A quest spot (e.g. the herb next to the forest kapliczka) wins when it is nearer than the shrine.
    const feet = tileOf(player.body.center.x, player.body.center.y);
    const shrine = this.shrines.find((candidate) => {
      const centre = objectCentre(candidate);
      return Phaser.Math.Distance.Between(player.x, player.y, centre.x, centre.y) <= INTERACT_RANGE;
    });
    const spot = this.quests?.spotNear(feet.x, feet.y);
    const fromPlayer = (x: number, y: number) => Phaser.Math.Distance.Between(player.x, player.y, x, y);
    const shrineDistance = shrine ? fromPlayer(objectCentre(shrine).x, objectCentre(shrine).y) : Infinity;
    const spotDistance = spot ? fromPlayer((spot.spot.x + (spot.spot.w ?? 1) / 2) * 16, (spot.spot.y + (spot.spot.h ?? 1) / 2) * 16) : Infinity;
    if (shrine && spotDistance >= shrineDistance) {
      this.rest(shrine);
      return;
    }
    // A content NPC is where its sprite is (it may have moved: `positions`) and only if shown (`visibleWhen`).
    const npcCentre = (candidate: MapObject): { x: number; y: number } | undefined => {
      const sprite = this.npcSprites.get(String(candidate.properties.npc ?? candidate.name));
      if (sprite) return sprite.visible ? { x: sprite.x, y: sprite.y } : undefined;
      return { x: candidate.x + Math.max(candidate.width, 16) / 2, y: candidate.y + Math.max(candidate.height, 16) / 2 };
    };
    const npc = this.npcs.find((candidate) => {
      const centre = npcCentre(candidate);
      return centre !== undefined && fromPlayer(centre.x, centre.y) <= INTERACT_RANGE;
    });
    player.setVelocity(0, 0);
    // An active quest spot at least as near as the NPC wins (Rob, 2026-12-18: the horseshoe on the anvil at (6,18)
    // couldn't be taken, because the blacksmith beside it always answered first).
    const npcCentreNow = npc && npcCentre(npc);
    const npcDistance = npcCentreNow ? fromPlayer(npcCentreNow.x, npcCentreNow.y) : Infinity;
    // So does a spot where this very NPC's scene plays (`at`): the merchant beside his wagon only names the speaker.
    const npcScene = !!spot && !!npc && "step" in spot && "npc" in spot.step && spot.step.npc === String(npc.properties.npc ?? npc.name);
    if (spot && (spotDistance <= npcDistance || npcScene)) {
      this.quests?.interactAt(feet.x, feet.y);
      return;
    }
    if (!npc) {
      // Quest spots first (the notice board is a quest spot in a1-q2), then side content.
      if (spot) this.quests?.interactAt(feet.x, feet.y);
      else if (!this.side?.interact(player.x, player.y, feet.x, feet.y)) this.quests?.interactAt(feet.x, feet.y);
      return;
    }
    const npcId = String(npc.properties.npc ?? npc.name);
    if (this.quests?.talk(npcId)) return;
    // Debug placeholder lines (English): real Polish dialogue will come from /content.
    this.scene.launch(SceneKey.Dialogue, {
      npcId,
      speaker: `[test] ${npcId}`,
      lines: ["Dialogue overlay test, line 1 of 2.", "Line 2 of 2. Closing this starts the NPC's challenge, if it has one."],
      returnTo: SceneKey.World,
    });
  }

  private addObjectMarker(object: MapObject): void {
    if (this.painted) {
      if (object.type === "exit") this.painted.addExit(object.x, object.y, object.width, object.height);
      return;
    }
    const width = Math.max(object.width, 16);
    const height = Math.max(object.height, 16);
    const colour = object.type === "exit" ? 0xe8a417 : object.type === "shrine" ? 0xf2d27a : 0x9bb9c3;
    this.add
      .rectangle(object.x, object.y, width, height)
      .setOrigin(0)
      .setStrokeStyle(1, colour, 0.9)
      .setDepth(90);

  }
}
