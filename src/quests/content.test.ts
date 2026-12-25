import { describe, expect, it } from "vitest";
import npcsJson from "../../content/area1/npcs.json";
import questsJson from "../../content/area1/quests.json";
import a2NpcsJson from "../../content/area2/npcs.json";
import a2QuestsJson from "../../content/area2/quests.json";
import { itemById } from "../battle/content";
import { haggleById } from "../side/content";
import { mergeQuestFiles, questById, resolveStep, validateQuestContent, variantCount, type ListenStep, type Quest } from "./content";

const allNpcFiles = import.meta.glob<never>("../../content/area*/npcs.json", { eager: true, import: "default" });
const allQuestFiles = import.meta.glob<never>("../../content/area*/quests.json", { eager: true, import: "default" });
const mapFiles = import.meta.glob<string>("../../content/maps/*.tmj", { eager: true, query: "?raw", import: "default" });
const mapKeys = new Set(Object.keys(mapFiles).map((path) => path.replace(/^.*\/|\.tmj$/g, "")));

describe("content/area1 quests and NPCs", () => {
  it("has no broken references, duplicate line ids, unknown voices or bad questions", () => {
    const problems = validateQuestContent(
      npcsJson as never,
      questsJson as never,
      (id) => itemById.has(id),
      (key) => mapKeys.has(key),
    );
    expect(problems).toEqual([]);
  });

  it("has no broken references in all areas together (ids unique across areas, maps and haggles exist)", () => {
    const byArea = <T>(files: Record<string, T>) => Object.entries(files).sort(([x], [y]) => Number(/area(\d+)/.exec(x)?.[1]) - Number(/area(\d+)/.exec(y)?.[1])).map(([, file]) => file);
    const { npcsFile, questsFile } = mergeQuestFiles(byArea(allNpcFiles), byArea(allQuestFiles));
    expect(npcsFile.npcs.length).toBeGreaterThanOrEqual([npcsJson, a2NpcsJson].reduce((sum, file) => sum + file.npcs.length, 0));
    expect(questsFile.quests.length).toBeGreaterThanOrEqual(questsJson.quests.length + a2QuestsJson.quests.length);
    expect(validateQuestContent(npcsFile, questsFile, (id) => itemById.has(id), (key) => mapKeys.has(key), (id) => haggleById.has(id))).toEqual([]);
  });

  it("checks failFlags (listen steps only, a non-empty list)", () => {
    const npcs = { voices: { man: "m" }, npcs: [{ id: "sedzia", name: "S", sprite: { sheet: "s", frame: 0 }, voice: "man", map: "village", ambient: [], states: [] }] };
    const question = (id: string) => ({ id, lang: "en", prompt: "p", answers: ["a", "b", "c", "d"] });
    const listen = (id: string, failFlags: unknown) => ({ id, kind: "listen", npc: "sedzia", lines: [], questions: [question(`${id}-q`)], pass: 1, failFlags });
    const talk = { id: "t", kind: "talk", npc: "sedzia", lines: [], failFlags: ["x"] };
    const quest = { id: "q", title: "Q", titleEn: "Q", giver: "sedzia", summary: "", requires: { quests: [], flags: [] }, steps: [listen("ok", ["a3-hanka-hanged"]), listen("empty", []), talk], rewards: {} };
    expect(validateQuestContent(npcs as never, { quests: [quest] } as never, () => true, () => true)).toEqual([
      "quest q step empty: failFlags must be a non-empty list of flag names",
      "quest q step t: only listen steps can have failFlags",
    ]);
  });

  it("checks haggle steps", () => {
    const npcs = { voices: { man: "m" }, npcs: [{ id: "kupiec", name: "K", sprite: { sheet: "s", frame: 0 }, voice: "man", map: "village", ambient: [], states: [] }] };
    const step = (haggles: string[]) => ({ id: "h", kind: "haggle", npc: "kupiec", haggles });
    const quest = (steps: unknown[]) => ({ id: "q", title: "Q", titleEn: "Q", giver: "kupiec", summary: "", requires: { quests: [], flags: [] }, steps, rewards: {} });
    const problems = validateQuestContent(npcs as never, { quests: [quest([step([]), { ...step(["nope"]), id: "h2" }, { ...step(["ok"]), id: "h3" }])] } as never, () => true, () => true, (id) => id === "ok");
    expect(problems).toEqual(["quest q step h: needs haggles (haggles.json ids)", 'quest q step h2: unknown haggle "nope"']);
  });

  it("checks the arrest and the gear's return", () => {
    const npcs = { voices: { man: "m" }, npcs: [{ id: "kupiec", name: "K", sprite: { sheet: "s", frame: 0 }, voice: "man", map: "village", ambient: [], states: [] }] };
    const quest = (id: string, onComplete: unknown) => ({ id, title: "Q", titleEn: "Q", giver: "kupiec", summary: "", requires: { quests: [], flags: [] }, steps: [], rewards: {}, onComplete });
    const problems = validateQuestContent(
      npcs as never,
      {
        quests: [
          quest("ok", { arrest: { map: "loch", entry: "cela" } }),
          quest("map", { arrest: { map: "nope", entry: "cela" } }),
          quest("both", { arrest: { map: "loch", entry: "cela" }, returnGear: true }),
          { ...quest("paid", { arrest: { map: "loch", entry: "cela" } }), rewards: { money: 5 } },
        ],
      } as never,
      () => true,
      (map) => map === "loch",
    );
    expect(problems).toEqual([
      "quest map onComplete.arrest: needs a known map and an entry (object name)",
      "quest both onComplete: arrest and returnGear can't be in one quest",
      "quest paid onComplete.arrest: the quest that ends in the arrest pays no reward",
    ]);
  });

  it("checks dictation and choice steps", () => {
    const line = (id: string) => ({ id, voice: "man", text: "t", en: "" });
    const problems = validateQuestContent(
      { voices: { man: "" }, npcs: [{ id: "a", name: "A", sprite: { sheet: "x.png", frame: 0 }, voice: "man", map: "village", ambient: [], states: [] }] },
      {
        quests: [
          {
            id: "q",
            title: "",
            titleEn: "",
            giver: "a",
            summary: "",
            requires: { quests: [], flags: [] },
            steps: [
              { id: "d", kind: "dictation", lines: [line("l1")], accept: { l9: [] }, pass: 2 },
              { id: "c", kind: "choice", npc: "a", lines: [line("l2")], options: [{ id: "o", text: "x", en: "", flag: "", after: [line("l3")] }] },
            ],
            rewards: {},
          },
        ],
      },
      () => true,
      () => true,
    );
    expect(problems).toEqual([
      "quest q step d: needs npc or at",
      "quest q step d: pass must be 1–1",
      "quest q step d: accept for unknown line l9",
      "quest q step c: a choice needs at least 2 options",
      "quest q step c: option needs id, text and flag",
    ]);
  });

  it("reports problems it finds", () => {
    const problems = validateQuestContent(
      { voices: { man: "" }, npcs: [{ id: "a", name: "A", sprite: { sheet: "x.png", frame: 0 }, voice: "ghost", map: "village", ambient: [{ id: "x", voice: "man", text: "t", en: "" }], states: [] }] },
      {
        quests: [
          {
            id: "q",
            title: "",
            titleEn: "",
            giver: "nobody",
            summary: "",
            requires: { quests: ["missing"], flags: [] },
            steps: [{ id: "s", kind: "talk", npc: "a", lines: [{ id: "x", voice: "man", text: "t", en: "" }], takesItem: "nothing" }],
            rewards: {},
          },
        ],
      },
      () => false,
      () => true,
    );
    expect(problems).toEqual([
      'npc a: unknown voice "ghost"',
      'quest q: unknown giver "nobody"',
      'quest q: unknown quest "missing"',
      "quest q step s: duplicate line id x",
      'quest q step s: unknown item "nothing" (add it to content/items.json)',
    ]);
  });

  it("gives every story quest 3 versions (the original plus 2 variants)", () => {
    for (const id of ["a1-q1", "a1-q2", "a1-q3", "a1-q4", "a1-q5"]) expect(variantCount(questById.get(id)!), id).toBe(3);
  });
});

