import { describe, expect, it } from "vitest";
import type { EncounterLine } from "../challenge/listeningTypes";
import { newSave } from "../state/save";
import type { WordInfo } from "../words/catalog";
import { CORPSE_FLAG, dropGold, readCorpse, recoverGold } from "./corpse";
import { pickTrialLines } from "./trial";

describe("corpse", () => {
  it("drops carried gold at the death spot and recovers it", () => {
    const save = newSave(0);
    save.player.gold = 35;
    save.player.banked = 50;
    expect(dropGold(save, { mapKey: "forest", x: 100.4, y: 200 })).toBe(0);
    expect(save.player.gold).toBe(0);
    expect(save.player.banked).toBe(50);
    expect(readCorpse(save.flags)).toEqual({ mapKey: "forest", x: 100, y: 200, gold: 35 });
    expect(recoverGold(save)).toBe(35);
    expect(save.player.gold).toBe(35);
    expect(save.flags[CORPSE_FLAG]).toBeUndefined();
  });

  it("dying again first loses the old corpse's gold for good", () => {
    const save = newSave(0);
    save.player.gold = 35;
    dropGold(save, { mapKey: "forest", x: 1, y: 1 });
    save.player.gold = 4;
    expect(dropGold(save, { mapKey: "village", x: 2, y: 2 })).toBe(35);
    expect(readCorpse(save.flags)).toEqual({ mapKey: "village", x: 2, y: 2, gold: 4 });
  });

  it("leaves no corpse when carrying nothing", () => {
    const save = newSave(0);
    dropGold(save, { mapKey: "forest", x: 1, y: 1 });
    expect(readCorpse(save.flags)).toBeUndefined();
    expect(recoverGold(save)).toBe(0);
  });
});

describe("pickTrialLines", () => {
  const line = (id: string) => ({ id }) as EncounterLine;
  const lines = new Map(["a1", "b1", "c1", "d1"].map((id) => [id, line(id)]));
  const info = (lemma: string, lineIds: string[]): [string, WordInfo] => [lemma, { lemma, forms: [], english: [], challenges: [], lines: lineIds, areas: [] }];
  const catalog = new Map([info("most", ["a1"]), info("krzyż", ["b1"]), info("wilk", ["c1"]), info("las", ["d1", "a1"])]);
  const word = (box: number, wrong: number, lastSeen: number, due = 0) => ({ box, due, seen: 1, correct: 0, wrong, lastSeen });

  it("prefers recently missed words, then due, then any met word", () => {
    const words = {
      las: word(3, 0, 5, 10_000),
      wilk: word(1, 0, 5, 0),
      most: word(0, 1, 9),
      krzyż: word(0, 2, 7),
    };
    expect(pickTrialLines(words, 100, 3, catalog, lines).map((l) => l.id)).toEqual(["a1", "b1", "c1"]);
  });

  it("uses each line once and is empty for a new player", () => {
    expect(pickTrialLines({ most: word(0, 1, 1), las: word(0, 1, 2) }, 0, 3, catalog, lines).map((l) => l.id)).toEqual(["d1", "a1"]);
    expect(pickTrialLines({}, 0, 3, catalog, lines)).toEqual([]);
  });
});

describe("pickNawiaItems", () => {
  it("puts items with recently missed words first and never repeats", async () => {
    const { pickNawiaItems } = await import("./trial");
    const { seededRng } = await import("../side/run");
    const item = (id: string, base: string) =>
      ({ id, format: "gist", lines: [], options: [], explanation: "", keyPhrase: "", glossary: [{ form: base, base, english: "" }], tags: [], difficulty: 1, reviewed: false }) as never;
    const items = [item("a", "las"), item("b", "most"), item("c", "rzeka"), item("d", "wilk"), item("e", "koza"), item("f", "kosa")];
    const words = { most: { box: 0, seen: 3, correct: 0, missed: 3, lastSeen: 50, lastMissed: 50, due: 0 } } as never;
    const picked = pickNawiaItems(words, 100, items, 5, seededRng(1));
    expect(picked).toHaveLength(5);
    expect(picked[0].id).toBe("b");
    expect(new Set(picked.map((p) => p.id)).size).toBe(5);
  });
});
