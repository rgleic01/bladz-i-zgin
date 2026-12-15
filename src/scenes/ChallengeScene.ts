import Phaser from "phaser";
import { emit } from "./events";
import { SceneKey } from "./keys";

export type ChallengeData = {
  challengeId: string;
  /** Scene to pause while the challenge is open and resume afterwards. */
  returnTo: SceneKey;
};

/**
 * Overlay for language tasks (listening, reading, dictation, gate reviews).
 * STUB: the existing reading/quiz and listening-battle code moves in here as task
 * types in the next Phase 0 item. For now it only shows the id and can be closed.
 */
export class ChallengeScene extends Phaser.Scene {
  private challenge?: ChallengeData;

  constructor() {
    super(SceneKey.Challenge);
  }

  create(data: ChallengeData): void {
    this.challenge = data;
    this.scene.pause(data.returnTo);

    this.add.rectangle(0, 0, 960, 540, 0x0b1316, 0.94).setOrigin(0);
    this.add
      .text(480, 250, `[stub] challenge: ${data.challengeId}`, {
        color: "#eaf3f3",
        fontFamily: "Nunito, sans-serif",
        fontSize: "22px",
      })
      .setOrigin(0.5);
    this.add
      .text(480, 290, "Esc / Enter", {
        color: "#9bb9c3",
        fontFamily: "Nunito, sans-serif",
        fontSize: "14px",
      })
      .setOrigin(0.5);

    this.input.keyboard?.on("keydown-ESC", () => this.close(false));
    this.input.keyboard?.on("keydown-ENTER", () => this.close(true));
  }

  private close(passed: boolean): void {
    const data = this.challenge;
    if (!data) return;
    this.scene.resume(data.returnTo);
    emit(this.game, "challenge:closed", data.challengeId, passed);
    this.scene.stop();
  }
}
