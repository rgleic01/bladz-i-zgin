import Phaser from "phaser";
import { enemyById, type EnemyContent } from "../battle/content";
import type { MapObject } from "./tiledMap";
import { animateIdle, sheetKey } from "./sprites";

type Wanderer = {
  enemy: EnemyContent;
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  home: Phaser.Math.Vector2;
  nextTurnAt: number;
};

const WANDER_RADIUS = 40;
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

  constructor(
    private readonly scene: Phaser.Scene,
    player: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody,
    collision: Phaser.Tilemaps.TilemapLayer | undefined,
    objects: MapObject[],
    private readonly onEngage: (enemy: EnemyContent, sprite: Phaser.GameObjects.Sprite) => void,
    mapKey: string,
  ) {
    for (const object of objects) {
      if (object.type !== "enemy") continue;
      const id = String(object.properties.enemy ?? "");
      const enemy = enemyById.get(id);
      if (!enemy) {
        throw new Error(`Map ${mapKey}: enemy object "${object.name}" has enemy="${id}", which is not in content/enemies.json.`);
      }
      const x = object.x + Math.max(object.width, 16) / 2;
      const y = object.y + Math.max(object.height, 16) / 2;
      const sprite = scene.physics.add.sprite(x, y, sheetKey(enemy.sprite.sheet), enemy.sprite.frame).setDepth(95);
      sprite.body.setSize(12, 10).setOffset(2, 6);
      sprite.setCollideWorldBounds(true);
      if (collision) scene.physics.add.collider(sprite, collision);
      animateIdle(scene, sprite, enemy.sprite, 500 + Math.random() * 150);
      if (enemy.boss) sprite.body.setImmovable(true);
      this.wanderers.push({ enemy, sprite, home: new Phaser.Math.Vector2(x, y), nextTurnAt: 0 });
      scene.physics.add.overlap(player, sprite, () => this.touch(enemy, sprite));
    }
  }

  update(time: number): void {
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
