import { describe, expect, it } from "vitest";
import { enemyById } from "../battle/content";
import { npcById, questById } from "../quests/content";
import { ambientLines } from "../quests/engine";
import { bank } from "../side/content";
import { newSave } from "../state/save";
import { worldContent } from "./content";
import { placeNear, places, validatePlaces } from "./places";

/* Area 1 retrofits (WORLD_PLAN §11): each piece is wired into its place. */
describe("Area 1 retrofits", () => {
  it("Dobrawa's new lines join her rotation only after a1-q3", () => {
    const dobrawa = npcById.get("zielarka")!;
    const state = newSave(0);
    const before = ambientLines(state, dobrawa).map((line) => line.id);
    expect(before).not.toContain("a1-zielarka-amb-05");
    state.quests["a1-q3"] = { status: "done", step: 0 } as never;
    const after = ambientLines(state, dobrawa).map((line) => line.id);
    expect(after).toEqual(expect.arrayContaining(["a1-zielarka-amb-05", "a1-zielarka-amb-06", ...before]));
  });

  it("Dobrawa hums when the basket comes back", () => {
    const step = questById.get("a1-q3")!.steps.find((candidate) => candidate.id === "basket-return");
    expect(step?.kind === "talk" && step.narration).toBeTruthy();
  });

  it("the sołtys urges leaving after a1-q5, but the leszy's fall still comes first", () => {
    const states = npcById.get("soltys")!.states;
    const q5 = states.findIndex((state) => state.when.quest === "a1-q5" && state.when.status === "done");
    const leszy = states.findIndex((state) => state.when.flag === "a1-leszy-defeated");
    expect(q5).toBeGreaterThan(leszy);
  });

  it("the grave can be examined next to the basket spot", () => {
    expect(validatePlaces(places, (key) => key in worldContent.mapAreas)).toEqual([]);
    expect(placeNear(places, "village", 3, 23)?.id).toBe("a1-grave-dobrawa-husband");
    expect(placeNear(places, "village", 10, 10)).toBeUndefined();
    expect(placeNear(places, "forest", 3, 24)).toBeUndefined();
  });

  it("the plague-year items are in the listening bank, and the leszy has his last words", () => {
    const ids = bank.map((item) => item.id);
    expect(ids).toEqual(expect.arrayContaining(["a1-l-plague-001", "a1-l-plague-002", "a1-l-plague-003"]));
    expect(enemyById.get("boss-leszy")?.defeatLine?.text).toMatch(/mgła/);
  });
});
