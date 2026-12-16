import soundJson from "../../content/sound.json";

/**
 * Music and ambience (content/sound.json, rendered to public/music by `npm run music`).
 * Two looping layers, crossfaded when the scene asks for something else. Voiced lines duck
 * both layers (listening first). Browsers only allow sound after a click or key press, so
 * nothing plays until unlock(); what the scene asked for meanwhile starts then.
 */

type Layer = "music" | "ambience";
type Want = { music?: string; ambience?: string };
type Manifest = { format: number; tracks: Record<string, { file: string; seconds: number }> };
type Playing = { id: string; source: AudioBufferSourceNode; gain: GainNode };

export type SoundContent = {
  tracks: Record<string, { kind: "music" | "ambience" }>;
  maps: Record<string, Want>;
  battle: { default: string; enemies: Record<string, string> };
  volume: { music: number; ambience: number; duck: number };
  labels: { volume: string };
};

/** Starting music volume (the mix in sound.json was too loud at full). */
export const DEFAULT_VOLUME = 0.5;

export const soundContent = soundJson as unknown as SoundContent;

const MUSIC_DIR = "/music/";
const FADE_IN = 1.5;
const FADE_OUT = 1.2;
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
  private playing = new Map<Layer, Playing>();
  private want: Want = {};
  private beforeBattle?: Want;
  private buffers = new Map<string, Promise<AudioBuffer | undefined>>();
  private manifest?: Promise<Manifest | undefined>;
  private speaking = new Set<symbol>();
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
    }
    if (this.context.state === "suspended") void this.context.resume();
    this.apply();
  }

  /** What the current place wants to hear; crossfades if it differs from what plays. */
  setScene(want: Want): void {
    if (this.beforeBattle) this.beforeBattle = want; // a map change during a battle applies afterwards
    else this.want = want;
    this.apply();
  }

  enterBattle(enemyId: string): void {
    this.beforeBattle ??= this.want;
    this.want = { music: battleTrack(enemyId) };
    this.apply();
  }

  leaveBattle(): void {
    if (!this.beforeBattle) return;
    this.want = this.beforeBattle;
    this.beforeBattle = undefined;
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

  private rampBuses(): void {
    if (!this.context) return;
    for (const [layer, bus] of this.buses) bus.gain.setTargetAtTime(this.level(layer), this.context.currentTime, DUCK_TIME / 3);
  }

  private apply(): void {
    if (!this.context) return;
    for (const layer of ["music", "ambience"] as const) void this.switchTo(layer, this.want[layer]);
  }

  private async switchTo(layer: Layer, id: string | undefined): Promise<void> {
    const context = this.context!;
    const current = this.playing.get(layer);
    if (current?.id === id) return;
    if (current) {
      this.playing.delete(layer);
      current.gain.gain.setTargetAtTime(0, context.currentTime, FADE_OUT / 3);
      current.source.stop(context.currentTime + FADE_OUT * 2);
    }
    if (!id) return;
    const loaded = await this.load(id);
    // The scene may have moved on while the file loaded.
    if (!loaded || this.want[layer] !== id || this.playing.get(layer)) return;
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(this.buses.get(layer)!);
    const source = context.createBufferSource();
    source.buffer = loaded.buffer;
    source.loop = true;
    // The manifest's length cuts the encoder's padding at the end, so the loop has no gap.
    source.loopEnd = Math.min(loaded.seconds, loaded.buffer.duration);
    source.connect(gain);
    source.start();
    gain.gain.setTargetAtTime(1, context.currentTime, FADE_IN / 3);
    this.playing.set(layer, { id, source, gain });
  }

  private async load(id: string): Promise<{ buffer: AudioBuffer; seconds: number } | undefined> {
    this.manifest ??= fetch(`${MUSIC_DIR}manifest.json`)
      .then((response) => (response.ok ? (response.json() as Promise<Manifest>) : undefined))
      .catch(() => undefined);
    const entry = (await this.manifest)?.tracks[id];
    if (!entry || !this.context) return undefined; // not rendered yet: play nothing
    const context = this.context;
    if (!this.buffers.has(id)) {
      this.buffers.set(id, fetch(`${MUSIC_DIR}${entry.file}`)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
        .then((bytes) => context.decodeAudioData(bytes))
        .catch(() => undefined));
    }
    const buffer = await this.buffers.get(id);
    return buffer ? { buffer, seconds: entry.seconds } : undefined;
  }
}

export const sound = new SoundDirector();
