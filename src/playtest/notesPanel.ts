import type Phaser from "phaser";
import { questById } from "../quests/content";
import type { GameStore } from "../state/GameStore";
import { addNote, clearNotes, loadNotes, notesMarkdown, recentlyHeard, type NoteContext } from "./notes";

/*
 * The N key and its little dialog (src/playtest/notes.ts has the rules). Works over any scene or
 * panel, never while typing in a text field (dictation answers). The page with ?notes opens the list.
 */

const isTyping = (target: EventTarget | null): boolean => {
  const element = target as HTMLElement | null;
  return Boolean(element && (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)));
};

export function installPlaytestNotes(getGame: () => Phaser.Game | undefined, store: GameStore): void {
  let open: HTMLElement | undefined;

  const context = (): NoteContext => {
    const game = getGame();
    const scenes = game?.scene.getScenes(true).map((scene) => scene.scene.key).filter((key) => key !== "UI") ?? [];
    const world = game?.scene.getScene("World") as (Phaser.Scene & { mapKey?: string; player?: { x: number; y: number } }) | undefined;
    const player = world?.player;
    const quests = Object.entries(store.state.quests)
      .filter(([, progress]) => progress.status === "active")
      .map(([id, progress]) => {
        const step = questById.get(id)?.steps[progress.step ?? 0]?.id;
        return step ? `${id}/${step}` : id;
      });
    const panel = document.querySelector<HTMLElement>(".dom-panel");
    return {
      map: world?.mapKey,
      tile: player ? [Math.floor(player.x / 16), Math.floor(player.y / 16)] : undefined,
      scenes,
      quests,
      heard: recentlyHeard(),
      screen: panel?.innerText || undefined,
    };
  };

  const close = (): void => {
    open?.remove();
    open = undefined;
    const keyboard = getGame()?.input.keyboard;
    if (keyboard) keyboard.enabled = true;
  };

  const show = (view: "write" | "list"): void => {
    close();
    // Phaser keeps the game keys (WASD, E, space…) from reaching the text box while it is open.
    const keyboard = getGame()?.input.keyboard;
    if (keyboard) keyboard.enabled = false;
    const captured = context();
    const layer = document.createElement("div");
    layer.className = "playtest-notes";
    layer.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Escape") close();
    });
    const box = document.createElement("div");
    box.className = "playtest-notes-box";
    layer.append(box);
    const title = document.createElement("h2");
    const buttons = document.createElement("div");
    buttons.className = "playtest-notes-buttons";
    const button = (label: string, onClick: () => void): HTMLButtonElement => {
      const element = document.createElement("button");
      element.type = "button";
      element.textContent = label;
      element.addEventListener("click", onClick);
      buttons.append(element);
      return element;
    };
    const notes = loadNotes(localStorage);
    if (view === "write") {
      title.textContent = "Playtest note";
      const text = document.createElement("textarea");
      text.rows = 4;
      text.placeholder = "What's wrong or odd? (Enter saves, Shift+Enter new line, Esc closes)";
      const where = document.createElement("p");
      where.className = "playtest-notes-context";
      where.textContent = [
        captured.map && `${captured.map}${captured.tile ? ` ${captured.tile.join(",")}` : ""}`,
        captured.quests.length ? `quests: ${captured.quests.join(", ")}` : "",
        captured.heard.length ? `last heard: „${captured.heard[captured.heard.length - 1]}”` : "",
      ].filter(Boolean).join(" · ");
      const save = (): void => {
        if (!text.value.trim()) return;
        const saved = addNote(localStorage, text.value, captured);
        close();
        document.querySelector("#notice")!.textContent = `Note saved (${saved.length}). N for another, „All notes” to copy them.`;
      };
      text.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          save();
        }
      });
      box.append(title, text, where, buttons);
      button("Save", save).className = "primary";
      button(`All notes (${notes.length})`, () => show("list"));
      button("Cancel", close);
      setTimeout(() => text.focus(), 0);
    } else {
      title.textContent = `Playtest notes (${notes.length})`;
      const text = document.createElement("textarea");
      text.readOnly = true;
      text.rows = 16;
      text.value = notesMarkdown(notes);
      box.append(title, text, buttons);
      const copy = button("Copy all", () => {
        text.select();
        void navigator.clipboard?.writeText(text.value).then(() => (copy.textContent = "Copied ✓"), () => document.execCommand("copy"));
      });
      copy.className = "primary";
      button("Write a note", () => show("write"));
      button("Delete all", () => {
        if (!window.confirm(`Delete all ${notes.length} notes? Copy them first.`)) return;
        clearNotes(localStorage);
        show("list");
      });
      button("Close", close);
    }
    document.body.append(layer);
    open = layer;
  };

  window.addEventListener("keydown", (event) => {
    if (event.key !== "n" && event.key !== "N") return;
    if (open || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    event.preventDefault();
    show("write");
  });
  if (new URLSearchParams(window.location.search).has("notes")) show("list");
}
