import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { audioFileName, collectLines, echoParts, FAST_PACE, fastPaceFor, lineSettings, MUFFLE_FILTER, muffleFilter, speechInput, spokenText } from "./lines.mjs";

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

  it("uses the Area 5 line fields as the brief says: a mountain echo never fast or dictated, standard Polish that differs", () => {
    const problems = [];
    const visit = (value, file, dictation) => {
      if (Array.isArray(value)) return value.forEach((item) => visit(item, file, dictation));
      if (!value || typeof value !== "object") return;
      const inDictation = dictation || value.format === "dictation" || value.type === "dictation";
      if (typeof value.voice === "string" && typeof value.text === "string") {
        const where = `${file}: ${value.id ?? value.text}`;
        if (value.echo !== undefined && value.echo !== "mountain") problems.push(`${where}: echo must be "mountain"`);
        if (value.echo && value.pace === "fast") problems.push(`${where}: a mountain echo is never fast`);
        if (value.echo && inDictation) problems.push(`${where}: no mountain echo on a dictation line`);
        if (value.standard !== undefined && (typeof value.standard !== "string" || !value.standard.trim() || value.standard === value.text)) {
          problems.push(`${where}: standard must be the line in standard Polish, different from the text`);
        }
      }
      for (const [key, child] of Object.entries(value)) if (!key.startsWith("_")) visit(child, file, inDictation);
    };
    const walkDir = (dir) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) { if (name !== "maps") walkDir(path); }
        else if (name.endsWith(".json")) visit(JSON.parse(readFileSync(path, "utf8")), path.slice(root.length + 1), false);
      }
    };
    walkDir(join(root, "content"));
    expect(problems).toEqual([]);
  });

  it("uses only voices that content/voices.json defines", () => {
    const unknown = [...new Set(lines.map((line) => line.voice))].filter((voice) => !voices[voice]);
    expect(unknown).toEqual([]);
  });

  it("voices an echo around its gap and muffles the line under its own file name (Powrót)", () => {
    expect(spokenText("Zostawiłam ___ przy studni.")).toBe("Zostawiłam ___ przy studni.");
    expect(echoParts("Zostawiłam ___ przy studni.")).toEqual(["Zostawiłam…", "przy studni."]);
    expect(echoParts("Wszyscy patrzą na ___, a on milczy.")).toEqual(["Wszyscy patrzą na…", "a on milczy."]);
    expect(echoParts("Przecież ja nie mam ___.")).toEqual(["Przecież ja nie mam…", ""]);
    expect(echoParts("___ stoi pod oknem.")).toEqual(["", "stoi pod oknem."]);
    const settings = { name: "pl-PL-Chirp3-HD-Aoede" };
    const line = { voice: "woman", text: "Zostawiłam wiadro przy studni." };
    expect(audioFileName({ ...line, muffled: true }, settings)).not.toBe(audioFileName(line, settings));
    expect(audioFileName({ ...line, muffled: false }, settings)).toBe(audioFileName(line, settings));
    expect(MUFFLE_FILTER).toMatch(/lowpass/);
    // Any line with a gap in content is collected as muffled.
    for (const found of lines.filter((entry) => entry.text.includes("___"))) expect(found.muffled, found.text).toBe(true);
    // A distant (much older) echo sounds different from an ordinary one, and its lines are collected as distant.
    expect(audioFileName({ ...line, muffled: "distant" }, settings)).not.toBe(audioFileName({ ...line, muffled: true }, settings));
    expect(muffleFilter("distant")).toMatch(/highpass/);
    expect(muffleFilter(false)).toBeUndefined();
    const distant = lines.filter((entry) => entry.muffled === "distant");
    expect(distant.length).toBeGreaterThan(0);
    for (const found of distant) expect(found.sources).toContain("area4-powrot/quests.json");
    // The mountain echo (Area 5) has its own sound and file, and only shapes lines that ask for it.
    expect(muffleFilter("mountain")).toMatch(/aecho/);
    expect(muffleFilter("mountain")).not.toMatch(/lowpass/);
    expect(audioFileName({ ...line, muffled: "mountain" }, settings)).not.toBe(audioFileName(line, settings));
    expect(audioFileName({ ...line, muffled: "mountain" }, settings)).not.toBe(audioFileName({ ...line, muffled: true }, settings));
  });

  it("renders a fast line quicker, under its own file name, and leaves other lines alone", () => {
    const settings = { name: "x", speakingRate: 1.05 };
    const line = { voice: "man", text: "No to co, idziemy?" };
    expect(lineSettings(line, settings)).toBe(settings);
    expect(lineSettings({ ...line, fast: FAST_PACE[4] }, settings).speakingRate).toBeCloseTo(1.05 * FAST_PACE[4], 2);
    expect(audioFileName({ ...line, fast: FAST_PACE[4] }, settings)).not.toBe(audioFileName(line, settings));
  });

  it("speeds fast lines up gently by area, never past 1.2 and never below the voice's own rate", () => {
    expect(fastPaceFor("area4/listening/a.json")).toBe(1.1);
    expect(fastPaceFor("area5/gate.json")).toBe(1.15);
    expect(fastPaceFor("area6/quests.json")).toBe(1.2);
    expect(fastPaceFor("battle.json")).toBe(1.1);
    const line = { voice: "sroka", text: "Weź nie żartuj.", fast: 1.2 };
    expect(lineSettings(line, { speakingRate: 1.12 }).speakingRate).toBe(1.2);
    expect(lineSettings(line, { speakingRate: 1.25 }).speakingRate).toBe(1.25);
    expect(lineSettings({ ...line, fast: 1.1 }, { speakingRate: 0.9 }).speakingRate).toBe(0.99);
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

describe("spoken text (pronunciation fixes, recording only)", () => {
  const rules = [
    { find: "(^|[\\s„(])Hm([.,!?…\\s]|$)", say: "$1Hmm$2" },
    { find: "zanim… zanim…", say: "zanim… [pause long] zanim…" },
  ];

  it("applies the rules to whole words only", () => {
    expect(spokenText("Hm. Licho nie śpi.", rules)).toBe("Hmm. Licho nie śpi.");
    expect(spokenText("Ohm. Hmm, a Hmmm", rules)).toBe("Ohm. Hmm, a Hmmm");
    expect(spokenText("Wróć do domu, zanim… zanim…", rules)).toBe("Wróć do domu, zanim… [pause long] zanim…");
  });

  it("sends pause marks as markup to Chirp 3 HD voices and as SSML breaks to others", () => {
    expect(speechInput("Tak.", "pl-PL-Chirp3-HD-Sulafat")).toEqual({ text: "Tak." });
    expect(speechInput("A [pause long] b", "pl-PL-Chirp3-HD-Sulafat")).toEqual({ markup: "A [pause long] b" });
    expect(speechInput("A & [pause short] b", "pl-PL-Wavenet-F")).toEqual({ ssml: '<speak>A &amp; <break time="300ms"/> b</speak>' });
  });

  it("keeps a line's file name unless what is said changes", () => {
    const line = { voice: "man", text: "Tak." };
    expect(audioFileName(line, { name: "x" }, "Tak.")).toBe(audioFileName(line, { name: "x" }));
    expect(audioFileName(line, { name: "x" }, "[pause short] Tak.")).not.toBe(audioFileName(line, { name: "x" }));
  });
});

describe("inscriptions", () => {
  it("voices an inscription whole, every worn ending filled with its answer", async () => {
    const { inscriptionText } = await import("./lines.mjs");
    const inscription = { voice: "mscislaw", text: "pod przełęcz{1} na rozkaz pan{2}", gaps: [{ answer: "ą" }, { answer: "a" }] };
    expect(inscriptionText(inscription)).toBe("pod przełęczą na rozkaz pana");
    expect(inscriptionText({ voice: "man", text: "Bez {1} luk" })).toBe("Bez {1} luk");
  });
});
