import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { bargainReady, debtFlag, payRansom, payWord, welesPrice, welesTakes, wordStakes, type BargainContent } from "./bargain";
import { deathContent } from "./content";

const NOW = 1_765_000_000_000;
const FIRE = ["ogień", "pochodnia", "ognisko", "płonąć", "węgiel", "gasnąć / zgasnąć", "żarzyć się"];

function save(inscribed: string[]) {
  const s = newSave(NOW);
  for (const lemma of inscribed) {
    s.codex.inscribed[lemma] = NOW - 10;
    s.words[lemma] = { box: 4, due: NOW + 1e9, seen: 5, correct: 4, wrong: 0, lastSeen: NOW - 10 };
  }
  return s;
}

describe("Weles's ransom", () => {
  it("costs 1, then 2, then 3 words in an area, never more; other areas start at 1", () => {
    const s = save(["mgła", "las", "bagno", "dąb"]);
    expect(welesPrice(s, 1, 3)).toBe(1);
    payRansom(s, ["mgła"], 1, NOW);
    expect(welesPrice(s, 1, 3)).toBe(2);
    payRansom(s, ["las", "bagno"], 1, NOW);
    payRansom(s, ["dąb"], 1, NOW);
    expect(welesPrice(s, 1, 3)).toBe(3);
    expect(s.flags[debtFlag(1)]).toBe(3);
    expect(welesPrice(s, 2, 3)).toBe(1);
  });

  it("takes the words that hurt most: a finished Księga set first, then the letter, then the rest", () => {
    // „mgła” is a key word of the letter (reviewed content); the Ogień set is complete here; „dąb” is neither.
    const s = save([...FIRE, "mgła", "dąb"]);
    const takes = welesTakes(s, 2, () => 0.5);
    for (const lemma of takes) expect(FIRE).toContain(lemma);
    const partial = save(["ogień", "mgła", "dąb"]);
    expect(welesTakes(partial, 1, () => 0.5)).toEqual(["mgła"]);
    expect(welesTakes(save([]), 3, Math.random)).toEqual([]);
    expect(welesTakes(save(["dąb"]), 3, Math.random)).toEqual(["dąb"]);
  });

  it("paying a ransom takes every word out of the codex and resets it", () => {
    const s = save(["mgła", "las"]);
    payRansom(s, ["mgła", "las"], 1, NOW);
    expect(Object.keys(s.codex.inscribed)).toEqual([]);
    expect(s.words["mgła"]).toMatchObject({ box: 0, due: NOW, correct: 4, seen: 5 });
    expect(payWord(s, "mgła", NOW)).toBe(false);
  });

  it("names what a word is worth: the letter, its Księga set, a spell it would break", () => {
    expect(wordStakes(save([]), "mgła").inLetter).toBe(true);
    expect(wordStakes(save(FIRE), "ogień").bookSet).toMatchObject({ id: "a1-set-1", complete: true });
    expect(wordStakes(save(["ogień"]), "ogień").bookSet?.complete).toBe(false);
  });

  it("stays hidden while its content has placeholders", () => {
    const draft = { reviewed: false, maxPrice: 3, offer: [{ voice: "creature", text: "TODO_PL", en: "" }], taken: [], labels: {} } as unknown as BargainContent;
    expect(bargainReady(draft)).toBe(false);
    expect(bargainReady(undefined)).toBe(false);
    expect(bargainReady({ ...draft, offer: [{ voice: "creature", text: "Tak.", en: "Yes." }] })).toBe(true);
  });

  it("ignores the _spec when checking for placeholders", () => {
    const filled = { maxPrice: 3, offer: [{ voice: "creature", text: "Tak.", en: "Yes." }], taken: [], labels: { accept: "Tak" } } as unknown as BargainContent;
    expect(bargainReady({ ...filled, _spec: { what: "Shown once this block has no TODO_PL." } } as BargainContent)).toBe(true);
  });

  // Rob's ransom text (2026-12-16) is still to come: offer, taken, accept, refuse and takes are TODO_PL.
  // Unskip when content/death.json's bargain is filled in.
  it.skip("the real death.json bargain is ready", () => {
    expect(bargainReady(deathContent.bargain)).toBe(true);
  });

  it("has a content block with the fields the panel needs", () => {
    const bargain = deathContent.bargain!;
    expect(bargain.maxPrice).toBe(3);
    expect(bargain.offer.length).toBeGreaterThanOrEqual(1);
    expect(bargain.taken.length).toBeGreaterThanOrEqual(1);
    for (const key of ["accept", "refuse", "takes", "inLetter", "inBook", "breaksSpell", "wokeUp"] as const) {
      expect(typeof bargain.labels[key], key).toBe("string");
    }
  });
});
