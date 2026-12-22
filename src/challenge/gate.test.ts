import a2Raw from "../../content/area2/gate.json";
import { describe, expect, it } from "vitest";
import a1GateData from "../../content/area1/gate.json";
import { newSave } from "../state/save";
import {
  applyGatePass,
  drawGateItems,
  fillLabel,
  gateById,
  isGatePassed,
  parseGate,
  scoreGate,
  seededRng,
} from "./gateContent";
import { parseChallengeId } from "./registry";

/** A deep copy of the real gate content to break in each test. */
function raw(): Record<string, any> {
  return structuredClone(a1GateData) as Record<string, any>;
}

describe("gate content", () => {
  it("loads the real Area 1 gate and resolves its challenge id", () => {
    const gate = gateById.get("a1-gate");
    expect(gate).toBeDefined();
    expect(gate?.items).toHaveLength(34);
    expect(gate?.draw).toEqual({ listening: 6, dictation: 0, number: 0, vocab: 2, grammar: 2 });
    expect(parseChallengeId("gate:a1-gate").contentId).toBe("a1-gate");
  });

  it("rejects an unknown item type", () => {
    const data = raw();
    data.items[0].type = "essay";
    expect(() => parseGate(data)).toThrow(/a1-gate-l01 has unknown type "essay"/);
  });

  it("rejects items without exactly 4 answers", () => {
    const data = raw();
    data.items[3].answers.pop();
    expect(() => parseGate(data)).toThrow(/a1-gate-l04 needs exactly 4 answers/);
  });

  it("rejects duplicate answers", () => {
    const data = raw();
    data.items[3].answers[1] = data.items[3].answers[0];
    expect(() => parseGate(data)).toThrow(/duplicate answers/);
  });

  it("rejects duplicate item ids and line ids", () => {
    const data = raw();
    data.items[1].id = data.items[0].id;
    data.items[1].line.id = data.items[0].id;
    expect(() => parseGate(data)).toThrow(/duplicate item id "a1-gate-l01"/);

    const lines = raw();
    lines.intro[1].id = lines.intro[0].id;
    expect(() => parseGate(lines)).toThrow(/duplicate line id "a1-gate-intro-01"/);
  });

  it("rejects a draw the bank cannot fill", () => {
    const data = raw();
    data.draw.grammar = 11;
    expect(() => parseGate(data)).toThrow(/draw.grammar is 11 but the bank has only 10 grammar items/);
  });

  it("rejects passCorrect above the number of items drawn", () => {
    const data = raw();
    data.passCorrect = 11;
    expect(() => parseGate(data)).toThrow(/passCorrect must be between 1 and the 10 items drawn/);
  });

  it("checks listening lines, grammar gaps, labels and reward items", () => {
    const keyPhrase = raw();
    keyPhrase.items[0].keyPhrase = "nie ma tego w tekście";
    expect(() => parseGate(keyPhrase)).toThrow(/keyPhrase .* is not in the line text/);

    const lineId = raw();
    lineId.items[0].line.id = "other";
    expect(() => parseGate(lineId)).toThrow(/line.id must equal the item id/);

    const gap = raw();
    const grammar = gap.items.find((item: { type: string }) => item.type === "grammar");
    grammar.prompt = "Bez luki.";
    expect(() => parseGate(gap)).toThrow(/needs a ___ gap/);

    const label = raw();
    delete label.labels.retry;
    expect(() => parseGate(label)).toThrow(/labels.retry must be a non-empty string/);

    const reward = raw();
    reward.rewards.items[0].item = "nie-ma";
    expect(() => parseGate(reward)).toThrow(/reward item "nie-ma" is not in content\/items.json/);

    const flags = raw();
    flags.onPass.setFlags = [];
    expect(() => parseGate(flags)).toThrow(/setFlags needs at least one flag/);
  });
});

describe("gate draw and score", () => {
  const gate = gateById.get("a1-gate")!;

  it("draws the configured number of each type, without repeats", () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const drawn = drawGateItems(gate, seededRng(seed));
      expect(drawn).toHaveLength(10);
      expect(new Set(drawn.map((item) => item.id)).size).toBe(10);
      expect(drawn.filter((item) => item.type === "listening")).toHaveLength(6);
      expect(drawn.filter((item) => item.type === "vocab")).toHaveLength(2);
      expect(drawn.filter((item) => item.type === "grammar")).toHaveLength(2);
    }
  });

  it("is deterministic for a seed and varies between seeds", () => {
    const ids = (seed: number) => drawGateItems(gate, seededRng(seed)).map((item) => item.id);
    expect(ids(7)).toEqual(ids(7));
    expect(ids(7)).not.toEqual(ids(8));
  });

  it("mixes the types instead of grouping them", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) orders.add(drawGateItems(gate, seededRng(seed)).map((item) => item.type).join(","));
    expect(orders.size).toBeGreaterThan(1);
  });

  it("a retry avoids the previous draw while the bank has fresh items", () => {
    const first = drawGateItems(gate, seededRng(3));
    const avoid = new Set(first.map((item) => item.id));
    const second = drawGateItems(gate, seededRng(4), avoid);
    expect(second.filter((item) => avoid.has(item.id))).toEqual([]);
  });

  it("falls back to avoided items when a type runs short", () => {
    const small = { draw: { listening: 2, dictation: 0, number: 0, vocab: 0, grammar: 0 }, items: gate.items.filter((item) => item.type === "listening").slice(0, 3) };
    const avoid = new Set([small.items[0].id, small.items[1].id]);
    const drawn = drawGateItems(small, seededRng(1), avoid).map((item) => item.id);
    expect(drawn).toHaveLength(2);
    expect(drawn).toContain(small.items[2].id);
  });

  it("passes at passCorrect correct answers", () => {
    expect(scoreGate([true, true, true, true, true, true, true, true, false, false], 8)).toEqual({ correct: 8, total: 10, passed: true });
    expect(scoreGate([true, true, true, true, true, true, true, false, false, false], 8)).toEqual({ correct: 7, total: 10, passed: false });
  });

  it("fills label placeholders", () => {
    expect(fillLabel("Pytanie {n} z {total}", { n: 3, total: 10 })).toBe("Pytanie 3 z 10");
    expect(fillLabel("{missing}", {})).toBe("{missing}");
  });
});

