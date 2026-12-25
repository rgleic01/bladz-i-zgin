import { describe, expect, it } from "vitest";
import { bank } from "./content";
import { drawItems, filledLine, validateBank, type ListeningItem } from "./listening";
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

  it("checks dictation items and lang", () => {
    const dictation = (over: Partial<ListeningItem>) =>
      base({ format: "dictation", options: [], answer: "Kosa wisi w stodole.", accept: [], ...over });
    expect(validateBank({ f: { items: [dictation({}), base({ id: "y", lang: "pl" })] } }, voices)).toEqual([]);
    const problems = validateBank(
      {
        f: {
          items: [
            dictation({ id: "a", answer: "Koza wisi w stodole." }),
            dictation({ id: "b", options: ["kosa", "koza", "kasza", "kosz"] }),
            dictation({ id: "c", lines: [base({}).lines[0], base({}).lines[0]] }),
            base({ id: "d", lang: "de" as "pl" }),
          ],
        },
      },
      voices,
    );
    expect(problems.some((p) => p.includes(" a:") && p.includes("answer must be the line's text"))).toBe(true);
    expect(problems.some((p) => p.includes(" b:") && p.includes("no options"))).toBe(true);
    expect(problems.some((p) => p.includes(" c:") && p.includes("exactly one line"))).toBe(true);
    expect(problems.some((p) => p.includes(" d:") && p.includes("lang"))).toBe(true);
  });

  it("checks number and crier items (Area 3)", () => {
    const withCrier = new Set([...voices, "crier"]);
    const crierLine = { voice: "crier", text: "Kosa wisi w stodole.", en: "The scythe hangs in the barn." };
    const number = (over: Partial<ListeningItem>) => base({ format: "number", question: "How many?", options: [], answer: 25, unit: "groszy", ...over });
    const crier = (over: Partial<ListeningItem>) => base({ format: "crier", question: "What?", lines: [crierLine], ...over });
    expect(validateBank({ f: { items: [number({}), crier({ id: "y" })] } }, withCrier)).toEqual([]);
    const problems = validateBank(
      {
        f: {
          items: [
            number({ id: "a", answer: "25" }),
            number({ id: "b", answer: 2.5 }),
            number({ id: "c", options: ["1", "2", "3", "4"] }),
            number({ id: "d", question: undefined }),
            crier({ id: "e", lines: [base({}).lines[0]] }),
            crier({ id: "f", question: undefined }),
          ],
        },
      },
      withCrier,
    );
    for (const [id, message] of [["a", "whole number"], ["b", "whole number"], ["c", "no options"], ["d", "needs a question"], ["e", "spoken by"], ["f", "needs a question"]]) {
      expect(problems.some((p) => p.includes(` ${id}:`) && p.includes(message)), `${id}: ${message}`).toBe(true);
    }
  });
});

