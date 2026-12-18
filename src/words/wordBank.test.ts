import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { wordAt, spokenBase } from "./dictionary";
import { bankWord, isBanked, meaningOptions, quizPassed, quizWords, restHp, unbankWord } from "./wordBank";

const NOW = 1_800_000_000_000;
const open = { b: "otwierać / otworzyć", e: "to open", f: "he/she/it opens (present)" };
const mist = { b: "mgła", e: "mist, fog" };

describe("word bank", () => {
  it("banks a word by its base form and puts it into spaced repetition", () => {
    const save = newSave(NOW);
    bankWord(save, "Otwiera", open, NOW);
    expect(isBanked(save, open)).toBe(true);
    expect(save.wordBank["otwierać / otworzyć"]).toEqual({ form: "otwiera", base: "otwierać / otworzyć", english: "to open", at: NOW });
    expect(save.words["otwierać / otworzyć"]?.seen).toBe(1);
    unbankWord(save, open);
    expect(isBanked(save, open)).toBe(false);
  });

  it("quizzes due banked words only, longest-waiting first", () => {
    const save = newSave(NOW);
    bankWord(save, "otwiera", open, NOW);
    bankWord(save, "mgły", mist, NOW - 1000);
    // Both due at once (just banked): the one banked earlier comes first.
    expect(quizWords(save, NOW, 0).map((w) => w.key)).toEqual(["mgła", "otwierać / otworzyć"]);
    save.words["mgła"]!.due = NOW + 60_000;
    expect(quizWords(save, NOW, 0).map((w) => w.key)).toEqual(["otwierać / otworzyć"]);
    // Mastered words wait for their due time: no quiz.
    save.words["otwierać / otworzyć"]!.due = NOW + 86_400_000;
    expect(quizWords(save, NOW, 0)).toEqual([]);
  });

  it("offers four distinct meanings, the right one among them, verbs with verbs", () => {
    const save = newSave(NOW);
    bankWord(save, "otwiera", open, NOW);
    const [word] = quizWords(save, NOW, 0);
    const dictionary = [open, mist, { b: "iść", e: "to go" }, { b: "spać", e: "to sleep" }, { b: "widzieć", e: "to see" }, { b: "dom", e: "house" }];
    const options = meaningOptions(word!, Object.values(save.wordBank), dictionary, () => 0.5);
    expect(options).toHaveLength(4);
    expect(new Set(options).size).toBe(4);
    expect(options).toContain("to open");
    expect(options.every((option) => option.startsWith("to "))).toBe(true);
  });

  it("passes on two thirds; failing heals half of what is missing", () => {
    expect(quizPassed(2, 3)).toBe(true);
    expect(quizPassed(1, 3)).toBe(false);
    expect(quizPassed(1, 2)).toBe(false);
    expect(restHp(10, 30, true)).toBe(30);
    expect(restHp(10, 30, false)).toBe(20);
    expect(restHp(29, 30, false)).toBe(30);
  });

  it("finds the clicked word in a text, hyphens inside kept", () => {
    expect(wordAt("Zrozum, co mówi, a wieko się podniesie.", 9)).toEqual({ word: "co", start: 8 });
    expect(wordAt("jakże-by — nie", 3)).toEqual({ word: "jakże-by", start: 0 });
    expect(wordAt("a — b", 2)).toBeUndefined();
    expect(spokenBase("otwierać / otworzyć")).toBe("otwierać");
  });
});
