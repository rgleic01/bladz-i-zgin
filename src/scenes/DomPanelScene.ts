import Phaser from "phaser";
import { gameStore } from "../state/store";
import { allLooks, lookUrl, paintedCharacters } from "../world/looks";
import type { SceneKey } from "./keys";
import "./panels.css";

export type PanelStartData = {
  /** Scene to pause while the panel is open and resume afterwards. */
  returnTo?: SceneKey;
};

/**
 * Base for full-screen DOM panels over the game (shop, inventory), in the same
 * style as ChallengeScene. Re-renders whenever the save changes. Keyboard:
 * arrows move between buttons, Enter/Space press them, Esc (or closeKey) closes.
 * Phaser keyboard input is off while a panel is open.
 */
export abstract class DomPanelScene<D extends PanelStartData = PanelStartData> extends Phaser.Scene {
  protected startData!: D;
  protected root!: HTMLElement;
  private layer?: HTMLElement;
  private unsubscribe?: () => void;
  private closed = false;
  /** An extra key (KeyboardEvent.key, lowercase) that closes the panel, e.g. "i". */
  protected closeKey?: string;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" || (this.closeKey && event.key.toLowerCase() === this.closeKey)) {
      event.preventDefault();
      this.close();
      return;
    }
    const target = event.target as HTMLElement | null;
    // Arrows move the caret inside a text field (dictation), not the button focus.
    if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
    if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      this.moveFocus(event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1);
    }
  };

  /** Fills this.root. Called on open and after every state change. */
  protected abstract render(): void;
  protected abstract closeLabel(): string;

  create(data: D): void {
    this.startData = data;
    this.closed = false;
    if (data.returnTo) this.scene.pause(data.returnTo);
    this.setGameKeyboard(false);
    this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0x0b1316, 0.85).setOrigin(0);

    const layer = document.createElement("div");
    layer.className = "challenge-layer dom-panel-layer";
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "challenge-close";
    close.setAttribute("aria-label", this.closeLabel());
    close.textContent = "×";
    close.addEventListener("click", () => this.close());
    this.root = document.createElement("div");
    this.root.className = "challenge-root dom-panel";
    layer.append(close, this.root);
    document.body.append(layer);
    document.body.classList.add("challenge-open");
    document.addEventListener("keydown", this.onKeyDown);
    this.layer = layer;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());

    this.rerender();
    this.unsubscribe = gameStore.subscribe(() => this.rerender());
    this.focusables()[0]?.focus();
  }

  protected close(): void {
    if (this.closed) return;
    this.closed = true;
    this.teardown();
    if (this.startData.returnTo) this.scene.resume(this.startData.returnTo);
    this.scene.stop();
  }

  /** Re-renders, keeping keyboard focus on the same button (by position) if possible. */
  protected rerender(): void {
    const before = this.focusables();
    const focused = before.indexOf(document.activeElement as HTMLButtonElement);
    this.render();
    if (focused >= 0) {
      const after = this.focusables();
      after[Math.min(focused, after.length - 1)]?.focus();
    }
  }

  private focusables(): HTMLButtonElement[] {
    return [...this.root.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  }

  private moveFocus(delta: number): void {
    const buttons = this.focusables();
    if (buttons.length === 0) return;
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? 0 : (at + delta + buttons.length) % buttons.length;
    buttons[next].focus();
    buttons[next].scrollIntoView({ block: "nearest" });
  }

  private teardown(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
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

/** Creates an element with a class and optional text. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  // English text (classes like help-en, quest-log-en): marked, so the word popup leaves it alone.
  if (className && /(^|\s)[\w-]+-en(\s|$)/.test(className)) element.lang = "en";
  if (text !== undefined) element.textContent = text;
  return element;
}

export function actionButton(label: string, onClick: () => void, options: { disabled?: boolean; secondary?: boolean } = {}): HTMLButtonElement {
  const button = el("button", `button panel-action${options.secondary ? " secondary" : ""}`, label);
  button.type = "button";
  button.disabled = options.disabled ?? false;
  button.addEventListener("click", onClick);
  return button;
}

/** A 16×16 sprite frame drawn crisp into a canvas, to be scaled up by CSS (creature portraits, relics). */
/** A painted character's first map frame, centred on a square canvas (sheets: content/looks.json `characters`). */
export function lookCanvas(name: string, className: string): HTMLCanvasElement {
  const look = allLooks.characters[name];
  const side = Math.max(look.width, look.height) + 4;
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  canvas.className = className;
  const image = new Image();
  image.onload = () => {
    canvas.getContext("2d")?.drawImage(image, 0, 0, look.width, look.height, Math.floor((side - look.width) / 2), side - look.height - 2, look.width, look.height);
  };
  const [pack, ...file] = (look.map ?? "").split("/");
  image.src = lookUrl(pack, file.join("/"));
  return canvas;
}

/** The painted figure for a creature or relic stage, unless ?look=old. */
export function paintedFigure(id: string): string | undefined {
  return paintedCharacters().find(([, look]) => look.map && look.creatures?.includes(id))?.[0];
}

export function spriteCanvas({ sheet, frame }: { sheet: string; frame: number }, className: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  canvas.className = className;
  const image = new Image();
  image.onload = () => {
    const columns = Math.floor(image.width / 16);
    canvas.getContext("2d")?.drawImage(image, (frame % columns) * 16, Math.floor(frame / columns) * 16, 16, 16, 0, 0, 16, 16);
  };
  image.src = `${import.meta.env.BASE_URL}assets/dawnlike/${sheet}`;
  return canvas;
}

