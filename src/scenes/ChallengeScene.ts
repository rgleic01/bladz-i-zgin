import { formatMoney } from "../ui/money";
import { gainXp } from "../progression/stats";
import Phaser from "phaser";
import { parseChallengeId } from "../challenge/registry";
import type { ChallengeResult, ChallengeTask } from "../challenge/types";
import { gameStore } from "../state/store";
import { emit } from "./events";
import { SceneKey } from "./keys";

export type ChallengeData = {
  /** "<type>:<contentId>", see challenge/registry.ts. */
  challengeId: string;
  /** Scene to pause while the challenge is open and resume afterwards. */
  returnTo: SceneKey;
};

/**
 * Overlay for language tasks (reading, listening; later dictation, gate reviews…).
 * Tasks render plain DOM into a full-screen panel above the canvas, which reads
 * better than canvas text on phones. Phaser keyboard input is switched off while
 * it is open so text fields and Space work normally. Esc or × abandons the task.
 */
export class ChallengeScene extends Phaser.Scene {
  private challenge?: ChallengeData;
  private layer?: HTMLElement;
  private task?: ChallengeTask;
  private closed = false;
  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") this.close({ passed: false });
  };

  constructor() {
    super(SceneKey.Challenge);
  }

  create(data: ChallengeData): void {
    this.challenge = data;
    this.closed = false;
    const { factory, contentId } = parseChallengeId(data.challengeId);

    this.scene.pause(data.returnTo);
    this.setGameKeyboard(false);
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x0b1316, 0.85).setOrigin(0);

    const layer = document.createElement("div");
    layer.className = "challenge-layer";
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "challenge-close";
    close.setAttribute("aria-label", "Close");
    close.textContent = "×";
    close.addEventListener("click", () => this.close({ passed: false }));
    const root = document.createElement("div");
    root.className = "challenge-root";
    layer.append(close, root);
    document.body.append(layer);
    document.body.classList.add("challenge-open");
    document.addEventListener("keydown", this.onKeyDown);
    this.layer = layer;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());

    try {
      this.task = factory(contentId, {
        root,
        store: gameStore,
        grant: ({ xp = 0, gold = 0 }) => {
          const saved = gameStore.update((state) => {
            gainXp(state, xp);
            state.player.gold += gold;
          });
          const parts = [xp ? `+${xp} XP` : "", gold ? `+${formatMoney(gold)}` : ""].filter(Boolean).join(", ");
          if (parts) emit(this.game, "ui:notice", parts);
          if (!saved) emit(this.game, "ui:notice", "Nie udało się zapisać postępu w tej przeglądarce.");
        },
        notify: (message) => emit(this.game, "ui:notice", message),
        finish: (result) => this.close(result),
      });
    } catch (error) {
      this.close({ passed: false });
      throw error;
    }
  }

  private close(result: ChallengeResult): void {
    const data = this.challenge;
    if (!data || this.closed) return;
    this.closed = true;
    this.teardown();
    this.scene.resume(data.returnTo);
    emit(this.game, "challenge:closed", data.challengeId, result.passed);
    this.scene.stop();
  }

  private teardown(): void {
    this.task?.destroy?.();
    this.task = undefined;
    this.layer?.remove();
    this.layer = undefined;
    document.body.classList.remove("challenge-open");
    document.removeEventListener("keydown", this.onKeyDown);
    this.setGameKeyboard(true);
  }

  private setGameKeyboard(enabled: boolean): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    keyboard.manager.enabled = enabled;
    if (!enabled) keyboard.resetKeys();
  }
}
