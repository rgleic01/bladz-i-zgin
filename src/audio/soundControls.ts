import type { GameStore } from "../state/GameStore";
import { DEFAULT_VOLUME, sound, soundContent } from "./sound";

/** Save flag for the mute switch (M). Settings get their own place in Phase 6. */
export const MUTED_FLAG = "sound-muted";
/** Save flag for the music volume slider (0–1). */
export const VOLUME_FLAG = "sound-volume";

/**
 * Starts sound on the first click, tap or key press (browsers block it before that), and
 * toggles mute with M. Typing into a text field (dictation, later) never toggles it.
 */
export function installSoundControls(store: GameStore): void {
  sound.setMuted(store.state.flags[MUTED_FLAG] === true);
  const saved = store.state.flags[VOLUME_FLAG];
  sound.setVolume(typeof saved === "number" ? saved : DEFAULT_VOLUME);
  mountVolumeSlider(store);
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

/** A music volume slider in the page header (next to the HUD). Saved as a flag; Settings come in Phase 6. */
function mountVolumeSlider(store: GameStore): void {
  const hud = document.querySelector(".hud");
  if (!hud) return;
  const label = document.createElement("label");
  label.className = "volume-control";
  label.title = soundContent.labels.volume;
  const icon = document.createElement("span");
  icon.textContent = "♪";
  icon.setAttribute("aria-hidden", "true");
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = "0";
  slider.max = "100";
  slider.step = "5";
  slider.value = String(Math.round(sound.getVolume() * 100));
  slider.setAttribute("aria-label", soundContent.labels.volume);
  slider.addEventListener("input", () => sound.setVolume(Number(slider.value) / 100));
  // Save once the player lets go, not on every step of the drag.
  slider.addEventListener("change", () =>
    store.update((draft) => {
      draft.flags[VOLUME_FLAG] = Number(slider.value) / 100;
    }),
  );
  // Arrow keys on the slider must not walk the player around.
  slider.addEventListener("keydown", (event) => event.stopPropagation());
  label.append(icon, slider);
  hud.insertBefore(label, hud.querySelector("#notice"));
}
