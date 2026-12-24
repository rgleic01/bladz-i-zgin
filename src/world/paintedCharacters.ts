import Phaser from "phaser";
import { lookUrl, paintedCharacters, type PaintedCharacter } from "./looks";

/*
 * Painted character sheets (content/looks.json `characters`, art from scripts/art/build_characters.py):
 * loaded once in BootScene, with an idle animation for each map and battle sheet.
 */

/** Battle frames: 64×64 texels, shown at 3× like the backdrops, feet on row 62. */
export const BATTLE_FRAME = 64;
export const BATTLE_SCALE = 3;
const BATTLE_FEET = 63;
export const STRIKE_FRAME = 4;
export const HURT_FRAME = 5;

export const mapKey = (name: string): string => `look:${name}:map`;
export const battleKey = (name: string): string => `look:${name}:battle`;
const idleKey = (texture: string): string => `${texture}:idle`;

function url(path: string): string {
  const [pack, ...file] = path.split("/");
  return lookUrl(pack, file.join("/"));
}

export function preloadPaintedCharacters(scene: Phaser.Scene): void {
  for (const [name, look] of paintedCharacters()) {
    if (look.map) scene.load.spritesheet(mapKey(name), url(look.map), { frameWidth: look.width, frameHeight: look.height });
    if (look.battle) scene.load.spritesheet(battleKey(name), url(look.battle), { frameWidth: BATTLE_FRAME, frameHeight: BATTLE_FRAME });
  }
}

/** Crisp pixels and idle loops (call from create, after loading). */
export function createPaintedCharacterAnims(scene: Phaser.Scene): void {
  const sheets: [string, number][] = [];
  for (const [name, look] of paintedCharacters()) {
    if (look.map) sheets.push([mapKey(name), 3]);
    if (look.battle) sheets.push([battleKey(name), 4]);
  }
  for (const [key, frameRate] of sheets) {
    if (!scene.textures.exists(key)) continue;
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (scene.anims.exists(idleKey(key))) continue;
    scene.anims.create({ key: idleKey(key), frames: scene.anims.generateFrameNumbers(key, { start: 0, end: 3 }), frameRate, repeat: -1 });
  }
}

/** Starts a sprite's idle loop at a random frame, so a pack doesn't breathe in step. */
export function playIdle(sprite: Phaser.GameObjects.Sprite): void {
  const key = idleKey(sprite.texture.key);
  if (sprite.scene.anims.exists(key)) sprite.play({ key, startFrame: Math.floor(Math.random() * 4) });
}

/**
 * A creature on the map: the 16×16 enemy's collision body (12×10 at the feet) stays where it was,
 * and the sprite's feet stay on the same row.
 */
export function placeCreature(sprite: Phaser.Physics.Arcade.Sprite, look: PaintedCharacter): void {
  sprite.setOrigin(0.5, (look.height - 8) / look.height);
  (sprite.body as Phaser.Physics.Arcade.Body).setSize(12, 10).setOffset((look.width - 12) / 2, look.height - 10);
}

/**
 * The centre of a 64×64 battle sprite whose feet stand where a 16×16 sprite at (x, y, scale) had its bottom edge,
 * or higher, at `maxFeet`.
 */
export function battleCentre(x: number, y: number, oldScale: number, maxFeet = Infinity): { x: number; y: number } {
  const ground = Math.min(y + 8 * oldScale, maxFeet);
  return { x, y: ground - (BATTLE_FEET - BATTLE_FRAME / 2) * BATTLE_SCALE };
}

/** Holds one pose (strike or hurt) for a moment, then goes back to breathing. */
export function holdPose(sprite: Phaser.GameObjects.Sprite, frame: number, ms: number): void {
  if (!sprite.getData("painted")) return;
  sprite.stop();
  sprite.setFrame(frame);
  sprite.scene.time.delayedCall(ms, () => {
    if (sprite.active) playIdle(sprite);
  });
}
