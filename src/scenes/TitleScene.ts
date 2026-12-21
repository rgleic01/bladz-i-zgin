import Phaser from "phaser";
import titleJson from "../../content/title.json";
import { sound } from "../audio/sound";
import { openPlaytestNotes } from "../playtest/notesPanel";
import { ensureRunSeed } from "../side/run";
import { gameStore } from "../state/store";
import { ATMOSPHERE_FOG, makeTextures } from "../world/atmosphere";
import { SceneKey } from "./keys";

/*
 * The title screen (Rob, 2026-12-18; restyled 2026-12-21): the name in Cinzel over drifting fog, a dark line of
 * pines, a few embers rising (firelight is the only warm colour), then Kontynuuj / Nowa gra / Notatki.
 * The title song starts on page load where the browser allows it; elsewhere on the first key or click.
 * Shown on a plain page load; dev routes (?world=…) skip it.
 */

type TitleText = { title: string; subtitle: string; pressKey: string; continue: string; newGame: string; notes: string; confirmNew: string };
const text = titleJson as unknown as TitleText;

const INK = "#e9e2d0"; // bone
const MUTED = "#9bb3b6";
const GOLD = "#e8a417";
const RED = "#c8453a";
const TITLE_FONT = "Cinzel, Georgia, serif";
const SERIF = "'Cormorant Garamond', Georgia, serif";
const SMALL_CAPS = "'Cormorant SC', 'Cormorant Garamond', Georgia, serif";
const EMBER = "title-ember";
const VIGNETTE = "title-vignette";
const GLOW = "title-glow";
/** Don't wait longer than this for the web fonts: fall back to Georgia. */
const FONT_WAIT_MS = 1500;

/** A game is in progress once the prolog is behind you or anything was earned. */
export function hasProgress(state: typeof gameStore.state): boolean {
  return Boolean(state.flags["prolog-done"] || state.player.xp > 0 || Object.keys(state.quests).length || state.location);
}

function fontsReady(): Promise<unknown> {
  const fonts = document.fonts;
  if (!fonts?.load) return Promise.resolve();
  const loads = [`700 80px Cinzel`, `600 30px "Cormorant Garamond"`, `500 22px "Cormorant SC"`].map((font) => fonts.load(font, "Błądź Zgiń ąęłńśźż"));
  return Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS))]);
}

export class TitleScene extends Phaser.Scene {
  private fog: Phaser.GameObjects.TileSprite[] = [];
  private options: Array<{ label: Phaser.GameObjects.Text; run: () => void }> = [];
  private cursor = 0;
  private menuShown = false;
  private prompt?: Phaser.GameObjects.Text;

  constructor() {
    super(SceneKey.Title);
  }

  create(): void {
    const { width, height } = this.scale;
    this.fog = [];
    this.options = [];
    this.cursor = 0;
    this.menuShown = false;
    this.prompt = undefined;
    sound.setScene({ music: "title" });
    makeTextures(this);
    this.makeTitleTextures();

    this.add.rectangle(0, 0, width, height, 0x071216).setOrigin(0);
    const glow = this.add.image(width / 2, height * 0.32, GLOW).setDisplaySize(760, 520).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.95, duration: 3400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    for (const [scale, alpha] of [[3, 0.15], [2, 0.09]] as const) {
      this.fog.push(this.add.tileSprite(0, 0, width, height, ATMOSPHERE_FOG).setOrigin(0).setTileScale(scale).setAlpha(alpha));
    }
    this.drawPines(width, height);
    this.add.particles(0, 0, EMBER, {
      x: { min: width * 0.15, max: width * 0.85 },
      y: height + 6,
      lifespan: { min: 6000, max: 9000 },
      speedY: { min: -38, max: -22 },
      speedX: { min: -8, max: 8 },
      scale: { start: 1, end: 0.3 },
      alpha: { start: 0.85, end: 0 },
      frequency: 650,
      blendMode: Phaser.BlendModes.ADD,
    });
    this.add.image(0, 0, VIGNETTE).setOrigin(0).setDisplaySize(width, height);

    void fontsReady().then(() => {
      if (!this.scene.isActive()) return;
      this.drawTitle(width, height);
      void this.startSound();
    });
  }

