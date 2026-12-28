// Finds every voiced line in /content and names its audio file.
// Shared by generate.mjs and its tests. Plain JS so Node runs it without a build step.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/** Bump to regenerate every file (e.g. after changing how audio is requested). */
export const AUDIO_FORMAT = 1;

/**
 * How much faster a line marked `"pace": "fast"` is spoken, by the area folder it sits in: the climb to
 * the game's top speed is gentle (Rob, 2026-12-23: the final level is upper B2 at 1.2×). Lines outside an
 * area folder use Area 4's pace.
 */
export const FAST_PACE = { 4: 1.1, 5: 1.15, 6: 1.2 };
/** No fast line is spoken quicker than this, whatever its voice's own rate (Sroka's is already 1.12). */
export const MAX_FAST_RATE = 1.2;

/** The fast multiplier for a content path (content/area<N>/…); areas before 4 use Area 4's. */
export function fastPaceFor(source) {
  const area = Number(/^area(\d+)\//.exec(source.replaceAll("\\", "/"))?.[1]);
  return FAST_PACE[Math.min(6, Math.max(4, area || 4))];
}

/**
 * Powrót: voices in the swallowed village come through the mist. A line marked `"muffled": true`, and every line
 * holding an echo's gap ("___", the word the mist took), is rendered through this ffmpeg filter: the top end cut,
 * a short cold echo. The gap is not left to the voice (some voices barely pause at a break): the parts before and
 * after it are voiced separately and joined by ECHO_GAP_SOUND, 1.1 s of faint wind, the same in every voice.
 */
export const ECHO_GAP = "___";
export const MUFFLE_FILTER = "lowpass=f=2600,lowpass=f=3400,aecho=0.8:0.5:70|140:0.3|0.15,volume=2.0";
/**
 * `"muffled": "distant"`: an echo much older than the rest (Powrót's 25-year-old one): thinner (the body cut away
 * below 400 Hz, the top lower still), further off (quieter, longer and more echoes).
 */
export const DISTANT_FILTER = "highpass=f=400,highpass=f=300,lowpass=f=1900,lowpass=f=2500,aecho=0.8:0.6:110|240|400:0.35|0.22|0.12,volume=2.8";

/**
 * `"echo": "mountain"` (Area 5): a line called across a valley. The voice stays clear; silence is padded on, and the
 * rock gives the end of it back twice, later and fainter. Collected as `muffled: "mountain"` so it shares the
 * muffle's path through ffmpeg; a line that is also muffled stays muffled (the mist wins).
 */
export const MOUNTAIN_FILTER = "apad=pad_dur=1.5,aecho=0.9:0.85:650|1300:0.3|0.13";

/** The ffmpeg filter for a collected line's `muffled` (true, "distant" or "mountain"); undefined for a plain line. */
export function muffleFilter(muffled) {
  return muffled === "distant" ? DISTANT_FILTER : muffled === "mountain" ? MOUNTAIN_FILTER : muffled ? MUFFLE_FILTER : undefined;
}

/** Which sound wins when copies of one line ask for different ones: distant, then muffled, then the mountain echo. */
const SOUND_RANK = { distant: 3, true: 2, mountain: 1, false: 0 };
function louderSound(a, b) {
  return SOUND_RANK[String(a)] >= SOUND_RANK[String(b)] ? a : b;
}

/** A content line's sound, as collected: "distant", true (muffled, or an echo's gap), "mountain" or false. */
function soundOf(value) {
  if (value.muffled === "distant") return "distant";
  if (value.muffled === true || value.text.includes(ECHO_GAP)) return true;
  return value.echo === "mountain" ? "mountain" : false;
}
export const ECHO_GAP_SECONDS = 1.1;
export const ECHO_GAP_SOUND = `anoisesrc=color=brown:amplitude=0.05:r=24000:d=${ECHO_GAP_SECONDS},lowpass=f=600,afade=t=in:d=0.35,afade=t=out:st=${ECHO_GAP_SECONDS - 0.4}:d=0.4`;

/**
 * An echo line's spoken text split at the gap: what is said before it (ending in „…”, so the voice trails off
 * instead of closing the sentence) and after it (leading punctuation dropped; empty when the gap ends the line).
 */
export function echoParts(spoken) {
  const at = spoken.indexOf(ECHO_GAP);
  const before = spoken.slice(0, at).trimEnd();
  const after = spoken.slice(at + ECHO_GAP.length).replace(/^[\s,.;:!?…]+/u, "");
  return [before ? `${before}…` : "", /[\p{L}\d]/u.test(after) ? after : ""];
}

/** Folders under /content that hold no voiced lines. */
const SKIP_DIRS = new Set(["maps"]);

function jsonFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return SKIP_DIRS.has(name) ? [] : jsonFiles(path);
    return name.endsWith(".json") ? [path] : [];
  });
}

