import Phaser from "phaser";
import { emit } from "./events";
import { SceneKey } from "./keys";

export type DialogueData = {
  npcId: string;
  speaker: string;
  lines: string[];
  /** Scene to pause while talking and resume afterwards. */
  returnTo: SceneKey;
};

const WIDTH = 960;
const HEIGHT = 540;

/**
 * Overlay dialogue box. Pauses `returnTo` while open.
 * Space / Enter / E / click advances; after the last line it closes and emits "dialogue:closed".
 * Voice playback and transcripts-as-a-resource come in Phase 1/2.
 */
export class DialogueScene extends Phaser.Scene {
  private dialogue?: DialogueData;
  private index = 0;
  private lineText?: Phaser.GameObjects.Text;
  private hint?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Dialogue);
  }

  create(data: DialogueData): void {
    if (data.lines.length === 0) throw new Error(`Dialogue for ${data.npcId} has no lines.`);
    this.dialogue = data;
    this.index = 0;
    this.scene.pause(data.returnTo);

    const boxHeight = 150;
    const top = HEIGHT - boxHeight - 16;
    this.add.rectangle(16, top, WIDTH - 32, boxHeight, 0x10191c, 0.92).setOrigin(0).setStrokeStyle(2, 0xc3a97a);
    this.add.text(36, top + 14, data.speaker, {
      color: "#e8a417",
      fontFamily: "Nunito, sans-serif",
      fontSize: "18px",
      fontStyle: "bold",
    });
    this.lineText = this.add.text(36, top + 44, "", {
      color: "#eaf3f3",
      fontFamily: "Nunito, sans-serif",
      fontSize: "20px",
      wordWrap: { width: WIDTH - 72 },
    });
    this.hint = this.add
      .text(WIDTH - 36, top + boxHeight - 14, "", {
        color: "#9bb9c3",
        fontFamily: "Nunito, sans-serif",
        fontSize: "13px",
      })
      .setOrigin(1, 1);
    this.showLine();

    const keyboard = this.input.keyboard;
    for (const key of ["SPACE", "ENTER", "E"]) keyboard?.on(`keydown-${key}`, () => this.advance());
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => this.advance());
  }

  private showLine(): void {
    const data = this.dialogue;
    if (!data) return;
    this.lineText?.setText(data.lines[this.index]);
    this.hint?.setText(this.index < data.lines.length - 1 ? "▶" : "■");
  }

  private advance(): void {
    const data = this.dialogue;
    if (!data) return;
    this.index += 1;
    if (this.index < data.lines.length) {
      this.showLine();
      return;
    }
    this.scene.resume(data.returnTo);
    emit(this.game, "dialogue:closed", data.npcId);
    this.scene.stop();
  }
}
