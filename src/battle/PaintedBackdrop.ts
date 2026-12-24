import Phaser from "phaser";
import { ATMOSPHERE_LIGHT, makeTextures } from "../world/atmosphere";
import { allLooks, lookUrl, type BattleAir } from "../world/looks";
import { LOOK_DOT, LOOK_LEAF, makeLookTextures } from "../world/PaintedLook";

/*
 * A painted battle scene (content/looks.json "battles", art from scripts/art/): layers that drift
 * against each other, moving water, and what moves in its air (its "air" entry: a halo, mist, wisps,
 * fireflies, chimney smoke, lit windows, falling leaves), and the effects of blows.
 * It only draws; BattleScene keeps the rules, the fighters and the menus.
 *
 * Depths: everything behind the fighters is negative; the front reeds are 15 (fighters 0–10, menus 30+).
 */

const W = 960;
const H = 540;
const ART = { width: 344, height: 180, scale: 3 };
const WATER_FRAMES = 6;
const SLASH_KEY = "look-slash";

/** depth = drawing order; shift = how many pixels the layer moves when the view leans fully. */
const LAYERS = [
  { file: "sky", depth: -20, shift: 3 },
  { file: "far", depth: -18, shift: 8 },
  { file: "water", depth: -16, shift: 13 },
  { file: "mid", depth: -14, shift: 15 },
  { file: "ground", depth: -10, shift: 22 },
  { file: "front", depth: 15, shift: 35 },
] as const;

const key = (id: string, file: string): string => `look:battle-${id}:${file}`;

export function preloadBackdrop(scene: Phaser.Scene, id: string): void {
  for (const { file } of LAYERS) {
    if (scene.textures.exists(key(id, file))) continue;
    const url = lookUrl(`battle-${id}`, `${file}.png`);
    if (file === "water" || file === "front") scene.load.spritesheet(key(id, file), url, { frameWidth: ART.width, frameHeight: ART.height });
    else scene.load.image(key(id, file), url);
  }
}

export class PaintedBackdrop {
  private readonly layers: { image: Phaser.GameObjects.Image; file: string; shift: number }[] = [];
  private readonly drifting: { image: Phaser.GameObjects.Image; x: number; y: number; phase: number; range: number; shift: number }[] = [];
  private readonly shadows: { sprite: Phaser.GameObjects.Sprite; image: Phaser.GameObjects.Image }[] = [];
  private readonly emitters: { emitter: Phaser.GameObjects.Particles.ParticleEmitter; x: number; y: number; shift: number }[] = [];
  private readonly flickers: { image: Phaser.GameObjects.Image; alpha: number; phase: number }[] = [];
  /** Where the view leans: −1 left … 1 right. It eases towards whoever acts. */
  private readonly view = { lean: -1, target: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    id: string,
  ) {
    makeTextures(scene);
    makeLookTextures(scene);
    makeSlash(scene);
    for (const { file, depth, shift } of LAYERS) {
      scene.textures.get(key(id, file)).setFilter(Phaser.Textures.FilterMode.NEAREST);
      const image = scene.add.image(W / 2, H / 2, key(id, file)).setScale(ART.scale).setDepth(depth);
      this.layers.push({ image, file, shift });
    }
    this.addAir(allLooks.battles[id]?.air ?? {});
    const fx = (scene.cameras.main as Phaser.Cameras.Scene2D.Camera & { postFX?: Phaser.GameObjects.Components.FX }).postFX;
    fx?.addVignette(0.5, 0.5, 0.9, 0.3);
  }

