// Renders every voiced line in /content to public/audio/*.mp3 with Google Cloud
// Text-to-Speech, and writes public/audio/manifest.json ("voice|text" → file),
// which the game uses to find a line's audio. Setup and usage: docs/AUDIO.md.
//
//   npm run audio                      generate what's missing, remove unused files
//   npm run audio -- --dry-run         show what would happen; no requests, no changes
//   npm run audio -- --limit 5         generate at most 5 new files (try it out)
//   npm run audio -- --voice creature  only lines in that voice (combine with --limit)
//   npm run audio -- --list-voices     list Google's pl-PL voices
//   npm run audio -- --sample "Tekst"  render one text in every game voice to audio-samples/
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { audioFileName, AUDIO_FORMAT, collectLines, ECHO_GAP, ECHO_GAP_SOUND, echoParts, lineSettings, MUFFLE_FILTER, muffleFilter, speechInput, spokenText } from "./lines.mjs";

const root = join(import.meta.dirname, "..", "..");
const outDir = join(root, "public", "audio");
const sampleDir = join(root, "audio-samples");
const API = "https://texttospeech.googleapis.com/v1";
const CONCURRENCY = 4;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};

/** Reads KEY=value lines from .env (never committed). */
function loadEnv() {
  const path = join(root, ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

function apiKey() {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) {
    console.error("GOOGLE_TTS_API_KEY is not set. Put it in .env (see docs/AUDIO.md).");
    process.exit(1);
  }
  return key;
}

async function request(path, body) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(`${API}/${path}${path.includes("?") ? "&" : "?"}key=${encodeURIComponent(apiKey())}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.ok) return response.json();
    const message = await response.text();
    if ((response.status === 429 || response.status >= 500) && attempt < 5) {
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
      continue;
    }
    throw new Error(`Google TTS ${response.status}: ${message.slice(0, 500)}`);
  }
}

async function synthesize(text, settings, languageCode) {
  const { audioContent } = await request("text:synthesize", {
    input: speechInput(text, settings.name),
    voice: { languageCode, name: settings.name },
    // Chirp3-HD voices refuse any pitch parameter, so send pitch only when it is set.
    audioConfig: { audioEncoding: "MP3", speakingRate: settings.speakingRate ?? 1, ...(settings.pitch ? { pitch: settings.pitch } : {}) },
  });
  return Buffer.from(audioContent, "base64");
}

/**
 * A muffled line (Powrót) through MUFFLE_FILTER (needs ffmpeg on PATH). `parts` are MP3s joined in order;
 * `null` marks the echo gap, filled with ECHO_GAP_SOUND.
 */
function muffle(parts, name, filter = MUFFLE_FILTER) {
  const base = join(tmpdir(), `bladz-${process.pid}-${name}`);
  const output = `${base}.out.mp3`;
  const inputs = [];
  const labels = [];
  parts.forEach((mp3, index) => {
    if (mp3) {
      const path = `${base}.${index}.mp3`;
      writeFileSync(path, mp3);
      inputs.push("-i", path);
    } else inputs.push("-f", "lavfi", "-i", ECHO_GAP_SOUND);
    labels.push(`[${index}:a]aresample=24000,aformat=channel_layouts=mono[p${index}]`);
  });
  const join_ = `${labels.join(";")};${parts.map((_, index) => `[p${index}]`).join("")}concat=n=${parts.length}:v=0:a=1,${filter}[out]`;
  try {
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...inputs, "-filter_complex", join_, "-map", "[out]", "-codec:a", "libmp3lame", "-q:a", "4", output]);
    return readFileSync(output);
  } finally {
    parts.forEach((_, index) => rmSync(`${base}.${index}.mp3`, { force: true }));
    rmSync(output, { force: true });
  }
}

/** A line's recording: an echo line is voiced in two parts around its gap; a muffled line goes through the muffle. */
async function render(line, settings, languageCode) {
  if (line.spoken.includes(ECHO_GAP)) {
    const [before, after] = echoParts(line.spoken);
    const voiced = async (text) => (text ? synthesize(text, settings, languageCode) : undefined);
    const parts = [await voiced(before), null, await voiced(after)].filter((part) => part !== undefined);
    return muffle(parts, line.file, muffleFilter(line.muffled) ?? MUFFLE_FILTER);
  }
  const mp3 = await synthesize(line.spoken, settings, languageCode);
  return line.muffled ? muffle([mp3], line.file, muffleFilter(line.muffled)) : mp3;
}

/** Runs tasks with at most `limit` in flight. */
async function pool(items, limit, task) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await task(items[next++]);
  }));
}

async function main() {
  loadEnv();
  const config = JSON.parse(readFileSync(join(root, "content", "voices.json"), "utf8"));

  if (flag("--list-voices")) {
    const { voices } = await request(`voices?languageCode=${config.languageCode}`);
    for (const voice of voices) console.log(`${voice.name.padEnd(32)} ${voice.ssmlGender.padEnd(8)} ${voice.naturalSampleRateHertz} Hz`);
    return;
  }

  if (option("--sample")) {
    const text = option("--sample");
    mkdirSync(sampleDir, { recursive: true });
    for (const [voice, settings] of Object.entries(config.voices)) {
      writeFileSync(join(sampleDir, `${voice}.mp3`), await synthesize(text, settings, config.languageCode));
      console.log(`audio-samples/${voice}.mp3`);
    }
    return;
  }

  const lines = collectLines(join(root, "content"));
  const unknown = [...new Set(lines.map((line) => line.voice))].filter((voice) => !config.voices[voice]);
  if (unknown.length) throw new Error(`Voices missing from content/voices.json: ${unknown.join(", ")}`);

  mkdirSync(outDir, { recursive: true });
  const planned = lines.map((line) => {
    const spoken = spokenText(line.text, config.spoken);
    return { ...line, spoken, file: audioFileName(line, config.voices[line.voice], spoken) };
  });
  const onlyVoice = option("--voice");
  const rendered = planned.filter((line) => existsSync(join(outDir, line.file))).length;
  const missing = planned.filter((line) => !existsSync(join(outDir, line.file)) && (!onlyVoice || line.voice === onlyVoice));
  const limit = option("--limit") ? Number(option("--limit")) : Infinity;
  const toMake = missing.slice(0, limit);
  const characters = toMake.reduce((sum, line) => sum + line.text.length, 0);
  console.log(`${lines.length} lines: ${rendered} already rendered, ${toMake.length} to generate now${onlyVoice ? ` (voice ${onlyVoice})` : ""} (${characters} characters).`);

  if (flag("--dry-run")) {
    for (const line of toMake.slice(0, 20)) console.log(`  + ${line.file}  ${line.text.slice(0, 60)}`);
    return;
  }

  let done = 0;
  await pool(toMake, CONCURRENCY, async (line) => {
    writeFileSync(join(outDir, line.file), await render(line, lineSettings(line, config.voices[line.voice]), config.languageCode));
    done += 1;
    if (done % 25 === 0 || done === toMake.length) console.log(`  ${done}/${toMake.length}`);
  });

  // The manifest lists only lines whose file exists, so a partial run (--limit) is still consistent.
  const files = {};
  for (const line of planned) if (existsSync(join(outDir, line.file))) files[line.key] = line.file;
  writeFileSync(join(outDir, "manifest.json"), `${JSON.stringify({ format: AUDIO_FORMAT, files }, null, 1)}\n`);

  const used = new Set(Object.values(files));
  const unused = readdirSync(outDir).filter((name) => name.endsWith(".mp3") && !used.has(name));
  for (const name of unused) rmSync(join(outDir, name));
  console.log(`Manifest: ${Object.keys(files).length} of ${lines.length} lines. Removed ${unused.length} unused files.`);
}

main().catch((error) => {
  // Never show the key, even if an error message happens to contain it.
  const key = process.env.GOOGLE_TTS_API_KEY;
  console.error(key ? String(error.message).split(key).join("<key>") : error.message);
  process.exit(1);
});
