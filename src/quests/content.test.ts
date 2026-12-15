import { describe, expect, it } from "vitest";
import npcsJson from "../../content/area1/npcs.json";
import questsJson from "../../content/area1/quests.json";
import { itemById } from "../battle/content";
import { validateQuestContent } from "./content";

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
});