/**
 * An inscription (content/area<N>/inscriptions.json) marks worn endings {1}, {2}… in its text; the voice reads it
 * whole, every gap filled with its answer (as src/codex/inscription.ts solvedText). Any other line is its text.
 */
export function inscriptionText(value) {
  if (!Array.isArray(value.gaps)) return value.text;
  return value.text.replace(/\{(\d+)\}/g, (mark, n) => value.gaps[Number(n) - 1]?.answer ?? mark);
}

/** A voiced line is any object with a string `voice` and a non-empty string `text` (not a TODO_PL placeholder). */
function walk(value, found, source) {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, found, source);
  } else if (value && typeof value === "object") {
    // Placeholders ("TODO_PL") in content skeletons are not voiced.
    if (typeof value.voice === "string" && typeof value.text === "string" && value.text.trim() && !value.text.includes("TODO_PL")) {
      found.push({
        voice: value.voice,
        text: inscriptionText(value),
        source,
        fast: value.pace === "fast" ? fastPaceFor(source) : 0,
        muffled: soundOf(value),
      });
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
    const entry = byKey.get(key) ?? { key, voice: line.voice, text: line.text, sources: [], fast: 0, muffled: false };
    if (!entry.sources.includes(line.source)) entry.sources.push(line.source);
    // The game finds a recording by voice and text, so one line has one pace: the fastest any copy asks for.
    entry.fast = Math.max(entry.fast, line.fast);
    // Likewise one sound: the strongest any copy asks for.
    entry.muffled = louderSound(entry.muffled, line.muffled);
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
  // The muffle joins the hash only for muffled lines, so every other line keeps its file.
  const filter = muffleFilter(line.muffled);
  const effect = [...(filter ? [filter] : []), ...(line.text.includes(ECHO_GAP) ? [ECHO_GAP_SOUND] : [])];
  const hash = createHash("sha256").update(JSON.stringify([AUDIO_FORMAT, voiceSettings, line.text, ...said, ...effect])).digest("hex");
  return `${line.voice}-${hash.slice(0, 16)}.mp3`;
}

/**
 * What the voice says for a line: content/voices.json `spoken` rules (regex `find` → `say`) applied to
 * its text. The shown text stays as written; only the recording changes (e.g. „Hm” read as „harcmistrz”).
 * `say` may hold pause marks: [pause short], [pause], [pause long]. An echo's gap stays in (see echoParts).
 */
export function spokenText(text, rules = []) {
  return rules.reduce((line, rule) => line.replace(new RegExp(rule.find, "gu"), rule.say), text);
}

/** The request input for a text: pause marks go as markup (Chirp 3 HD voices) or SSML breaks (others). */
export function speechInput(spoken, voiceName) {
  if (!/\[pause( short| long)?\]/.test(spoken)) return { text: spoken };
  if (/Chirp3-HD/.test(voiceName)) return { markup: spoken };
  const ms = { "": 600, " short": 300, " long": 1200 };
  const escaped = spoken.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return { ssml: `<speak>${escaped.replace(/\[pause( short| long)?\]/g, (_, size = "") => `<break time="${ms[size]}ms"/>`)}</speak>` };
}

/**
 * The voice settings a line is rendered with: a fast line (`fast` = its area's multiplier) speaks that much
 * quicker, capped at MAX_FAST_RATE but never slower than the voice's own rate.
 */
export function lineSettings(line, voiceSettings) {
  if (!line.fast) return voiceSettings;
  const base = voiceSettings.speakingRate ?? 1;
  const rate = Math.max(base, Math.min(base * (line.fast === true ? FAST_PACE[4] : line.fast), MAX_FAST_RATE));
  return { ...voiceSettings, speakingRate: Math.round(rate * 100) / 100 };
}
