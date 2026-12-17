import { describe, expect, it } from "vitest";
import enemiesJson from "../../content/enemies.json";
import tunesJson from "../../content/music/tunes.json";
import { battleTrack, joinBytes, soundContent, tracksForMap } from "./sound";

import manifestJson from "../../public/music/manifest.json";

const manifest = manifestJson as { tracks: Record<string, { file: string; parts?: string[]; seconds: number }> };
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
    ...Object.values(soundContent.moments),
  ].filter((id): id is string => Boolean(id));

  it("only refers to tracks that exist, of the right kind", () => {
    for (const want of Object.values(soundContent.maps)) {
      if (want.music) expect(soundContent.tracks[want.music]?.kind, want.music).toBe("music");
      if (want.ambience) expect(soundContent.tracks[want.ambience]?.kind, want.ambience).toBe("ambience");
    }
    for (const id of [soundContent.battle.default, ...Object.values(soundContent.battle.enemies), ...Object.values(soundContent.moments)]) {
      expect(soundContent.tracks[id]?.kind, id).toBe("music");
    }
  });

  it("names real maps, enemies and tunes", () => {
    for (const mapKey of Object.keys(soundContent.maps)) expect(mapKeys.has(mapKey), mapKey).toBe(true);
    for (const enemyId of Object.keys(soundContent.battle.enemies)) expect(enemyIds.has(enemyId), enemyId).toBe(true);
    for (const [id, track] of Object.entries(soundContent.tracks) as Array<[string, { kind: string; tune?: string; source?: string }]>) {
      if (track.kind === "music" && !track.source) expect(tunes[track.tune ?? ""], id).toBeDefined();
    }
  });

  it("has every track rendered (run `npm run music` after editing sound.json)", () => {
    for (const id of new Set([...referenced, ...Object.keys(soundContent.tracks)])) {
      const entry = manifest.tracks[id];
      expect(entry, id).toBeDefined();
      for (const file of entry.parts ?? [entry.file]) expect(renderedFiles.has(file), file).toBe(true);
    }
  });

  it("plays the leszy's own theme and the default elsewhere", () => {
    expect(battleTrack("boss-leszy")).toBe("boss");
    expect(battleTrack("wilk")).toBe(soundContent.battle.default);
    expect(tracksForMap("nowhere")).toEqual({});
  });
});

describe("joinBytes", () => {
  it("puts the parts of a split song back in order", () => {
    const parts = [new Uint8Array([1, 2]).buffer, new Uint8Array([3]).buffer, new Uint8Array([4, 5]).buffer];
    expect([...new Uint8Array(joinBytes(parts))]).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("split songs", () => {
  // Part sizes (under the ~1 MB push limit) are set by scripts/music/render.mjs.
  it("list their parts in order", () => {
    for (const entry of Object.values(manifest.tracks)) {
      if (!entry.parts) continue;
      expect(entry.parts.length).toBeGreaterThan(1);
      entry.parts.forEach((part, i) => expect(part).toBe(entry.file.replace(/\.mp3$/, `.${i + 1}.mp3`)));
    }
  });
});
