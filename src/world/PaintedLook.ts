import Phaser from "phaser";
import { passed } from "../quests/engine";
import { gameStore } from "../state/store";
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
 * Roofs (items with a `roof` box, in pixels) fade while the hero is near or inside, so nobody indoors stays
 * hidden from him; the house's front wall thins out while he is inside. Water and a bridge are optional.
 *
 * Depths: ground 0–3, shadows 4, everything standing 80–115 by y, smoke 117, then atmosphere.ts (fog 120,
 * darkness 130), moonlight 132, glows 135.
 */

/**
 * `z`: the y it sorts at, when that isn't its foot (a roof sorts at its front wall).
 * `prop`: the tile of a prop a quest can clear away (a cell door); the item shows only while that tile is there.
 * `after`: shown only once the story is past that point ("quest" or "quest:step", engine `passed`): Jan's bark on
 * the notice board, the cat beside Dobrawa.
 */
type SceneItem = { s: string; x: number; y: number; z?: number; d?: number; roof?: [number, number, number, number]; prop?: [number, number]; after?: string };
type SceneJson = {
  width: number;
  height: number;
  waterFrames: number;
  bridge?: { x: number; y: number };
  sway: string[];
  items: SceneItem[];
  /** Chimney tops, in pixels. */
  smoke?: [number, number][];
  /** Lit windows, in pixels; `blink.window` (an index) goes dark for `off` seconds every `on + off`. */
  windows?: [number, number][];
  blink?: { window: number; on: number; off: number };
  /** Sprites that play their own frames (hens, a cat): ms per frame. */
  anim?: Record<string, number>;
};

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
  scene.load.atlas(key.atlas, lookUrl(mapKey, "atlas.png"), lookUrl(mapKey, "atlas.json"));
  // Water and the bridge only where the map has them: the scene file says so, and files added while the
  // loader runs join the same load.
  scene.load.once(`filecomplete-json-${key.scene}`, (_key: string, _type: string, data: SceneJson) => {
    if (data.waterFrames > 0) scene.load.spritesheet(key.water, lookUrl(mapKey, "water.png"), { frameWidth: size.width, frameHeight: size.height });
    if (data.bridge) scene.load.image(key.bridge, lookUrl(mapKey, "bridge.png"));
  });
  scene.load.json(key.scene, lookUrl(mapKey, "scene.json"));
}

type Standing = { image: Phaser.GameObjects.Image; item: SceneItem; sways: boolean; anim?: number; phase: number; house?: [number, number, number, number] };
type Actor = Phaser.GameObjects.Sprite | Phaser.GameObjects.Arc;

export class PaintedLook {
  private readonly standing: Standing[] = [];
  private readonly shadows = new Map<Phaser.GameObjects.Sprite, Phaser.GameObjects.Image>();
  private readonly shafts: { image: Phaser.GameObjects.Image; alpha: number; phase: number }[] = [];
  private readonly mists: { image: Phaser.GameObjects.Image; x: number; phase: number }[] = [];
  private readonly water?: Phaser.GameObjects.Image;
  private readonly data: SceneJson;
  private readonly glows: { image: Phaser.GameObjects.Image; phase: number; dark?: Phaser.GameObjects.Rectangle }[] = [];
  private lastSway = -Infinity;
  private readonly clearable: Standing[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapKey: string,
    look: PaintedMapLook,
    private readonly tilemap: Phaser.Tilemaps.Tilemap,
    private readonly player: Phaser.GameObjects.Sprite,
  ) {
    const key = keys(mapKey);
    this.data = scene.cache.json.get(key.scene) as SceneJson;
    for (const name of [key.ground, key.water, key.bridge, key.atlas]) if (scene.textures.exists(name)) scene.textures.get(name).setFilter(Phaser.Textures.FilterMode.NEAREST);
    makeTextures(scene);
    makeLookTextures(scene);
    for (const layer of tilemap.layers) layer.tilemapLayer?.setVisible(false);

    scene.add.image(0, 0, key.ground).setOrigin(0).setDepth(0);
    if (this.data.waterFrames > 0) this.water = scene.add.image(0, 0, key.water, 0).setOrigin(0).setDepth(1);
    if (this.data.bridge) scene.add.image(this.data.bridge.x, this.data.bridge.y, key.bridge).setOrigin(0).setDepth(2);

    const swaying = new Set(this.data.sway);
    const roofs = this.data.items.filter((item) => item.roof);
    for (const item of this.data.items) {
      const image = scene.add.image(item.x, item.y, key.atlas, `${item.s}/0`).setOrigin(0.5, 1).setDepth(this.depthAt(item.z ?? item.y));
      const dim = Math.round(255 * (1 - 0.52 * (item.d ?? 0)));
      if (item.d) image.setTint(Phaser.Display.Color.GetColor(dim * 0.94, dim, Math.min(255, dim * 1.06)));
      // A house's front wall belongs to the roof whose box it closes.
      const house = item.roof ?? roofs.find((roof) => item.s.startsWith("wall-") && roof.s === `roof-${item.s.slice(5)}`)?.roof;
      const anim = this.data.anim?.[item.s];
      const standing = { image, item, sways: swaying.has(item.s) && !anim, anim, phase: (item.x * 7 + item.y * 13) % 1000, house };
      this.standing.push(standing);
      if (item.prop || item.after) this.clearable.push(standing);
    }
    this.addAir(look);
    this.addHearths();
  }

