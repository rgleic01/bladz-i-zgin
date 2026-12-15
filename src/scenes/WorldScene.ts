import Phaser from "phaser";
import { createTiledMap, preloadTiledMap, type MapObject } from "../world/tiledMap";
import { WorldEnemies } from "../world/WorldEnemies";
import { ASSET } from "./BootScene";
import { emit, on } from "./events";
import { SceneKey } from "./keys";

type WorldStartData = { mapKey?: string };

const PLAYER_SPEED = 80;
const ZOOM = 3;
/** How close (px, centre to centre) the player must be to talk to an NPC. */
const INTERACT_RANGE = 24;

/**
 * Walkable Tiled map. Still a test harness: placeholder player, collisions,
 * camera follow, debug markers for map objects, and E/Space next to an NPC
 * opens a test dialogue followed by a stub challenge.
 * Open with ?world in the URL (optionally ?world=<map-key>).
 */
export class WorldScene extends Phaser.Scene {
  private mapKey = "town-test";
  private player?: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  private npcs: MapObject[] = [];
  private enemies?: WorldEnemies;

  constructor() {
    super(SceneKey.World);
  }

  init(data: WorldStartData): void {
    this.mapKey = data.mapKey ?? "town-test";
  }

  preload(): void {
    preloadTiledMap(this, this.mapKey);
  }

  create(): void {
    const { tilemap, collision, objects, spawn } = createTiledMap(this, this.mapKey);

    this.physics.world.setBounds(0, 0, tilemap.widthInPixels, tilemap.heightInPixels);
    const player = this.physics.add.sprite(spawn.x + spawn.width / 2, spawn.y + spawn.height / 2, ASSET.playerSheet, 0);
    player.setDepth(100);
    player.setCollideWorldBounds(true);
    // Smaller body at the feet so the player can slip past corners.
    player.body.setSize(10, 8).setOffset(3, 8);
    this.player = player;
    if (collision) this.physics.add.collider(player, collision);

    this.npcs = objects.filter((object) => object.type === "npc");
    objects.filter((object) => object.type === "npc" || object.type === "exit").forEach((object) => this.addObjectMarker(object));

    // Touching a visible enemy starts a battle over the (paused) world.
    let fighting: Phaser.GameObjects.Sprite | undefined;
    this.enemies = new WorldEnemies(
      this,
      player,
      collision,
      objects,
      (enemy, sprite) => {
        fighting = sprite;
        player.setVelocity(0, 0);
        this.scene.launch(SceneKey.Battle, { enemyId: enemy.id, returnTo: SceneKey.World });
      },
      this.mapKey,
    );
    on(this, "battle:ended", (_enemyId, outcome) => {
      if (fighting) this.enemies?.settle(fighting, outcome);
      fighting = undefined;
      if (outcome === "lost") {
        // Until kapliczki and the death trial exist: wake up at the map's spawn point.
        player.body.reset(spawn.x + spawn.width / 2, spawn.y + spawn.height / 2);
      }
    });

    const camera = this.cameras.main;
    camera.setBounds(0, 0, tilemap.widthInPixels, tilemap.heightInPixels);
    camera.setZoom(ZOOM);
    camera.setRoundPixels(true);
    camera.startFollow(player, true);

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
    keyboard.on("keydown-I", () => this.scene.launch(SceneKey.Inventory, { returnTo: SceneKey.World })); // inventory (progression)
    // Keys released while an overlay had the keyboard would otherwise stay "down".
    this.events.on(Phaser.Scenes.Events.RESUME, () => keyboard.resetKeys());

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
    this.time.delayedCall(0, () => emit(this.game, "ui:status", `map: ${this.mapKey}`));
  }

  update(time: number): void {
    this.enemies?.update(time);
    const player = this.player;
    const cursors = this.cursors;
    const wasd = this.wasd;
    if (!player || !cursors || !wasd) return;

    const x = Number(cursors.right.isDown || wasd.right.isDown) - Number(cursors.left.isDown || wasd.left.isDown);
    const y = Number(cursors.down.isDown || wasd.down.isDown) - Number(cursors.up.isDown || wasd.up.isDown);
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(PLAYER_SPEED);
    player.setVelocity(velocity.x, velocity.y);
  }

  private interact(): void {
    const player = this.player;
    if (!player) return;
    const npc = this.npcs.find(
      (candidate) =>
        Phaser.Math.Distance.Between(
          player.x,
          player.y,
          candidate.x + Math.max(candidate.width, 16) / 2,
          candidate.y + Math.max(candidate.height, 16) / 2,
        ) <= INTERACT_RANGE,
    );
    if (!npc) return;
    player.setVelocity(0, 0);
    const npcId = String(npc.properties.npc ?? npc.name);
    // Debug placeholder lines (English): real Polish dialogue will come from /content.
    this.scene.launch(SceneKey.Dialogue, {
      npcId,
      speaker: `[test] ${npcId}`,
      lines: ["Dialogue overlay test, line 1 of 2.", "Line 2 of 2. Closing this starts the NPC's challenge, if it has one."],
      returnTo: SceneKey.World,
    });
  }

  private addObjectMarker(object: MapObject): void {
    const width = Math.max(object.width, 16);
    const height = Math.max(object.height, 16);
    const colour = object.type === "exit" ? 0xe8a417 : 0x9bb9c3;
    this.add
      .rectangle(object.x, object.y, width, height)
      .setOrigin(0)
      .setStrokeStyle(1, colour, 0.9)
      .setDepth(90);

    if (object.type === "npc") return;
    const zone = this.add.zone(object.x, object.y, width, height).setOrigin(0);
    this.physics.add.existing(zone, true);
    if (!this.player) return;
    let inside = false;
    this.physics.add.overlap(this.player, zone, () => {
      if (inside) return;
      inside = true;
      emit(this.game, "ui:status", `${object.type}: ${object.name} ${JSON.stringify(object.properties)}`);
      this.time.delayedCall(1500, () => {
        inside = false;
      });
    });
  }
}
