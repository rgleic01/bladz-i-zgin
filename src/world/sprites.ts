import Phaser from "phaser";
import type { SpriteRef } from "../battle/content";

/*
 * DawnLike character sheets: 16×16 frames, in pairs (…0.png / …1.png) that are
 * the two frames of every creature's idle animation.
 */

export function sheetKey(sheet: string): string {
  return `dawnlike:${sheet}`;
}

/** Characters/Dog0.png ↔ Characters/Dog1.png */
export function animationPartner(sheet: string): string {
  return sheet.replace(/0\.png$/, "1.png");
}

/** Queues both frames of each sheet (call from preload). Skips sheets already loaded. */
export function loadCharacterSheets(scene: Phaser.Scene, sheets: Iterable<string>): void {
  const base = `${import.meta.env.BASE_URL}assets/dawnlike/`;
  for (const sheet of sheets) {
    for (const frameSheet of [sheet, animationPartner(sheet)]) {
      if (!scene.textures.exists(sheetKey(frameSheet))) {
        scene.load.spritesheet(sheetKey(frameSheet), base + frameSheet, { frameWidth: 16, frameHeight: 16 });
      }
    }
  }
}

/** Crisp pixels for both frames (call from create, after loading). */
export function useNearestFilter(scene: Phaser.Scene, sheets: Iterable<string>): void {
  for (const sheet of sheets) {
    for (const frameSheet of [sheet, animationPartner(sheet)]) {
      if (scene.textures.exists(sheetKey(frameSheet))) {
        scene.textures.get(sheetKey(frameSheet)).setFilter(Phaser.Textures.FilterMode.NEAREST);
      }
    }
  }
}

/** Alternates a sprite between the two sheets of its pair for a 2-frame idle. */
export function animateIdle(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite, ref: SpriteRef, delay = 450): void {
  let alt = false;
  scene.time.addEvent({
    delay,
    loop: true,
    callback: () => {
      if (!sprite.active) return;
      alt = !alt;
      sprite.setTexture(sheetKey(alt ? animationPartner(ref.sheet) : ref.sheet), ref.frame);
    },
  });
}
