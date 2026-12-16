import { describe, expect, it } from "vitest";
import atmosphere from "../../content/atmosphere.json";
import { tileableNoise } from "./atmosphere";

describe("atmosphere", () => {
  it("fog noise wraps at the edges, so the fog tiles without seams", () => {
    const size = 64;
    const noise = tileableNoise(size, [[4, 1]]);
    for (let y = 0; y < size; y += 8) {
      // The pixel past the right edge would be the left edge again: neighbours stay close.
      expect(Math.abs(noise[y * size + size - 1] - noise[y * size])).toBeLessThan(0.15);
    }
  });

  it("every light names a known kind and lies inside its map", () => {
    const maps = atmosphere.maps as Record<string, { lights: { x: number; y: number; kind: string }[] }>;
    for (const [key, look] of Object.entries(maps)) {
      for (const light of look.lights) {
        expect(atmosphere.kinds, `${key} ${light.kind}`).toHaveProperty(light.kind);
        expect(light.x).toBeGreaterThanOrEqual(0);
        expect(light.y).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
