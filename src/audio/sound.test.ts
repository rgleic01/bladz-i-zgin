import { describe, expect, it } from "vitest";
import enemiesJson from "../../content/enemies.json";
import tunesJson from "../../content/music/tunes.json";
import { battleTrack, soundContent, tracksForMap } from "./sound";

import manifestJson from "../../public/music/manifest.json";

const manifest = manifestJson as { tracks: Record<string, { file: string; seconds: number }> };
const fileName = (path: string): string => path.replace(/^.*\//, "");
const renderedFiles = new Set(Object.keys(import.meta.glob("../../public/music/*.mp3")).map(fileName));
const mapKeys = new Set(Object.keys(import.meta.glob("../../content/maps/*.tmj")).map((path) => fileName(path).replace(/\.tmj$/, "")));
const enemyIds = new Set((enemiesJson as unknown as { enemies: Array<{ id: string }> }).enemies.map((enemy) => enemy.id));
const tunes = (tunesJson as unknown as { tunes: Record<string, unknown> }).tunes;

describe("content/sound.json", () => {
  const referenced = [
    ...Object.values(soundContent.maps).flatMap((want) => [want.music, want.ambience]),
    soundContent.battle.default,
    ...Object.values(soundContent.battle.enemies),
  ].filter((id): id is string => Boolean(id));

  it("only refers to tracks that exist, of the right kind", () => {
    for (const want of Object.values(soundContent.maps)) {
      if (want.music) expect(soundContent.tracks[want.music]?.kind, want.music).toBe("music");
      if (want.ambience) expect(soundContent.tracks[want.ambience]?.kind, want.ambience).toBe("ambience");
    }
    for (const id of [soundContent.battle.default, ...Object.values(soundContent.battle.enemies)]) {
      expect(soundContent.tracks[id]?.kind, id).toBe("music");
    }
  });

  it("names real maps, enemies and tunes", () => {
    for (const mapKey of Object.keys(soundContent.maps)) expect(mapKeys.has(mapKey), mapKey).toBe(true);
    for (const enemyId of Object.keys(soundContent.battle.enemies)) expect(enemyIds.has(enemyId), enemyId).toBe(true);
    for (const [id, track] of Object.entries(soundContent.tracks) as Array<[string, { kind: string; tune?: string }]>) {
      if (track.kind === "music") expect(tunes[track.tune ?? ""], id).toBeDefined();
    }
  });

  it("has every track rendered (run `npm run music` after editing sound.json)", () => {
    for (const id of new Set([...referenced, ...Object.keys(soundContent.tracks)])) {
      const entry = manifest.tracks[id];
      expect(entry, id).toBeDefined();
      expect(renderedFiles.has(entry.file), entry.file).toBe(true);
    }
  });

  it("plays the leszy's own theme and the default elsewhere", () => {
    expect(battleTrack("boss-leszy")).toBe("a1-boss");
    expect(battleTrack("wilk")).toBe(soundContent.battle.default);
    expect(tracksForMap("nowhere")).toEqual({});
  });
});
