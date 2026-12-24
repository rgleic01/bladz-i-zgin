import Phaser from "phaser";
import { ATMOSPHERE_LIGHT, makeTextures } from "./atmosphere";
import { lookUrl, type PaintedMapLook } from "./looks";

/*
 * A map drawn from painted art instead of its tiles (content/looks.json, art from scripts/art/).
 * The tile map stays loaded for collisions and objects; only its visible layers are hidden.
 *
 * Trees and props are separate images sorted by the y of their feet together with the player, NPCs,
 * enemies and chests, so you walk behind trunks and in front of bushes. A tree that would hide the
 * player turns see-through.
 *
 * Depths: ground 0–3, shadows 4, everything standing 80–115 by y, then atmosphere.ts (fog 120,
 * darkness 130), moonlight 132, glows 135.
 */

type SceneItem = { s: string; x: number; y: number; d?: number };
type SceneJson = { width: number; height: number; waterFrames: number; bridge: { x: number; y: number }; sway: string[]; items: SceneItem[] };

const TILE = 16;
const STAND_MIN = 80;
const STAND_RANGE = 35;
const SWAY_MS = 210;
const WATER_MS = 170;
const SHAFT_KEY = "look-shaft";
const DOT_KEY = "look-dot";
const LEAF_KEY = "look-leaf";

const keys = (map: string) => ({ ground: `look:${map}:ground`, water: `look:${map}:water`, bridge: `look:${map}:bridge`, atlas: `look:${map}:atlas`, scene: `look:${map}:scene` });

export function preloadPaintedLook(scene: Phaser.Scene, mapKey: string, size: { width: number; height: number }): void {
  const key = keys(mapKey);
  if (scene.textures.exists(key.ground)) return;
  scene.load.image(key.ground, lookUrl(mapKey, "ground.png"));
  scene.load.image(key.bridge, lookUrl(mapKey, "bridge.png"));
  scene.load.spritesheet(key.water, lookUrl(mapKey, "water.png"), { frameWidth: size.width, frameHeight: size.height });
  scene.load.atlas(key.atlas, lookUrl(mapKey, "atlas.png"), lookUrl(mapKey, "atlas.json"));
  scene.load.json(key.scene, lookUrl(mapKey, "scene.json"));
}

type Standing = { image: Phaser.GameObjects.Image; item: SceneItem; sways: boolean };
type Actor = Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc;

