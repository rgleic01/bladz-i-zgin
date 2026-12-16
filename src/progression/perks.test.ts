import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { LEVELS } from "./content";
import {
  choosePerk,
  chosenPerks,
  isDraft,
  pendingOffer,
  perkEffects,
  perkHeal,
  perksFile,
  trialPerks,
  validatePerks,
  type PerksFile,
} from "./perks";

const NOW = 1_765_000_000_000;
const xpFor = (level: number): number => LEVELS.find((row) => row.level === level)!.xp;

/** A filled-in copy of the real file (placeholders replaced), so offers are live. */
function ready(): PerksFile {
  const file = structuredClone(perksFile);
  for (const key of Object.keys(file.labels)) file.labels[key] = key === "level" ? "L{level}" : key;
  for (const perk of file.perks) {
    perk.name = perk.nameEn;
    perk.description = perk.descriptionEn;
  }
  return file;
}

function saveAt(level: number) {
  const save = newSave(NOW);
  save.player.xp = xpFor(level);
  return save;
}

describe("content/perks.json", () => {
  it("is valid", () => {
    expect(validatePerks(perksFile)).toEqual([]);
  });

  it("offers one pair on every even level up to the top level", () => {
    const top = LEVELS.length;
    expect(perksFile.offers.map((offer) => offer.level)).toEqual(Array.from({ length: Math.floor(top / 2) }, (_, i) => 2 * (i + 1)));
  });

  it("offers nothing while it is a draft", () => {
    if (!isDraft(perksFile)) return;
    expect(pendingOffer(saveAt(10))).toBeUndefined();
  });
});

describe("validatePerks", () => {
  it("finds broken content", () => {
    const file = ready();
    file.perks[0]!.effect = { bonus: { defence: 1 } };
    file.perks[1]!.effect = { weaknessDamage: 3 } as never;
    file.perks[2]!.effect = { luck: 1 } as never;
    file.perks[3]!.id = file.perks[4]!.id;
    file.offers[1] = { level: 3, perks: ["weak-spot", "nope"] as [string, string] };
    const errors = validatePerks(file).join("\n");
    expect(errors).toMatch(/no defence perks/);
    expect(errors).toMatch(/bad weaknessDamage/);
    expect(errors).toMatch(/unknown effect luck/);
    expect(errors).toMatch(/missing or repeated/);
    expect(errors).toMatch(/levels must be even/);
    expect(errors).toMatch(/unknown perk nope/);
    expect(errors).toMatch(/offered twice/);
  });

  it("needs {level} in the level label once the Polish is in", () => {
    const file = ready();
    file.labels.level = "Poziom";
    expect(validatePerks(file).join()).toMatch(/must contain \{level\}/);
  });
});

describe("choices", () => {
  it("offers nothing before level 2", () => {
    expect(pendingOffer(saveAt(1), ready())).toBeUndefined();
  });

  it("offers every passed level in order, and only perks of the pending offer can be chosen", () => {
    const file = ready();
    const save = saveAt(7); // offers at 2, 4 and 6 are waiting
    expect(pendingOffer(save, file)?.level).toBe(2);
    expect(choosePerk(save, "deep-breath", NOW, file)).toBe(false); // level 4's, not yet
    expect(choosePerk(save, "patient-ear", NOW, file)).toBe(true);
    expect(pendingOffer(save, file)?.level).toBe(4);
    expect(choosePerk(save, "deep-breath", NOW + 1, file)).toBe(true);
    expect(choosePerk(save, "steady-flame", NOW + 2, file)).toBe(false); // the other one is gone
    expect(pendingOffer(save, file)?.level).toBe(6);
    expect(choosePerk(save, "finishing-blow", NOW + 3, file)).toBe(true);
    expect(pendingOffer(save, file)).toBeUndefined();
    expect(chosenPerks(save, file).map((perk) => perk.id)).toEqual(["patient-ear", "deep-breath", "finishing-blow"]);
  });

  it("sums effects", () => {
    const file = ready();
    const save = saveAt(10);
    for (const id of ["weak-spot", "steady-flame", "finishing-blow", "thick-blood", "second-wick"]) save.perks[id] = NOW;
    const effects = perkEffects(save, file);
    expect(effects.weaknessDamage).toBe(0.15);
    expect(effects.brokenDamage).toBe(0.25);
    expect(effects.freeTranscript).toBe(2);
    expect(effects.bonus).toEqual({ maxHp: 8, attack: 0, defence: 0, speed: 0 });
    expect(effects.questMoney).toBe(0);
    expect(perkHeal(15, 0.3)).toBe(20);
  });

  it("adds hearts and free looks only to trials perks apply to (never the gate, Nawia or practice)", () => {
    const file = ready();
    const save = saveAt(4);
    save.perks["patient-ear"] = NOW;
    save.perks["steady-flame"] = NOW;
    expect(trialPerks(save, true, file)).toEqual({ extraHearts: 1, freeReveals: 1 });
    expect(trialPerks(save, false, file)).toEqual({ extraHearts: 0, freeReveals: 0 });
  });
});
