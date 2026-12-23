import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { buildBattleSetup } from "../battle/session";
import { buyBack, confiscate, returnConfiscated, soldItems } from "./confiscation";

function carrying() {
  const save = newSave(0);
  save.inventory = { miecz: 1, topor: 1, przeszywanica: 1, ziola: 3, koszyk: 1 };
  save.equipment = { weapon: "topor", armour: "przeszywanica" };
  save.player.gold = 37;
  save.player.banked = 120;
  return save;
}

describe("the arrest (confiscation)", () => {
  it("takes everything but quest items and banked grosze; the purse is gone", () => {
    const save = carrying();
    expect(confiscate(save, new Set(["topor"]))).toEqual({ items: 6, gold: 37 });
    expect(save.inventory).toEqual({ koszyk: 1 });
    expect(save.equipment).toEqual({});
    expect(save.player.gold).toBe(0);
    expect(save.player.banked).toBe(120);
    expect(save.confiscated).toEqual({
      items: { miecz: 1, przeszywanica: 1, ziola: 3 },
      equipment: { weapon: "topor", armour: "przeszywanica" },
      gold: 37,
      sold: { topor: 1 },
      returned: false,
    });
  });

  it("takes nothing more on a second arrest before the heist", () => {
    const save = carrying();
    confiscate(save, new Set());
    save.inventory.ziola = 1;
    expect(confiscate(save, new Set())).toEqual({ items: 0, gold: 0 });
    expect(save.inventory.ziola).toBe(1);
  });

  it("gives back what wasn't sold, half the purse, and puts the gear on again", () => {
    const save = carrying();
    confiscate(save, new Set(["topor"]));
    expect(soldItems(save)).toEqual([]);
    expect(returnConfiscated(save)).toEqual({ sold: ["topor"], gold: 18 });
    expect(save.inventory).toEqual({ koszyk: 1, miecz: 1, przeszywanica: 1, ziola: 3 });
    // The axe went to Boruta: the weapon slot stays empty, the armour is worn again.
    expect(save.equipment).toEqual({ armour: "przeszywanica" });
    // 37 taken, half (rounded down) back; only once.
    expect(save.player.gold).toBe(18);
    expect(returnConfiscated(save)).toEqual({ sold: [], gold: 0 });
    expect(save.player.gold).toBe(18);
  });

  it("lets the player buy back what Boruta holds, once each", () => {
    const save = carrying();
    confiscate(save, new Set(["topor", "luk"]));
    expect(buyBack(save, "topor")).toBe(false); // not before the heist
    returnConfiscated(save);
    expect(soldItems(save)).toEqual(["topor"]);
    expect(buyBack(save, "luk")).toBe(false); // he never had a bow
    expect(buyBack(save, "topor")).toBe(true);
    expect(save.inventory.topor).toBe(1);
    expect(soldItems(save)).toEqual([]);
    expect(buyBack(save, "topor")).toBe(false);
  });

  it("fights with bare fists while the weapons are taken", () => {
    const save = carrying();
    save.inventory.luk = 1;
    confiscate(save, new Set());
    const setup = buildBattleSetup("zboj", save, []);
    expect(setup.player.weapons.map((weapon) => weapon.id)).toEqual(["piesci"]);
    returnConfiscated(save);
    expect(buildBattleSetup("zboj", save, []).player.weapons.map((weapon) => weapon.id)).toEqual(["topor", "luk"]);
  });
});
