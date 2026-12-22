import { sound } from "./sound";

/*
 * Small synthesized sound effects (Rob, 2026-12-18: "synthesize, nothing fancy"), made on the fly
 * with Web Audio: no files. hit: you or a companion strike an enemy; hurt: one of you is struck;
 * break: an enemy's shield breaks; heal: HP comes back; levelUp: a short rising jingle;
 * relic: a slow bright chord when a relic is won.
 */

export type Sfx = "hit" | "hurt" | "break" | "heal" | "levelUp" | "relic" | "bell";

let noise: AudioBuffer | undefined;

function noiseBuffer(context: BaseAudioContext): AudioBuffer {
  if (noise && noise.sampleRate === context.sampleRate) return noise;
  noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return noise;
}

/** A gain envelope: up to `peak` in `attack` s, then down over `decay` s. */
function envelope(context: BaseAudioContext, out: AudioNode, at: number, peak: number, attack: number, decay: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  gain.connect(out);
  return gain;
}

function tone(context: BaseAudioContext, out: AudioNode, type: OscillatorType, from: number, to: number, at: number, peak: number, decay: number): void {
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + decay);
  osc.connect(envelope(context, out, at, peak, 0.005, decay));
  osc.start(at);
  osc.stop(at + decay + 0.05);
}

function burst(context: BaseAudioContext, out: AudioNode, at: number, peak: number, decay: number, filterFrom: number, filterTo: number, type: BiquadFilterType = "lowpass"): void {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(filterFrom, at);
  filter.frequency.exponentialRampToValueAtTime(filterTo, at + decay);
  source.connect(filter);
  filter.connect(envelope(context, out, at, peak, 0.003, decay));
  source.start(at, Math.random() * 0.5);
  source.stop(at + decay + 0.05);
}

export function playSfx(name: Sfx): void {
  const output = sound.sfxOutput();
  if (output) renderSfx(name, output.context, output.bus);
}

/** Builds one effect into any audio context (an OfflineAudioContext in checks). */
export function renderSfx(name: Sfx, context: BaseAudioContext, bus: AudioNode): void {
  const t = context.currentTime + 0.01;
  switch (name) {
    case "hit": // a sharp swish and a thump
      burst(context, bus, t, 0.5, 0.09, 6000, 900, "bandpass");
      tone(context, bus, "sine", 150, 55, t + 0.02, 0.6, 0.14);
      break;
    case "hurt": // a duller, lower blow
      burst(context, bus, t, 0.45, 0.16, 1400, 200);
      tone(context, bus, "triangle", 110, 40, t, 0.55, 0.22);
      break;
    case "break": // a crack and a heavy drop
      burst(context, bus, t, 0.45, 0.25, 9000, 400, "highpass");
      tone(context, bus, "square", 90, 30, t + 0.03, 0.25, 0.35);
      break;
    case "heal": // a soft rising shimmer
      [523.25, 659.25, 783.99].forEach((freq, i) => tone(context, bus, "sine", freq, freq * 1.5, t + i * 0.07, 0.28, 0.45));
      break;
    case "relic": // a low swell, then a D major chord rolled upward and left to ring
      tone(context, bus, "sine", 73.42, 73.42, t, 0.3, 2.2);
      [293.66, 369.99, 440, 587.33, 739.99].forEach((freq, i) => tone(context, bus, "triangle", freq, freq, t + 0.25 + i * 0.13, 0.16, 1.8 - i * 0.1));
      burst(context, bus, t + 0.2, 0.06, 1.6, 9000, 3000, "highpass");
      break;
    case "bell": // a small bronze bell struck twice: inharmonic partials, long decay
      for (const strike of [0, 0.55]) {
        [[880, 0.22, 2.4], [880 * 2.0, 0.1, 1.6], [880 * 2.76, 0.08, 1.1], [880 * 5.4, 0.04, 0.6], [880 * 0.5, 0.08, 2.8]].forEach(([freq, gain, decay]) =>
          tone(context, bus, "sine", freq, freq, t + strike, gain * (strike ? 0.7 : 1), decay),
        );
        burst(context, bus, t + strike, 0.08, 0.05, 9000, 4000, "highpass");
      }
      break;
    case "levelUp": // four rising notes in D minor, the last one held
      [293.66, 349.23, 440, 587.33].forEach((freq, i) => {
        const last = i === 3;
        tone(context, bus, "triangle", freq, freq, t + i * 0.11, last ? 0.35 : 0.28, last ? 0.7 : 0.16);
      });
      break;
  }
}

/**
 * A market crowd's murmur under the town crier (Area 3): noise in three speech-like bands, each
 * swelling at its own syllable-ish rate. Returns a stop function (fades out).
 */
export function startCrowd(level = 0.22): () => void {
  const output = sound.sfxOutput();
  if (!output) return () => undefined;
  return renderCrowd(output.context, output.bus, level);
}

export function renderCrowd(context: BaseAudioContext, bus: AudioNode, level = 0.22): () => void {
  const t = context.currentTime;
  const master = context.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.exponentialRampToValueAtTime(level, t + 0.8);
  master.connect(bus);
  const nodes: AudioScheduledSourceNode[] = [];
  for (const [band, rate] of [[450, 3.1], [1050, 4.7], [2300, 6.3]] as const) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context);
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = band;
    filter.Q.value = 1.4;
    const gain = context.createGain();
    gain.gain.value = 0.5;
    // Swells: a slow wobble on top of a faster "syllable" rate.
    for (const [hz, depth] of [[rate * (0.85 + Math.random() * 0.3), 0.3], [0.23 + Math.random() * 0.2, 0.2]] as const) {
      const lfo = context.createOscillator();
      lfo.frequency.value = hz;
      const amount = context.createGain();
      amount.gain.value = depth;
      lfo.connect(amount);
      amount.connect(gain.gain);
      lfo.start(t);
      nodes.push(lfo);
    }
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t, Math.random() * 0.9);
    nodes.push(source);
  }
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.0001, now, 0.25);
    for (const node of nodes) node.stop(now + 1.2);
  };
}
