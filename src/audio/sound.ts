import soundJson from "../../content/sound.json";

/**
 * Music and ambience (content/sound.json, rendered to public/music by `npm run music`).
 * Two looping layers, crossfaded when the scene asks for something else. Voiced lines duck
 * both layers (listening first). Browsers only allow sound after a click or key press, so
 * nothing plays until unlock(); what the scene asked for meanwhile starts then.
 */

type Layer = "music" | "ambience";
type Want = { music?: string; ambience?: string };
/** A long song is split into parts (pushes over ~1 MB fail); `crossfade` loops it by blending its end into its start. */
type ManifestEntry = { file: string; parts?: string[]; seconds: number; crossfade?: number };
type Manifest = { format: number; tracks: Record<string, ManifestEntry> };
type Loaded = { buffer: AudioBuffer; seconds: number; crossfade: number };
/** What plays on a layer: one source, or (crossfade loops) the current pass, replaced each time round. */
type Voice = { source: AudioBufferSourceNode; gain: GainNode };
type Playing = Voice & { id: string; timer?: ReturnType<typeof setTimeout>; tail?: Voice };
export type Moment = "campfire" | "nawia";

export type SoundContent = {
  tracks: Record<string, { kind: "music" | "ambience" }>;
  maps: Record<string, Want>;
  battle: { default: string; enemies: Record<string, string> };
  /** Music for something that happens on top of the map; ambience goes quiet meanwhile. */
  moments: Partial<Record<Moment, string>>;
  volume: { music: number; ambience: number; duck: number };
  labels: { volume: string };
};

/** Starting music volume (the mix in sound.json was too loud at full). */
export const DEFAULT_VOLUME = 0.5;

export const soundContent = soundJson as unknown as SoundContent;

const MUSIC_DIR = "/music/";
const FADE_IN = 1.5;
const FADE_OUT = 1.2;
/** Sound effects' level against the music (at the same slider position). */
const SFX_LEVEL = 0.8;
/** Battle music: in and out at once (a few ms, so it doesn't click). */
const SUDDEN = 0.03;
const DUCK_TIME = 0.25;
/** How long after the last voiced line the music comes back up (lines often follow each other). */
const UNDUCK_DELAY_MS = 500;

/** What plays on a Tiled map; nothing for maps without an entry. */
export function tracksForMap(mapKey: string): Want {
  return { ...(soundContent.maps[mapKey] ?? {}) };
}

/** The battle track for an enemy: its own (bosses) or the default. */
export function battleTrack(enemyId: string): string {
  return soundContent.battle.enemies[enemyId] ?? soundContent.battle.default;
}

class SoundDirector {
  private context?: AudioContext;
  private master?: GainNode;
  private buses = new Map<Layer, GainNode>();
  /** Sound effects (src/audio/sfx.ts): their own bus, under mute and the volume slider, never ducked. */
  private sfxBus?: GainNode;
  private playing = new Map<Layer, Playing>();
  /** What the map wants; a battle's music, then a moment's, plays over it (ambience stops meanwhile). */
  private mapWant: Want = {};
  private battleMusic?: string;
  private momentMusic?: string;
  private buffers = new Map<string, Promise<AudioBuffer | undefined>>();
  private manifest?: Promise<Manifest | undefined>;
  private speaking = new Set<symbol>();
  /** A sound from a spot on the map (Dobrawa humming at the grave): one looping track, its level set by distance. */
  private near?: Voice & { id: string };
  private nearLevel = 0;
  private unduckTimer?: ReturnType<typeof setTimeout>;
  private muted = false;
  /** The player's music + ambience volume, 0–1 (the slider in the header). Voices are not affected. */
  private volume = DEFAULT_VOLUME;

