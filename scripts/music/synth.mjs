// A small offline synthesizer for the game's music and ambience: our own sounds, no samples.
// Everything renders into mono Float32Arrays at RATE. Loops are seamless: whatever rings past
// the loop's end (reverb, a note's release) is folded back onto its start.

export const RATE = 44100;
const TAU = Math.PI * 2;

/** mulberry32: a repeatable random stream from a seed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOTE = /^([A-G])(#|b)?(-?\d)$/;
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "G2" → 43, "Eb3" → 51, "F#4" → 66. */
export function noteToMidi(name) {
  const m = name.match(NOTE);
  if (!m) throw new Error(`Bad note name "${name}"`);
  return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

export const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Adds `source` into `target` at sample `start`, wrapping past the end onto the start (a loop). */
function mixWrapped(target, source, start, gain = 1) {
  const n = target.length;
  for (let i = 0; i < source.length; i++) target[(start + i) % n] += source[i] * gain;
}

function envelope(i, total, attack, release) {
  const a = Math.min(1, i / Math.max(1, attack));
  const r = Math.min(1, (total - i) / Math.max(1, release));
  return Math.max(0, Math.min(a, r));
}

// ---- instruments: each returns a Float32Array for one note -----------------------------------

const VOICES = {
  /** Bowed fiddle: bright harmonics with a nasal bump, delayed vibrato, a little bow noise. */
  fiddle: { harmonics: (n) => (1 / n) * (n === 3 || n === 4 ? 1.5 : 1), count: 10, attack: 0.07, release: 0.14, vibrato: [5.5, 0.004], noise: 0.015 },
  /** Low strings: darker, slower bow. */
  lowstrings: { harmonics: (n) => 1 / n ** 1.4, count: 8, attack: 0.12, release: 0.2, vibrato: [4.8, 0.003], noise: 0.01 },
  /** Wooden flute (fujarka-like): nearly pure, breathy. */
  flute: { harmonics: (n) => [1, 0.22, 0.08, 0.03][n - 1] ?? 0, count: 4, attack: 0.09, release: 0.12, vibrato: [4.5, 0.003], noise: 0.04 },
  /** A woman humming with her mouth closed (Dobrawa at the grave): a round fundamental, a nasal second partial, slow
   *  soft onsets, a wide slow vibrato, a breath of air. */
  hum: { harmonics: (n) => [1, 0.55, 0.16, 0.07, 0.03][n - 1] ?? 0, count: 5, attack: 0.16, release: 0.3, vibrato: [4.6, 0.007], noise: 0.012 },
};

export function playNote(voiceName, hz, seconds, random) {
  const voice = VOICES[voiceName];
  if (!voice) throw new Error(`Unknown voice "${voiceName}"`);
  const release = voice.release * RATE;
  const total = Math.floor(seconds * RATE + release);
  const out = new Float32Array(total);
  const attack = voice.attack * RATE;
  const [vibRate, vibDepth] = voice.vibrato;
  const vibDelay = 0.18 * RATE;
  const phases = new Float64Array(voice.count + 1);
  const amps = Array.from({ length: voice.count + 1 }, (_, n) => (n ? voice.harmonics(n) : 0));
  let noiseState = 0;
  for (let i = 0; i < total; i++) {
    const vib = i > vibDelay ? Math.sin((TAU * vibRate * (i - vibDelay)) / RATE) * vibDepth * Math.min(1, (i - vibDelay) / (0.3 * RATE)) : 0;
    const f = hz * (1 + vib);
    let s = 0;
    for (let n = 1; n <= voice.count; n++) {
      if (f * n > RATE / 2.2) break;
      phases[n] += (TAU * f * n) / RATE;
      s += Math.sin(phases[n]) * amps[n];
    }
    noiseState += 0.05 * (random() * 2 - 1 - noiseState); // soft breath or bow noise
    s += noiseState * voice.noise * 20;
    out[i] = s * envelope(i, total, attack, release) * 0.35;
  }
  return out;
}

/** A frame drum: a falling low thump and a short slap. */
export function drumHit(strength, random) {
  const total = Math.floor(0.45 * RATE);
  const out = new Float32Array(total);
  let phase = 0;
  let noise = 0;
  for (let i = 0; i < total; i++) {
    const t = i / RATE;
    const f = 52 + 70 * Math.exp(-t * 18);
    phase += (TAU * f) / RATE;
    noise += 0.3 * (random() * 2 - 1 - noise);
    out[i] = (Math.sin(phase) * Math.exp(-t * 7) + noise * Math.exp(-t * 60) * 0.5) * strength * 0.8;
  }
  return out;
}

/** A church bell: inharmonic partials with long decays. */
export function bell(hz, seconds = 6) {
  const partials = [[0.5, 0.6, 1.2], [1, 1, 1.6], [1.19, 0.5, 2.2], [1.56, 0.35, 2.8], [2, 0.4, 3.4], [2.51, 0.2, 4.5], [3, 0.15, 5.5]];
  const total = Math.floor(seconds * RATE);
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const t = i / RATE;
    let s = 0;
    for (const [ratio, amp, decay] of partials) s += Math.sin(TAU * hz * ratio * t) * amp * Math.exp(-t * decay * 0.6);
    out[i] = s * Math.min(1, i / 40) * 0.3;
  }
  return out;
}

