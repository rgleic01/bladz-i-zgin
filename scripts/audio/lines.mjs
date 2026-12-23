// Finds every voiced line in /content and names its audio file.
// Shared by generate.mjs and its tests. Plain JS so Node runs it without a build step.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/** Bump to regenerate every file (e.g. after changing how audio is requested). */
export const AUDIO_FORMAT = 1;

/** How much faster a line marked `"pace": "fast"` is spoken (Area 4: the port, the smugglers, Sroka at speed). */
export const FAST_PACE = 1.2;

/** Folders under /content that hold no voiced lines. */
const SKIP_DIRS = new Set(["maps"]);

function jsonFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIP_DIRS.has(name) ? [] : jsonFiles(path);
    return name.endsWith(".json") ? [path] : [];
  });
}

/** A voiced line is any object with a string `voice` and a non-empty string `text` (not a TODO_PL placeholder). */
function walk(value, found, source) {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, found, source);
  } else if (value && typeof value === "object") {
    // Placeholders ("TODO_PL") in content skeletons are not voiced.
    if (typeof value.voice === "string" && typeof value.text === "string" && value.text.trim() && !value.text.includes("TODO_PL")) {
      found.push({ voice: value.voice, text: value.text, source, fast: value.pace === "fast" });
    }
    for (const [key, child] of Object.entries(value)) if (!key.startsWith("_")) walk(child, found, source);
  }
}

/** The manifest key the game looks a line up by. */
export function lineKey(voice, text) {
  return `${voice}|${text}`;
}

/** Every distinct (voice, text) pair in /content, sorted by key; `sources` lists the files it appears in. */
export function collectLines(contentDir) {
  const found = [];
  for (const path of jsonFiles(contentDir)) {
    walk(JSON.parse(readFileSync(path, "utf8")), found, relative(contentDir, path));
  }
  const byKey = new Map();
  for (const line of found) {
    const key = lineKey(line.voice, line.text);
    const entry = byKey.get(key) ?? { key, voice: line.voice, text: line.text, sources: [], fast: false };
    if (!entry.sources.includes(line.source)) entry.sources.push(line.source);
    // The game finds a recording by voice and text, so one line has one pace: fast if any copy says so.
    entry.fast ||= line.fast;
    byKey.set(key, entry);
  }
  return [...byKey.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/**
 * File name for a line: a hash of its text and everything that shapes the sound
 * (the voice's settings, the format version). Change any of them and the line is
 * generated again under a new name; the old file becomes unused and is removed.
 */
export function audioFileName(line, voiceSettings, spoken = line.text) {
  voiceSettings = lineSettings(line, voiceSettings);
  // What is said joins the hash only when it differs from the text, so other lines keep their files.
  const said = spoken === line.text ? [] : [spoken];
  const hash = createHash("sha256").update(JSON.stringify([AUDIO_FORMAT, voiceSettings, line.text, ...said])).digest("hex");
  return `${line.voice}-${hash.slice(0, 16)}.mp3`;
}

/**
 * What the voice says for a line: content/voices.json `spoken` rules (regex `find` → `say`) applied to
 * its text. The shown text stays as written; only the recording changes (e.g. „Hm” read as „harcmistrz”).
 * `say` may hold pause marks: [pause short], [pause], [pause long].
 */
export function spokenText(text, rules = []) {
  return rules.reduce((said, rule) => said.replace(new RegExp(rule.find, "gu"), rule.say), text);
}

/** The request input for a text: pause marks go as markup (Chirp 3 HD voices) or SSML breaks (others). */
export function speechInput(spoken, voiceName) {
  if (!/\[pause( short| long)?\]/.test(spoken)) return { text: spoken };
  if (/Chirp3-HD/.test(voiceName)) return { markup: spoken };
  const ms = { "": 600, " short": 300, " long": 1200 };
  const escaped = spoken.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return { ssml: `<speak>${escaped.replace(/\[pause( short| long)?\]/g, (_, size = "") => `<break time="${ms[size]}ms"/>`)}</speak>` };
}

/** The voice settings a line is rendered with: a fast line speaks FAST_PACE times quicker. */
export function lineSettings(line, voiceSettings) {
  if (!line.fast) return voiceSettings;
  return { ...voiceSettings, speakingRate: Math.round((voiceSettings.speakingRate ?? 1) * FAST_PACE * 100) / 100 };
}