  /** Chimney smoke, and the warm glow of lit windows; one of them goes dark now and then. */
  private addHearths(): void {
    const { scene, data } = this;
    for (const [x, y] of data.smoke ?? []) {
      scene.add
        .particles(x, y, ATMOSPHERE_LIGHT, {
          lifespan: { min: 5200, max: 7600 },
          frequency: 420,
          speedY: { min: -9, max: -5 },
          speedX: { min: -1, max: 2 },
          accelerationX: { min: 1.5, max: 3.5 },
          scale: { start: 0.035, end: 0.16 },
          alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.min(1, t * 6) * (1 - t) * 0.3 },
          tint: [0x8c9a9c, 0x7b888c, 0x9aa5a3],
        })
        .setDepth(117);
    }
    (data.windows ?? []).forEach(([x, y], index) => {
      const image = scene.add
        .image(x, y, ATMOSPHERE_LIGHT)
        .setDisplaySize(26, 20)
        .setTint(0xf0a03a)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.5)
        .setDepth(135);
      const dark = data.blink?.window === index ? scene.add.rectangle(x, y, 6, 5, 0x0f1c22).setDepth(this.depthAt(y + 9) + 0.01).setVisible(false) : undefined;
      this.glows.push({ image, phase: index * 1.7, dark });
    });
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
    this.water?.setFrame(Math.floor(time / WATER_MS) % this.data.waterFrames);
    for (const { image, item } of this.clearable) {
      const there = !item.prop || Boolean(this.tilemap.getTileAt(item.prop[0], item.prop[1], false, "Props"));
      image.setVisible(there && (!item.after || passed(gameStore.state, item.after)));
    }
    this.sortActors();
    this.fadeCover();
    const t = time / 1000;
    const blink = this.data.blink;
    for (const { image, phase, dark } of this.glows) {
      const off = dark !== undefined && blink !== undefined && (t + phase) % (blink.on + blink.off) > blink.on;
      dark?.setVisible(off);
      const flicker = 0.42 + 0.06 * Math.sin(t * 7.3 + phase) + 0.04 * Math.sin(t * 12.9 + phase * 2);
      image.setAlpha(Phaser.Math.Linear(image.alpha, off ? 0 : flicker, 0.08));
    }
    for (const { image, alpha, phase } of this.shafts) image.setAlpha(alpha * (0.72 + 0.28 * Math.sin(t * 0.5 + phase)));
    for (const { image, x, phase } of this.mists) image.setX(x + Math.sin(t * 0.13 + phase) * 26).setAlpha(0.1 + 0.04 * Math.sin(t * 0.31 + phase));
    if (time - this.lastSway < SWAY_MS) return;
    this.lastSway = time;
    this.blowWind(t);
  }

  /** Gusts cross the wood from left to right; only what the camera sees is updated. */
  private blowWind(t: number): void {
    const view = this.scene.cameras.main.worldView;
    for (const { image, item, sways, anim, phase } of this.standing) {
      const seen = item.x > view.left - 40 && item.x < view.right + 40 && item.y > view.top - 8 && item.y < view.bottom + 110;
      image.setVisible(seen);
      if (!seen) continue;
      if (anim !== undefined) {
        image.setFrame(`${item.s}/${Math.floor((t * 1000 + phase * 7) / anim) & 3}`, false, false);
        continue;
      }
      if (!sways) continue;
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
      const feet = actor.y + actor.displayHeight * (1 - actor.originY) - 1;
      actor.setDepth(this.depthAt(feet));
      if (!(actor instanceof Phaser.GameObjects.Sprite)) continue;
      let shadow = this.shadows.get(actor);
      if (!shadow) {
        shadow = this.scene.add.image(0, 0, ATMOSPHERE_LIGHT).setTint(0x02070a).setDepth(4);
        this.shadows.set(actor, shadow);
      }
      shadow.setPosition(actor.x + 1, feet - 0.5).setDisplaySize(actor.displayWidth * 1.15, actor.displayWidth * 0.5);
      shadow.setVisible(actor.visible).setAlpha(0.8 * actor.alpha);
    }
  }

  /** Trees standing in front of the player thin out while he is behind them; a roof opens as he comes near. */
  private fadeCover(): void {
    const { x, y } = this.player;
    for (const { image, item, house } of this.standing) {
      if (!image.visible) continue;
      if (house) {
        const [left, top, right, bottom] = house;
        const away = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
        const inside = away === 0;
        const target = item.roof ? Phaser.Math.Clamp((away - 6) / 26, 0.1, 1) : inside ? 0.4 : 1;
        if (image.alpha !== target) image.setAlpha(Math.abs(image.alpha - target) < 0.03 ? target : Phaser.Math.Linear(image.alpha, target, 0.14));
        continue;
      }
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

/** The battle backdrop shares the soft dot and the leaf. */
export const LOOK_DOT = DOT_KEY;
export const LOOK_LEAF = LEAF_KEY;
export { makeLookTextures };
