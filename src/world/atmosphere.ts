import Phaser from "phaser";
import atmosphereJson from "../../content/atmosphere.json";

/*
 * The world's mood per map (ROADMAP Phase 3, content/atmosphere.json): a layer of darkness with
 * holes where light falls (candles, the forge, windows, wisps, a soft circle around the player),
 * an additive warm glow on those lights, two drifting fog layers made from generated noise, and
 * camera post effects (vignette, desaturation) where WebGL allows. No asset files.
 *
 * Depths: sprites ≤ 100, fog 120, darkness 130, glow 135, quest markers 150 stay readable on top.
 */

type LightKind = { radius: number; color: string; glow: number; flicker: number; drift?: number };
type MapLook = {
  darkness: number;
  darknessColor: string;
  fog: number;
  vignette: number;
  saturation: number;
  lights: { x: number; y: number; kind: string }[];
};

const content = atmosphereJson as unknown as {
  kinds: Record<string, LightKind>;
  player: { radius: number };
  maps: Record<string, MapLook>;
};

const TILE = 16;
const FOG_KEY = "atmosphere-fog";
const LIGHT_KEY = "atmosphere-light";
/** Darkness is redrawn at this rate (flicker, the moving player): cheaper than every frame. */
const REDRAW_MS = 70;

type Light = { x: number; y: number; kind: LightKind; glow: Phaser.GameObjects.Image; phase: number };

export class Atmosphere {
  private readonly lights: Light[] = [];
  private darkness?: Phaser.GameObjects.RenderTexture;
  private brush?: Phaser.GameObjects.Image;
  private fogs: { sprite: Phaser.GameObjects.TileSprite; vx: number; vy: number }[] = [];
  private lastDraw = -Infinity;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapKey: string,
    private readonly size: { width: number; height: number },
    private readonly player: Phaser.GameObjects.Components.Transform,
  ) {
    const look = content.maps[mapKey];
    if (!look) return;
    makeTextures(scene);
    this.createFog(look);
    this.createDarkness(look);
    this.createLights(look);
    this.cameraEffects(look);
  }

  private createFog(look: MapLook): void {
    if (look.fog <= 0) return;
    const { width, height } = this.size;
    // Two layers at different scales and speeds, so the mist folds over itself instead of sliding.
    for (const [scale, vx, vy, alpha] of [
      [1, 4, 1.2, look.fog],
      [1.7, -2.5, 0.6, look.fog * 0.7],
    ] as const) {
      const sprite = this.scene.add
        .tileSprite(0, 0, width, height, FOG_KEY)
        .setOrigin(0)
        .setTileScale(scale)
        .setAlpha(alpha)
        .setDepth(120);
      this.fogs.push({ sprite, vx, vy });
    }
  }

  private createDarkness(look: MapLook): void {
    if (look.darkness <= 0) return;
    const { width, height } = this.size;
    this.darkness = this.scene.add.renderTexture(0, 0, width, height).setOrigin(0).setDepth(130);
    this.darkness.setData("color", Phaser.Display.Color.HexStringToColor(look.darknessColor).color);
    this.darkness.setData("alpha", look.darkness);
    this.brush = this.scene.make.image({ key: LIGHT_KEY, add: false });
  }

  private createLights(look: MapLook): void {
    for (const spot of look.lights) {
      const kind = content.kinds[spot.kind];
      if (!kind) throw new Error(`content/atmosphere.json: map ${this.mapKey} has a light of unknown kind "${spot.kind}".`);
      const x = spot.x * TILE + TILE / 2;
      const y = spot.y * TILE + TILE / 2;
      const glow = this.scene.add
        .image(x, y, LIGHT_KEY)
        .setDepth(135)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(Phaser.Display.Color.HexStringToColor(kind.color).color)
        .setAlpha(kind.glow)
        .setScale((kind.radius * 2) / LIGHT_SIZE);
      this.lights.push({ x, y, kind, glow, phase: Math.random() * 1000 });
    }
  }

  private cameraEffects(look: MapLook): void {
    const camera = this.scene.cameras.main;
    // postFX exists only with the WebGL renderer.
    const fx = (camera as Phaser.Cameras.Scene2D.Camera & { postFX?: Phaser.GameObjects.Components.FX }).postFX;
    if (!fx) return;
    if (look.saturation) fx.addColorMatrix().saturate(look.saturation);
    if (look.vignette > 0) fx.addVignette(0.5, 0.5, 0.85, look.vignette);
  }

  update(time: number, delta: number): void {
    const seconds = delta / 1000;
    for (const fog of this.fogs) {
      fog.sprite.tilePositionX += fog.vx * seconds;
      fog.sprite.tilePositionY += fog.vy * seconds;
    }
    const positions = this.lights.map((light) => this.lightAt(light, time));
    this.lights.forEach((light, index) => {
      const { x, y, strength } = positions[index];
      light.glow.setPosition(x, y).setAlpha(light.kind.glow * strength);
    });
    if (time - this.lastDraw < REDRAW_MS) return;
    this.lastDraw = time;
    this.drawDarkness(positions);
  }

  /** Where a light is and how bright, now: flicker is two out-of-step waves; wisps also wander. */
  private lightAt(light: Light, time: number): { x: number; y: number; radius: number; strength: number } {
    const t = time / 1000 + light.phase;
    const wobble = (Math.sin(t * 9.1) + Math.sin(t * 13.7 + 1.3)) / 2;
    const strength = 1 - light.kind.flicker * (0.5 + 0.5 * wobble);
    const drift = light.kind.drift ?? 0;
    return {
      x: light.x + drift * Math.sin(t * 0.37),
      y: light.y + drift * 0.6 * Math.sin(t * 0.53 + 2),
      radius: light.kind.radius * (0.92 + 0.08 * strength),
      strength,
    };
  }

  private drawDarkness(lights: { x: number; y: number; radius: number; strength: number }[]): void {
    const darkness = this.darkness;
    const brush = this.brush;
    if (!darkness || !brush) return;
    darkness.clear();
    darkness.fill(darkness.getData("color") as number, darkness.getData("alpha") as number);
    const cut = (x: number, y: number, radius: number, alpha: number) => {
      brush.setScale((radius * 2) / LIGHT_SIZE).setAlpha(alpha);
      darkness.erase(brush, x, y);
    };
    cut(this.player.x, this.player.y, content.player.radius, 0.85);
    for (const light of lights) cut(light.x, light.y, light.radius, Math.min(1, 0.6 + 0.4 * light.strength));
  }
}

