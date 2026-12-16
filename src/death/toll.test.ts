import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { CORPSE_FLAG, claimPurse, purseFlag, resetMap, scatterPurse, settleDeath } from "./corpse";
import { deathContent, deathNote } from "./content";

const AT = { mapKey: "forest", x: 1, y: 2 };

describe("the toll of a death", () => {
  it("scatters a share of the purse among the map's creatures on a passed trial", () => {
    const s = newSave(0);
    s.player.gold = 50;
    const cost = settleDeath(s, "passed", AT, { creatureKeys: ["a", "b", "c"] }, 0.2);
    expect(cost).toEqual({ lost: 0, scattered: 10 });
    expect(s.player.gold).toBe(40);
    expect([s.flags[purseFlag("a")], s.flags[purseFlag("b")], s.flags[purseFlag("c")]]).toEqual([4, 3, 3]);
  });

  it("rounds the toll up, so even a small purse pays", () => {
    const s = newSave(0);
    s.player.gold = 3;
    settleDeath(s, "passed", AT, { creatureKeys: ["a"] }, 0.2);
    expect(s.player.gold).toBe(2);
  });

  it("loses the toll when the map has no creatures", () => {
    const s = newSave(0);
    s.player.gold = 10;
    expect(settleDeath(s, "none", AT, { creatureKeys: [] }, 0.2)).toEqual({ lost: 0, scattered: 0 });
    expect(s.player.gold).toBe(8);
  });

  it("leaves the whole purse at the corpse on a failed trial", () => {
    const s = newSave(0);
    s.player.gold = 30;
    settleDeath(s, "failed", AT, { creatureKeys: ["a"] }, 0.2);
    expect(s.player.gold).toBe(0);
    expect(s.flags[CORPSE_FLAG]).toBe("forest|1|2|30");
    expect(s.flags[purseFlag("a")]).toBeUndefined();
  });

  it("purses add up over deaths and come back when the creature is beaten", () => {
    const s = newSave(0);
    scatterPurse(s, 5, ["a"]);
    scatterPurse(s, 3, ["a"]);
    expect(claimPurse(s, "a")).toBe(8);
    expect(s.player.gold).toBe(8);
    expect(claimPurse(s, "a")).toBe(0);
  });

  it("resets the map: its creatures return, an unfinished relic gauntlet starts over, a finished one stays", () => {
    const s = newSave(0);
    s.flags["creature-beaten:a"] = true;
    s.flags["creature-beaten:elsewhere"] = true;
    s.flags["relic-stage:r"] = 2;
    resetMap(s, { creatureKeys: ["a"], relic: { id: "r", stages: 3 } });
    expect(s.flags["creature-beaten:a"]).toBeUndefined();
    expect(s.flags["creature-beaten:elsewhere"]).toBe(true);
    expect(s.flags["relic-stage:r"]).toBeUndefined();
    s.flags["relic-stage:r"] = 3;
    resetMap(s, { creatureKeys: [], relic: { id: "r", stages: 3 } });
    expect(s.flags["relic-stage:r"]).toBe(3);
  });

  it("uses a 20% toll from content, and hides notices still in TODO_PL", () => {
    expect(deathContent.toll.share).toBe(0.2);
    expect(deathNote("TODO_PL")).toBe("");
    expect(deathNote("Zostało {gold} gr.", { gold: 7 })).toBe("Zostało 7 gr.");
  });
});
