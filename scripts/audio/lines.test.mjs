import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { audioFileName, collectLines } from "./lines.mjs";

const root = join(import.meta.dirname, "..", "..");
const lines = collectLines(join(root, "content"));
const voices = JSON.parse(readFileSync(join(root, "content", "voices.json"), "utf8")).voices;

describe("voiced lines", () => {
  it("finds the lines of every kind of content", () => {
    expect(lines.length).toBeGreaterThan(400);
    const sources = new Set(lines.flatMap((line) => line.sources));
    for (const file of ["area1/npcs.json", "area1/quests.json", "area1/gate.json", "area1/listening/a.json", "death.json"]) {
      expect(sources.has(file), file).toBe(true);
    }
  });

  it("skips TODO_PL placeholders in content skeletons", () => {
    expect(lines.some((line) => line.text.includes("TODO_PL"))).toBe(false);
  });

  it("uses only voices that content/voices.json defines", () => {
    const unknown = [...new Set(lines.map((line) => line.voice))].filter((voice) => !voices[voice]);
    expect(unknown).toEqual([]);
  });

  it("names files by text and voice settings", () => {
    const line = { voice: "man", text: "Dzień dobry." };
    const settings = { name: "x", pitch: 0 };
    expect(audioFileName(line, settings)).toMatch(/^man-[0-9a-f]{16}\.mp3$/);
    expect(audioFileName(line, settings)).toBe(audioFileName({ ...line }, { ...settings }));
    expect(audioFileName({ ...line, text: "Dzień dobry!" }, settings)).not.toBe(audioFileName(line, settings));
    expect(audioFileName(line, { ...settings, pitch: 2 })).not.toBe(audioFileName(line, settings));
  });

  it("has a file for every manifest entry, once audio is generated", () => {
    const manifestPath = join(root, "public", "audio", "manifest.json");
    if (!existsSync(manifestPath)) return;
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const missing = Object.values(manifest.files).filter((file) => !existsSync(join(root, "public", "audio", file)));
    expect(missing).toEqual([]);
  });
});