describe("story variants", () => {
  const line = (id: string, voice = "man") => ({ id, voice, text: "t", en: "" });
  const question = (id: string) => ({ id, lang: "en" as const, prompt: "", answers: ["a", "b", "c", "d"] });
  const listen: ListenStep = {
    id: "l",
    kind: "listen",
    npc: "a",
    lines: [line("l-01")],
    questions: [question("q-a"), question("q-b")],
    pass: 2,
    variants: [{ lines: [line("l-01-v1")] }, { questions: [question("q-a-v2"), question("q-b-v2")] }],
  };
  const quest = (steps: Quest["steps"]): Quest => ({ id: "q", title: "", titleEn: "", giver: "a", summary: "", requires: { quests: [], flags: [] }, steps, rewards: {} });
  const npcs = { voices: { man: "" }, npcs: [{ id: "a", name: "A", sprite: { sheet: "x.png", frame: 0 }, voice: "man", map: "village", ambient: [], states: [] }] };

  it("resolveStep: 0 is the step as written, n applies variants[n - 1], anything else falls back to 0", () => {
    expect(resolveStep(listen, 0)).toBe(listen);
    expect(resolveStep(listen, 1).lines).toEqual([line("l-01-v1")]);
    expect(resolveStep(listen, 1).questions).toBe(listen.questions);
    expect(resolveStep(listen, 2).lines).toBe(listen.lines);
    expect(resolveStep(listen, 2).questions.map((q) => q.id)).toEqual(["q-a-v2", "q-b-v2"]);
    for (const index of [3, -1, 1.5, Number.NaN]) expect(resolveStep(listen, index)).toBe(listen);
    const plain = { ...listen, variants: undefined };
    expect(resolveStep(plain, 1)).toBe(plain);
  });

  it("variantCount counts the original plus the longest variants list", () => {
    expect(variantCount(quest([listen]))).toBe(3);
    expect(variantCount(quest([{ ...listen, variants: undefined }]))).toBe(1);
  });

  it("accepts well-formed variants", () => {
    expect(validateQuestContent(npcs, { quests: [quest([listen])] }, () => true, () => true)).toEqual([]);
  });

  it("checks variants like the base step", () => {
    const talk = { id: "t", kind: "talk" as const, npc: "a", lines: [line("t-01")], variants: [{ lines: [line("l-01-v1"), line("t-01-v1", "ghost")] }] };
    const directions = {
      id: "d",
      kind: "directions" as const,
      npc: "a",
      lines: [line("d-01")],
      target: { map: "village", x: 1, y: 1 },
      wrongTargets: [],
      variants: [
        { target: { map: "moon", x: 1, y: 1, givesItem: "nothing" }, wrongTargets: [{ map: "moon", x: 2.5, y: 1, feedback: "" }] },
        { questions: [question("q-a")], reviewed: false, _note: "metadata is fine" },
      ],
    };
    const shortListen = { ...listen, variants: [listen.variants![0], { questions: [question("q-a-v2")] }] };
    const problems = validateQuestContent(npcs, { quests: [quest([shortListen, talk, directions])] }, (id) => id !== "nothing", (key) => key === "village");
    expect(problems).toEqual([
      "quest q: steps have different numbers of variants (2, 1)",
      "quest q step l variant 2: pass 2 > 1 questions",
      "quest q step t variant 1: duplicate line id l-01-v1",
      'quest q step t variant 1: line t-01-v1 has unknown voice "ghost"',
      'quest q step d variant 1 target: unknown map "moon"',
      'quest q step d variant 1: unknown item "nothing" (add it to content/items.json)',
      'quest q step d variant 1 wrong target: unknown map "moon"',
      "quest q step d variant 1 wrong target: tile x/y must be integers",
      'quest q step d variant 2: a directions step\'s variant cannot set "questions"',
      "quest q step d variant 2: duplicate question id q-a",
    ]);
  });
});

describe("step fights", () => {
  it("every step's fight is a known enemy", async () => {
    const { enemyById } = await import("../battle/content");
    const { quests } = await import("./content");
    for (const quest of quests) for (const step of quest.steps) if (step.fight) expect(enemyById.has(step.fight), `${quest.id}/${step.id}: ${step.fight}`).toBe(true);
  });
});
