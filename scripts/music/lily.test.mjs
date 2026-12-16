import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lilyTempo, parseLily } from "./lily.mjs";

const midis = (source) => parseLily(source).map((note) => note.midi);

describe("parseLily", () => {
  it("reads \\relative pitches, moving to the nearest octave", () => {
    // c' = middle C (60); g below it is nearer than g above.
    expect(midis("\\relative c' { c4 g c e }")).toEqual([60, 55, 60, 64]);
    expect(midis("\\relative c'' { b4 b' a, }")).toEqual([71, 83, 69]);
  });

  it("reads sharps and flats, including as and es", () => {
    expect(midis("\\relative c' { fis4 bes as es }")).toEqual([66, 70, 68, 63]);
  });

  it("carries durations, dots, ties, tuplets and fermatas", () => {
    const notes = parseLily("\\relative c' { d2 e4. f8 g4~ g8 \\times 2/3 { a8 b c } d1\\fermata r4 }");
    expect(notes.map((note) => note.beats)).toEqual([2, 1.5, 0.5, 1.5, 1 / 3, 1 / 3, 1 / 3, 4, 1]);
    expect(notes[7].fermata).toBe(true);
    expect(notes[8].midi).toBeNull();
  });

  it("plays grace notes in almost no time", () => {
    const notes = parseLily("\\relative c'' { c4 \\acciaccatura d8 c8 }");
    expect(notes[1]).toMatchObject({ midi: 74, grace: true });
    expect(notes[1].beats).toBeLessThan(0.2);
  });

  it("reads the tempo mark", () => {
    expect(lilyTempo('\\tempo "Largo" 4 = 63')).toBe(63);
    expect(lilyTempo("\\tempo 8 = 120")).toBe(60);
  });

  it("parses every tune in content/music/tunes.json", () => {
    const { tunes } = JSON.parse(readFileSync(new URL("../../content/music/tunes.json", import.meta.url), "utf8"));
    for (const [id, tune] of Object.entries(tunes)) {
      const notes = parseLily(tune.lily);
      expect(notes.length, id).toBeGreaterThan(10);
      for (const note of notes) if (note.midi != null) expect(note.midi, id).toBeGreaterThan(40);
    }
  });
});
