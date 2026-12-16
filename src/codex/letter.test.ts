import { describe, expect, it } from "vitest";
import { areaLemmas } from "../words/catalog";
import { newSave } from "../state/save";
import { isDraft, letter, letterView, scramble, tokenize, validateLetter, type LetterFile } from "./letter";

const NOW = 1_765_000_000_000;

/**
 * A fixture letter. Its text is test data, not game content: short, invented sentences that
 * exercise every rule (given line, key and frame words, a locked line, the finale).
 */
function fixture(): LetterFile {
  return {
    reviewed: false,
    item: "list-matki",
    itemName: "List",
    itemDescription: "x",
    frameShare: 0.5,
    labels: { title: "t", percent: "List: {n}%", read: "r", toast: "x", hint: "h", lineEn: "e" },
    lines: [
      { id: "l01", text: "Wróć do domu, zanim…", en: "Come home, before…", given: true },
      { id: "l02", text: "Mgła idzie przez las i bagno.", en: "Mist goes through the forest and the bog." },
      { id: "l03", text: "Zamek czeka.", en: "The castle waits.", lockedUntil: "a4-letter-turns" },
      { id: "l04", text: "Wróć, synku!", en: "Come back, son!" },
    ],
    words: { Mgła: "mgła", las: "las", bagno: "bagno", Zamek: "zamek", "Wróć": "wracać / wrócić", synku: "syn" },
    areas: { mgła: 1, las: 1, bagno: 2, zamek: 4, "wracać / wrócić": 1, syn: 6 },
    finale: "synku",
    signature: "Twoja matka",
  };
}

function state(inscribed: string[], flags: Record<string, boolean> = {}, seenAt = 0) {
  const save = newSave(NOW);
  for (const lemma of inscribed) save.codex.inscribed[lemma] = NOW;
  save.codex.letterSeenAt = seenAt;
  Object.assign(save.flags, flags);
  return save;
}

const shownText = (view: ReturnType<typeof letterView>, line: number): string[] =>
  view.lines[line]!.tokens.flatMap((t) => (t.word && t.shown ? [t.text] : []));

describe("letter tokens", () => {
  it("splits words from punctuation and maps key words case-insensitively", () => {
    const tokens = tokenize(fixture(), "Mgła idzie, mgła!", false);
    expect(tokens.map((t) => t.text)).toEqual(["Mgła", " ", "idzie", ", ", "mgła", "!"]);
    expect(tokens.filter((t) => t.word && t.lemma === "mgła")).toHaveLength(2);
  });

  it("marks only the last occurrence in the last line as the finale", () => {
    const tokens = tokenize(fixture(), "Wróć, synku!", true);
    expect(tokens.filter((t) => t.word && t.finale).map((t) => t.text)).toEqual(["synku"]);
  });

  it("scrambles to a stable stand-in of the same length", () => {
    expect(scramble("Bagno", 3)).toHaveLength(5);
    expect(scramble("Bagno", 3)).toBe(scramble("Bagno", 3));
    expect(scramble("Bagno", 3)).not.toBe("Bagno");
  });
});

describe("letterView", () => {
  it("starts with only the given line readable", () => {
    const view = letterView(fixture(), state([]));
    expect(shownText(view, 0)).toEqual(["Wróć", "do", "domu", "zanim"]);
    expect(shownText(view, 1)).toEqual([]);
    expect(view.shownWords).toBe(4);
    expect(view.totalWords).toBe(14);
    expect(view.percent).toBe(28);
  });

  it("shows inscribed key words, and frame words once half the line's key words are shown", () => {
    let view = letterView(fixture(), state(["mgła"]));
    expect(shownText(view, 1)).toEqual(["Mgła"]); // 1 of 3 < ceil(1.5) = 2
    view = letterView(fixture(), state(["mgła", "las"]));
    expect(shownText(view, 1)).toEqual(["Mgła", "idzie", "przez", "las", "i"]);
    expect(view.lines[1]!.complete).toBe(false);
  });

  it("keeps a locked line blurred until its flag is set", () => {
    expect(shownText(letterView(fixture(), state(["zamek"])), 2)).toEqual([]);
    expect(shownText(letterView(fixture(), state(["zamek"], { "a4-letter-turns": true })), 2)).toEqual(["Zamek", "czeka"]);
  });

  it("clears the finale only after every other word, and only then reaches 100%", () => {
    const all = ["mgła", "las", "bagno", "zamek", "wracać / wrócić", "syn"];
    let view = letterView(fixture(), state(all));
    expect(shownText(view, 3)).toEqual(["Wróć"]); // the locked line still hides words
    expect(view.percent).toBeLessThan(100);
    view = letterView(fixture(), state(all, { "a4-letter-turns": true }));
    expect(shownText(view, 3)).toEqual(["Wróć", "synku"]);
    expect(view.percent).toBe(100);
    view = letterView(fixture(), state(all.filter((l) => l !== "syn"), { "a4-letter-turns": true }));
    expect(shownText(view, 3)).toEqual(["Wróć"]); // its own lemma is needed too
  });

  it("marks words inscribed since the letter was last opened as new", () => {
    const save = state(["mgła", "las"], {}, NOW - 1);
    save.codex.inscribed.las = NOW - 5;
    const view = letterView(fixture(), save);
    const fresh = view.lines[1]!.tokens.flatMap((t) => (t.word && t.isNew ? [t.text] : []));
    expect(fresh).toEqual(["Mgła"]);
  });
});

describe("validateLetter", () => {
  const padded = (): LetterFile => {
    const f = fixture();
    // Pad line 2 to reach the minimum word count with repeated frame words.
    f.lines[1] = { ...f.lines[1]!, text: `${f.lines[1]!.text} ${"i ".repeat(100).trim()}.` };
    return f;
  };

  it("accepts a well-formed letter", () => {
    expect(validateLetter(padded())).toEqual([]);
  });

  it("finds broken content", () => {
    const f = padded();
    f.words.wilk = "Wilk ";
    f.lines[2] = { ...f.lines[2]!, text: "Czeka." };
    f.lines[3] = { ...f.lines[3]!, text: "Synku, wróć." };
    const onlyFinale = padded();
    onlyFinale.lines[3] = { ...onlyFinale.lines[3]!, text: "Idź, synku!" };
    expect(validateLetter(onlyFinale).join()).toMatch(/line l04 has no key word/);
    const errors = validateLetter(f).join("\n");
    expect(errors).toMatch(/„wilk” is not in the text/);
    expect(errors).toMatch(/„Wilk ” must be lowercase/);
    expect(errors).toMatch(/needs an area/);
    expect(errors).toMatch(/line l03 has no key word/);
    expect(errors).toMatch(/must end with the finale/);
    expect(validateLetter(fixture()).join()).toMatch(/expected 100–140/);
  });

  it("skips the content rules for a draft with placeholders", () => {
    const f = fixture();
    f.lines[3] = { ...f.lines[3]!, text: "TODO_PL" };
    expect(isDraft(f)).toBe(true);
    expect(validateLetter(f)).toEqual([]);
  });
});

describe("content/letter.json", () => {
  it("passes validation", () => {
    expect(validateLetter(letter)).toEqual([]);
  });

  it.skipIf(isDraft(letter))("uses only Area 1 lemmas that Area 1 content glosses", () => {
    const glossed = areaLemmas(1);
    const missing = Object.entries(letter.areas).filter(([lemma, area]) => area === 1 && !glossed.has(lemma));
    expect(missing).toEqual([]);
  });
});
