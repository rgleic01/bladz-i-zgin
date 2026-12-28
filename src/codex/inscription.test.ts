import { describe, expect, it } from "vitest";
import { validateQuestContent } from "../quests/content";
import { checkEndings, fillInscription, inscriptionNear, inscriptionParts, inscriptions, solvedText, validateInscriptions, type Inscription } from "./inscription";

const mapFiles = import.meta.glob<string>("../../content/maps/*.tmj", { eager: true, query: "?raw", import: "default" });
const mapKeys = new Set(Object.keys(mapFiles).map((path) => path.replace(/^.*\/|\.tmj$/g, "")));

/** The brief's example (test text only, not game content). */
const sample = (): Inscription => ({
  id: "t-001",
  title: "Na kowadle",
  text: "Kuto w kuźni pod przełęcz{1} na rozkaz pan{2} z zamku, w roku wielkiego śniegu, ku chwale Boga.",
  gaps: [
    { options: ["ą", "y", "ę", "o"], answer: "ą", why: "pod + instrumental (location): pod przełęczą." },
    { options: ["a", "u", "em", "ie"], answer: "a", why: "na rozkaz + genitive: pana." },
  ],
  en: "Forged in the forge below the pass, by order of the lord of the castle.",
  voice: "mscislaw",
  glossary: [{ form: "Kuto", base: "kuć", english: "to forge" }],
  difficulty: 2,
});

describe("inscriptions", () => {
  it("splits the text at its gaps, each with the legible start of its word", () => {
    expect(inscriptionParts("Kuto pod przełęcz{1} na rozkaz pan{2} z zamku.")).toEqual([
      { text: "Kuto pod " },
      { gap: 0, stem: "przełęcz" },
      { text: " na rozkaz " },
      { gap: 1, stem: "pan" },
      { text: " z zamku." },
    ]);
  });

  it("fills gaps, reads the solved text and checks picked endings", () => {
    const inscription = sample();
    expect(fillInscription("pan{2} i przełęcz{1}", ["ą"])).toBe("pan… i przełęczą");
    expect(solvedText(inscription)).toContain("pod przełęczą na rozkaz pana z zamku");
    expect(checkEndings(inscription, ["ą", "u"])).toEqual([true, false]);
    expect(checkEndings(inscription, [undefined, "a"])).toEqual([undefined, true]);
  });

  it("accepts a good inscription and finds broken ones", () => {
    const voices = new Set(["mscislaw"]);
    expect(validateInscriptions([sample()], voices)).toEqual([]);
    const broken = sample();
    broken.text = "Kuto {1} pod przełęcz{3}.";
    broken.gaps[0].answer = "x";
    broken.gaps[1].options = ["a", "a"];
    broken.gaps[1].why = "";
    broken.voice = "nobody";
    broken.rewards = { xp: 5 };
    expect(validateInscriptions([broken, sample(), sample()], voices)).toEqual([
      "inscription t-001: unknown voice \"nobody\"",
      "inscription t-001: the text must mark {1}…{2} once each, in order (found {1} {3})",
      "inscription t-001: gap {1} must follow the start of its word (an ending, not a whole word)",
      "inscription t-001 gap {1}: the answer \"x\" is not one of the options",
      "inscription t-001 gap {2}: needs 3–4 options",
      "inscription t-001 gap {2}: options must differ",
      "inscription t-001 gap {2}: needs a why (English: which case and why)",
      "inscription t-001: 4 words; an inscription has 10–25",
      "inscription t-001: rewards are only for an inscription with its own at (a quest pays its own)",
      "inscription t-001: duplicate id",
      "inscription t-001: duplicate id",
    ]);
  });

  it("finds a spot inscription from next to it", () => {
    // Uses the real content when an inscription with `at` exists; otherwise nothing is near anywhere.
    const spot = inscriptions.find((inscription) => inscription.at);
    if (spot?.at) expect(inscriptionNear(spot.at.map, spot.at.x + 1, spot.at.y)?.id).toBe(spot.id);
    expect(inscriptionNear("no-such-map", 0, 0)).toBeUndefined();
  });

  it("content: every inscription is valid and stands on a real map", () => {
    expect(validateInscriptions(inscriptions, undefined, (key) => mapKeys.has(key))).toEqual([]);
  });

  it("a quest step must name a known inscription", () => {
    const line = { id: "l1", voice: "man", text: "x", en: "" };
    const problems = validateQuestContent(
      { voices: { man: "" }, npcs: [{ id: "a", name: "A", sprite: { sheet: "x.png", frame: 0 }, voice: "man", map: "village", ambient: [], states: [] }] as never },
      {
        quests: [
          {
            id: "q",
            title: "",
            titleEn: "",
            giver: "a",
            summary: "",
            requires: { quests: [], flags: [] },
            steps: [{ id: "i", kind: "inscription", at: { map: "gory", x: 1, y: 1 }, inscription: "nope", lines: [line] }],
            rewards: {},
          },
        ] as never,
      },
      () => true,
      () => true,
    );
    expect(problems).toEqual(['quest q step i: unknown inscription "nope" (content/area<N>/inscriptions.json)']);
  });
});