describe("gate pass", () => {
  const gate = gateById.get("a1-gate")!;

  it("sets the flags and gives reward items on the first pass only", () => {
    const save = newSave(0);
    expect(isGatePassed(save, gate)).toBe(false);
    expect(applyGatePass(save, gate)).toBe(true);
    expect(save.flags["a1-gate-passed"]).toBe(true);
    expect(isGatePassed(save, gate)).toBe(true);
    const honey = save.inventory.miod;
    expect(honey).toBe(2);

    expect(applyGatePass(save, gate)).toBe(false);
    expect(save.inventory.miod).toBe(honey);
  });
});

describe("gate dictation (Area 2)", () => {
  it("loads the Area 2 gate and checks typed answers like the listening bank", async () => {
    const { gateById, isGateAnswerCorrect } = await import("./gateContent");
    const gate = gateById.get("a2-gate");
    expect(gate).toBeDefined();
    const item = gate!.items.find((candidate) => candidate.type === "dictation");
    expect(item).toBeDefined();
    const text = item!.answers[0];
    expect(isGateAnswerCorrect(item!, text.toUpperCase().replace(/[.,!?]/g, ""))).toBe(true);
    const stripped = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
    if (stripped !== text) expect(isGateAnswerCorrect(item!, stripped)).toBe(false);
    expect(isGateAnswerCorrect(item!, "")).toBe(false);
  });

  it("rejects a dictation item whose answer isn't its line", async () => {
    const { parseGate } = await import("./gateContent");
    const raw = structuredClone(a2Raw) as { items: Array<Record<string, unknown>> };
    const dictation = raw.items.find((candidate) => candidate.type === "dictation")!;
    dictation.answer = "Coś zupełnie innego.";
    expect(() => parseGate(raw)).toThrow(/answer must be the line's text/);
  });
});

describe("gate number items (Area 3)", () => {
  /** The Area 2 gate with one number item added (and drawn). */
  function withNumber(extra: Record<string, unknown> = {}, labels = true): Record<string, any> {
    const data = structuredClone(a2Raw) as Record<string, any>;
    data.items.push({
      id: "t-num-1",
      type: "number",
      line: { id: "t-num-1", voice: "man", text: "Kopa to sześćdziesiąt sztuk, ale dorzucę jeszcze pięć.", en: "…" },
      prompt: "How many eggs do you get?",
      answer: 65,
      unit: "jaj",
      keyPhrase: "dorzucę jeszcze pięć",
      explanation: "60 + 5.",
      ...extra,
    });
    data.draw.number = 1;
    if (labels) data.labels.typeNumber = "Liczby";
    return data;
  }

  it("parses a number item and checks typed digits", async () => {
    const { parseGate, isGateAnswerCorrect, gateAnswerText } = await import("./gateContent");
    const gate = parseGate(withNumber());
    const item = gate.items.find((candidate) => candidate.type === "number")!;
    expect(item.answers).toEqual(["65"]);
    expect(gateAnswerText(item)).toBe("65 jaj");
    expect(isGateAnswerCorrect(item, " 65 ")).toBe(true);
    expect(isGateAnswerCorrect(item, "56")).toBe(false);
    expect(isGateAnswerCorrect(item, "sześćdziesiąt pięć")).toBe(false);
    expect(drawGateItems(gate, seededRng(2)).filter((candidate) => candidate.type === "number")).toHaveLength(1);
  });

  it("rejects a number item without a whole-number answer, and a gate without the number labels", async () => {
    const { parseGate } = await import("./gateContent");
    expect(() => parseGate(withNumber({ answer: "65" }))).toThrow(/answer must be a whole number/);
    expect(() => parseGate(withNumber({ answer: 6.5 }))).toThrow(/answer must be a whole number/);
    expect(() => parseGate(withNumber({}, false))).toThrow(/labels.typeNumber \(needed for number items\)/);
  });
});
