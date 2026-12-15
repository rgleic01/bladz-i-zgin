import { describe, expect, it } from "vitest";
import { encounters, quests } from "../challenge/content";
import { wordCatalog } from "./catalog";
import { glossaryLemma, glossaryLemmas, questionLemmas, untestedOutcome } from "./mapping";

// Made-up test data, not game content.
const glossary = [
  { form: "Rywalizował", base: "rywalizować", english: "to compete" },
  { form: "szczytów", base: "szczyt", english: "summit" },
  { form: "lina", base: "", english: "rope" },
  { form: "zginął", base: "zginąć", english: "to die" },
];

describe("glossary lemmas", () => {
  it("uses the base form, or the form when base is empty, lowercase", () => {
    expect(glossary.map(glossaryLemma)).toEqual(["rywalizować", "szczyt", "lina", "zginąć"]);
    expect(glossaryLemmas([...glossary, { form: "Lina", base: "", english: "rope" }])).toHaveLength(4);
  });
});

describe("questionLemmas", () => {
  it("finds glossary forms or base forms in the prompt or the correct answer only", () => {
    expect(questionLemmas(glossary, { prompt: "Z kim rywalizował?", answers: ["z Messnerem", "lina"] })).toEqual([
      "rywalizować",
    ]);
    expect(questionLemmas(glossary, { prompt: "Co się stało?", answers: ["pękła lina", "x"] })).toEqual(["lina"]);
    expect(questionLemmas(glossary, { prompt: "Ile było szczytów?", answers: ["czternaście"] })).toEqual(["szczyt"]);
  });

  it("matches whole words only", () => {
    expect(questionLemmas(glossary, { prompt: "Gdzie są liny?", answers: ["kalina"] })).toEqual([]);
  });

  it("prefers the explicit words field", () => {
    expect(questionLemmas(glossary, { prompt: "Z kim rywalizował?", answers: ["x"], words: ["Szczyt"] })).toEqual([
      "szczyt",
    ]);
  });
});

describe("untestedOutcome", () => {
  const questions = [
    { prompt: "Z kim rywalizował?", answers: ["a"] },
    { prompt: "Kto zginął?", answers: ["b"] },
    { prompt: "Pytanie bez słówek", answers: ["c"] },
    { prompt: "Jeszcze jedno", answers: ["d"] },
  ];

  it("marks untested words correct on a strong score, except looked-up ones", () => {
    expect(untestedOutcome({ glossary, questions, score: 3, lookedUp: new Set(["lina"]) })).toEqual({
      correct: ["szczyt"],
      missed: [],
    });
  });

  it("marks untested words missed on a weak score, and leaves them alone in between", () => {
    expect(untestedOutcome({ glossary, questions, score: 1, lookedUp: new Set() })).toEqual({
      correct: [],
      missed: ["szczyt", "lina"],
    });
    expect(untestedOutcome({ glossary, questions, score: 2, lookedUp: new Set() })).toEqual({ correct: [], missed: [] });
  });
});

describe("game content", () => {
  it("every quest glossary and listening line glossary is in the catalog", () => {
    for (const quest of quests) {
      for (const lemma of glossaryLemmas(quest.glossary)) expect(wordCatalog.has(lemma)).toBe(true);
    }
    for (const encounter of encounters) {
      for (const line of encounter.lines) {
        expect(line.glossary?.length, `line ${line.id} needs glossary words`).toBeGreaterThan(0);
        for (const lemma of glossaryLemmas(line.glossary ?? [])) {
          expect(wordCatalog.get(lemma)?.lines).toContain(line.id);
        }
      }
    }
  });
});
