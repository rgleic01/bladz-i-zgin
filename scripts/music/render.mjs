// Renders the music and ambience in content/sound.json to looping MP3s in public/music/,
// and writes public/music/manifest.json (track id → { file, seconds }). Needs `lame` on the PATH.
//
//   npm run music                 render what changed, remove files nothing uses
//   npm run music -- --dry-run    show what would be rendered
//   npm run music -- --only a1-boss --force   re-render one track even if unchanged
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseLily } from "./lily.mjs";
import { renderAmbience, renderMusic, wavBytes } from "./synth.mjs";

/** Bump when the synthesizer changes how things sound, to re-render everything. */
export const MUSIC_FORMAT = 1;
const BITRATE = { music: 56, ambience: 48 };

const root = new URL("../../", import.meta.url).pathname;
const outDir = join(root, "public/music");
const sound = JSON.parse(readFileSync(join(root, "content/sound.json"), "utf8"));
const { tunes } = JSON.parse(readFileSync(join(root, "content/music/tunes.json"), "utf8"));

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;

/** A file name that changes whenever anything that shapes the sound changes. */
function fileName(id, track) {
  const tune = track.kind === "music" ? tunes[track.tune]?.lily : undefined;
  const hash = createHash("sha256").update(JSON.stringify([MUSIC_FORMAT, BITRATE[track.kind], track, tune])).digest("hex");
  return `${id}-${hash.slice(0, 12)}.mp3`;
}

/** The same seed for a track on every machine, so renders are repeatable. */
const seedOf = (id) => createHash("sha256").update(id).digest().readUInt32LE(0);

mkdirSync(outDir, { recursive: true });
const manifestPath = join(outDir, "manifest.json");
const old = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).tracks ?? {} : {};
const tracks = {};
const todo = [];
for (const [id, track] of Object.entries(sound.tracks)) {
  if (track.kind === "music" && !tunes[track.tune]) throw new Error(`${id}: unknown tune "${track.tune}"`);
  const file = fileName(id, track);
  const have = existsSync(join(outDir, file)) && old[id]?.file === file;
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
const used = new Set(Object.values(tracks).map((entry) => entry.file));
const unused = readdirSync(outDir).filter((name) => name.endsWith(".mp3") && !used.has(name));
for (const name of unused) rmSync(join(outDir, name));
console.log(`Manifest: ${Object.keys(tracks).length} tracks. Removed ${unused.length} unused files.`);
