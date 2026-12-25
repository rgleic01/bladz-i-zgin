import Phaser from "phaser";
import { speak, stopSpeaking } from "../audio/speech";
import { PROLOG_DONE_FLAG, prologContent, triggerLine, type PrologLine } from "../prolog/content";
import { npcById } from "../quests/content";
import { ASSET } from "../scenes/BootScene";
import { gameStore } from "../state/store";
import { containsPoint, type Point } from "./exits";
import { allLooks, paintedMap, paintedNpc } from "./looks";
import { mapKey, placePerson, playIdle } from "./paintedCharacters";
import { sheetKey } from "./sprites";
import type { MapObject } from "./tiledMap";

/** Walking speed in the mist (px/s); the normal speed is 80. */
export const PROLOG_SPEED = 48;
/** Quiet after each whisper before the next queued voice. The road spaces them ~4 s apart at walking pace. */
const VOICE_GAP_MS = 2500;

/** How far behind the player the follower walks after each follower line (frames of the player's path). */
const FOLLOW_LAG = [150, 95, 50];
const GATE_PAUSE_MS = 450;

/**
 * The prolog „Granica” on its road map (content/prolog.json, WORLD_PLAN §3.3). Walking through a
 * `trigger` strip plays its line: whispers from the mist (prolog-N), the thing that follows
 * (follower-N; a shadow of the player draws closer each time), and at `gate` Zbyszko's scene, after
 * which the world opens on the village. Voices only: no text, no transcript, no replay.
 */
export class PrologDirector {
  private readonly triggers: MapObject[];
  private readonly fired = new Set<string>();
  private readonly path: Point[] = [];
  private readonly follower: Phaser.GameObjects.Sprite;
  private readonly mist: Phaser.GameObjects.Rectangle;
  private queue: Promise<void> = Promise.resolve();
  private lag = 0;
  private ended = false;
  /** True from the gate on: the player stops walking. */
  frozen = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Phaser.GameObjects.Sprite,
    objects: readonly MapObject[],
    private readonly onEnd: (next: { map: string; from: string }) => void,
  ) {
    this.triggers = objects.filter((object) => object.type === "trigger");

    // Mist: a pale veil over everything, breathing slowly.
    const { width, height } = scene.scale;
    // The painted look has its own drifting mist, so its veil is thinner.
    const veil = paintedMap("prolog") ? 0.7 : 1;
    this.mist = scene.add.rectangle(0, 0, width, height, 0xc8d2d4, 0.32 * veil).setOrigin(0).setScrollFactor(0).setDepth(400);
    scene.tweens.add({ targets: this.mist, fillAlpha: 0.42 * veil, duration: 4200, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    scene.cameras.main.setBackgroundColor(0x1a2326);

    // The follower: the player's own shape, dark, at the edge of sight.
    this.follower = scene.add.sprite(player.x, player.y, ASSET.playerSheet, 0).setOrigin(player.originX, player.originY).setTint(0x0b0f10).setAlpha(0).setDepth(99);

    this.titleCard();
  }

  /** Every frame (WorldScene.update), with the player's feet. */
  update(feet: Point): void {
    if (this.ended) return;
    const last = this.path[this.path.length - 1];
    if (!last || last.x !== this.player.x || last.y !== this.player.y) {
      this.path.push({ x: this.player.x, y: this.player.y });
      if (this.path.length > 400) this.path.shift();
    }
    if (this.lag > 0) {
      const at = this.path[Math.max(0, this.path.length - 1 - this.lag)];
      this.follower.setPosition(at.x, at.y);
      this.follower.setFrame(this.player.frame.name);
    }
    for (const trigger of this.triggers) {
      if (this.fired.has(trigger.name) || !containsPoint(trigger, feet)) continue;
      this.fired.add(trigger.name);
      this.fire(trigger);
    }
  }

  private fire(trigger: MapObject): void {
    if (trigger.name === "gate") {
      this.gate(trigger);
      return;
    }
    const found = triggerLine(trigger.name);
    if (!found) return;
    if (found.kind === "follower") this.closer(found.index);
    // A breath of quiet after each voice, so two never run into each other (Rob, 2026-12-18).
    this.say(found.line, VOICE_GAP_MS);
  }

  /** Lines play one after another, never over each other. */
  private say(line: PrologLine, pauseAfter = 0): Promise<void> {
    this.queue = this.queue
      .then(() => speak(line.text, { rate: 0.9, voice: line.voice }))
      .catch(() => undefined)
      .then(() => (pauseAfter ? new Promise<void>((resolve) => this.scene.time.delayedCall(pauseAfter, resolve)) : undefined));
    return this.queue;
  }

  private closer(index: number): void {
    this.lag = FOLLOW_LAG[Math.min(index, FOLLOW_LAG.length - 1)];
    this.scene.tweens.add({ targets: this.follower, alpha: 0.35 + index * 0.2, duration: 1500 });
  }

  private gate(trigger: MapObject): void {
    this.frozen = true;
    const guard = npcById.get("straznik");
    const x = (Number(trigger.properties.guardX) + 0.5) * 16;
    const y = (Number(trigger.properties.guardY) + 0.5) * 16;
    if (guard && Number.isFinite(x) && Number.isFinite(y)) {
      const painted = paintedNpc(guard.id);
      const look = painted ? allLooks.characters[painted] : undefined;
      const sprite = look?.map
        ? this.scene.add.sprite(x, y, mapKey(painted!), 0).setDepth(98).setAlpha(0)
        : this.scene.add.sprite(x, y, sheetKey(guard.sprite.sheet), guard.sprite.frame).setDepth(98).setAlpha(0);
      if (look?.map) {
        placePerson(sprite, look);
        playIdle(sprite);
      }
      this.scene.tweens.add({ targets: sprite, alpha: 1, duration: 600 });
    }
    // The mist closes in behind, and so does the follower.
    this.scene.tweens.add({ targets: this.mist, fillAlpha: 0.6, duration: 6000 });
    this.lag = 18;
    this.scene.tweens.add({ targets: this.follower, alpha: 0.9, duration: 2500 });

    const lines = prologContent.gate;
    lines.forEach((line, index) => {
      void this.say(line, GATE_PAUSE_MS).then(() => {
        // „Daj rękę…”: from the middle of the scene on, Zbyszko pulls the stranger through.
        if (index === Math.floor(lines.length / 2)) {
          this.scene.tweens.add({ targets: this.player, x: x - 16, y, duration: 1600, ease: "Sine.easeIn" });
        }
      });
    });
    void this.queue.then(() => this.end());
  }

  private end(): void {
    if (this.ended) return;
    this.ended = true;
    stopSpeaking();
    gameStore.update((draft) => {
      draft.flags[PROLOG_DONE_FLAG] = true;
    });
    this.onEnd(prologContent.arrive);
  }

  private titleCard(): void {
    const { width, height } = this.scene.scale;
    const title = this.scene.add
      .text(width / 2, height * 0.38, prologContent.title.text, { fontFamily: "Georgia, serif", fontSize: "42px", color: "#e9e4d8", stroke: "#10191c", strokeThickness: 4 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(410)
      .setAlpha(0);
    // The camera is zoomed: undo it so the card is screen-sized.
    title.setScale(1 / this.scene.cameras.main.zoom);
    title.setPosition(width / 2, height / 2 - height * 0.12 / this.scene.cameras.main.zoom);
    this.scene.tweens.chain({
      targets: title,
      tweens: [
        { alpha: 1, duration: 1400, delay: 500 },
        { alpha: 1, duration: 1800 },
        { alpha: 0, duration: 1400, onComplete: () => title.destroy() },
      ],
    });
  }
}
