import Phaser from "phaser";
import { SceneKey } from "./keys";

export const ASSET = {
  playerSheet: "dawnlike:Player0",
} as const;

export type BootTarget =
  | { scene: typeof SceneKey.World; mapKey?: string }
  | { scene: typeof SceneKey.WorldMap }
  /** Dev route ?battle=<enemyId>: straight into a battle. */
  | { scene: typeof SceneKey.Battle; enemyId: string };

/** Loads assets shared by several scenes, then starts the first real scene. */
export class BootScene extends Phaser.Scene {
  constructor(private readonly target: BootTarget) {
    super(SceneKey.Boot);
  }

  preload(): void {
    const base = import.meta.env.BASE_URL;
    this.load.spritesheet(ASSET.playerSheet, `${base}assets/dawnlike/Characters/Player0.png`, {
      frameWidth: 16,
      frameHeight: 16,
    });
  }

  create(): void {
    this.textures.get(ASSET.playerSheet).setFilter(Phaser.Textures.FilterMode.NEAREST);

    if (this.target.scene === SceneKey.World) {
      this.scene.start(SceneKey.World, { mapKey: this.target.mapKey });
    } else if (this.target.scene === SceneKey.Battle) {
      this.scene.start(SceneKey.Battle, { enemyId: this.target.enemyId });
    } else {
      this.scene.start(SceneKey.WorldMap);
    }
  }
}
