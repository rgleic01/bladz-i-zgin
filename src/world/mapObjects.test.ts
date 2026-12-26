import { describe, expect, it } from "vitest";
import { MAP_OBJECT_TYPES } from "./mapObjectTypes";

type Tmj = { layers: Array<{ objects?: Array<{ name: string; type?: string; class?: string }> }> };
const maps = import.meta.glob<Tmj>("../../content/maps/*.tmj", { eager: true, import: "default", query: "?raw" as never });

describe("map objects", () => {
  it("every object on every map has a type the loader accepts (the map builder's list can drift from it)", () => {
    const known = new Set<string>(MAP_OBJECT_TYPES);
    const bad: string[] = [];
    for (const [path, raw] of Object.entries(maps)) {
      const map = (typeof raw === "string" ? JSON.parse(raw) : raw) as Tmj;
      for (const object of map.layers.flatMap((layer) => layer.objects ?? [])) {
        const type = object.type ?? object.class ?? "";
        if (!known.has(type)) bad.push(`${path.split("/").pop()}: ${object.name} (${type})`);
      }
    }
    expect(Object.keys(maps).length).toBeGreaterThan(5);
    expect(bad).toEqual([]);
  });
});
