import Phaser from "phaser";
import { emit, on } from "./events";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";
import { gameStore } from "../state/store";
import { letter, letterLemmas } from "../codex/letter";
import { letterReady } from "./LetterScene";
import { bookLabels, bookSets, bookView } from "../codex/book";
import { bookReady } from "./BookScene";

/**
 * HUD drawn above the World at screen scale (its camera is not zoomed).
 * Runs in parallel with World. Level/XP/grosze are still in the DOM header for now;
 * they move here once the central game state exists.
 */
export class UIScene extends Phaser.Scene {
  private status?: Phaser.GameObjects.Text;
  private notice?: Phaser.GameObjects.Text;
  /** Codex toasts waiting for the open panel to close (the HUD is hidden behind DOM panels). */
  private pending: string[] = [];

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
    // Corner hint, also a tap target on phones.
    const hint = this.add
      .text(12, this.scale.height - 10, helpContent.hudHint, {
        color: "#b8c7c4",
        fontFamily: "Nunito, sans-serif",
        fontSize: "14px",
        stroke: "#10252b",
        strokeThickness: 4,
        padding: { x: 4, y: 4 },
      })
      .setOrigin(0, 1)
      .setAlpha(0.8)
      .setInteractive({ useHandCursor: true });
    hint.on("pointerdown", () => {
      if (this.scene.isActive(SceneKey.World)) this.scene.launch(SceneKey.Help, { returnTo: SceneKey.World });
    });
    this.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => hint.setY(size.height - 10));
    this.watchCodex();
    on(this, "ui:status", (text) => this.status?.setText(text));
    on(this, "ui:notice", (text) => {
      const notice = this.notice;
      if (!notice) return;
      this.tweens.killTweensOf(notice);
      notice.setText(text).setAlpha(1);
      this.tweens.add({ targets: notice, alpha: 0, delay: 2500, duration: 600 });
    });
  }

  /** A toast when a newly inscribed word clears something in the letter. */
  private watchCodex(): void {
    const letterWords = letterLemmas(letter);
    const bookWords = new Set(bookSets.flatMap((set) => set.words));
    let known = new Set(Object.keys(gameStore.state.codex.inscribed));
    const unsubscribe = gameStore.subscribe((state) => {
      const now = Object.keys(state.codex.inscribed);
      const added = now.filter((lemma) => !known.has(lemma));
      known = new Set(now);
      const queue = (text: string): void => {
        if (!this.pending.includes(text)) this.pending.push(text);
      };
      if (added.length === 0) return;
      if (letterReady() && added.some((lemma) => letterWords.has(lemma))) queue(letter.labels.toast);
      if (bookReady() && added.some((lemma) => bookWords.has(lemma))) {
        queue(bookLabels.newWord);
        // A set whose last word just came in: its spell is unlocked.
        if (bookView(state).some((view) => view.complete && view.set.words.some((lemma) => added.includes(lemma)))) queue(bookLabels.unlocked);
      }
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
    this.time.addEvent({
      delay: 500,
      loop: true,
      callback: () => {
        if (this.pending.length === 0 || document.body.classList.contains("challenge-open")) return;
        const text = this.pending.shift();
        if (text) emit(this.game, "ui:notice", text);
      },
    });
  }
}
