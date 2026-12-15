import Phaser from "phaser";
import { on } from "./events";
import { SceneKey } from "./keys";

/**
 * HUD drawn above the World at screen scale (its camera is not zoomed).
 * Runs in parallel with World. Level/XP/grosze are still in the DOM header for now;
 * they move here once the central game state exists.
 */
export class UIScene extends Phaser.Scene {
  private status?: Phaser.GameObjects.Text;
  private notice?: Phaser.GameObjects.Text;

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
    this.notice = this.add
      .text(this.scale.width - 12, 10, "", {
        color: "#e8a417",
        fontFamily: "Nunito, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        stroke: "#10252b",
        strokeThickness: 4,
      })
      .setOrigin(1, 0);
    on(this, "ui:status", (text) => this.status?.setText(text));
    on(this, "ui:notice", (text) => {
      const notice = this.notice;
      if (!notice) return;
      this.tweens.killTweensOf(notice);
      notice.setText(text).setAlpha(1);
      this.tweens.add({ targets: notice, alpha: 0, delay: 2500, duration: 600 });
    });
  }
}