  /** Call from the first user gesture: creates the audio context and starts what is wanted. */
  unlock(): void {
    if (!this.context) {
      const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      this.context = new AudioCtor();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.context.destination);
      for (const layer of ["music", "ambience"] as const) {
        const bus = this.context.createGain();
        bus.gain.value = this.level(layer);
        bus.connect(this.master);
        this.buses.set(layer, bus);
      }
      this.sfxBus = this.context.createGain();
      this.sfxBus.gain.value = SFX_LEVEL * this.volume;
      this.sfxBus.connect(this.master);
    }
    if (this.context.state === "suspended") void this.context.resume();
    this.apply();
  }

  /**
   * Tries to start sound without a click (the title screen on page load). Browsers allow it only on
   * sites the visitor plays often; elsewhere the context stays suspended until the first gesture.
   */
  async tryAutoplay(waitMs = 400): Promise<boolean> {
    this.unlock();
    const context = this.context;
    if (!context) return false;
    if (context.state === "running") return true;
    await Promise.race([context.resume().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, waitMs))]);
    return (context.state as AudioContextState) === "running";
  }

  private get want(): Want {
    const music = this.momentMusic ?? this.battleMusic;
    return music ? { music } : this.mapWant;
  }

  /** What the current place wants to hear; crossfades if it differs from what plays. A new map ends any moment. */
  setScene(want: Want): void {
    this.mapWant = want;
    this.momentMusic = undefined;
    this.apply();
  }

  /** Battle music hits at once, at full volume (Rob, 2026-12-18): no fade-in, and the map music cuts quickly. */
  enterBattle(enemyId: string): void {
    this.battleMusic = battleTrack(enemyId);
    this.apply(true);
  }

  leaveBattle(): void {
    this.battleMusic = undefined;
    this.apply();
  }

  /** A moment (a kapliczka talk, the Nawia trial) plays its own music until leaveMoment() or the next map. */
  enterMoment(moment: Moment): void {
    this.momentMusic = soundContent.moments[moment];
    this.apply();
  }

  leaveMoment(): void {
    this.momentMusic = undefined;
    this.apply();
  }

  /** A voiced line starts: music and ambience go down until speechEnd(token) or speechReset(). */
  speechStart(): symbol {
    const token = Symbol("line");
    this.speaking.add(token);
    clearTimeout(this.unduckTimer);
    this.rampBuses();
    return token;
  }

  speechEnd(token: symbol): void {
    if (!this.speaking.delete(token)) return;
    this.scheduleUnduck();
  }

  /** Lines were cut off (stopSpeaking): a paused line never ends by itself. */
  speechReset(): void {
    if (!this.speaking.size) return;
    this.speaking.clear();
    this.scheduleUnduck();
  }

  private scheduleUnduck(): void {
    clearTimeout(this.unduckTimer);
    if (!this.speaking.size) this.unduckTimer = setTimeout(() => this.rampBuses(), UNDUCK_DELAY_MS);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.context && this.master) this.master.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.1);
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : DEFAULT_VOLUME));
    this.rampBuses();
  }

  getVolume(): number {
    return this.volume;
  }

  private level(layer: Layer): number {
    return soundContent.volume[layer] * this.volume * (this.speaking.size ? soundContent.volume.duck : 1);
  }

  /** Where a sound effect plays; undefined until sound is unlocked. */
  sfxOutput(): { context: AudioContext; bus: GainNode } | undefined {
    return this.context && this.sfxBus ? { context: this.context, bus: this.sfxBus } : undefined;
  }

  private rampBuses(): void {
    if (!this.context) return;
    this.sfxBus?.gain.setTargetAtTime(SFX_LEVEL * this.volume, this.context.currentTime, 0.05);
    for (const [layer, bus] of this.buses) bus.gain.setTargetAtTime(this.level(layer), this.context.currentTime, DUCK_TIME / 3);
  }

  private apply(sudden = false): void {
    if (!this.context) return;
    for (const layer of ["music", "ambience"] as const) void this.switchTo(layer, this.want[layer], sudden);
    this.rampNear();
  }

  /**
   * A track heard from a spot on the map (`hum` on an NPC): loops while wanted, at `level` (0–1, by distance).
   * It goes through the music bus (volume slider, ducked under voices) and is silent during a battle or a moment.
   * Call it every frame; undefined stops it.
   */
  setNearby(id: string | undefined, level = 0): void {
    const context = this.context;
    if (!context) return;
    if (this.near && this.near.id !== id) {
      fadeOut(this.near, context.currentTime, FADE_OUT);
      this.near = undefined;
    }
    const clamped = Math.min(1, Math.max(0, level));
    if (!id) return;
    if (this.near) {
      if (Math.abs(clamped - this.nearLevel) > 0.01) {
        this.nearLevel = clamped;
        this.rampNear();
      }
      return;
    }
    this.nearLevel = clamped;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(this.buses.get("music")!);
    const source = context.createBufferSource();
    const near = { id, source, gain };
    this.near = near;
    void this.load(id).then((loaded) => {
      if (!loaded || this.near !== near) return;
      source.buffer = loaded.buffer;
      source.loop = true;
      source.loopEnd = Math.min(loaded.seconds, loaded.buffer.duration);
      source.connect(gain);
      source.start();
      this.rampNear();
    });
  }

  private rampNear(): void {
    if (!this.context || !this.near) return;
    const level = this.momentMusic || this.battleMusic ? 0 : this.nearLevel;
    this.near.gain.gain.setTargetAtTime(level, this.context.currentTime, 0.25);
  }

  private async switchTo(layer: Layer, id: string | undefined, sudden = false): Promise<void> {
    const context = this.context!;
    const current = this.playing.get(layer);
    if (current?.id === id) return;
    if (current) {
      this.playing.delete(layer);
      clearTimeout(current.timer);
      for (const voice of [current, current.tail]) if (voice) fadeOut(voice, context.currentTime, sudden ? SUDDEN : FADE_OUT);
    }
    if (!id) return;
    const loaded = await this.load(id);
    // The scene may have moved on while the file loaded.
    if (!loaded || this.want[layer] !== id || this.playing.get(layer)) return;
    this.startPass(layer, id, loaded, context.currentTime, sudden ? SUDDEN : FADE_IN);
  }

  /**
   * Starts the track at `when`, fading in over `fadeIn`. A plain loop repeats seamlessly; a song with a
   * crossfade plays once, and `crossfade` seconds before its end the next pass starts and the two blend.
   */
  private startPass(layer: Layer, id: string, loaded: Loaded, when: number, fadeIn: number, tail?: Voice): void {
    const context = this.context!;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(1, when + fadeIn);
    gain.connect(this.buses.get(layer)!);
    const source = context.createBufferSource();
    source.buffer = loaded.buffer;
    const length = Math.min(loaded.seconds, loaded.buffer.duration);
    source.connect(gain);
    const playing: Playing = { id, source, gain, tail };
    if (!loaded.crossfade) {
      source.loop = true;
      // The manifest's length cuts the encoder's padding at the end, so the loop has no gap.
      source.loopEnd = length;
      source.start(when);
    } else {
      const fade = Math.min(loaded.crossfade, length / 3);
      const next = when + length - fade;
      source.start(when);
      source.stop(when + length);
      gain.gain.setValueAtTime(1, next);
      gain.gain.linearRampToValueAtTime(0, when + length);
      // Schedule the next pass a little ahead of time, at an exact time on the audio clock.
      playing.timer = setTimeout(() => {
        if (this.playing.get(layer) !== playing) return;
        this.playing.delete(layer);
        this.startPass(layer, id, loaded, next, fade, { source, gain });
      }, Math.max(0, (next - context.currentTime - 1) * 1000));
    }
    this.playing.set(layer, playing);
  }

  private async load(id: string): Promise<Loaded | undefined> {
    this.manifest ??= fetch(`${MUSIC_DIR}manifest.json`)
      .then((response) => (response.ok ? (response.json() as Promise<Manifest>) : undefined))
      .catch(() => undefined);
    const entry = (await this.manifest)?.tracks[id];
    if (!entry || !this.context) return undefined; // not rendered yet: play nothing
    const context = this.context;
    if (!this.buffers.has(id)) {
      this.buffers.set(id, Promise.all((entry.parts ?? [entry.file]).map((name) => fetch(`${MUSIC_DIR}${name}`)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))))
        .then((parts) => context.decodeAudioData(joinBytes(parts)))
        .catch(() => undefined));
    }
    const buffer = await this.buffers.get(id);
    return buffer ? { buffer, seconds: entry.seconds, crossfade: entry.crossfade ?? 0 } : undefined;
  }
}

/** Fades a voice out from `now` and stops it, whatever was scheduled on it. */
function fadeOut(voice: Voice, now: number, time = FADE_OUT): void {
  const param = voice.gain.gain;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
  else param.cancelScheduledValues(now);
  param.setTargetAtTime(0, now, time / 3);
  try {
    voice.source.stop(now + time * 2);
  } catch {
    // already stopped
  }
}

/** The parts of a split MP3 are consecutive bytes of one file. */
export function joinBytes(parts: ArrayBuffer[]): ArrayBuffer {
  if (parts.length === 1) return parts[0];
  const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of parts) {
    joined.set(new Uint8Array(part), at);
    at += part.byteLength;
  }
  return joined.buffer;
}

export const sound = new SoundDirector();
