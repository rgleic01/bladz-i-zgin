import Phaser from "phaser";
import { createTiledMap, preloadTiledMap, type MapObject } from "../world/tiledMap";

type WorldStartData = { mapKey?: string };

const PLAYER_SHEET = "dawnlike:Player0";
const PLAYER_SPEED = 80;
const ZOOM = 3;

/**
 * Walkable Tiled map. For now a test harness for the map loader:
 * placeholder player, collisions, camera follow, and debug markers for map objects.
 * Open with ?world in the URL (optionally ?world=<map-key>).
 */
export class WorldScene extends Phaser.Scene {
  private mapKey = "town-test";
  private player?: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: Record<"up" | "down" | "left" | "right", Phaser.Input.Keyboard.Key>;
  private status?: Phaser.GameObjects.Text;

  constructor() {
    super("World");
  }

  init(data: WorldStartData): void {
    this.mapKey = data.mapKey ?? this.mapKey;
  }

  preload(): void {
    preloadTiledMap(this, this.mapKey);
    this.load.spritesheet(PLAYER_SHEET, `${import.meta.env.BASE_URL}assets/dawnlike/Characters/Player0.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
  }

  create(): void {
    const { tilemap, collision, objects, spawn } = createTiledMap(this, this.mapKey);
    this.textures.get(PLAYER_SHEET).setFilter(Phaser.Textures.FilterMode.NEAREST);

    this.physics.world.setBounds(0, 0, tilemap.widthInPixels, tilemap.heightInPixels);
    const player = this.physics.add.sprite(spawn.x + spawn.width / 2, spawn.y + spawn.height / 2, PLAYER_SHEET, 0);
    player.setDepth(100);
    player.setCollideWorldBounds(true);
    // Smaller body at the feet so the player can slip past corners.
    player.body.setSize(10, 8).setOffset(3, 8);
    this.player = player;
    if (collision) this.physics.add.collider(player, collision);

    objects.filter((object) => object.type !== "spawn").forEach((object) => this.addObjectMarker(object));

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

    this.status = this.add.text(12, 10, `Mapa: ${this.mapKey}`, {
      color: "#eaf3f3",
      fontFamily: "Nunito, sans-serif",
      fontSize: "16px",
      stroke: "#10252b",
      strokeThickness: 4,
    });
    // UI lives on its own unzoomed camera; the world camera ignores it and vice versa.
    camera.ignore(this.status);
    const uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    uiCamera.ignore(this.children.list.filter((child) => child !== this.status));
  }

  update(): void {
    const player = this.player;
    const cursors = this.cursors;
    const wasd = this.wasd;
    if (!player || !cursors || !wasd) return;

    const x = Number(cursors.right.isDown || wasd.right.isDown) - Number(cursors.left.isDown || wasd.left.isDown);
    const y = Number(cursors.down.isDown || wasd.down.isDown) - Number(cursors.up.isDown || wasd.up.isDown);
    const velocity = new Phaser.Math.Vector2(x, y).normalize().scale(PLAYER_SPEED);
    player.setVelocity(velocity.x, velocity.y);
  }

  private addObjectMarker(object: MapObject): void {
    const width = Math.max(object.width, 16);
    const height = Math.max(object.height, 16);
    const colour = { exit: 0xe8a417, npc: 0x9bb9c3, enemy: 0xa43d37, spawn: 0xffffff }[object.type];
    this.add
      .rectangle(object.x, object.y, width, height)
      .setOrigin(0)
      .setStrokeStyle(1, colour, 0.9)
      .setDepth(90);

    const zone = this.add.zone(object.x, object.y, width, height).setOrigin(0);
    this.physics.add.existing(zone, true);
    if (!this.player) return;
    let inside = false;
    this.physics.add.overlap(this.player, zone, () => {
      if (inside) return;
      inside = true;
      this.status?.setText(`${object.type}: ${object.name} ${JSON.stringify(object.properties)}`);
      this.time.delayedCall(1500, () => {
        inside = false;
      });
    });
  }
}
