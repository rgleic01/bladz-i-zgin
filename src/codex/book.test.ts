import { describe, expect, it } from "vitest";
import { newSave, type SaveData } from "../state/save";
import { applyResult } from "../words/mastery";
import { inscribe } from "./inscribe";
import {
  book,
  bookSets,
  bookView,
  isDraft,
  spellBonus,
  unlockedSkills,
  unlockedSpells,
  validateBook,
  type BookFile,
  type BookRules,
  type BookSet,
} from "./book";

const NOW = 1_765_000_000_000;

const rules: BookRules = {
  skillIds: new Set(["pochodnia"]),
  damageTypes: new Set(["ogien", "zelazo"]),
  areaLemmas: (area) => new Set(area === 1 ? ["las", "dąb", "pień", "kora", "polana", "ogień", "żar", "iskra", "piec", "popiół"] : []),
};

function set(overrides: Partial<BookSet> = {}): BookSet {
  return {
    id: "a1-las",
    area: 1,
    name: "Las",
    nameEn: "Forest",
    words: ["las", "dąb", "pień", "kora", "polana"],
    spell: { id: "slowo-lasu", name: "Slowo lasu", nameEn: "Word of the Forest", kind: "passive", bonus: { defence: 1 }, lore: "lore" },
    ...overrides,
  };
}

const fire = (): BookSet =>
  set({
    id: "a1-ogien",
    name: "Ogien",
    nameEn: "Fire",
    words: ["ogień", "żar", "iskra", "piec", "popiół"],
    spell: { id: "slowo-ognia", name: "Slowo ognia", nameEn: "Word of Fire", kind: "skill", skill: { type: "ogien", power: 7, cost: 3, shieldHits: 2 }, lore: "lore" },
  });

const file = (...sets: BookSet[]): BookFile => ({ reviewed: false, labels: {}, sets });

describe("book content", () => {
  it("the real content/book.json is valid (drafts are left out of the game)", () => {
    expect(validateBook(book)).toEqual([]);
    for (const s of bookSets) expect(isDraft(s)).toBe(false);
    expect(bookSets.length).toBe(book.sets.filter((s) => !isDraft(s)).length);
  });

  it("accepts a good book", () => {
    expect(validateBook(file(set(), fire()), rules)).toEqual([]);
  });

  it.each<[string, BookFile, RegExp]>([
    ["duplicate set id", file(set(), fire(), { ...fire(), id: "a1-las", words: [], spell: { ...fire().spell, id: "x-1" } }), /duplicate set id/],
    ["duplicate spell id", file(set(), { ...fire(), spell: { ...fire().spell, id: "slowo-lasu" } }), /duplicate spell id/],
    ["spell clashes with a battle skill", file(set({ spell: { ...set().spell, id: "pochodnia" } })), /clashes with a battle skill/],
    ["too few words", file(set({ words: ["las", "dąb", "pień", "kora"] })), /needs 5–8 words/],
    ["too many words", file(set({ words: ["las", "dąb", "pień", "kora", "polana", "ogień", "żar", "iskra", "piec"] })), /needs 5–8 words/],
    ["lemma in two sets", file(set(), { ...fire(), words: ["ogień", "żar", "iskra", "piec", "las"] }), /"las" is also in set a1-las/],
    ["lemma from another area", file(set({ area: 2 })), /not glossed in Area 2/],
    ["lemma not a save key", file(set({ words: ["Las", "dąb", "pień", "kora", "polana"] })), /like a save key/],
    ["unknown damage type", file({ ...fire(), spell: { ...fire().spell, skill: { type: "woda", power: 5, cost: 2 } } }), /unknown damage type woda/],
    ["bad bonus stat", file(set({ spell: { ...set().spell, bonus: { luck: 1 } as never } })), /unknown bonus stat luck/],
    ["passive without bonus", file(set({ spell: { ...set().spell, bonus: {} } })), /needs a bonus/],
    ["bad kind", file(set({ spell: { ...set().spell, kind: "aura" as never } })), /kind must be/],
    ["bad shieldHits", file({ ...fire(), spell: { ...fire().spell, skill: { type: "ogien", power: 5, cost: 2, shieldHits: 0 } } }), /shieldHits/],
  ])("rejects %s", (_name, data, message) => {
    const problems = validateBook(data, rules);
    expect(problems.some((problem) => message.test(problem)), problems.join("\n")).toBe(true);
  });

  it("skips word rules for drafts but still checks their shape", () => {
    const draft = set({ words: ["TODO_PL", "TODO_PL"], name: "TODO_PL" });
    expect(isDraft(draft)).toBe(true);
    expect(validateBook(file(draft, { ...draft, id: "a1-b", spell: { ...draft.spell, id: "x-2" } }), rules)).toEqual([]);
    expect(validateBook(file({ ...draft, spell: { ...draft.spell, kind: "aura" as never } }), rules).length).toBe(1);
  });
});