describe("echo items (Powrót)", () => {
  const echoLine = { voice: "woman", text: "Zostawiłam ___ przy studni.", en: "I left ___ by the well." };
  const echo = (over: Partial<ListeningItem>) =>
    base({ format: "echo", lines: [echoLine], options: ["wiadro", "wiadra", "wiadrem", "wiader"], answer: "wiadro", keyPhrase: "Zostawiłam wiadro", glossary: [{ form: "wiadro", base: "wiadro", english: "bucket" }], ...over });

  it("accepts one gap, and checks the glossary and key phrase against the filled line", () => {
    expect(validateBank({ f: { items: [echo({})] } }, voices)).toEqual([]);
    expect(filledLine(echoLine.text, echo({}))).toBe("Zostawiłam wiadro przy studni.");
    expect(filledLine(echoLine.text, base({}))).toBe(echoLine.text);
  });

  it("flags no gap, two gaps, a gapText and a gap outside an echo", () => {
    const problems = validateBank(
      {
        f: {
          items: [
            echo({ id: "a", lines: [{ ...echoLine, text: "Zostawiłam wiadro przy studni." }] }),
            echo({ id: "b", lines: [echoLine, { ...echoLine, text: "A ___ zostało." }] }),
            echo({ id: "c", gapText: "Zostawiłam ___ przy studni." }),
            base({ id: "d", lines: [echoLine], keyPhrase: "Zostawiłam", glossary: [{ form: "studni", base: "studnia", english: "well" }] }),
          ],
        },
      },
      voices,
    );
    for (const [id, message] of [["a", "exactly one"], ["b", "exactly one"], ["c", "no gapText"], ["d", "only echo lines"]]) {
      expect(problems.some((p) => p.includes(` ${id}:`) && p.includes(message)), `${id}: ${message}`).toBe(true);
    }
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

describe("a trial", () => {
  const pool = Array.from({ length: 10 }, (_, i) => base({ id: `t${i}` }));
  it("draws hp + hearts − 1 items and ends before a repeat", async () => {
    const { startTrial, answerTrial, trialOutcome, currentItem } = await import("./trial");
    const trial = startTrial(pool, { hp: 3, hearts: 3, draw: {} }, seededRng(4));
    expect(trial.items).toHaveLength(5);
    const seen: string[] = [];
    // Alternate right and wrong: R W R W R → won on the 5th item.
    const plan = [true, false, true, false, true];
    for (const right of plan) {
      seen.push(currentItem(trial)!.id);
      answerTrial(trial, right ? "kosa" : "koza");
    }
    expect(trialOutcome(trial)).toBe("won");
    expect(new Set(seen).size).toBe(5);
    const losing = startTrial(pool, { hp: 3, hearts: 3, draw: {} }, seededRng(5));
    for (const answer of ["kosa", "kosa", "koza", "koza", "koza"]) answerTrial(losing, answer);
    expect(trialOutcome(losing)).toBe("lost");
  });

  it("checks a sequence by order", async () => {
    const { isCorrect } = await import("./trial");
    const item = base({ format: "sequence", options: ["a", "b", "c"], answer: undefined });
    expect(isCorrect(item, ["a", "b", "c"])).toBe(true);
    expect(isCorrect(item, ["b", "a", "c"])).toBe(false);
  });

  it("checks a dictation by text: case, punctuation and spaces don't count, diacritics do", async () => {
    const { isCorrect } = await import("./trial");
    const item = base({ format: "dictation", options: [], answer: "Dzieci już śpią, mów ciszej.", accept: ["Dzieci już śpią. Mów ciszej!"] });
    expect(isCorrect(item, "dzieci już śpią mów ciszej")).toBe(true);
    expect(isCorrect(item, "  Dzieci  JUŻ śpią,mów ciszej ")).toBe(true);
    expect(isCorrect(item, "Dzieci już śpią, mów ciszej.".normalize("NFD"))).toBe(true);
    expect(isCorrect(item, "dzieci juz spia mow ciszej")).toBe(false);
    expect(isCorrect(item, "dzieci już śpią mów cicho")).toBe(false);
    expect(isCorrect(item, ["dzieci"])).toBe(false);
  });

  it("checks a number by its digits", async () => {
    const { isCorrect } = await import("./trial");
    const item = base({ format: "number", question: "How much?", options: [], answer: 1250 });
    expect(isCorrect(item, "1250")).toBe(true);
    expect(isCorrect(item, " 1 250 ")).toBe(true);
    expect(isCorrect(item, "1.250")).toBe(true);
    expect(isCorrect(item, "125")).toBe(false);
    expect(isCorrect(item, "tysiąc dwieście pięćdziesiąt")).toBe(false);
    expect(isCorrect(item, "")).toBe(false);
  });
});

describe("run plan", () => {
  it("puts each creature in at most one slot and is stable per seed", async () => {
    const { creatureSlots, chestLoot } = await import("./plan");
    const creature = (id: string, maps: string[]) => ({ id, maps }) as unknown as import("./content").Creature;
    const all = [creature("a", ["forest"]), creature("b", ["forest"]), creature("c", ["village"])];
    const plan = creatureSlots(1, "forest", ["s1", "s2", "s3"], all);
    expect([...plan.values()].map((c) => c.id).sort()).toEqual(["a", "b"]);
    expect([...creatureSlots(1, "forest", ["s1", "s2", "s3"], all).entries()].map(([s, c]) => s + c.id)).toEqual([...plan.entries()].map(([s, c]) => s + c.id));
    const loot = [{ weight: 1, money: 5 }, { weight: 1, item: "ziola" }];
    expect(chestLoot(3, "forest:x", loot, 2)).toEqual(chestLoot(3, "forest:x", loot, 2));
    expect(chestLoot(3, "forest:x", loot, 2)).toHaveLength(2);
  });
});

describe("the parish school", () => {
  it("draws drills only from areas the player has reached", async () => {
    const { reachedArea, drillAvailable } = await import("./school");
    const { newSave } = await import("../state/save");
    const save = newSave(0);
    expect(reachedArea(save)).toBe(1);
    const pool = [base({ id: "p1", area: 1 }), base({ id: "p2", area: 2, format: "dictation", options: [], answer: "Kosa wisi w stodole." })];
    expect(drillAvailable(pool, "dictation", 1)).toBe(false);
    expect(drillAvailable(pool, "heard", 1)).toBe(true);
    expect(drawItems(pool, { maxArea: 1 }, 2, seededRng(1)).map((i) => i.id)).toEqual(["p1"]);
    save.flags["a1-gate-passed"] = true;
    expect(reachedArea(save)).toBe(2);
    expect(drillAvailable(pool, "dictation", 2)).toBe(true);
  });

  it("lists only what the player has met, in this run's version", async () => {
    const { knownStories, knownReadings } = await import("./school");
    const { newSave } = await import("../state/save");
    const save = newSave(0);
    save.flags["run-seed"] = 3;
    expect(knownStories(save)).toEqual([]);
    expect(knownReadings(save)).toEqual([]);
    save.quests["a1-q1"] = { status: "done" };
    save.quests["a1-q2"] = { status: "active", step: 1 };
    save.flags["board-read:a1-r-notice-01"] = true;
    expect(knownStories(save).map((s) => s.quest.id)).toEqual(["a1-q1"]);
    expect(knownReadings(save).map((r) => r.id)).toEqual(["a1-q2:read", "a1-r-notice-01"]);
  });
});

describe("notice boards", () => {
  it("every area with board readings has a board, and each board draws only its own area", async () => {
    const { readingsByArea } = await import("./content");
    const { boardPlan } = await import("./plan");
    const { worldContent } = await import("../world/content");
    for (const [area, file] of readingsByArea) {
      if (!file.readings.some((entry) => entry.where === "board")) continue;
      expect(worldContent.side.noticeBoards.some((board) => board.area === area)).toBe(true);
      const plan = boardPlan(7, file, area);
      expect(plan.length).toBe(Math.min(file.board.perRun, file.readings.filter((entry) => entry.where === "board").length));
      expect(plan.every((id) => file.readings.find((entry) => entry.id === id)?.area === area)).toBe(true);
    }
  });

  it("a readings file that names a map fills only that map's board, and that board shows only it", async () => {
    const { boardReadingsFor, readingsByArea } = await import("./content");
    const { worldContent } = await import("../world/content");
    for (const board of worldContent.side.noticeBoards) {
      const file = boardReadingsFor(board.area, board.map);
      if (!file) continue;
      expect([undefined, board.map]).toContain(file.board.map);
      // A board on a map no file names never shows a named file's readings.
      const named = new Set((readingsByArea.get(board.area)?.readings ?? []).filter((entry) => !file.readings.includes(entry)).map((entry) => entry.id));
      expect(file.readings.some((entry) => named.has(entry.id))).toBe(false);
    }
  });
});
