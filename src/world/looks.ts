import type Phaser from "phaser";
import looksJson from "../../content/looks.json";
import type { MapLook } from "./atmosphere";

/* Which maps and battles have a painted look (content/looks.json, art from scripts/art/). */

export type PaintedMapLook = {
  atmosphere: MapLook;
  shafts: { x: number; y: number; width: number; height: number; alpha: number }[];
  mist: { x: number; y: number; scale: number }[];
  fireflies: { x: number; y: number; radius: number; count: number }[];
  /** Falling leaves on screen at a time (0 = none). */
  leaves: number;
  bloom: number;
};

/** What moves in a battle backdrop's air, in screen pixels (960×540). */
export type BattleAir = {
  halo?: { x: number; y: number; w: number; h: number; color: string; alpha: number };
  /** x, y, width, height, alpha, depth, how far it drifts */
  mist?: [number, number, number, number, number, number, number][];
  /** x, y, size */
  wisps?: [number, number, number][];
  /** ms between fireflies; none if missing */
  fireflies?: number;
  /** chimney tops */
  smoke?: [number, number][];
  /** lit windows: x, y, width, height, colour, alpha */
  glows?: [number, number, number, number, string, number][];
  leaves?: number;
};

/**
 * A painted character. The hero has a walk sheet (`feet`: the row where his collision body starts); creatures have a
 * map sheet of idle frames and replace the listed enemies. `battle`: 6 frames of 64×64 (idle ×4, strike, hurt).
 */
export type PaintedCharacter = {
  walk?: string;
  map?: string;
  battle?: string;
  /** Battle frame size in texels when not 64 (bosses). */
  battleSize?: number;
  width: number;
  height: number;
  feet?: number;
  enemies?: string[];
  /** NPCs (npcs.json ids) and companions (companions.json ids) drawn with this map sheet. */
  npcs?: string[];
  companions?: string[];
  /** Speaking side creatures (creatures.json ids in each area folder). */
  creatures?: string[];
  /** Drawn see-through on the map (ghosts among the relic-stage figures). */
  ghost?: boolean;
};

type Looks = {
  characters: Record<string, PaintedCharacter>;
  maps: Record<string, PaintedMapLook>;
  battles: Record<string, { maps: string[]; enemies: string[]; air?: BattleAir }>;
};

const looks = looksJson as unknown as Looks;

/** ?look=old shows the DawnLike tiles again, to compare. */
function oldLook(): boolean {
  return typeof location !== "undefined" && new URLSearchParams(location.search).get("look") === "old";
}

export function paintedMap(mapKey: string): PaintedMapLook | undefined {
  return oldLook() ? undefined : looks.maps[mapKey];
}

/** The hero's painted walk sheet, unless ?look=old. */
export function paintedHero(): PaintedCharacter | undefined {
  return oldLook() ? undefined : looks.characters.hero;
}

/** Walk sheets other than the hero's (the player in a memory: Pamięć II's Dobrawa), by name. */
export function paintedWalkers(): [string, PaintedCharacter][] {
  return paintedCharacters().filter(([name, look]) => name !== "hero" && look.walk);
}

/** The texture (and animation prefix) of a walk sheet the player may wear. */
export const walkSheetKey = (name: string): string => `walk:${name}`;

/** Painted characters in use (none with ?look=old), by name. */
export function paintedCharacters(): [string, PaintedCharacter][] {
  return oldLook() ? [] : Object.entries(looks.characters);
}

/** The painted character that stands in for this enemy, if any. */
export function paintedEnemy(enemyId: string): string | undefined {
  return paintedCharacters().find(([, look]) => look.enemies?.includes(enemyId))?.[0];
}

/** The painted character for this NPC, if any. */
export function paintedNpc(npcId: string): string | undefined {
  return paintedCharacters().find(([, look]) => look.npcs?.includes(npcId))?.[0];
}

/** The painted character for this companion, if any. */
export function paintedCompanion(companionId: string): string | undefined {
  return paintedCharacters().find(([, look]) => look.companions?.includes(companionId))?.[0];
}

/** The painted character for this speaking creature, if any. */
export function paintedCreature(creatureId: string): string | undefined {
  return paintedCharacters().find(([, look]) => look.creatures?.includes(creatureId))?.[0];
}

/** The painted chest sheet (frame 0 closed, 1 open), unless ?look=old. */
export const PAINTED_CHEST = "c-chest";
export function paintedChest(): boolean {
  return paintedCharacters().some(([name]) => name === PAINTED_CHEST);
}

/** The painted backdrop for this fight: the enemy's own, else the map's. */
export function battleBackdrop(enemyId: string, mapKey: string | undefined): string | undefined {
  if (oldLook()) return undefined;
  // Dev: ?battle=<enemy>&backdrop=<id> tries a backdrop with any enemy.
  const forced = typeof location !== "undefined" ? new URLSearchParams(location.search).get("backdrop") : null;
  if (forced && looks.battles[forced]) return forced;
  const all = Object.entries(looks.battles);
  return (all.find(([, look]) => look.enemies.includes(enemyId)) ?? all.find(([, look]) => mapKey && look.maps.includes(mapKey)))?.[0];
}

export const allLooks = looks;
export const lookUrl = (pack: string, file: string): string => `${import.meta.env.BASE_URL}assets/looks/${pack}/${file}`;

/** Keeps the player's collision body (10×8 at the feet) where it was on the 16×16 DawnLike frame. */
export function placePlayerBody(sprite: Phaser.Physics.Arcade.Sprite): void {
  const hero = paintedHero();
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  if (!hero) {
    body.setSize(10, 8).setOffset(3, 8);
    return;
  }
  const feet = hero.feet ?? hero.height - 8;
  sprite.setOrigin(0.5, feet / hero.height);
  body.setSize(10, 8).setOffset((hero.width - 10) / 2, feet);
}
