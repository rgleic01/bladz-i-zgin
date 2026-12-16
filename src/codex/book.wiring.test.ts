import { describe, expect, it, vi } from "vitest";

/*
 * The real book is still all drafts, so swap in a filled-in one (real Area 1 lemmas)
 * to check that unlocked spells reach the battle setup and the effective stats.
 */
vi.mock("../../content/book.json", () => ({
  default: {
    reviewed: false,
    labels: {},
    sets: [
      {
        id: "a1-test-fire",
        area: 1,
        name: "Test fire",
        nameEn: "Fire",
        words: ["pochodnia", "ognisko", "piec", "gasnąć / zgasnąć", "chata"],
        spell: { id: "test-slowo-ognia", name: "Test spell", nameEn: "Word of Fire", kind: "skill", skill: { type: "ogien", power: 7, cost: 3, shieldHits: 2 }, lore: "x" },
      },
      {
        id: "a1-test-grave",
        area: 1,
        name: "Test grave",
        nameEn: "Grave",
        words: ["grób", "cmentarz", "pogrzeb", "chować / pochować", "dąb"],
        spell: { id: "test-tarcza", name: "Test passive", nameEn: "Ward", kind: "passive", bonus: { defence: 1, maxHp: 4 }, lore: "x" },
      },
    ],
  },
}));

const { bookSets } = await import("./book");
const { buildBattleSetup } = await import("../battle/session");
const { effectiveStats } = await import("../progression/stats");
const { newSave } = await import("../state/save");
const { battleContent } = await import("../battle/content");

const NOW = 1_765_000_000_000;

function saveWith(lemmas: string[]) {
  const save = newSave(NOW);
  save.inventory.miecz = 1;
  save.equipment.weapon = "miecz";
  for (const lemma of lemmas) save.codex.inscribed[lemma] = NOW;
  return save;
}

describe("Księga spells in battle and stats", () => {
  it("uses the mocked book", () => {
    expect(bookSets.map((set) => set.id)).toEqual(["a1-test-fire", "a1-test-grave"]);
  });

  it("adds an unlocked skill spell after the base skills", () => {
    const base = buildBattleSetup("wilk", saveWith([])).player.skills.map((skill) => skill.id);
    expect(base).toEqual(battleContent.player.skills);
    const fire = bookSets[0].words;
    const skills = buildBattleSetup("wilk", saveWith(fire)).player.skills;
    expect(skills.map((skill) => skill.id)).toEqual([...battleContent.player.skills, "test-slowo-ognia"]);
    expect(skills.at(-1)).toMatchObject({ type: "ogien", power: 7, cost: 3, shieldHits: 2 });
    // One word short: nothing.
    expect(buildBattleSetup("wilk", saveWith(fire.slice(1))).player.skills).toHaveLength(base.length);
  });

  it("adds an unlocked passive to the effective stats", () => {
    const before = effectiveStats(saveWith([]));
    const after = effectiveStats(saveWith(bookSets[1].words));
    expect(after.defence - before.defence).toBe(1);
    expect(after.maxHp - before.maxHp).toBe(4);
    expect(after.attack).toBe(before.attack);
  });
});
