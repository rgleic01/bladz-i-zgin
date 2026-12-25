import Phaser from "phaser";
import { lookUrl, paintedCharacters, type PaintedCharacter } from "./looks";

/*
 * Painted character sheets (content/looks.json `characters`, art from scripts/art/build_characters.py):
 * loaded once in BootScene, with an idle animation for each map and battle sheet.
 */

/** Battle frames: 64×64 texels (bosses may set `battleSize`, e.g. 96), shown at 3× like the backdrops, feet 2 rows up. */
export const BATTLE_FRAME = 64;
export const BATTLE_SCALE = 3;
const FEET_ABOVE_BOTTOM = 1;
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
    const size = look.battleSize ?? BATTLE_FRAME;
    if (look.battle) scene.load.spritesheet(battleKey(name), url(look.battle), { frameWidth: size, frameHeight: size });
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
 * and the sprite's feet stay on the same row. `scale` is the scale the old sprite was shown at (bosses: bigger);
 * the painted sprite is already drawn at its size, so only the body and the feet follow it.
 */
export function placeCreature(sprite: Phaser.Physics.Arcade.Sprite, look: PaintedCharacter, scale = 1): void {
  sprite.setOrigin(0.5, (look.height - 8 * scale) / look.height);
  (sprite.body as Phaser.Physics.Arcade.Body).setSize(12 * scale, 10 * scale).setOffset((look.width - 12 * scale) / 2, look.height - 10 * scale);
}

/** Collision footprint of a standing person, as the old 16×16 sprite's lower part. */
const PERSON_BODY = { width: 14, height: 10 };

/**
 * A person standing on the map (NPC or quest figure): the feet stay on the bottom of the tile the 16×16 sprite
 * was centred on, a little above the edge. Call again after moving a static sprite (its body is refitted).
 */
export function placePerson(sprite: Phaser.GameObjects.Sprite, look: PaintedCharacter): void {
  sprite.setOrigin(0.5, (look.height - 6) / look.height);
  const body = sprite.body as Phaser.Physics.Arcade.StaticBody | null;
  if (!body) return;
  body.updateFromGameObject();
  body.setSize(PERSON_BODY.width, PERSON_BODY.height, false);
  body.setOffset((look.width - PERSON_BODY.width) / 2, look.height - PERSON_BODY.height - 4);
}

/** The y where a marker floats over a sprite's head. */
export function markerY(sprite: Phaser.GameObjects.Sprite): number {
  return sprite.getData("painted") ? sprite.getTopCenter().y - 1 : sprite.y - 13;
}

/**
 * The centre of a battle sprite (`size` texels square) whose feet stand where a 16×16 sprite at (x, y, scale) had
 * its bottom edge, or higher, at `maxFeet`.
 */
export function battleCentre(x: number, y: number, oldScale: number, maxFeet = Infinity, size = BATTLE_FRAME): { x: number; y: number } {
  const ground = Math.min(y + 8 * oldScale, maxFeet);
  return { x, y: ground - (size / 2 - FEET_ABOVE_BOTTOM) * BATTLE_SCALE };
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