/** A sustained drone over the whole loop, breathing slowly; the swell period divides the loop. */
export function drone(midis, length) {
  const out = new Float32Array(length);
  const swell = TAU / length;
  midis.forEach((midi, index) => {
    const hz = midiToHz(midi);
    for (let n = 1; n <= 6; n++) {
      const amp = 1 / n ** 1.5;
      // Whole-number cycles per loop so the drone joins up seamlessly.
      const cycles = Math.round((hz * n * length) / RATE);
      const step = (TAU * cycles) / length;
      for (let i = 0; i < length; i++) {
        out[i] += Math.sin(step * i) * amp * (0.75 + 0.25 * Math.sin(swell * i * (2 + index) + index));
      }
    }
  });
  return out;
}

// ---- reverb (Freeverb-style), wrapped round the loop -----------------------------------------

export function reverb(dry, mix) {
  if (!mix) return dry;
  const n = dry.length;
  const tail = Math.floor(3 * RATE);
  const input = new Float32Array(n + tail);
  input.set(dry);
  const wet = new Float32Array(n + tail);
  for (const [delay, feedback] of [[1557, 0.84], [1617, 0.84], [1491, 0.84], [1422, 0.84], [1277, 0.83], [1356, 0.83]]) {
    const buffer = new Float32Array(delay);
    let index = 0;
    let damp = 0;
    for (let i = 0; i < input.length; i++) {
      const out = buffer[index];
      damp = out * 0.7 + damp * 0.3;
      buffer[index] = input[i] + damp * feedback;
      index = (index + 1) % delay;
      wet[i] += out / 6;
    }
  }
  for (const delay of [556, 441, 341]) {
    const buffer = new Float32Array(delay);
    let index = 0;
    for (let i = 0; i < wet.length; i++) {
      const delayed = buffer[index];
      const x = wet[i];
      buffer[index] = x + delayed * 0.5;
      wet[i] = delayed - x * 0.5;
      index = (index + 1) % delay;
    }
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = dry[i] * (1 - mix * 0.5) + wet[i] * mix;
  for (let i = n; i < n + tail; i++) out[i % n] += wet[i] * mix; // the tail rings into the next loop
  return out;
}

// ---- music ---------------------------------------------------------------------------------

/**
 * Renders one music track: each pass plays the tune once in its voice, then restBeats of drone.
 * notes: parsed tune ({ midi, beats, fermata }); returns { samples, seconds }.
 */
export function renderMusic(track, notes, seed) {
  const random = rng(seed);
  const secondsPerBeat = 60 / track.tempo;
  const held = notes.map((note) => note.beats * (note.fermata ? 1.75 : 1));
  const tuneBeats = held.reduce((sum, beats) => sum + beats, 0);
  const passBeats = tuneBeats + (track.restBeats ?? 0);
  const totalBeats = passBeats * track.passes.length;
  const length = Math.round(totalBeats * secondsPerBeat * RATE);
  const out = new Float32Array(length);

  track.passes.forEach((pass, p) => {
    let beat = p * passBeats;
    notes.forEach((note, i) => {
      const beats = held[i];
      if (note.midi != null) {
        const humanize = (random() - 0.5) * 0.012;
        const start = Math.max(0, Math.round((beat * secondsPerBeat + humanize) * RATE));
        const sound = playNote(pass.voice, midiToHz(note.midi + 12 * (pass.octave ?? 0)), beats * secondsPerBeat * 0.97, random);
        mixWrapped(out, sound, start, pass.gain ?? 0.5);
      }
      beat += beats;
    });
  });

  if (track.drone) {
    const d = drone(track.drone.notes.map(noteToMidi), length);
    for (let i = 0; i < length; i++) out[i] += d[i] * track.drone.gain * 0.25;
  }
  if (track.drum) {
    const { beatsPerBar, hits, gain } = track.drum;
    for (let bar = 0; bar * beatsPerBar < totalBeats; bar++) {
      for (const [at, strength] of hits) {
        const beat = bar * beatsPerBar + at;
        if (beat >= totalBeats) continue;
        mixWrapped(out, drumHit(strength * (0.9 + random() * 0.2), random), Math.round(beat * secondsPerBeat * RATE), gain);
      }
    }
  }
  if (track.bell) {
    const hz = midiToHz(noteToMidi(track.bell.note));
    for (const at of track.bell.atBeats) mixWrapped(out, bell(hz), Math.round(at * secondsPerBeat * RATE), track.bell.gain);
  }
  return { samples: normalize(reverb(out, track.reverb ?? 0)), seconds: length / RATE };
}

// ---- ambience ------------------------------------------------------------------------------

/** Wind: noise through a resonant band-pass whose centre drifts; crossfaded into a loop. */
function wind(length, layer, random) {
  const fade = Math.floor(3 * RATE);
  const total = length + fade;
  const out = new Float32Array(total);
  let low = 0;
  let band = 0;
  const q = 0.35;
  for (let i = 0; i < total; i++) {
    const t = i / length; // drift periods divide the loop
    const drift = 0.5 + 0.25 * Math.sin(TAU * 2 * t) + 0.15 * Math.sin(TAU * 5 * t + 1) + 0.1 * Math.sin(TAU * 9 * t + 2);
    const centre = layer.low + (layer.high - layer.low) * drift;
    const f = 2 * Math.sin((Math.PI * centre) / RATE);
    const x = random() * 2 - 1;
    const high = x - low - q * band;
    band += f * high;
    low += f * band;
    out[i] = band * (0.4 + 0.6 * drift) * 0.5;
  }
  const loop = out.slice(0, length);
  for (let i = 0; i < fade; i++) {
    const k = i / fade; // equal-power crossfade of the run-over into the start
    loop[i] = loop[i] * Math.sin((k * Math.PI) / 2) + out[length + i] * Math.cos((k * Math.PI) / 2);
  }
  return loop;
}

function chirp(random) {
  const notes = 2 + Math.floor(random() * 4);
  const base = 2600 + random() * 1600;
  const parts = [];
  for (let k = 0; k < notes; k++) {
    const len = Math.floor((0.05 + random() * 0.05) * RATE);
    const gap = Math.floor((0.03 + random() * 0.06) * RATE);
    const sound = new Float32Array(len + gap);
    let phase = 0;
    const from = base * (0.9 + random() * 0.2);
    const to = from * (1.2 + random() * 0.4);
    for (let i = 0; i < len; i++) {
      phase += (TAU * (from + (to - from) * (i / len))) / RATE;
      sound[i] = Math.sin(phase) * Math.sin((Math.PI * i) / len);
    }
    parts.push(sound);
  }
  return concat(parts);
}

function owl(random) {
  const hoot = (seconds, hz) => {
    const len = Math.floor(seconds * RATE);
    const sound = new Float32Array(len);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      phase += (TAU * hz * (1 + 0.01 * Math.sin((TAU * 6 * i) / RATE)) * (1 - 0.04 * (i / len))) / RATE;
      sound[i] = (Math.sin(phase) + 0.1 * Math.sin(2 * phase)) * Math.sin((Math.PI * i) / len) ** 0.6;
    }
    return sound;
  };
  const hz = 340 + random() * 60;
  return concat([hoot(0.35, hz), new Float32Array(Math.floor(0.45 * RATE)), hoot(0.9, hz * 0.97)]);
}