  private addAir(air: BattleAir): void {
    const { scene } = this;
    const colour = (hex: string) => Phaser.Display.Color.HexStringToColor(hex).color;
    // A halo round the moon (or the last of the sunset), mist lying between the layers.
    if (air.halo) this.drift(air.halo.x, air.halo.y, air.halo.w, air.halo.h, colour(air.halo.color), air.halo.alpha, -19, 0, 3, true);
    for (const [x, y, w, h, alpha, depth, range] of air.mist ?? []) this.drift(x, y, w, h, 0xa9c0ba, alpha, depth, range, 14, false);
    // Will-o'-wisps, each with its smear of light below.
    for (const [x, y, size] of air.wisps ?? []) {
      this.drift(x, y, size * 2.6, size * 2.6, 0x8fe8c0, 0.3, -12, 26, 15, true);
      this.drift(x, y, size, size, 0xd9ffe6, 0.95, -12, 26, 15, true, LOOK_DOT);
      this.drift(x, y + size * 0.9, size * 0.9, size * 0.34, 0x8fe8c0, 0.4, -12, 26, 15, true);
    }
    if (air.fireflies) {
      scene.add
        .particles(0, 0, LOOK_DOT, {
          x: { min: 0, max: W },
          y: { min: 190, max: 500 },
          lifespan: { min: 2600, max: 5200 },
          frequency: air.fireflies,
          speed: { min: 4, max: 18 },
          accelerationY: { min: -9, max: 4 },
          scale: { min: 0.2, max: 0.42 },
          alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * (0.5 + 0.5 * Math.sin(t * 25)) },
          tint: [0xd8ee9a, 0xb8f0d0],
          blendMode: Phaser.BlendModes.ADD,
        })
        .setDepth(-8);
    }
    for (const [x, y] of air.smoke ?? []) {
      const emitter = scene.add
        .particles(x, y, ATMOSPHERE_LIGHT, {
          lifespan: { min: 5000, max: 7000 },
          frequency: 360,
          speedY: { min: -26, max: -16 },
          speedX: { min: -2, max: 5 },
          accelerationX: { min: 4, max: 9 },
          scale: { start: 0.1, end: 0.55 },
          alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.min(1, t * 6) * (1 - t) * 0.26 },
          tint: [0x7e8a90, 0x6c7880, 0x8c9496],
        })
        .setDepth(-11);
      this.emitters.push({ emitter, x, y, shift: 22 });
    }
    (air.glows ?? []).forEach(([x, y, w, h, hex, alpha], index) => {
      this.drift(x, y, w, h, colour(hex), alpha, -9, 0, 22, true);
      this.flickers.push({ image: this.drifting[this.drifting.length - 1].image, alpha, phase: index * 1.3 });
    });
    if (air.leaves) {
      scene.add
        .particles(0, 0, LOOK_LEAF, {
          x: { min: 0, max: W },
          y: { min: -10, max: 0 },
          lifespan: 9000,
          frequency: 9000 / (air.leaves * 3),
          speedX: { min: -30, max: -8 },
          speedY: { min: 24, max: 46 },
          accelerationX: { min: -4, max: 10 },
          rotate: { start: 0, end: 720 },
          scale: 3,
          alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.min(1, Math.sin(t * Math.PI) * 2.4) * 0.8 },
          tint: [0xa58a52, 0x8f6a3c, 0x7c4526],
        })
        .setDepth(12);
    }
  }

  private drift(x: number, y: number, w: number, h: number, tint: number, alpha: number, depth: number, range: number, shift: number, add: boolean, texture = ATMOSPHERE_LIGHT): void {
    const image = this.scene.add.image(x, y, texture).setDisplaySize(w, h).setTint(tint).setAlpha(alpha).setDepth(depth);
    if (add) image.setBlendMode(Phaser.BlendModes.ADD);
    this.drifting.push({ image, x, y, phase: x * 0.013, range, shift });
  }

  /** A dark pool under a fighter's feet; follows lunges and fades with him. */
  ground(sprite: Phaser.GameObjects.Sprite): void {
    this.shadows.push({ sprite, image: this.scene.add.image(0, 0, ATMOSPHERE_LIGHT).setTint(0x01060a).setDepth(-7) });
  }

  lean(direction: number): void {
    this.view.target = direction;
  }

  update(time: number, delta: number): void {
    const t = time / 1000;
    this.view.lean = Phaser.Math.Linear(this.view.lean, this.view.target, 1 - Math.exp(-delta / 520));
    const lean = this.view.lean + 0.16 * Math.sin(t * 0.33);
    for (const { image, file, shift } of this.layers) {
      image.setX(W / 2 - lean * shift);
      if (file === "water") image.setFrame(Math.floor(t * 5) % WATER_FRAMES);
      if (file === "front") image.setFrame(Math.floor(t * 1.6) % 4);
    }
    for (const { image, x, y, phase, range, shift } of this.drifting) {
      image.setPosition(x + Math.sin(t * 0.19 + phase) * range - lean * shift, y + Math.sin(t * 0.41 + phase * 2) * range * 0.12);
    }
    for (const { emitter, x, y, shift } of this.emitters) emitter.setPosition(x - lean * shift, y);
    for (const { image, alpha, phase } of this.flickers) image.setAlpha(alpha * (0.86 + 0.08 * Math.sin(t * 7.1 + phase) + 0.06 * Math.sin(t * 12.7 + phase)));
    for (const { sprite, image } of this.shadows) {
      const upright = Math.abs(sprite.angle) < 45;
      image
        .setPosition(sprite.x, sprite.y + sprite.displayHeight * (upright ? 0.47 : 0.3))
        .setDisplaySize((sprite.getData("footprint") ?? sprite.displayWidth) * 1.35, (sprite.getData("footprint") ?? sprite.displayHeight) * 0.36)
        .setAlpha(0.85 * sprite.alpha);
    }
  }

  /** A blow landing: a slash of light, sparks in the colour of its kind, mud thrown up. */
  strike(x: number, y: number, colour: number, fromRight: boolean, heavy: boolean): void {
    const { scene } = this;
    const slash = scene.add
      .image(x, y, SLASH_KEY)
      .setDepth(24)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(Phaser.Display.Color.ValueToColor(colour).lighten(25).color)
      .setFlipX(fromRight)
      .setAngle((fromRight ? 1 : -1) * Phaser.Math.Between(18, 42))
      .setScale(heavy ? 1 : 0.7, 0.2);
    scene.tweens.add({ targets: slash, scaleY: heavy ? 1.5 : 1, duration: 80, ease: "Quad.easeOut" });
    scene.tweens.add({ targets: slash, alpha: 0, scaleX: heavy ? 1.4 : 0.95, delay: 80, duration: 170, onComplete: () => slash.destroy() });
    const flash = scene.add.image(x, y, ATMOSPHERE_LIGHT).setDepth(23).setBlendMode(Phaser.BlendModes.ADD).setTint(colour).setScale(heavy ? 1.6 : 1).setAlpha(0.8);
    scene.tweens.add({ targets: flash, alpha: 0, scale: heavy ? 3 : 1.8, duration: 260, onComplete: () => flash.destroy() });
    this.burst(x, y, heavy ? 26 : 14, [colour, 0xffffff], { speed: [90, heavy ? 340 : 230], angle: fromRight ? [140, 260] : [-80, 40], gravity: 520, life: 480, scale: 0.42, add: true });
    this.burst(x, y + 44, 8, [0x3d342f, 0x675848, 0x24535c], { speed: [50, 150], angle: [-150, -30], gravity: 480, life: 520, scale: 0.5, add: false });
    scene.cameras.main.shake(heavy ? 190 : 90, heavy ? 0.007 : 0.003);
  }

  /** The guard gives way: a ring and a shower of splinters. */
  shatter(x: number, y: number): void {
    const ring = this.scene.add.circle(x, y, 30).setStrokeStyle(5, 0xdfe7ea, 0.9).setDepth(24);
    this.scene.tweens.add({ targets: ring, scale: 4.2, alpha: 0, duration: 420, ease: "Quad.easeOut", onComplete: () => ring.destroy() });
    this.burst(x, y, 34, [0x9bb9c3, 0xdfe7ea, 0xffffff], { speed: [140, 400], angle: [0, 360], gravity: 620, life: 700, scale: 0.5, add: true });
  }

  heal(x: number, y: number): void {
    this.burst(x, y + 34, 18, [0x76d2a4, 0xd9ffe6], { speed: [20, 90], angle: [-110, -70], gravity: -60, life: 900, scale: 0.4, add: true });
  }

  /** A beaten creature goes back to the marsh as dark motes and one pale breath. */
  dissolve(x: number, y: number): void {
    this.burst(x, y, 40, [0x102a35, 0x3c7276, 0x0b1c26], { speed: [15, 110], angle: [-160, -20], gravity: -70, life: 1100, scale: 0.7, add: false });
    this.burst(x, y, 12, [0xb8f0d0], { speed: [10, 50], angle: [-120, -60], gravity: -60, life: 1500, scale: 0.4, add: true });
  }

  private burst(
    x: number,
    y: number,
    count: number,
    tint: number[],
    o: { speed: [number, number]; angle: [number, number]; gravity: number; life: number; scale: number; add: boolean },
  ): void {
    const emitter = this.scene.add
      .particles(x, y, LOOK_DOT, {
        speed: { min: o.speed[0], max: o.speed[1] },
        angle: { min: o.angle[0], max: o.angle[1] },
        gravityY: o.gravity,
        lifespan: { min: o.life * 0.5, max: o.life },
        scale: { start: o.scale, end: 0 },
        tint,
        blendMode: o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL,
        emitting: false,
      })
      .setDepth(25);
    emitter.explode(count);
    this.scene.time.delayedCall(o.life + 60, () => emitter.destroy());
  }
}

function makeSlash(scene: Phaser.Scene): void {
  if (scene.textures.exists(SLASH_KEY)) return;
  const canvas = scene.textures.createCanvas(SLASH_KEY, 96, 160);
  if (!canvas) return;
  const ctx = canvas.getContext();
  // A crescent: the gap between two arcs.
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(40, 2);
  ctx.quadraticCurveTo(92, 80, 40, 158);
  ctx.quadraticCurveTo(72, 80, 40, 2);
  ctx.fill();
  canvas.refresh();
}
