import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { bargainCandidates, bargainReady, payWord, wordStakes, type BargainContent } from "./bargain";
import { deathContent } from "./content";

const NOW = 1_765_000_000_000;

function save(inscribed: string[]) {
  const s = newSave(NOW);
  for (const lemma of inscribed) {
    s.codex.inscribed[lemma] = NOW - 10;
    s.words[lemma] = { box: 4, due: NOW + 1e9, seen: 5, correct: 4, wrong: 0, lastSeen: NOW - 10 };
  }
  return s;
}

describe("Weles's bargain", () => {
  it("offers only inscribed words, at most n, and none without any", () => {
    const s = save(["mgła", "ogień", "las", "pochodnia"]);
    s.words.bagno = { box: 2, due: NOW, seen: 1, correct: 1, wrong: 0, lastSeen: NOW };
    const offered = bargainCandidates(s, 3, () => 0.3);
    expect(offered).toHaveLength(3);
    for (const lemma of offered) expect(s.codex.inscribed[lemma]).toBeDefined();
    expect(bargainCandidates(save([]), 3, Math.random)).toEqual([]);
  });

  it("takes the word: out of the codex, back to box 0 and due now; history kept", () => {
    const s = save(["mgła"]);
    expect(payWord(s, "Mgła", NOW)).toBe(true);
    expect(s.codex.inscribed["mgła"]).toBeUndefined();
    expect(s.words["mgła"]).toMatchObject({ box: 0, due: NOW, correct: 4, seen: 5 });
    expect(payWord(s, "mgła", NOW)).toBe(false);
  });

  it("names what a word is worth: the letter, its Księga set, a spell it would break", () => {
    // From the reviewed content: „mgła” is a key word of the letter; „ogień” is in the Ogień set.
    expect(wordStakes(save([]), "mgła").inLetter).toBe(true);
    const fire = ["ogień", "pochodnia", "ognisko", "płonąć", "węgiel", "gasnąć / zgasnąć", "żarzyć się"];
    const stakes = wordStakes(save(fire), "ogień");
    expect(stakes.bookSet).toMatchObject({ id: "a1-set-1", complete: true });
    expect(wordStakes(save(["ogień"]), "ogień").bookSet?.complete).toBe(false);
  });

  it("stays hidden while its content has placeholders", () => {
    const draft = { reviewed: false, choices: 3, offer: [{ voice: "creature", text: "TODO_PL", en: "" }], taken: [], labels: {} } as unknown as BargainContent;
    expect(bargainReady(draft)).toBe(false);
    expect(bargainReady(undefined)).toBe(false);
    expect(bargainReady({ ...draft, offer: [{ voice: "creature", text: "Tak.", en: "Yes." }] })).toBe(true);
  });

  it("has a content block with the fields the panel needs", () => {
    const bargain = deathContent.bargain!;
    expect(bargain.choices).toBeGreaterThanOrEqual(1);
    expect(bargain.offer.length).toBeGreaterThanOrEqual(1);
    expect(bargain.taken.length).toBeGreaterThanOrEqual(1);
    for (const key of ["trial", "bargain", "choose", "inLetter", "inBook", "breaksSpell", "back", "wokeUp"] as const) {
      expect(typeof bargain.labels[key], key).toBe("string");
    }
  });
});
