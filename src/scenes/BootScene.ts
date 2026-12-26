import Phaser from "phaser";
import { battleSpriteSheets } from "../battle/content";
import { worldContent } from "../world/content";
import { lookUrl, paintedHero, paintedWalkers, walkSheetKey } from "../world/looks";
import { createPaintedCharacterAnims, preloadPaintedCharacters } from "../world/paintedCharacters";
import { loadCharacterSheets, useNearestFilter } from "../world/sprites";
import { SceneKey } from "./keys";

export const ASSET = {
  /** The player's 4-direction walk sheet (content/world.json player.walkSheet). */
  playerSheet: "player-walk",
} as const;

export type BootTarget =
  /** A plain page load: the title screen first. */
  | { scene: typeof SceneKey.Title }
  | { scene: typeof SceneKey.World; mapKey?: string }
  | { scene: typeof SceneKey.WorldMap }
  /** Dev route ?battle=<enemyId>: straight into a battle. */
  | { scene: typeof SceneKey.Battle; enemyId: string; party?: string[] };

export const PLAYER_FACINGS = ["down", "left", "right", "up"] as const;
export type Facing = (typeof PLAYER_FACINGS)[number];

/** Loads assets shared by several scenes, then starts the first real scene. */
export class BootScene extends Phaser.Scene {
  constructor(private readonly target: BootTarget) {
    super(SceneKey.Boot);
  }

  preload(): void {
    const base = import.meta.env.BASE_URL;
    const hero = paintedHero();
    if (hero?.walk) {
      const [pack, file] = hero.walk.split("/");
      this.load.spritesheet(ASSET.playerSheet, lookUrl(pack, file), { frameWidth: hero.width, frameHeight: hero.height });
    } else {
      this.load.spritesheet(ASSET.playerSheet, `${base}assets/dawnlike/${worldContent.player.walkSheet}`, {
        frameWidth: 16,
        frameHeight: 16,
      });
    }
    // Other walk sheets the player may wear (Pamięć II: Dobrawa), as the hero's: 4 rows of 4.
    for (const [name, look] of paintedWalkers()) {
      const [pack, ...file] = look.walk!.split("/");
      this.load.spritesheet(walkSheetKey(name), lookUrl(pack, file.join("/")), { frameWidth: look.width, frameHeight: look.height });
    }
    // Player and enemy sheets, used on maps and in battles.
    loadCharacterSheets(this, battleSpriteSheets());
    preloadPaintedCharacters(this);
  }

  create(): void {
    this.textures.get(ASSET.playerSheet).setFilter(Phaser.Textures.FilterMode.NEAREST);
    useNearestFilter(this, battleSpriteSheets());
    createPaintedCharacterAnims(this);
    // Walk cycles: one row per facing, 4 frames each (the hero's "player-walk-<facing>", others "walk:<name>-<facing>").
    const sheets: [string, string][] = [[ASSET.playerSheet, "player-walk"]];
    for (const [name] of paintedWalkers()) {
      if (!this.textures.exists(walkSheetKey(name))) continue;
      this.textures.get(walkSheetKey(name)).setFilter(Phaser.Textures.FilterMode.NEAREST);
      sheets.push([walkSheetKey(name), walkSheetKey(name)]);
    }
    for (const [texture, prefix] of sheets) {
      PLAYER_FACINGS.forEach((facing, row) => {
        this.anims.create({
          key: `${prefix}-${facing}`,
          frames: this.anims.generateFrameNumbers(texture, { start: row * 4, end: row * 4 + 3 }),
          frameRate: 8,
          repeat: -1,
        });
      });
    }

    if (this.target.scene === SceneKey.Title) {
      this.scene.start(SceneKey.Title);
    } else if (this.target.scene === SceneKey.World) {
      this.scene.start(SceneKey.World, { mapKey: this.target.mapKey });
    } else if (this.target.scene === SceneKey.Battle) {
      this.scene.start(SceneKey.Battle, { enemyId: this.target.enemyId, party: this.target.party });
    } else {
      this.scene.start(SceneKey.WorldMap);
    }
  }
}
