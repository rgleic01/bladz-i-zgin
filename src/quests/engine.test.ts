import { describe, expect, it } from "vitest";
import { buyBack } from "../progression/confiscation";
import { newSave, type SaveData } from "../state/save";
import { npcById, questById } from "./content";
import { activeQuests, choose, passed, echoSpotsOn, withLinesNow, figuresOn, finishStep, goneScenery, heardLines, npcAction, npcPosition, npcVisible, questsStartingAt, npcMarker, questStatus, recordMistake, spotAction, startQuest } from "./engine";

const q = (id: string) => questById.get(id)!;
/** Reward amounts come from content, so rebalancing grosze doesn't break these tests. */
const money = (id: string) => q(id).rewards.money ?? 0;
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
    expect(done?.money).toBe(money("a1-q1"));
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
    expect(save.player.gold).toBe(money("a1-q1") + money("a1-q2"));
    expect(save.player.xp).toBe(55);
    expect(finishStep(save, "a1-q2")).toBeUndefined();
    expect(save.player.gold).toBe(money("a1-q1") + money("a1-q2"));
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
    expect(done).toMatchObject({ perfect: true, money: money("a1-q3") + (q("a1-q3").perfectBonus?.money ?? 0), xp: 50 });
    expect(perfect.inventory.dziurawiec).toBeUndefined();
    expect(perfect.inventory.ziola).toBe(3);

    const sloppy = fresh();
    startQuest(sloppy, "a1-q3");
    recordMistake(sloppy, "a1-q3");
    for (let i = 0; i < 3; i += 1) finishStep(sloppy, "a1-q3");
    expect(finishStep(sloppy, "a1-q3")).toMatchObject({ perfect: false, money: money("a1-q3"), xp: 40 });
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

describe("Area 2 story: Jan joins, the pots' choice", () => {
  it("Jan joins the party when a2-q2 is done", () => {
    const save = fresh();
    save.quests["a2-q1"] = { status: "done" };
    startQuest(save, "a2-q2");
    advanceTo(save, "a2-q2", "home");
    finishStep(save, "a2-q2");
    expect(save.flags["a2-jan-joined"]).toBe(true);
    expect(save.party.members).toEqual(["jan"]);
  });

  it("the dictation and the last pot are quest spots on the marsh", () => {
    const save = fresh();
    save.quests["a2-q4"] = { status: "done" };
    startQuest(save, "a2-q5");
    advanceTo(save, "a2-q5", "message");
    expect(spotAction(save, "bagna", 28, 16, "interact")?.kind).toBe("dictation");
    save.quests["a2-q5"] = { status: "done" };
    save.flags["a2-wodnik-defeated"] = true;
    startQuest(save, "a2-q6");
    advanceTo(save, "a2-q6", "last-pot");
    expect(spotAction(save, "bagna", 41, 16, "interact")?.kind).toBe("choice");
  });

  it("a choice sets one flag, for good, and moves the quest on", () => {
    const save = fresh();
    save.quests["a2-q5"] = { status: "done" };
    save.flags["a2-wodnik-defeated"] = true;
    startQuest(save, "a2-q6");
    advanceTo(save, "a2-q6", "last-pot");
    expect(choose(save, "a2-q6", "nonsense")).toBeUndefined();
    const done = choose(save, "a2-q6", "children-names");
    expect(done?.quest.id).toBe("a2-q6");
    expect(save.flags["a2-children-names"]).toBe(true);
    expect(save.flags["a2-jan-voice"]).toBeUndefined();
    expect(questStatus(save, q("a2-q7"))).toBe("active");
    expect(choose(save, "a2-q6", "jan-voice")).toBeUndefined();
    expect(save.flags["a2-jan-voice"]).toBeUndefined();
  });
});

