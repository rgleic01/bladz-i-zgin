import { describe, expect, it } from "vitest";
import { worldContent } from "../world/content";
import { drawItems } from "./listening";
import { areaOfPath, bank, creatureKey, creatures } from "./content";

type RawObject = { class?: string; type?: string; properties?: Array<{ name: string; value: unknown }> };
type RawMap = { layers: Array<{ objects?: RawObject[] }> };
const fixedOf = (object: RawObject) => object.properties?.find((property) => property.name === "fixed")?.value as string | undefined;

const files = import.meta.glob<string>("../../content/maps/*.tmj", { eager: true, query: "?raw", import: "default" });
const maps = Object.entries(files).map(([path, raw]) => {
  const map = JSON.parse(raw) as RawMap;
  const creatureObjects = map.layers.flatMap((layer) => layer.objects ?? []).filter((object) => (object.class ?? object.type) === "creature");
  // A `fixed` creature object is one creature's own spot (Boruta), not a drawn slot.
  const slots = creatureObjects.filter((object) => !fixedOf(object));
  return { mapKey: path.replace(/^.*\/|\.tmj$/g, ""), slots: slots.length, fixed: creatureObjects.map(fixedOf).filter((id): id is string => Boolean(id)) };
});

describe("creature slots, per area", () => {
  it("gives every map an area", () => {
    for (const { mapKey } of maps) expect(worldContent.mapAreas[mapKey], mapKey).toBeGreaterThanOrEqual(1);
  });

  it("only puts creatures on maps of their own area", () => {
    for (const creature of creatures) {
      for (const mapKey of creature.maps) expect(worldContent.mapAreas[mapKey], `${creature.key} on ${mapKey}`).toBe(creature.area);
    }
  });

  it.each(maps.filter(({ slots }) => slots > 0).map(({ mapKey, slots }) => [mapKey, slots] as const))(
    "%s has more creatures of its area than slots, so a run doesn't meet them all",
    (mapKey, slots) => {
      const area = worldContent.mapAreas[mapKey];
      const candidates = creatures.filter((creature) => creature.area === area && creature.maps.includes(mapKey) && creature.duel !== "haggle");
      expect(candidates.length).toBeGreaterThan(slots);
    },
  );

  it("gives each fixed spot a creature of the map's area that may stand there, and every haggling creature a spot", () => {
    for (const { mapKey, fixed } of maps) {
      for (const id of fixed) {
        const creature = creatures.find((candidate) => candidate.id === id && candidate.area === worldContent.mapAreas[mapKey]);
        expect(creature?.maps, `${id} on ${mapKey}`).toContain(mapKey);
      }
    }
    for (const creature of creatures.filter((candidate) => candidate.duel === "haggle")) {
      expect(maps.some(({ mapKey, fixed }) => fixed.includes(creature.id) && creature.maps.includes(mapKey)), creature.key).toBe(true);
    }
  });

  it("gives every creature enough own items in its area for a duel with no repeats", () => {
    // A haggling creature (Boruta) duels with haggles (content/area<N>/haggles.json), not listening items.
    for (const creature of creatures.filter((creature) => creature.duel !== "haggle")) {
      const own = bank.filter((item) => item.creature === creature.id && item.area === creature.area);
      expect(own.length, creature.key).toBeGreaterThanOrEqual(creature.hp + creature.hearts - 1);
    }
  });
});

describe("areas", () => {
  it("reads the area from the content folder", () => {
    expect(areaOfPath("../../content/area1/listening/a.json")).toBe(1);
    expect(areaOfPath("/x/content/area12/creatures.json")).toBe(12);
    expect(areaOfPath("../../content/area4-powrot/listening/echoes.json")).toBe(4);
    expect(() => areaOfPath("content/maps/village.tmj")).toThrow();
  });

  it("keeps Area 1 keys (and so old saves' beaten flags) and suffixes later areas", () => {
    expect(creatureKey("kikimora", 1)).toBe("kikimora");
    expect(creatureKey("kikimora", 2)).toBe("kikimora@a2");
  });

  it("stamps every bank item with an area", () => {
    for (const item of bank) expect(item.area, item.id).toBeGreaterThanOrEqual(1);
  });

  it("draws only from the given area, and from every area without one", () => {
    const base = bank.find((item) => !item.creature && item.area === 1)!;
    const fake = [
      { ...base, id: "x-a1", area: 1 },
      { ...base, id: "x-a2", area: 2 },
      { ...base, id: "x-a2-kiki", area: 2, creature: "kikimora" },
      { ...base, id: "x-a1-kiki", area: 1, creature: "kikimora" },
    ];
    const ids = (area?: number) => drawItems(fake, { creature: "kikimora", area }, 4, () => 0.5).map((item) => item.id).sort();
    expect(ids(2)).toEqual(["x-a2", "x-a2-kiki"]);
    expect(ids(1)).toEqual(["x-a1", "x-a1-kiki"]);
    expect(ids(undefined)).toHaveLength(4);
  });
});
