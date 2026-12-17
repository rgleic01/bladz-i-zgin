// Renders the music and ambience in content/sound.json to looping MP3s in public/music/,
// and writes public/music/manifest.json (track id → { file, seconds }). Needs `lame` on the PATH.
//
// A track with `source` (a WAV outside the repo, e.g. a Suno song: "../suno/x.wav", relative to the
// repo root) is not synthesized but encoded: leading silence cut, level matched (LOUDNESS), stereo
// MP3 (needs `ffmpeg`), split into parts under PART_BYTES because big pushes fail (docs/AUDIO.md).
// Its manifest entry lists the parts; the game joins them and loops with a `crossfade` (seconds).
// Without the WAV on this machine, an already-encoded track is kept as it is.
//
//   npm run music                 render what changed, remove files nothing uses
//   npm run music -- --dry-run    show what would be rendered
//   npm run music -- --only a1-boss --force   re-render one track even if unchanged
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseLily } from "./lily.mjs";
import { renderAmbience, renderMusic, wavBytes } from "./synth.mjs";

/** Bump when the synthesizer changes how things sound, to re-render everything. */
export const MUSIC_FORMAT = 1;
const BITRATE = { music: 56, ambience: 48 };
/** Songs from a WAV: stereo bitrate, target loudness (LUFS, about the level of the synthesized tracks), part size. */
const SOURCE_KBPS = 96;
const LOUDNESS = -15;
const PART_BYTES = 800 * 1024;

const root = new URL("../../", import.meta.url).pathname;
const outDir = join(root, "public/music");
const sound = JSON.parse(readFileSync(join(root, "content/sound.json"), "utf8"));
const { tunes } = JSON.parse(readFileSync(join(root, "content/music/tunes.json"), "utf8"));

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;

/** A file name that changes whenever anything that shapes the sound changes. */
function fileName(id, track) {
  if (track.source) return sourceFileName(id, track);
  const tune = track.kind === "music" ? tunes[track.tune]?.lily : undefined;
  const hash = createHash("sha256").update(JSON.stringify([MUSIC_FORMAT, BITRATE[track.kind], track, tune])).digest("hex");
  return `${id}-${hash.slice(0, 12)}.mp3`;
}

/** For a WAV source: a hash of its bytes and the encoding; undefined when the WAV isn't on this machine. */
function sourceFileName(id, track) {
  const wav = join(root, track.source);
  if (!existsSync(wav)) return undefined;
  const bytes = createHash("sha256").update(readFileSync(wav)).digest("hex");
  const hash = createHash("sha256").update(JSON.stringify([MUSIC_FORMAT, SOURCE_KBPS, LOUDNESS, PART_BYTES, track, bytes])).digest("hex");
  return `${id}-${hash.slice(0, 12)}.mp3`;
}

/** Every file a manifest entry uses (a split song has parts instead of one file). */
const filesOf = (entry) => entry.parts ?? [entry.file];
const allExist = (entry) => filesOf(entry).every((name) => existsSync(join(outDir, name)));

