import Phaser from "phaser";
import { enemyById, type EnemyContent } from "../battle/content";
import type { MapObject } from "./tiledMap";
import { allLooks, paintedEnemy } from "./looks";
import { mapKey, placeCreature, playIdle } from "./paintedCharacters";
import { animateIdle, sheetKey } from "./sprites";

type Wanderer = {
  enemy: EnemyContent;
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  home: Phaser.Math.Vector2;
  nextTurnAt: number;
};

const WANDER_RADIUS = 40;
const BOSS_SCALE = 1.75;
/** An enemy that wakes (afterFlag) waits until the player is at least this far (px) from its spot. */
const WAKE_DISTANCE = 64;
const WANDER_SPEED = 28;
const GRACE_MS = 2000;

/**
 * Visible enemies on a map (ROADMAP: no random encounters). They wander near
 * where they were placed in Tiled; bosses stand still. Touching one calls onEngage.
 * Defeated enemies are removed until the map is entered again (the scene restarts).
 */
export class WorldEnemies {
  private readonly wanderers: Wanderer[] = [];
  private graceUntil = 0;
  private engaged = false;
  /** Enemies waiting for their afterFlag. */
  private sleeping: Array<{ object: MapObject; flag: string }> = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody,
    private readonly collision: Phaser.Tilemaps.TilemapLayer | undefined,
    objects: MapObject[],
    private readonly onEngage: (enemy: EnemyContent, sprite: Phaser.GameObjects.Sprite) => void,
    mapKey: string,
    /** The save's flags, read again every frame while an enemy sleeps. */
    private readonly flags: () => Record<string, unknown> = () => ({}),
  ) {
    for (const object of objects) {
      if (object.type !== "enemy") continue;
      const id = String(object.properties.enemy ?? "");
      if (!enemyById.has(id)) {
        throw new Error(`Map ${mapKey}: enemy object "${object.name}" has enemy="${id}", which is not in content/enemies.json.`);
      }
      // A beaten boss stays beaten (Rob, 2026-12-18); ordinary enemies return when the map is entered again.
      const enemy = enemyById.get(id)!;
      if (enemy.boss && enemy.defeatFlag && this.flags()[enemy.defeatFlag]) continue;
      // Some enemies only appear later in the story (the marsh's wait until Jan has joined).
      const afterFlag = object.properties.afterFlag;
      if (afterFlag !== undefined && !this.flags()[String(afterFlag)]) this.sleeping.push({ object, flag: String(afterFlag) });
      else this.add(object);
    }
  }

  private add(object: MapObject): void {
    const { scene, player, collision } = this;
    const enemy = enemyById.get(String(object.properties.enemy))!;
    const x = object.x + Math.max(object.width, 16) / 2;
    const y = object.y + Math.max(object.height, 16) / 2;
    const painted = paintedEnemy(enemy.id);
    const look = painted ? allLooks.characters[painted] : undefined;
    const sprite = look?.map
      ? scene.physics.add.sprite(x, y, mapKey(painted!), 0).setDepth(95)
      : scene.physics.add.sprite(x, y, sheetKey(enemy.sprite.sheet), enemy.sprite.frame).setDepth(95);
    if (look?.map) {
      placeCreature(sprite, look, enemy.boss ? BOSS_SCALE : 1);
      playIdle(sprite);
    } else {
      sprite.body.setSize(12, 10).setOffset(2, 6);
      animateIdle(scene, sprite, enemy.sprite, 500 + Math.random() * 150);
    }
    sprite.setCollideWorldBounds(true);
    if (collision) scene.physics.add.collider(sprite, collision);
    if (enemy.boss) {
      // Bosses look like bosses: bigger, with a slow cold glow.
      sprite.body.setImmovable(true);
      if (!look?.map) sprite.setScale(BOSS_SCALE); // a painted boss is drawn big already
      const glow = sprite.preFX?.addGlow(0x9fd8ff, 2, 0, false, 0.1, 12);
      if (glow) scene.tweens.add({ targets: glow, outerStrength: 5, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    this.wanderers.push({ enemy, sprite, home: new Phaser.Math.Vector2(x, y), nextTurnAt: 0 });
    scene.physics.add.overlap(player, sprite, () => this.touch(enemy, sprite));
  }

  /** Wakes sleeping enemies whose flag is now set, once the player is away from their spot. */
  private wake(): void {
    if (!this.sleeping.length) return;
    const flags = this.flags();
    this.sleeping = this.sleeping.filter(({ object, flag }) => {
      if (!flags[flag]) return true;
      const x = object.x + Math.max(object.width, 16) / 2;
      const y = object.y + Math.max(object.height, 16) / 2;
      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < WAKE_DISTANCE) return true;
      this.add(object);
      return false;
    });
  }

  update(time: number): void {
    this.wake();
    for (const wanderer of this.wanderers) {
      const { sprite, enemy, home } = wanderer;
      if (!sprite.active) continue;
      if (enemy.boss) {
        sprite.setVelocity(0, 0);
        continue;
      }
      const away = Phaser.Math.Distance.Between(sprite.x, sprite.y, home.x, home.y);
      if (away > WANDER_RADIUS) {
        // Head back towards home.
        const angle = Phaser.Math.Angle.Between(sprite.x, sprite.y, home.x, home.y);
        sprite.setVelocity(Math.cos(angle) * WANDER_SPEED, Math.sin(angle) * WANDER_SPEED);
        wanderer.nextTurnAt = time + 600;
      } else if (time >= wanderer.nextTurnAt) {
        const still = Math.random() < 0.35;
        const angle = Math.random() * Math.PI * 2;
        sprite.setVelocity(still ? 0 : Math.cos(angle) * WANDER_SPEED, still ? 0 : Math.sin(angle) * WANDER_SPEED);
        wanderer.nextTurnAt = time + 900 + Math.random() * 1400;
      }
      if (sprite.body.velocity.x !== 0) sprite.setFlipX(sprite.body.velocity.x > 0);
    }
  }

  /** After a battle: remove the enemy if beaten; otherwise give the player a moment to walk away. */
  settle(sprite: Phaser.GameObjects.Sprite, outcome: "won" | "lost" | "fled"): void {
    this.engaged = false;
    if (outcome === "won") {
      sprite.destroy();
      return;
    }
    // The game loop's clock, not the scene's: this runs while the world scene is still paused for the
    // battle, and a paused scene's clock is stale (it would put the grace in the past and the
    // player, still touching the enemy, would be pulled straight back into the fight).
    this.graceUntil = this.now() + GRACE_MS;
    this.blink(GRACE_MS);
    if (outcome === "lost") {
      // Everyone goes back to where they started.
      for (const { sprite: other, home } of this.wanderers) if (other.active) other.setPosition(home.x, home.y).setVelocity(0, 0);
    }
  }

  private touch(enemy: EnemyContent, sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody): void {
    if (this.engaged || this.now() < this.graceUntil || !sprite.active) return;
    this.engaged = true;
    for (const { sprite: other } of this.wanderers) if (other.active) other.setVelocity(0, 0);
    this.onEngage(enemy, sprite);
  }

  private now(): number {
    return this.scene.game.loop.time;
  }

  private blink(ms: number): void {
    for (const { sprite } of this.wanderers) {
      if (!sprite.active) continue;
      this.scene.tweens.add({ targets: sprite, alpha: 0.35, duration: 160, yoyo: true, repeat: Math.floor(ms / 320) - 1 });
    }
  }
}
