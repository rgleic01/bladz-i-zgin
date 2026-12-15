import Phaser from "phaser";
import { on } from "./events";
import { SceneKey } from "./keys";

/**
 * HUD drawn above the World at screen scale (its camera is not zoomed).
 * Runs in parallel with World. Level/XP/złoty are still in the DOM header for now;
 * they move here once the central game state exists.
 */
export class UIScene extends Phaser.Scene {
  private status?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.UI);
  }

  create(): void {
    this.status = this.add.text(12, 10, "", {
      color: "#eaf3f3",
      fontFamily: "Nunito, sans-serif",
      fontSize: "16px",
      stroke: "#10252b",
      strokeThickness: 4,
    });
    on(this, "ui:status", (text) => this.status?.setText(text));
  }
}