/** Encodes a WAV song: trims, matches the loudness, splits. Returns its manifest entry. */
function encodeSource(id, track, file, scratch) {
  const wav = join(root, track.source);
  const trim = [];
  if (track.start) trim.push("-ss", String(track.start));
  if (track.end) trim.push("-to", String(track.end));
  // Cut leading silence first, then measure what is left.
  const trimmed = join(scratch, `${id}.wav`);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...trim, "-i", wav,
    "-af", "silenceremove=start_periods=1:start_threshold=-50dB", "-ar", "44100", trimmed]);
  const measured = /I:\s+(-?[\d.]+) LUFS/.exec(loudnessOf(trimmed));
  const gain = LOUDNESS - Number(measured?.[1] ?? LOUDNESS) + (track.gainDb ?? 0);
  const mp3 = join(scratch, file);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", trimmed, "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=0.95`,
    "-c:a", "libmp3lame", "-b:a", `${SOURCE_KBPS}k`, "-joint_stereo", "1", mp3]);
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", trimmed], { encoding: "utf8" }));
  const bytes = readFileSync(mp3);
  const count = Math.ceil(bytes.length / PART_BYTES);
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const name = count === 1 ? file : file.replace(/\.mp3$/, `.${i + 1}.mp3`);
    writeFileSync(join(outDir, name), bytes.subarray(i * PART_BYTES, (i + 1) * PART_BYTES));
    parts.push(name);
  }
  return { file, ...(count > 1 ? { parts } : {}), seconds: Math.round(seconds * 1000) / 1000, crossfade: track.crossfade ?? 6 };
}

/** ffmpeg prints the loudness summary on stderr. */
function loudnessOf(path) {
  const result = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", path, "-af", "ebur128=framelog=quiet", "-f", "null", "-"], { encoding: "utf8" });
  return result.stderr.split("Summary:").pop() ?? "";
}

/** The same seed for a track on every machine, so renders are repeatable. */
const seedOf = (id) => createHash("sha256").update(id).digest().readUInt32LE(0);

mkdirSync(outDir, { recursive: true });
const manifestPath = join(outDir, "manifest.json");
const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).tracks ?? {} : {};
const tracks = {};
const todo = [];
for (const [id, track] of Object.entries(sound.tracks)) {
  if (track.kind === "music" && !track.source && !tunes[track.tune]) throw new Error(`${id}: unknown tune "${track.tune}"`);
  const file = fileName(id, track);
  if (!file) {
    // The WAV isn't on this machine: keep what was encoded from it before.
    if (!old[id] || !allExist(old[id])) throw new Error(`${id}: ${track.source} not found, and nothing encoded from it yet`);
    tracks[id] = old[id];
    continue;
  }
  const have = old[id]?.file === file && allExist(old[id]);
  if (have && !(flag("--force") && (!only || only === id))) tracks[id] = old[id];
  else if (!only || only === id) todo.push({ id, track, file });
  else if (old[id]) tracks[id] = old[id];
}

console.log(`${Object.keys(sound.tracks).length} tracks: ${todo.length} to render.`);
if (flag("--dry-run")) {
  for (const { id, file } of todo) console.log(`  + ${file}`);
  process.exit(0);
}

const scratch = mkdtempSync(join(tmpdir(), "bladz-music-"));
for (const { id, track, file } of todo) {
  const started = Date.now();
  if (track.source) {
    tracks[id] = encodeSource(id, track, file, scratch);
    console.log(`  ${file}  ${tracks[id].seconds.toFixed(1)} s, ${filesOf(tracks[id]).length} part(s)  (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    continue;
  }
  const { samples, seconds } = track.kind === "music"
    ? renderMusic(track, parseLily(tunes[track.tune].lily), seedOf(id))
    : renderAmbience(track, seedOf(id));
  const wav = join(scratch, `${id}.wav`);
  writeFileSync(wav, wavBytes(samples));
  execFileSync("lame", ["--quiet", "-m", "m", "-b", String(BITRATE[track.kind] ?? 64), wav, join(outDir, file)]);
  tracks[id] = { file, seconds: Math.round(seconds * 1000) / 1000 };
  console.log(`  ${file}  ${seconds.toFixed(1)} s  (${((Date.now() - started) / 1000).toFixed(1)} s to render)`);
}
rmSync(scratch, { recursive: true, force: true });

writeFileSync(manifestPath, `${JSON.stringify({ format: MUSIC_FORMAT, tracks }, null, 1)}\n`);
const used = new Set(Object.values(tracks).flatMap(filesOf));
const unused = readdirSync(outDir).filter((name) => name.endsWith(".mp3") && !used.has(name));
for (const name of unused) rmSync(join(outDir, name));
console.log(`Manifest: ${Object.keys(tracks).length} tracks. Removed ${unused.length} unused files.`);