const LIGHT_SIZE = 128;

/** A soft round light (white, fading out) and a tileable fog texture, both drawn once per game. */
function makeTextures(scene: Phaser.Scene): void {
  const textures = scene.textures;
  if (!textures.exists(LIGHT_KEY)) {
    const canvas = textures.createCanvas(LIGHT_KEY, LIGHT_SIZE, LIGHT_SIZE);
    if (canvas) {
      const ctx = canvas.getContext();
      const half = LIGHT_SIZE / 2;
      const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.45, "rgba(255,255,255,0.55)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, LIGHT_SIZE, LIGHT_SIZE);
      canvas.refresh();
      canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }
  if (!textures.exists(FOG_KEY)) {
    const size = 256;
    const canvas = textures.createCanvas(FOG_KEY, size, size);
    if (canvas) {
      const ctx = canvas.getContext();
      const image = ctx.createImageData(size, size);
      const noise = tileableNoise(size, [
        [4, 0.55],
        [8, 0.3],
        [16, 0.15],
      ]);
      for (let i = 0; i < size * size; i += 1) {
        // Pale blue-grey mist; only the denser parts show.
        const density = Math.max(0, Math.min(1, (noise[i] - 0.38) * 2.2));
        image.data.set([206, 216, 218, Math.round(density * 255)], i * 4);
      }
      ctx.putImageData(image, 0, 0);
      canvas.refresh();
      canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }
}

/** Value noise that wraps at the edges (so the fog tiles seamlessly): octaves of [cells, weight]. */
export function tileableNoise(size: number, octaves: readonly (readonly [number, number])[], seed = 7): Float32Array {
  const out = new Float32Array(size * size);
  let state = seed;
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (const [cells, weight] of octaves) {
    const grid = Array.from({ length: cells * cells }, random);
    const at = (gx: number, gy: number) => grid[((gy + cells) % cells) * cells + ((gx + cells) % cells)];
    const smooth = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y += 1) {
      const fy = (y / size) * cells;
      const y0 = Math.floor(fy);
      const ty = smooth(fy - y0);
      for (let x = 0; x < size; x += 1) {
        const fx = (x / size) * cells;
        const x0 = Math.floor(fx);
        const tx = smooth(fx - x0);
        const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
        const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
        out[y * size + x] += (top + (bottom - top) * ty) * weight;
      }
    }
  }
  return out;
}