/** A save where these lemmas are inscribed (and met at box 3). */
function saveWith(inscribed: Record<string, number>, met: Record<string, number> = {}): SaveData {
  const save = newSave(NOW);
  for (const [lemma, at] of Object.entries(inscribed)) {
    save.words[lemma] = { box: 3, due: at, seen: 3, correct: 3, wrong: 0, lastSeen: at };
    save.codex.inscribed[lemma] = at;
  }
  for (const [lemma, box] of Object.entries(met)) save.words[lemma] = { box, due: NOW, seen: 1, correct: box, wrong: 0, lastSeen: NOW };
  return save;
}

describe("book view", () => {
  const sets = [set(), fire()];
  const catalog = new Map([["las", { lemma: "las", forms: ["lesie"], english: ["forest"], challenges: [], lines: [], areas: [1] }]]);

  it("shows each word as inscribed, met (with its box) or unmet", () => {
    const save = saveWith({ las: NOW }, { dąb: 2 });
    const [forest] = bookView(save, sets, catalog);
    expect(forest.words.map((word) => [word.lemma, word.state, word.box])).toEqual([
      ["las", "inscribed", 3],
      ["dąb", "met", 2],
      ["pień", "unmet", 0],
      ["kora", "unmet", 0],
      ["polana", "unmet", 0],
    ]);
    expect(forest.words[0].english).toEqual(["forest"]);
    expect(forest.n).toBe(1);
    expect(forest.total).toBe(5);
    expect(forest.complete).toBe(false);
  });

  it("completes a set only when every word is inscribed, and marks what is new since the book was opened", () => {
    const save = saveWith({ las: NOW, dąb: NOW, pień: NOW, kora: NOW, polana: NOW + 50 });
    save.codex.bookSeenAt = NOW + 10;
    const [forest, burning] = bookView(save, sets, catalog);
    expect(forest.complete).toBe(true);
    expect(forest.completedAt).toBe(NOW + 50);
    expect(forest.isNew).toBe(true);
    expect(forest.words.filter((word) => word.isNew).map((word) => word.lemma)).toEqual(["polana"]);
    expect(burning.complete).toBe(false);
    expect(unlockedSpells(save, sets).map((spell) => spell.id)).toEqual(["slowo-lasu"]);

    save.codex.bookSeenAt = NOW + 60;
    expect(bookView(save, sets, catalog)[0].isNew).toBe(false);
  });

  it("stays complete after a word is missed again (inscribed is sticky)", () => {
    const save = saveWith({ ogień: NOW, żar: NOW, iskra: NOW, piec: NOW, popiół: NOW });
    applyResult(save.words, ["żar"], false, NOW + 1);
    expect(save.words["żar"]?.box).toBe(0);
    expect(unlockedSpells(save, sets).map((spell) => spell.id)).toEqual(["slowo-ognia"]);
  });

  it("completes through the inscribe hook", () => {
    const save = saveWith({ las: NOW, dąb: NOW, pień: NOW, kora: NOW });
    save.words.polana = { box: 3, due: NOW, seen: 3, correct: 3, wrong: 0, lastSeen: NOW };
    expect(unlockedSpells(save, sets)).toEqual([]);
    inscribe(save, ["polana"], NOW + 5);
    expect(unlockedSpells(save, sets).map((spell) => spell.id)).toEqual(["slowo-lasu"]);
  });

  it("turns skill spells into battle actions and sums passive bonuses", () => {
    const all = saveWith(Object.fromEntries([...set().words, ...fire().words].map((lemma) => [lemma, NOW])));
    expect(unlockedSkills(all, sets)).toEqual([{ id: "slowo-ognia", name: "Slowo ognia", type: "ogien", power: 7, cost: 3, shieldHits: 2 }]);
    expect(spellBonus(all, sets)).toEqual({ maxHp: 0, attack: 0, defence: 1, speed: 0 });
    expect(spellBonus(saveWith({}), sets)).toEqual({ maxHp: 0, attack: 0, defence: 0, speed: 0 });
  });
});
