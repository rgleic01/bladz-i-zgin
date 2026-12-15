import { describe, expect, it } from "vitest";
import { bank } from "./content";
import { drawItems, validateBank, type ListeningItem } from "./listening";
import { rngFor, seededRng } from "./run";

const voices = new Set(["man", "woman"]);
const base = (over: Partial<ListeningItem>): ListeningItem => ({
  id: "x",
  format: "heard",
  lines: [{ voice: "man", text: "Kosa wisi w stodole.", en: "The scythe hangs in the barn." }],
  options: ["kosa", "koza", "kasza", "kosz"],
  answer: "kosa",
  explanation: "e",
  keyPhrase: "Kosa wisi",
  glossary: [{ form: "stodole", base: "stodoła", english: "barn" }],
  tags: ["village"],
  difficulty: 1,
  reviewed: false,
  ...over,
});

describe("listening bank", () => {
  it("the real bank is valid (loading content.ts validates it)", () => {
    expect(Array.isArray(bank)).toBe(true);
  });

  it("accepts a good item and flags common mistakes", () => {
    expect(validateBank({ f: { items: [base({})] } }, voices)).toEqual([]);
    const problems = validateBank(
      {
        f: {
          items: [
            base({ id: "a", options: ["kosa", "wisi", "kasza", "kosz"] }),
            base({ id: "b", format: "gap", options: ["stodole", "stodoła", "stodołę", "stodoły"], answer: "stodole", gapText: "Kosa wisi w ___." }),
            base({ id: "c", format: "gap", options: ["stodole", "stodoła", "stodołę", "stodoły"], answer: "stodoła", gapText: "Kosa wisi w ___." }),
            base({ id: "d", format: "gist", question: undefined }),
            base({ id: "e", keyPhrase: "nie ma" }),
          ],
        },
      },
      voices,
    );
    expect(problems.some((p) => p.includes("a:") && p.includes('"wisi" is also in the lines'))).toBe(true);
    expect(problems.some((p) => p.includes(" b:"))).toBe(false);
    expect(problems.some((p) => p.includes(" c:") && p.includes("not one of the lines"))).toBe(true);
    expect(problems.some((p) => p.includes(" d:") && p.includes("needs a question"))).toBe(true);
    expect(problems.some((p) => p.includes(" e:") && p.includes("keyPhrase"))).toBe(true);
  });
});

describe("drawing a trial", () => {
  const pool = Array.from({ length: 12 }, (_, i) =>
    base({ id: `i${i}`, format: i % 2 ? "heard" : "gist", difficulty: ((i % 3) + 1) as 1 | 2 | 3, creature: i < 2 ? "poludnica" : undefined }),
  );

  it("never repeats and draws enough to lose before a repeat", () => {
    const items = drawItems(pool, { formats: ["heard"] }, 5, seededRng(1));
    expect(new Set(items.map((item) => item.id)).size).toBe(5);
  });

  it("puts the creature's own items in and keeps other creatures' items out", () => {
    const items = drawItems(pool, { creature: "poludnica", formats: ["gist"] }, 4, seededRng(2));
    expect(items.map((item) => item.id)).toEqual(expect.arrayContaining(["i0", "i1"]));
    const other = drawItems(pool, { creature: "strzyga" }, 10, seededRng(3));
    expect(other.some((item) => item.creature)).toBe(false);
  });

  it("is the same for the same seed and key", () => {
    const a = drawItems(pool, {}, 5, rngFor(7, "chest", "c1")).map((item) => item.id);
    const b = drawItems(pool, {}, 5, rngFor(7, "chest", "c1")).map((item) => item.id);
    const c = drawItems(pool, {}, 5, rngFor(8, "chest", "c1")).map((item) => item.id);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
});
