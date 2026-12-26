import { describe, expect, it } from "vitest";
import soundJson from "../../content/sound.json";
import { npcs } from "../quests/content";
import { humLevel } from "./hum";

describe("humming NPCs", () => {
  it("are loudest beside her and silent beyond the radius", () => {
    expect(humLevel(1, 8)).toBe(1);
    expect(humLevel(4, 8)).toBeGreaterThan(humLevel(6, 8));
    expect(humLevel(6, 8)).toBeGreaterThan(0);
    expect(humLevel(8, 8)).toBe(0);
    expect(humLevel(20, 8)).toBe(0);
  });

  it("hum a track that content/sound.json has", () => {
    const tracks = (soundJson as { tracks: Record<string, unknown> }).tracks;
    for (const npc of npcs) if (npc.hum) expect(Object.keys(tracks), npc.id).toContain(npc.hum.track);
  });
});
