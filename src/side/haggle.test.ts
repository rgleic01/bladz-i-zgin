import { describe, expect, it } from "vitest";
import { chooseReply, currentRound, goodDeal, pickHaggle, reachablePrices, startHaggle, validateHaggles, type Haggle, type HaggleOption } from "./haggle";

const line = (text: string) => ({ voice: "creature", text, en: text });
const option = (text: string, extra: Partial<HaggleOption>): HaggleOption => ({ text, en: text, feedback: "f", ...extra });

/** 40 → counter (34) or insult (45, its own round) → close. */
function sample(): Haggle {
  return {
    id: "h1",
    merchant: "boruta",
    use: "duel",
    rounds: [
      {
        lines: [line("Czterdzieści groszy.")],
        price: 40,
        options: [
          option("Dam trzydzieści.", { result: 34 }),
          option("Dam pięćdziesiąt.", { result: 50, end: true }),
          option("Pięć groszy.", { result: 45, next: "angry" }),
          option("Idę stąd.", { leave: true }),
        ],
      },
      {
        lines: [line("Trzydzieści cztery.")],
        price: 34,
        options: [option("Trzydzieści.", { result: 30, end: true }), option("Biorę.", { result: 34, end: true })],
      },
      {
        id: "angry",
        lines: [line("Teraz czterdzieści pięć!")],
        price: 45,
        options: [option("Przepraszam, czterdzieści.", { result: 40 }), option("Biorę.", { result: 45 })],
      },
    ],
    outro: { won: [line("Dobrze.")], lost: [line("Przepłaciłeś.")] },
    target: 30,
    reviewed: false,
  };
}

const voices = new Set(["creature"]);

describe("haggling", () => {
  it("follows the replies to a deal", () => {
    let state = startHaggle(sample());
    expect(state.price).toBe(40);
    state = chooseReply(state, 0);
    expect(currentRound(state)?.price).toBe(34);
    state = chooseReply(state, 0);
    expect(state.end).toEqual({ kind: "deal", price: 30 });
    expect(goodDeal(state)).toBe(true);
    expect(currentRound(state)).toBeUndefined();
  });

  it("branches on an insult, and closes after the last round it reaches", () => {
    let state = chooseReply(startHaggle(sample()), 2);
    expect(currentRound(state)?.id).toBe("angry");
    state = chooseReply(state, 0);
    // "angry" is the last round: the deal closes at its result.
    expect(state.end).toEqual({ kind: "deal", price: 40 });
    expect(goodDeal(state)).toBe(false);
  });

  it("ends without a deal when the merchant walks away, or at once on an overpay", () => {
    expect(chooseReply(startHaggle(sample()), 3).end).toEqual({ kind: "walked" });
    expect(chooseReply(startHaggle(sample()), 1).end).toEqual({ kind: "deal", price: 50 });
  });

  it("lists every deal price the haggle can end on", () => {
    expect(reachablePrices(sample())).toEqual([30, 34, 40, 45, 50]);
  });

  it("picks the same haggle for the same run", () => {
    const list = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(pickHaggle(7, "boruta@a3", list)).toEqual(pickHaggle(7, "boruta@a3", list));
    expect(pickHaggle(7, "x", [])).toBeUndefined();
    const seen = new Set(Array.from({ length: 40 }, (_, seed) => pickHaggle(seed, "boruta@a3", list)?.id));
    expect(seen.size).toBe(3);
  });

  it("accepts a sound haggle", () => {
    expect(validateHaggles([sample()], voices, () => true)).toEqual([]);
  });

  it("catches a next round that names a different price than the reply led to", () => {
    const haggle = sample();
    haggle.rounds[0].options[0].result = 33;
    expect(validateHaggles([haggle], voices, () => true)).toEqual(["haggles.json h1 round 1 option 1: result 33 but the next round (2) names 34"]);
  });

  it("catches broken links, backward links, unreachable rounds and an unreachable target", () => {
    const haggle = sample();
    haggle.rounds[0].options[2].next = "nowhere";
    haggle.rounds[2].options[0] = option("x", { result: 40, next: "angry" });
    expect(validateHaggles([haggle], voices, () => true)).toEqual([
      'haggles.json h1 round 1 option 3: next round "nowhere" doesn\'t exist',
      "haggles.json h1 round angry option 1: next must point to a later round",
      "haggles.json h1: round angry can't be reached",
    ]);
    const greedy = sample();
    greedy.target = 20;
    expect(validateHaggles([greedy], voices, () => true)).toEqual(["haggles.json h1: no way to reach the target 20 (best deal 30)"]);
  });

  it("checks ids, uses, items, voices and option fields", () => {
    const quest = { ...sample(), id: "h2", use: "quest" as const };
    const bad = { ...sample(), use: "gift" as never, intro: [{ voice: "ghost", text: "t", en: "e" }] };
    bad.rounds = [{ ...bad.rounds[0], options: [option("only", {})] }];
    const problems = validateHaggles([sample(), sample(), quest, { ...sample(), id: "h3", item: "nope" }, { ...bad, id: "h4" }], voices, (id) => id !== "nope");
    expect(problems).toEqual(expect.arrayContaining([
      "haggles.json h1: duplicate id",
      "haggles.json h2: a quest haggle needs the item it sells",
      'haggles.json h3: unknown item "nope"',
      "haggles.json h4: use must be duel / quest / buyback",
      'haggles.json h4 intro: unknown voice "ghost"',
      "haggles.json h4 round 1: needs 2–4 options",
      "haggles.json h4 round 1 option 1: result must be a whole number above 0",
    ]));
  });
});