describe("quest wiring on the map (startsOn, scenery, figures, NPC positions)", () => {
  it("a2-q1 starts when the stranger walks into the yard, and only while available", () => {
    const save = fresh();
    expect(questsStartingAt(save, "bagna", 30, 6).map((quest) => quest.id)).toEqual(["a2-q1"]);
    expect(questsStartingAt(save, "bagna", 30, 8)).toEqual([]);
    expect(questsStartingAt(save, "village", 30, 6)).toEqual([]);
    startQuest(save, "a2-q1");
    expect(questsStartingAt(save, "bagna", 30, 6)).toEqual([]);
  });

  it("the pots stay until their steps are done", () => {
    const save = fresh();
    save.quests["a2-q5"] = { status: "done" };
    save.flags["a2-wodnik-defeated"] = true;
    expect(goneScenery(save, "bagna")).toEqual([]);
    startQuest(save, "a2-q6");
    expect(goneScenery(save, "bagna")).toEqual([]);
    finishStep(save, "a2-q6");
    expect(goneScenery(save, "bagna").map((spot) => [spot.x, spot.y])).toEqual([[37, 16], [42, 16]]);
    choose(save, "a2-q6", "jan-voice");
    expect(goneScenery(save, "bagna")).toHaveLength(3);
  });

  it("Jan crouches in the reeds only while a2-q2 is at that step", () => {
    const save = fresh();
    save.quests["a2-q1"] = { status: "done" };
    startQuest(save, "a2-q2");
    expect(figuresOn(save, "bagna")).toEqual([]);
    advanceTo(save, "a2-q2", "reeds");
    expect(figuresOn(save, "bagna").map((entry) => entry.figure.companion)).toEqual(["jan"]);
    finishStep(save, "a2-q2");
    expect(figuresOn(save, "bagna")).toEqual([]);
  });

  it("a wisp of mist marks Powrót's echo spots only while their step is current", () => {
    const save = fresh();
    startQuest(save, "pw-q1");
    expect(echoSpotsOn(save, "powrot")).toEqual([]); // arrive: Zbyszko, no echo
    advanceTo(save, "pw-q1", "echo");
    expect(echoSpotsOn(save, "powrot")).toEqual([{ questId: "pw-q1", npc: "pw-echo", x: 31, y: 15 }]);
    expect(echoSpotsOn(save, "port")).toEqual([]);
    finishStep(save, "pw-q1");
    expect(echoSpotsOn(save, "powrot")).toEqual([]);
  });

  it("the little horse leaves the herbwoman's shelf once it is picked up", () => {
    const save = fresh();
    startQuest(save, "pw-q4");
    expect(goneScenery(save, "powrot")).toEqual([]);
    advanceTo(save, "pw-q4", "toy");
    finishStep(save, "pw-q4");
    expect(goneScenery(save, "powrot").map((spot) => [spot.x, spot.y])).toEqual([[15, 22]]);
  });

  it("Ignacy moves to the pots once the Wodnik is beaten", () => {
    const save = fresh();
    const ignacy = npcById.get("ignacy")!;
    expect(npcPosition(save, ignacy, "bagna")).toBeUndefined();
    save.flags["a2-wodnik-defeated"] = true;
    expect(npcPosition(save, ignacy, "bagna")).toMatchObject({ x: 39, y: 16 });
  });
});

describe("the arrest and the heist (onComplete arrest / returnGear)", () => {
  it("takes everything carried but banked grosze; the heist gives it back", () => {
    const quest = q("a1-q1");
    const saved = quest.onComplete;
    const savedRewards = quest.rewards;
    try {
      const save = fresh();
      save.inventory = { miecz: 1, ziola: 2 };
      save.equipment = { weapon: "miecz" };
      save.player.banked = 50;
      save.player.gold = 12;
      quest.rewards = {};
      quest.onComplete = { ...saved, arrest: { map: "loch", entry: "cela" } };
      startQuest(save, "a1-q1");
      let done = finishStep(save, "a1-q1");
      for (let i = 0; i < 10 && !done; i += 1) done = finishStep(save, "a1-q1");
      expect(done?.arrested?.gold).toBe(12);
      expect(save.player.gold).toBe(0);
      expect(save.player.banked).toBe(50);
      expect(save.equipment).toEqual({});
      expect(save.inventory.miecz).toBeUndefined();

      quest.onComplete = { returnGear: true };
      save.quests = {};
      startQuest(save, "a1-q1");
      done = finishStep(save, "a1-q1");
      for (let i = 0; i < 10 && !done; i += 1) done = finishStep(save, "a1-q1");
      // The guards sold the sword to Boruta (a buyback haggle names it): bare fists until it's bought back.
      expect(done?.returned).toEqual({ sold: ["miecz"], gold: 6 });
      expect(save.player.gold).toBe(6);
      expect(save.equipment.weapon).toBeUndefined();
      expect(save.inventory.ziola).toBe(2);
      expect(buyBack(save, "miecz")).toBe(true);
      expect(save.equipment.weapon).toBe("miecz");
    } finally {
      quest.onComplete = saved;
      quest.rewards = savedRewards;
    }
  });
});

describe("Area 3: Kasia and Jan around the arrest", () => {
  it("shows Kasia only once the cure is bought (a3-q3 on), then moves her to the inn", () => {
    const save = fresh();
    const kasia = npcById.get("a3-kasia")!;
    expect(npcVisible(save, kasia)).toBe(false);
    save.flags["a3-cure-bought"] = true;
    expect(npcVisible(save, kasia)).toBe(true);
    expect(npcPosition(save, kasia, "miasteczko")).toBeUndefined();
    save.quests["a3-q3"] = { status: "done" };
    expect(npcPosition(save, kasia, "miasteczko")).toMatchObject({ x: 6, y: 23 });
  });

  it("leaves Jan with Kasia at the arrest", () => {
    const save = fresh();
    save.party.members = ["jan"];
    for (const id of ["a3-q1", "a3-q2", "a3-q3", "a3-q4"]) save.quests[id] = { status: "done" };
    startQuest(save, "a3-q5");
    let done = finishStep(save, "a3-q5");
    for (let i = 0; i < 10 && !done; i += 1) done = finishStep(save, "a3-q5");
    expect(done?.arrested).toBeDefined();
    expect(save.party.members).toEqual([]);
  });
});

