import Phaser from "phaser";
import titleJson from "../../content/title.json";
import { sound } from "../audio/sound";
import { openPlaytestNotes } from "../playtest/notesPanel";
import { ensureRunSeed } from "../side/run";
import { gameStore } from "../state/store";
import { ATMOSPHERE_FOG, makeTextures } from "../world/atmosphere";
import { SceneKey } from "./keys";

/*
 * The title screen (Rob, 2026-12-18): the name over drifting fog and the title song, then
 * Kontynuuj / Nowa gra / Notatki. Shown on a plain page load; dev routes (?world=…) skip it.
 */

type TitleText = { title: string; subtitle: string; pressKey: string; continue: string; newGame: string; notes: string; confirmNew: string };
const text = titleJson as unknown as TitleText;

const INK = "#e3f1f6";
const MUTED = "#9bb9c3";
const GOLD = "#e8a417";
const RED = "#e4372c";

/** A game is in progress once the prolog is behind you or anything was earned. */
export function hasProgress(state: typeof gameStore.state): boolean {
  return Boolean(state.flags["prolog-done"] || state.player.xp > 0 || Object.keys(state.quests).length || state.location);
}

export class TitleScene extends Phaser.Scene {
  private fog: Phaser.GameObjects.TileSprite[] = [];
  private options: Array<{ label: Phaser.GameObjects.Text; run: () => void }> = [];
  private cursor = 0;
  private menuShown = false;

  constructor() {
    super(SceneKey.Title);
  }

  create(): void {
    const { width, height } = this.scale;
    this.fog = [];
    this.options = [];
    this.cursor = 0;
    this.menuShown = false;
    sound.setScene({ music: "title" });
    makeTextures(this);
    this.add.rectangle(0, 0, width, height, 0x081418).setOrigin(0);
    for (const [scale, alpha] of [[3, 0.16], [2, 0.1]] as const) {
      this.fog.push(this.add.tileSprite(0, 0, width, height, ATMOSPHERE_FOG).setOrigin(0).setTileScale(scale).setAlpha(alpha));
    }
    const glow = this.add.circle(width / 2, height * 0.36, 260, 0xe8a417, 0.06);
    this.tweens.add({ targets: glow, alpha: 0.1, duration: 3000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    // „Błądź” in bone, „i Zgiń” in red, like the logo in the header.
    const [first, ...rest] = text.title.split(" ");
    const style = { fontFamily: "'Pixelify Sans', monospace", fontSize: "72px", color: INK };
    const left = this.add.text(0, 0, `${first} `, style).setOrigin(0, 0.5).setShadow(0, 4, "#000000", 12, false, true);
    const right = this.add.text(0, 0, rest.join(" "), { ...style, color: RED }).setOrigin(0, 0.5).setShadow(0, 4, "#000000", 12, false, true);
    const startX = width / 2 - (left.width + right.width) / 2;
    left.setPosition(startX, height * 0.32);
    right.setPosition(startX + left.width, height * 0.32);
    const title = this.add.container(0, 0, [left, right]).setAlpha(0);
    const subtitle = this.add.text(width / 2, height * 0.32 + 58, text.subtitle, { fontFamily: "Nunito, sans-serif", fontSize: "20px", color: MUTED })
      .setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: [title, subtitle], alpha: 1, duration: 2200, ease: "Sine.easeIn" });

    const prompt = this.add.text(width / 2, height * 0.72, text.pressKey, { fontFamily: "Nunito, sans-serif", fontSize: "20px", color: MUTED }).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });
    const start = (): void => {
      if (this.menuShown) return;
      this.menuShown = true;
      sound.unlock();
      prompt.destroy();
      this.showMenu();
    };
    this.input.keyboard?.once("keydown", start);
    this.input.once("pointerdown", start);
  }

  update(_time: number, delta: number): void {
    this.fog.forEach((layer, i) => {
      layer.tilePositionX += delta * (i ? 0.012 : 0.006);
      layer.tilePositionY += delta * (i ? -0.003 : 0.002);
    });
  }

  private showMenu(): void {
    const { width, height } = this.scale;
    const items: Array<[string, () => void]> = [];
    if (hasProgress(gameStore.state)) items.push([text.continue, () => this.play()]);
    items.push([text.newGame, () => this.newGame()]);
    items.push([text.notes, () => openPlaytestNotes("list")]);
    items.forEach(([label, run], i) => {
      const item = this.add.text(width / 2, height * 0.62 + i * 44, label, { fontFamily: "Nunito, sans-serif", fontSize: "26px", fontStyle: "800", color: INK })
        .setOrigin(0.5).setAlpha(0).setInteractive({ useHandCursor: true });
      item.on("pointerover", () => this.select(i));
      item.on("pointerdown", () => run());
      this.tweens.add({ targets: item, alpha: 1, duration: 500, delay: 150 * i });
      this.options.push({ label: item, run });
    });
    this.select(0);
    const keyboard = this.input.keyboard;
    const move = (step: number) => this.select((this.cursor + step + this.options.length) % this.options.length);
    keyboard?.on("keydown-UP", () => move(-1));
    keyboard?.on("keydown-W", () => move(-1));
    keyboard?.on("keydown-DOWN", () => move(1));
    keyboard?.on("keydown-S", () => move(1));
    // Not on the key press that opened the menu: wait for the next one.
    this.time.delayedCall(200, () => {
      keyboard?.on("keydown-ENTER", () => this.options[this.cursor]?.run());
      keyboard?.on("keydown-SPACE", () => this.options[this.cursor]?.run());
      keyboard?.on("keydown-E", () => this.options[this.cursor]?.run());
    });
  }

  private select(index: number): void {
    this.cursor = index;
    this.options.forEach(({ label }, i) => label.setColor(i === index ? GOLD : INK).setText(`${i === index ? "› " : ""}${label.text.replace(/^› /, "")}`));
  }

  private newGame(): void {
    if (hasProgress(gameStore.state) && !window.confirm(text.confirmNew)) return;
    gameStore.reset();
    ensureRunSeed(gameStore);
    this.play();
  }

  private play(): void {
    this.cameras.main.fadeOut(600, 8, 20, 24);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SceneKey.World, {}));
  }
}
