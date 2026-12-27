import { describe, expect, it } from "vitest";
import { bank, creatures } from "./content";
import { seededRng } from "./run";
import { startTrial } from "./trial";

// Every area's speaking creatures draw from that area's banks only, and a rematch
// (the first duel's items avoided) is filled from the area's general banks (a.json, b.json, …).
describe("area banks feed the duels", () => {
  for (const creature of creatures.filter((entry) => entry.duel !== "haggle")) {
    it(`${creature.key}: first duel and rematch stay in area ${creature.area}`, () => {
      const setup = { hp: creature.hp, hearts: creature.hearts, draw: { formats: creature.formats, tags: creature.tags, difficulty: creature.difficulty, creature: creature.id, area: creature.area } };
      const first = startTrial(bank, setup, seededRng(1));
      for (const item of first.items) expect(item.area).toBe(creature.area);
      // A rematch is filled from the area's general banks; an area whose banks haven't arrived yet (Area 5 before
      // Round 2) has only the creatures' own items, so there is nothing to test a rematch against.
      if (!bank.some((item) => item.area === creature.area && !item.creature)) return;
      const rematch = startTrial(bank, setup, seededRng(2), new Set(first.items.map((item) => item.id)));
      for (const item of [...first.items, ...rematch.items]) expect(item.area).toBe(creature.area);
      const fresh = rematch.items.filter((item) => !first.items.some((seen) => seen.id === item.id));
      expect(fresh.length).toBe(rematch.items.length);
    });
  }

  it("Area 4 has its general banks A, B and C loaded, with distinct ids", () => {
    const general = bank.filter((item) => item.area === 4 && item.id.startsWith("a4-l-") && !item.creature);
    expect(general.length).toBeGreaterThanOrEqual(170);
    expect(new Set(general.map((item) => item.id)).size).toBe(general.length);
  });
});
