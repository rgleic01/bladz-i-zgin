import { describe, expect, it } from "vitest";
import { newSave, type SaveData } from "../state/save";
import { questById } from "./content";
import { activeQuests, finishStep, npcAction, npcMarker, questStatus, recordMistake, spotAction, startQuest } from "./engine";

const q = (id: string) => questById.get(id)!;
const fresh = (): SaveData => newSave(0);

/** Finishes steps until the quest's current step id is `stepId`. */
function advanceTo(save: SaveData, questId: string, stepId: string): void {
  for (let i = 0; i < 10 && activeQuests(save).find((a) => a.quest.id === questId)?.step.id !== stepId; i += 1) finishStep(save, questId);
}

describe("quest status", () => {
  it("unlocks quests through requires and completion", () => {
    const save = fresh();
    expect(questStatus(save, q("a1-q1"))).toBe("available");
    expect(questStatus(save, q("a1-q2"))).toBe("locked");
    startQuest(save, "a1-q1");
    expect(questStatus(save, q("a1-q1"))).toBe("active");
    const done = finishStep(save, "a1-q1");
    expect(done?.money).toBe(15);
    expect(questStatus(save, q("a1-q1"))).toBe("done");
    // onComplete starts a1-q2; a1-q3 is now available from the zielarka.
    expect(questStatus(save, q("a1-q2"))).toBe("active");
    expect(questStatus(save, q("a1-q3"))).toBe("available");
  });

  it("pays rewards once and sets flags", () => {
    const save = fresh();
    startQuest(save, "a1-q1");
    finishStep(save, "a1-q1");
    advanceTo(save, "a1-q2", "report");
    finishStep(save, "a1-q2");
    expect(save.flags["a1-gate-open"]).toBe(true);
    expect(save.player.gold).toBe(35);
    expect(save.player.xp).toBe(55);
    expect(finishStep(save, "a1-q2")).toBeUndefined();
    expect(save.player.gold).toBe(35);
  });
});

describe("NPCs", () => {
  it("offers, runs and reminds", () => {
    const save = fresh();
    expect(npcAction(save, "soltys")).toMatchObject({ kind: "start", quest: { id: "a1-q1" } });
    expect(npcMarker(save, "soltys")).toBe("!");
    expect(npcAction(save, "kowal").kind).toBe("ambient");
    startQuest(save, "a1-q1");
    expect(npcAction(save, "soltys")).toMatchObject({ kind: "step", step: { id: "listen" } });
    finishStep(save, "a1-q1");
    // a1-q2 starts at the notice board: the sołtys reminds you, no marker.
    expect(npcAction(save, "soltys").kind).toBe("lines");
    expect(npcMarker(save, "soltys")).toBeUndefined();
    finishStep(save, "a1-q2");
    expect(npcAction(save, "soltys")).toMatchObject({ kind: "step", step: { id: "report" } });
    expect(npcMarker(save, "soltys")).toBe("?");
  });
});

describe("spots", () => {
  it("finds the notice board, pickups and direction targets near the player", () => {
    const save = fresh();
    startQuest(save, "a1-q1");
    finishStep(save, "a1-q1");
    expect(spotAction(save, "village", 17, 14, "interact")).toMatchObject({ kind: "read", step: { id: "read" } });
    expect(spotAction(save, "village", 17, 16, "interact")).toBeUndefined();
    expect(spotAction(save, "forest", 17, 14, "interact")).toBeUndefined();

    startQuest(save, "a1-q3");
    expect(spotAction(save, "village", 3, 23, "interact")).toMatchObject({ kind: "target" });
    // Standing on the wrong grave beats the right one a tile away.
    expect(spotAction(save, "village", 2, 22, "interact")).toMatchObject({ kind: "wrong", distance: 0 });
    expect(spotAction(save, "village", 2, 23, "interact")).toMatchObject({ kind: "target", distance: 1 });
  });

  it("gives and takes items, and pays the perfect bonus only without mistakes", () => {
    const perfect = fresh();
    startQuest(perfect, "a1-q3");
    finishStep(perfect, "a1-q3");
    expect(perfect.inventory.koszyk).toBe(1);
    finishStep(perfect, "a1-q3");
    expect(perfect.inventory.koszyk).toBeUndefined();
    finishStep(perfect, "a1-q3");
    const done = finishStep(perfect, "a1-q3");
    expect(done).toMatchObject({ perfect: true, money: 40, xp: 50 });
    expect(perfect.inventory.dziurawiec).toBeUndefined();
    expect(perfect.inventory.ziola).toBe(3);

    const sloppy = fresh();
    startQuest(sloppy, "a1-q3");
    recordMistake(sloppy, "a1-q3");
    for (let i = 0; i < 3; i += 1) finishStep(sloppy, "a1-q3");
    expect(finishStep(sloppy, "a1-q3")).toMatchObject({ perfect: false, money: 30, xp: 40 });
    expect(sloppy.flags["quest-mistakes:a1-q3"]).toBeUndefined();
  });
});

describe("story variants", () => {
  it("draws one version per quest from the run seed, stable for a seed", async () => {
    const { questVariant, currentStep, startQuest } = await import("./engine");
    const { questById } = await import("./content");
    const quest = questById.get("a1-q1")!;
    const seen = new Set<number>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const save = newSave(0);
      save.flags["run-seed"] = seed;
      const variant = questVariant(save, quest);
      expect(questVariant(save, quest)).toBe(variant);
      seen.add(variant);
      startQuest(save, "a1-q1");
      const step = currentStep(save, quest)!;
      const firstLine = step.kind === "listen" ? step.lines[0].id : "";
      expect(firstLine).toBe(variant === 0 ? "a1-q1-01" : `a1-q1-01-v${variant}`);
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });
});