  update(_time: number, delta: number): void {
    this.fog.forEach((layer, i) => {
      layer.tilePositionX += delta * (i ? 0.012 : 0.006);
      layer.tilePositionY += delta * (i ? -0.003 : 0.002);
    });
  }

  /** A soft dot for the embers and a dark radial vignette, drawn once. */
  private makeTitleTextures(): void {
    if (!this.textures.exists(EMBER)) {
      const canvas = this.textures.createCanvas(EMBER, 8, 8);
      const ctx = canvas?.getContext();
      if (canvas && ctx) {
        const gradient = ctx.createRadialGradient(4, 4, 0, 4, 4, 4);
        gradient.addColorStop(0, "rgba(255,190,90,1)");
        gradient.addColorStop(1, "rgba(232,120,23,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 8, 8);
        canvas.refresh();
      }
    }
    if (!this.textures.exists(GLOW)) {
      // A faint warm haze behind the title, fading to nothing (no visible edge).
      const canvas = this.textures.createCanvas(GLOW, 256, 256);
      const ctx = canvas?.getContext();
      if (canvas && ctx) {
        const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        gradient.addColorStop(0, "rgba(232,164,23,0.13)");
        gradient.addColorStop(0.5, "rgba(232,164,23,0.05)");
        gradient.addColorStop(1, "rgba(232,164,23,0)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
        canvas.refresh();
      }
    }
    if (!this.textures.exists(VIGNETTE)) {
      const canvas = this.textures.createCanvas(VIGNETTE, 480, 270);
      const ctx = canvas?.getContext();
      if (canvas && ctx) {
        const gradient = ctx.createRadialGradient(240, 120, 80, 240, 135, 300);
        gradient.addColorStop(0, "rgba(3,8,10,0)");
        gradient.addColorStop(1, "rgba(3,8,10,0.85)");
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 480, 270);
        canvas.refresh();
      }
    }
  }

  /** Two rows of pine silhouettes along the bottom: the forest the player walks out of. */
  private drawPines(width: number, height: number): void {
    const rows: Array<[number, number, number, number]> = [
      // colour, alpha, base y, height scale
      [0x0d1f24, 1, height - 36, 0.8],
      [0x050d10, 1, height - 4, 1],
    ];
    for (const [colour, alpha, base, size] of rows) {
      const g = this.add.graphics().fillStyle(colour, alpha);
      g.fillRect(0, base - 2, width, height - base + 2);
      let x = -20;
      // A fixed pattern, not random: the treeline looks the same every time.
      const heights = [70, 96, 58, 110, 80, 64, 122, 74, 90, 60, 104, 84];
      let i = size < 1 ? 5 : 0;
      while (x < width + 40) {
        const h = heights[i % heights.length] * size;
        const w = h * 0.42;
        for (let tier = 0; tier < 3; tier += 1) {
          const top = base - h + tier * h * 0.28;
          const half = (w / 2) * (0.55 + tier * 0.25);
          g.fillTriangle(x, top, x - half, top + h * 0.42, x + half, top + h * 0.42);
        }
        x += w * 0.7 + (i % 3) * 9;
        i += 1;
      }
    }
  }

  private drawTitle(width: number, height: number): void {
    // „Błądź” in bone, „i Zgiń” in red, as in the header.
    const [first, ...rest] = text.title.split(" ");
    const style = { fontFamily: TITLE_FONT, fontSize: "76px", fontStyle: "700", color: INK };
    const titleY = height * 0.3;
    const left = this.add.text(0, 0, `${first} `, style).setOrigin(0, 0.5).setShadow(0, 3, "#000000", 14, false, true);
    const right = this.add.text(0, 0, rest.join(" "), { ...style, color: RED }).setOrigin(0, 0.5).setShadow(0, 3, "#000000", 14, false, true);
    for (const part of [left, right]) part.setLetterSpacing(3).setResolution(2);
    const startX = width / 2 - (left.width + right.width) / 2;
    left.setPosition(startX, titleY);
    right.setPosition(startX + left.width, titleY);
    const title = this.add.container(0, 0, [left, right]).setAlpha(0);

    // A thin rule with a small diamond: — ◆ —
    const ruleY = titleY + 58;
    const rule = this.add.graphics().lineStyle(1, 0xc9a86a, 0.55);
    rule.lineBetween(width / 2 - 150, ruleY, width / 2 - 12, ruleY).lineBetween(width / 2 + 12, ruleY, width / 2 + 150, ruleY);
    rule.fillStyle(0xe8a417, 0.8).fillPoints([
      new Phaser.Math.Vector2(width / 2, ruleY - 5),
      new Phaser.Math.Vector2(width / 2 + 5, ruleY),
      new Phaser.Math.Vector2(width / 2, ruleY + 5),
      new Phaser.Math.Vector2(width / 2 - 5, ruleY),
    ], true);
    rule.setAlpha(0);

    const subtitle = this.add.text(width / 2, ruleY + 28, text.subtitle.toLowerCase(), { fontFamily: SMALL_CAPS, fontSize: "22px", fontStyle: "500", color: MUTED })
      .setOrigin(0.5).setLetterSpacing(4).setResolution(2).setAlpha(0);
    this.tweens.add({ targets: [title, rule, subtitle], alpha: 1, duration: 2200, ease: "Sine.easeIn" });
  }

  /** Music now if the browser allows it (then the menu comes straight away); otherwise wait for a key or click. */
  private async startSound(): Promise<void> {
    const playing = await sound.tryAutoplay();
    if (!this.scene.isActive()) return;
    if (playing) {
      this.time.delayedCall(900, () => this.openMenu());
      return;
    }
    const { width, height } = this.scale;
    this.prompt = this.add.text(width / 2, height * 0.66, text.pressKey, { fontFamily: SERIF, fontSize: "22px", fontStyle: "italic", color: MUTED }).setOrigin(0.5).setResolution(2);
    this.tweens.add({ targets: this.prompt, alpha: 0.3, duration: 1100, yoyo: true, repeat: -1 });
    this.input.keyboard?.once("keydown", () => this.openMenu());
    this.input.once("pointerdown", () => this.openMenu());
  }

  private openMenu(): void {
    if (this.menuShown || !this.scene.isActive()) return;
    this.menuShown = true;
    sound.unlock();
    this.prompt?.destroy();
    this.showMenu();
  }

  private showMenu(): void {
    const { width, height } = this.scale;
    const items: Array<[string, () => void]> = [];
    if (hasProgress(gameStore.state)) items.push([text.continue, () => this.play()]);
    items.push([text.newGame, () => this.newGame()]);
    items.push([text.notes, () => openPlaytestNotes("list")]);
    items.forEach(([label, run], i) => {
      const item = this.add.text(width / 2, height * 0.6 + i * 42, label, { fontFamily: SERIF, fontSize: "30px", fontStyle: "600", color: INK })
        .setOrigin(0.5).setAlpha(0).setLetterSpacing(1).setResolution(2).setShadow(0, 2, "#000000", 8, false, true).setInteractive({ useHandCursor: true });
      item.on("pointerover", () => this.select(i));
      item.on("pointerdown", () => run());
      this.tweens.add({ targets: item, alpha: 1, duration: 600, delay: 160 * i });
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
    this.options.forEach(({ label }, i) => {
      const plain = label.text.replace(/^· | ·$/g, "");
      label.setColor(i === index ? GOLD : INK).setText(i === index ? `· ${plain} ·` : plain);
    });
  }

  private newGame(): void {
    if (hasProgress(gameStore.state) && !window.confirm(text.confirmNew)) return;
    gameStore.reset();
    ensureRunSeed(gameStore);
    this.play();
  }

  private play(): void {
    this.cameras.main.fadeOut(600, 7, 18, 22);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SceneKey.World, {}));
  }
}
