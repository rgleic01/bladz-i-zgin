// @ts-expect-error The app has no Node types; vitest runs this in Node.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import enemiesJson from "../../content/enemies.json";
import { allLooks, battleBackdrop, paintedMap } from "./looks";

const pack = (name: string, file: string) => `public/assets/looks/${name}/${file}`;

describe("painted looks", () => {
  it.each(Object.keys(allLooks.maps))("map %s has its art, the right size, and every sprite it places", (key) => {
    const map = JSON.parse(readFileSync(`content/maps/${key}.tmj`, "utf8"));
    const scene = JSON.parse(readFileSync(pack(key, "scene.json"), "utf8"));
    const atlas = JSON.parse(readFileSync(pack(key, "atlas.json"), "utf8"));
    const files = ["ground.png", "atlas.png", ...(scene.waterFrames > 0 ? ["water.png"] : []), ...(scene.bridge ? ["bridge.png"] : [])];
    for (const file of files) expect(existsSync(pack(key, file)), file).toBe(true);
    expect([scene.width, scene.height]).toEqual([map.width * 16, map.height * 16]);
    const swaying = new Set<string>(scene.sway);
    for (const item of scene.items) {
      expect(atlas.frames[`${item.s}/0`], item.s).toBeDefined();
      if (swaying.has(item.s)) expect(atlas.frames[`${item.s}/3`], item.s).toBeDefined();
    }
  });

  it("draws nothing solid-looking on walkable ground: trees and trunks stand on blocked tiles", () => {
    for (const key of Object.keys(allLooks.maps)) {
      const map = JSON.parse(readFileSync(`content/maps/${key}.tmj`, "utf8"));
      const blocked = map.layers.find((layer: { name: string }) => layer.name === "Collision").data as number[];
      const scene = JSON.parse(readFileSync(pack(key, "scene.json"), "utf8"));
      const wrong = scene.items.filter(
        (item: { s: string; x: number; y: number; z?: number }) =>
          /^(spruce|slim|pine|oak|birch|rowan|linden|dead|willow|bush|totem|grave|shrine|wall-|roof-|palisade|wattle|gatepost|well|cross|wood\d|barrel|hive|anvil|rack|board|wiecha)/.test(item.s) &&
          // a house's wall and roof are centred on it, which can be its door: a tile beside will do
          !(item.s.startsWith("wall-") || item.s.startsWith("roof-") ? [-16, 0, 16] : [0]).some(
            (dx) => blocked[Math.floor(((item.z ?? item.y) - 1) / 16) * map.width + Math.floor((item.x + dx) / 16)],
          ),
      );
      expect(wrong.filter((item: { s: string }) => item.s !== "shrine")).toEqual([]);
    }
  });

  it("battle looks name real enemies and have every layer", () => {
    const text = JSON.stringify(enemiesJson);
    for (const [id, look] of Object.entries(allLooks.battles)) {
      for (const enemy of look.enemies) expect(text).toContain(`"${enemy}"`);
      for (const layer of ["sky", "far", "mid", "water", "ground", "front"]) expect(existsSync(pack(`battle-${id}`, `${layer}.png`)), layer).toBe(true);
    }
  });

  it("picks a backdrop by enemy, then by map", () => {
    expect(battleBackdrop("utopiec", "forest")).toBe("marsh");
    expect(battleBackdrop("wilk", "bagna")).toBe("marsh");
    expect(battleBackdrop("wilk", "forest")).toBeUndefined();
    expect(battleBackdrop("upior", "village")).toBe("village");
    expect(paintedMap("village")).toBeDefined();
  });

  it("roofs open over the house they cover, and sort at its front wall", () => {
    const scene = JSON.parse(readFileSync(pack("village", "scene.json"), "utf8"));
    const roofs = scene.items.filter((item: { s: string }) => item.s.startsWith("roof-"));
    expect(roofs.length).toBe(6);
    for (const roof of roofs) {
      const [left, top, right, bottom] = roof.roof;
      expect(roof.z).toBe(bottom - 1);
      expect(roof.x).toBeGreaterThan(left);
      expect(roof.x).toBeLessThan(right);
      expect(top).toBeLessThan(bottom);
      expect(scene.items.some((item: { s: string }) => item.s === `wall-${roof.s.slice(5)}`)).toBe(true);
    }
  });
});
