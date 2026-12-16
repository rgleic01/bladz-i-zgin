// Renders candidate arrangements from content/music/samples.json to MP3s for Rob to listen to,
// each as it sounds in the game: the music loop mixed with its ambience at the sound.json mix.
// Nothing here touches public/music/; a chosen sample is copied into content/sound.json by hand.
//
//   npm run music:samples                      all samples → ../music-samples/
//   npm run music:samples -- --only v1 --out /some/dir
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseLily } from "./lily.mjs";
import { RATE, normalize, renderAmbience, renderMusic, wavBytes } from "./synth.mjs";

const root = new URL("../../", import.meta.url).pathname;
const sound = JSON.parse(readFileSync(join(root, "content/sound.json"), "utf8"));
const { tunes } = JSON.parse(readFileSync(join(root, "content/music/tunes.json"), "utf8"));
const { samples, ambience: sampleAmbience = {} } = JSON.parse(readFileSync(join(root, "content/music/samples.json"), "utf8"));

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const outDir = resolve(opt("--out") ?? join(root, "../music-samples"));
const only = opt("--only");
mkdirSync(outDir, { recursive: true });

/** A track by id (samples.json ambience, then sound.json), or an inline definition. */
const track = (ref) => (typeof ref === "string" ? sampleAmbience[ref] ?? sound.tracks[ref] : ref);

/** Repeats a loop to fill `length` samples. */
function fill(loop, length) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) out[i] = loop[i % loop.length];
  return out;
}

const scratch = mkdtempSync(join(tmpdir(), "bladz-samples-"));
for (const sample of samples) {
  if (only && sample.id !== only) continue;
  const length = Math.round((sample.seconds ?? 60) * RATE);
  const mix = new Float32Array(length);
  const add = (samplesIn, gain) => {
    for (let i = 0; i < length; i += 1) mix[i] += samplesIn[i] * gain;
  };
  if (sample.music) {
    const music = track(sample.music);
    add(fill(renderMusic(music, parseLily(tunes[music.tune].lily), 1).samples, length), sound.volume.music);
  }
  if (sample.ambience) add(fill(renderAmbience(track(sample.ambience), 2).samples, length), sound.volume.ambience);
  // Fade out the last 3 seconds so the clip doesn't stop dead.
  const fade = 3 * RATE;
  for (let i = 0; i < fade; i += 1) mix[length - 1 - i] *= i / fade;
  const wav = join(scratch, `${sample.id}.wav`);
  writeFileSync(wav, wavBytes(normalize(mix, 0.7)));
  const file = join(outDir, `${sample.id}.mp3`);
  execFileSync("lame", ["--quiet", "-m", "m", "-b", "96", wav, file]);
  console.log(`${file}  ${sample.label}`);
}
rmSync(scratch, { recursive: true, force: true });
