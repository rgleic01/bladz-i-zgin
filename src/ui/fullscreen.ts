import { worldContent } from "../world/content";

/*
 * Full screen (Rob, 2026-12-21): a button in the header and the F key. The whole page goes full screen, not just
 * the canvas, because the reading and quiz panels are page elements over the game; CSS (body.is-fullscreen) then
 * lets the game area fill the screen, and Phaser's FIT scaling follows.
 */

function typing(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return Boolean(element && (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)));
}

export function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

/** Adds the header button and the F key; refit calls the game's scale refresh once the size has changed. */
export function installFullscreen(refit: () => void): void {
  if (!document.fullscreenEnabled) return;
  const labels = worldContent.labels;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "fullscreen-button";
  button.textContent = "⛶";
  const sync = (): void => {
    const on = Boolean(document.fullscreenElement);
    document.body.classList.toggle("is-fullscreen", on);
    button.title = on ? labels.fullscreenExit : labels.fullscreen;
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(on));
    // Let the layout settle, then refit the canvas.
    requestAnimationFrame(() => requestAnimationFrame(refit));
  };
  button.addEventListener("click", () => {
    toggleFullscreen();
    button.blur();
  });
  document.querySelector(".hud")?.append(button);
  document.addEventListener("fullscreenchange", sync);
  window.addEventListener("keydown", (event) => {
    if ((event.key !== "f" && event.key !== "F") || event.ctrlKey || event.metaKey || event.altKey || event.repeat || typing(event.target)) return;
    toggleFullscreen();
  });
  sync();
}