describe("heard lines (the quest log's free transcript)", () => {
  it("lists the lines of finished steps only, then all of them once the quest is done", () => {
    const save = fresh();
    const quest = q("a1-q1");
    expect(heardLines(save, quest)).toEqual([]);
    startQuest(save, "a1-q1");
    expect(heardLines(save, quest)).toEqual([]);
    while (questStatus(save, quest) === "active") finishStep(save, "a1-q1");
    const spoken = quest.steps.filter((step) => "lines" in step && step.lines?.length);
    expect(heardLines(save, quest).map((heard) => heard.stepId)).toEqual(spoken.map((step) => step.id));
    expect(heardLines(save, quest).every((heard) => heard.lines.every((line) => line.text && line.en))).toBe(true);
  });

  it("adds only the option the player chose", () => {
    const quest = [...questById.values()].find((candidate) => candidate.steps.some((step) => step.kind === "choice"))!;
    const save = fresh();
    save.quests[quest.id] = { status: "done" };
    const choice = quest.steps.find((step) => step.kind === "choice")!;
    if (choice.kind !== "choice") throw new Error("no choice step");
    const [first, second] = choice.options;
    save.flags[first.flag] = true;
    const heard = heardLines(save, quest).find((entry) => entry.stepId === choice.id)!;
    expect(heard.lines).toEqual([...choice.lines, ...first.after]);
    expect(heard.lines.some((line) => second.after.includes(line))).toBe(false);
  });
});

describe("step lines with when (Area 4 R7: two versions of a line by flag)", () => {
  it("plays only the lines whose when holds, in steps and a choice's after lines", () => {
    const save = fresh();
    const line = (id: string, when?: { flag?: string; flagNot?: string }) => ({ id, voice: "man", text: id, en: id, ...(when ? { when } : {}) });
    const talk = { id: "s", kind: "talk" as const, npc: "soltys", lines: [line("both"), line("hired", { flag: "x" }), line("new", { flagNot: "x" })] };
    expect(withLinesNow(save, talk).lines.map((l) => l.id)).toEqual(["both", "new"]);
    save.flags.x = true;
    expect(withLinesNow(save, talk).lines.map((l) => l.id)).toEqual(["both", "hired"]);
    const choice = { id: "c", kind: "choice" as const, lines: [line("ask")], options: [{ id: "o", text: "o", en: "o", flag: "f", after: [line("a"), line("b", { flagNot: "x" })] }] };
    expect(withLinesNow(save, choice).options[0].after.map((l) => l.id)).toEqual(["a"]);
    const plain = { ...talk, lines: [line("only")] };
    expect(withLinesNow(save, plain)).toBe(plain);
  });
});

describe("a choice option can send a companion away (a4-q10)", () => {
  it("leaveParty on the picked option removes the companion", async () => {
    const save = fresh();
    save.party.members = ["jan", "sroka"];
    const { choose: pick } = await import("./engine");
    const quest = q("a2-q6");
    expect(quest).toBeDefined();
    const step = quest!.steps.find((s) => s.kind === "choice");
    expect(step).toBeDefined();
    if (step?.kind !== "choice") return;
    const option = { ...step.options[0], leaveParty: ["sroka"] };
    const original = step.options[0];
    step.options[0] = option;
    try {
      save.quests[quest!.id] = { status: "active", step: quest!.steps.indexOf(step) };
      pick(save, quest!.id, option.id);
      expect(save.party.members).toEqual(["jan"]);
    } finally {
      step.options[0] = original;
    }
  });
});

describe("passed: painted items that appear after a scene (Powrót R4)", () => {
  it("is false before the step, true once it is finished or the quest is done", () => {
    const state = fresh();
    expect(passed(state, "pw-q7:names")).toBe(false);
    state.quests["pw-q7"] = { status: "active", step: 0 };
    expect(passed(state, "pw-q7:names")).toBe(false);
    expect(passed(state, "pw-q7")).toBe(false);
    state.quests["pw-q7"] = { status: "active", step: 1 };
    expect(passed(state, "pw-q7:names")).toBe(true);
    state.quests["pw-q5"] = { status: "done" };
    expect(passed(state, "pw-q5")).toBe(true);
    expect(passed(state, "no-such-quest")).toBe(false);
  });
});
