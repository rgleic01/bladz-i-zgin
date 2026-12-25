import { describe, expect, it } from "vitest";
import { areaLemmas, wordCatalog } from "./catalog";

describe("word catalog", () => {
  it("covers every Area 1 glossary", () => {
    const area1 = areaLemmas(1);
    // docs/plans/area1-lemmas.txt listed 868 on 2026-12-16; content only grows.
    expect(area1.size).toBeGreaterThanOrEqual(860);
    expect(area1.has("pochodnia")).toBe(true);
    const torch = wordCatalog.get("pochodnia");
    expect(torch?.english.length).toBeGreaterThan(0);
    expect(torch?.challenges.some((id) => id.startsWith("area1:"))).toBe(true);
  });

  it("counts folders with a part after the area number (area4-powrot, area2-pamiec1)", () => {
    expect(areaLemmas(4).has("ambona")).toBe(true);
    expect(wordCatalog.get("ambona")?.challenges.some((id) => id.startsWith("area4:"))).toBe(true);
    expect(areaLemmas(2).has("chować się")).toBe(true);
  });

  it("keys entries like the save (lowercase base form)", () => {
    for (const lemma of wordCatalog.keys()) expect(lemma).toBe(lemma.trim().toLocaleLowerCase("pl"));
  });
});