function drip(random) {
  const len = Math.floor(0.12 * RATE);
  const sound = new Float32Array(len);
  let phase = 0;
  const hz = 900 + random() * 900;
  for (let i = 0; i < len; i++) {
    const t = i / RATE;
    phase += (TAU * hz * (1 + 0.8 * Math.exp(-t * 40))) / RATE;
    sound[i] = Math.sin(phase) * Math.exp(-t * 35);
  }
  return sound;
}

function concat(parts) {
  const out = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}

const EVENTS = { birds: chirp, owl, drips: drip };

export function renderAmbience(track, seed) {
  const random = rng(seed);
  const length = Math.round(track.seconds * RATE);
  const out = new Float32Array(length);
  for (const layer of track.layers) {
    if (layer.type === "wind") {
      const w = wind(length, layer, random);
      for (let i = 0; i < length; i++) out[i] += w[i] * layer.gain;
      continue;
    }
    // Events at random times, perMinute on average.
    const count = Math.max(1, Math.round((layer.perMinute * track.seconds) / 60));
    for (let k = 0; k < count; k++) {
      const start = Math.floor(random() * length);
      const sound = layer.type === "bell" ? bell(midiToHz(noteToMidi(layer.note)), 7) : EVENTS[layer.type]?.(random);
      if (!sound) throw new Error(`Unknown ambience layer "${layer.type}"`);
      mixWrapped(out, sound, start, layer.gain * (0.6 + random() * 0.4));
    }
  }
  return { samples: normalize(reverb(out, 0.3), 0.7), seconds: length / RATE };
}

/** Scales to a peak of `peak`, so every file is about as loud; the game mixes them by volume. */
export function normalize(samples, peak = 0.85) {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  if (max > 0) for (let i = 0; i < samples.length; i++) samples[i] *= peak / max;
  return samples;
}

/** 16-bit mono WAV bytes. */
export function wavBytes(samples) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return buffer;
}
