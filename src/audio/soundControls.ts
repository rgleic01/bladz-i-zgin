import type { GameStore } from "../state/GameStore";
import { sound } from "./sound";

/** Save flag for the mute switch (M). Settings get their own place in Phase 6. */
export const MUTED_FLAG = "sound-muted";

/**
 * Starts sound on the first click, tap or key press (browsers block it before that), and
 * toggles mute with M. Typing into a text field (dictation, later) never toggles it.
 */
export function installSoundControls(store: GameStore): void {
  sound.setMuted(store.state.flags[MUTED_FLAG] === true);
  const unlock = (): void => sound.unlock();
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
  window.addEventListener("keydown", (event) => {
    if (event.key !== "m" && event.key !== "M") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
    const muted = !sound.isMuted();
    sound.setMuted(muted);
    store.update((draft) => {
      draft.flags[MUTED_FLAG] = muted;
    });
  });
}
