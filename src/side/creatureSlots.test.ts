import { describe, expect, it } from "vitest";
import { bank, creatures } from "./content";

type RawMap = { layers: Array<{ objects?: Array<{ class?: string; type?: string }> }> };

const files = import.meta.glob<string>("../../content/maps/*.tmj", { eager: true, query: "?raw", import: "default" });
const slotCounts = Object.entries(files).map(([path, raw]) => {
  const map = JSON.parse(raw) as RawMap;
  const slots = map.layers.flatMap((layer) => layer.objects ?? []).filter((object) => (object.class ?? object.type) === "creature");
  return [path.replace(/^.*\/|\.tmj$/g, ""), slots.length] as const;
});

describe("creature slots", () => {
  it.each(slotCounts.filter(([, slots]) => slots > 0))("%s has more creatures than slots, so a run doesn't meet them all", (mapKey, slots) => {
    const candidates = creatures.filter((creature) => creature.maps.includes(mapKey));
    expect(candidates.length).toBeGreaterThan(slots);
  });

  it("gives every creature enough own items for a duel with no repeats", () => {
    for (const creature of creatures) {
      const own = bank.filter((item) => item.creature === creature.id);
      expect(own.length, creature.id).toBeGreaterThanOrEqual(creature.hp + creature.hearts - 1);
    }
  });
});