export class PaintedLook {
  private readonly standing: Standing[] = [];
  private readonly shadows = new Map<Phaser.GameObjects.Sprite, Phaser.GameObjects.Image>();
  private readonly shafts: { image: Phaser.GameObjects.Image; alpha: number; phase: number }[] = [];
  private readonly mists: { image: Phaser.GameObjects.Image; x: number; phase: number }[] = [];
  private readonly water: Phaser.GameObjects.Image;
  private readonly data: SceneJson;
  private lastSway = -Infinity;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapKey: string,
    look: PaintedMapLook,
    tilemap: Phaser.Tilemaps.Tilemap,
    private readonly player: Phaser.GameObjects.Sprite,
  ) {
    const key = keys(mapKey);
    for (const name of [key.ground, key.water, key.bridge, key.atlas]) scene.textures.get(name).setFilter(Phaser.Textures.FilterMode.NEAREST);
    makeTextures(scene);
    makeLookTextures(scene);
    this.data = scene.cache.json.get(key.scene) as SceneJson;
    for (const layer of tilemap.layers) layer.tilemapLayer?.setVisible(false);

    scene.add.image(0, 0, key.ground).setOrigin(0).setDepth(0);
    this.water = scene.add.image(0, 0, key.water, 0).setOrigin(0).setDepth(1);
    scene.add.image(this.data.bridge.x, this.data.bridge.y, key.bridge).setOrigin(0).setDepth(2);

    const swaying = new Set(this.data.sway);
    for (const item of this.data.items) {
      const image = scene.add.image(item.x, item.y, key.atlas, `${item.s}/0`).setOrigin(0.5, 1).setDepth(this.depthAt(item.y));
      const dim = Math.round(255 * (1 - 0.52 * (item.d ?? 0)));
      if (item.d) image.setTint(Phaser.Display.Color.GetColor(dim * 0.94, dim, Math.min(255, dim * 1.06)));
      this.standing.push({ image, item, sways: swaying.has(item.s) });
    }
    this.addAir(look);
  }

  /** Same scale for trees and people: further down the map = nearer = on top. */
  private depthAt(y: number): number {
    return STAND_MIN + (STAND_RANGE * Phaser.Math.Clamp(y, 0, this.data.height)) / this.data.height;
  }

  private addAir(look: PaintedMapLook): void {
    const { scene } = this;
    look.shafts.forEach((shaft, index) => {
      const image = scene.add
        .image(shaft.x * TILE, shaft.y * TILE, SHAFT_KEY)
        .setOrigin(0.28, 1)
        .setDisplaySize(shaft.width * 1.9, shaft.height)
        .setDepth(132)
        .setTint(0xa9cfd6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(shaft.alpha);
      this.shafts.push({ image, alpha: shaft.alpha, phase: index * 1.9 });
    });
    look.mist.forEach((patch, index) => {
      const x = patch.x * TILE;
      const y = patch.y * TILE;
      const image = scene.add
        .image(x, y, ATMOSPHERE_LIGHT)
        .setDisplaySize(230 * patch.scale, 46 * patch.scale)
        .setTint(0x9fb9bb)
        .setAlpha(0.16)
        .setDepth(this.depthAt(y + 6));
      this.mists.push({ image, x, phase: index * 2.3 });
    });
    for (const swarm of look.fireflies) {
      const zone = new Phaser.Geom.Ellipse(0, 0, swarm.radius * 2, swarm.radius * 1.2);
      scene.add
        .particles(swarm.x * TILE, swarm.y * TILE, DOT_KEY, {
          emitZone: { type: "random", source: zone as unknown as Phaser.Types.GameObjects.Particles.RandomZoneSource },
          lifespan: { min: 2600, max: 5200 },
          frequency: 3900 / swarm.count,
          speed: { min: 2, max: 9 },
          accelerationX: { min: -5, max: 5 },
          accelerationY: { min: -5, max: 3 },
          scale: { min: 0.14, max: 0.26 },
          alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * (0.55 + 0.45 * Math.sin(t * 23)) },
          tint: [0xd8ee9a, 0xb8f0d0, 0xf0dd8a],
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(136);
    }
    if (look.leaves > 0) {
      const view = new Phaser.Geom.Rectangle(0, 0, this.data.width, this.data.height);
      const perScreen = (this.data.width * this.data.height) / (320 * 180);
      scene.add
        .particles(0, 0, LEAF_KEY, {
          emitZone: { type: "random", source: view as unknown as Phaser.Types.GameObjects.Particles.RandomZoneSource },
          lifespan: 6000,
          frequency: 6000 / (look.leaves * perScreen),
          maxAliveParticles: 220,
          speedX: { min: -14, max: -4 },
          speedY: { min: 7, max: 15 },
          accelerationX: { min: -3, max: 6 },
          rotate: { start: 0, end: 540 },
          alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.min(1, Math.sin(t * Math.PI) * 2.4) * 0.8 },
          tint: [0x9c5a30, 0xb98046, 0x7c4526, 0x8d8c50],
        })
        .setDepth(118);
    }
    const fx = (scene.cameras.main as Phaser.Cameras.Scene2D.Camera & { postFX?: Phaser.GameObjects.Components.FX }).postFX;
    if (fx && look.bloom > 0) fx.addBloom(0xffffff, 1, 1, 1, look.bloom, 4);
  }

  /** An exit is a breath of warm light on the ground, not a debug box. */
  addExit(x: number, y: number, width: number, height: number): void {
    const glow = this.scene.add
      .image(x + width / 2, y + height / 2, ATMOSPHERE_LIGHT)
      .setDisplaySize(width * 3, height * 2.2)
      .setTint(0xe8b765)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.22)
      .setDepth(134);
    this.scene.tweens.add({ targets: glow, alpha: 0.32, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
  }

  update(time: number): void {
    this.water.setFrame(Math.floor(time / WATER_MS) % this.data.waterFrames);
    this.sortActors();
    this.fadeCover();
    const t = time / 1000;
    for (const { image, alpha, phase } of this.shafts) image.setAlpha(alpha * (0.72 + 0.28 * Math.sin(t * 0.5 + phase)));
    for (const { image, x, phase } of this.mists) image.setX(x + Math.sin(t * 0.13 + phase) * 26).setAlpha(0.1 + 0.04 * Math.sin(t * 0.31 + phase));
    if (time - this.lastSway < SWAY_MS) return;
    this.lastSway = time;
    this.blowWind(t);
  }

  /** Gusts cross the wood from left to right; only what the camera sees is updated. */
  private blowWind(t: number): void {
    const view = this.scene.cameras.main.worldView;
    for (const { image, item, sways } of this.standing) {
      const seen = item.x > view.left - 40 && item.x < view.right + 40 && item.y > view.top - 8 && item.y < view.bottom + 110;
      image.setVisible(seen);
      if (!seen || !sways) continue;
      const gust = Math.sin(t * 0.45 - item.x * 0.012) + 0.5 * Math.sin(t * 0.21 + item.y * 0.01);
      const frame = gust > -0.35 ? Math.floor(t * 1.9 - item.x * 0.021 + item.y * 0.008) & 3 : 0;
      image.setFrame(`${item.s}/${frame}`, false, false);
    }
  }

  private actors(): Actor[] {
    return this.scene.children.list.filter(
      (object): object is Actor =>
        ((object instanceof Phaser.GameObjects.Sprite && object.texture.key !== keys(this.mapKey).atlas) || object instanceof Phaser.GameObjects.Arc) &&
        object.depth >= STAND_MIN &&
        object.depth <= STAND_MIN + STAND_RANGE,
    );
  }

  private sortActors(): void {
    for (const [sprite, shadow] of this.shadows) {
      if (sprite.active) continue;
      shadow.destroy();
      this.shadows.delete(sprite);
    }
    for (const actor of this.actors()) {
      const feet = actor.y + actor.displayHeight / 2 - 1;
      actor.setDepth(this.depthAt(feet));
      if (!(actor instanceof Phaser.GameObjects.Sprite)) continue;
      let shadow = this.shadows.get(actor);
      if (!shadow) {
        shadow = this.scene.add.image(0, 0, ATMOSPHERE_LIGHT).setTint(0x02070a).setDepth(4);
        this.shadows.set(actor, shadow);
      }
      shadow.setPosition(actor.x + 1, feet - 0.5).setDisplaySize(actor.displayWidth * 1.15, actor.displayHeight * 0.5);
      shadow.setVisible(actor.visible).setAlpha(0.8 * actor.alpha);
    }
  }

  /** Trees standing in front of the player thin out while he is behind them. */
  private fadeCover(): void {
    const { x, y } = this.player;
    for (const { image, item } of this.standing) {
      if (!image.visible) continue;
      const covers = image.height > 24 && item.y > y + 7 && item.y - image.height < y + 2 && Math.abs(item.x - x) < image.width * 0.42 + 3;
      const target = covers ? 0.34 : 1;
      if (image.alpha !== target) image.setAlpha(Math.abs(image.alpha - target) < 0.05 ? target : Phaser.Math.Linear(image.alpha, target, 0.16));
    }
  }
}

function makeLookTextures(scene: Phaser.Scene): void {
  const { textures } = scene;
  if (!textures.exists(SHAFT_KEY)) {
    // A leaning beam: bright in the middle, fading to nothing at its sides, top and foot.
    const canvas = textures.createCanvas(SHAFT_KEY, 128, 128);
    if (canvas) {
      const ctx = canvas.getContext();
      const image = ctx.createImageData(128, 128);
      for (let y = 0; y < 128; y += 1) {
        for (let x = 0; x < 128; x += 1) {
          const v = y / 127;
          const centre = 98 - v * 62;
          const across = Math.max(0, 1 - Math.abs(x - centre) / (17 + 12 * v));
          const along = Math.min(1, v * 2.2) * Math.min(1, (1 - v) * 5);
          image.data.set([255, 255, 255, Math.round(255 * across * across * (3 - 2 * across) * along)], (y * 128 + x) * 4);
        }
      }
      ctx.putImageData(image, 0, 0);
      canvas.refresh();
      canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }
  if (!textures.exists(DOT_KEY)) {
    const canvas = textures.createCanvas(DOT_KEY, 32, 32);
    if (canvas) {
      const ctx = canvas.getContext();
      const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      glow.addColorStop(0, "rgba(255,255,255,1)");
      glow.addColorStop(0.2, "rgba(255,255,255,0.9)");
      glow.addColorStop(0.35, "rgba(255,255,255,0.25)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 32, 32);
      canvas.refresh();
      canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }
  if (!textures.exists(LEAF_KEY)) {
    const canvas = textures.createCanvas(LEAF_KEY, 3, 2);
    if (canvas) {
      const ctx = canvas.getContext();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 2, 1);
      ctx.fillRect(1, 1, 2, 1);
      canvas.refresh();
      canvas.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
}

/** The battle backdrop shares the soft dot. */
export const LOOK_DOT = DOT_KEY;
export { makeLookTextures };
