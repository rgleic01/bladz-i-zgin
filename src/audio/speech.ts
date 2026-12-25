import { heardLine } from "../playtest/notes";
import { sound } from "./sound";

type SpeakOptions = {
  rate: number;
  /** The line's voice from content (e.g. "old-woman"); picks the recording made in that voice. */
  voice?: string;
};

export class NoPolishVoiceError extends Error {
  constructor() {
    super("No Polish (pl-PL) speech voice is available in this browser.");
    this.name = "NoPolishVoiceError";
  }
}

function findPolishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const polishVoices = voices.filter((voice) => voice.lang.toLocaleLowerCase().startsWith("pl-"));
  return polishVoices.find((voice) => /google|microsoft/i.test(voice.name) && /neural/i.test(voice.name))
    ?? polishVoices.find((voice) => /google|microsoft/i.test(voice.name))
    ?? polishVoices[0];
}

async function availableVoices(): Promise<SpeechSynthesisVoice[]> {
  const currentVoices = window.speechSynthesis.getVoices();
  if (currentVoices.length > 0) return currentVoices;

  return new Promise((resolve) => {
    const finish = (): void => {
      window.clearTimeout(timeout);
      window.speechSynthesis.removeEventListener("voiceschanged", finish);
      resolve(window.speechSynthesis.getVoices());
    };
    const timeout = window.setTimeout(finish, 1000);
    window.speechSynthesis.addEventListener("voiceschanged", finish, { once: true });
  });
}

function speakWithSynthesis(text: string, rate: number): Promise<void> {
  return availableVoices().then((voices) => {
    const voice = findPolishVoice(voices);
    if (!voice) throw new NoPolishVoiceError();

    return new Promise<void>((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "pl-PL";
      utterance.voice = voice;
      utterance.rate = rate;
      utterance.onend = () => resolve();
      utterance.onerror = (event) => reject(new Error(`Polish speech playback failed: ${event.error}`));
      window.speechSynthesis.speak(utterance);
    });
  });
}

let currentAudio: HTMLAudioElement | undefined;

/** Stops any line that is playing (audio file or browser speech). */
export function stopSpeaking(): void {
  sound.speechReset();
  currentAudio?.pause();
  currentAudio = undefined;
  window.speechSynthesis?.cancel();
}

function playAudioFile(url: string, rate: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    currentAudio = audio;
    audio.playbackRate = rate;
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error(`Could not play audio file: ${url}`));
    void audio.play().catch(reject);
  });
}

/** public/audio/manifest.json, written by `npm run audio`: "voice|text" → file name. */
type AudioManifest = { format: number; files: Record<string, string> };

const AUDIO_DIR = "/audio/";
type AudioIndex = { byKey: Map<string, string>; byText: Map<string, string> };
let index: Promise<AudioIndex> | undefined;

async function loadIndex(): Promise<AudioIndex> {
  let files: Record<string, string> = {};
  try {
    const response = await fetch(`${AUDIO_DIR}manifest.json`);
    if (response.ok) files = ((await response.json()) as AudioManifest).files ?? {};
  } catch {
    // No manifest: no recordings yet.
  }
  const byKey = new Map(Object.entries(files));
  const byText = new Map<string, string>();
  for (const [key, file] of byKey) {
    const text = key.slice(key.indexOf("|") + 1);
    if (!byText.has(text)) byText.set(text, file);
  }
  return { byKey, byText };
}

/** Loads the manifest once. No manifest (or a broken one) means browser speech for everything. */
function audioIndex(): Promise<AudioIndex> {
  index ??= loadIndex();
  return index;
}

/** The recording for a line: in its own voice, else the same text in any voice. */
export async function recordingFor(text: string, voice?: string): Promise<string | undefined> {
  const { byKey, byText } = await audioIndex();
  const file = (voice ? byKey.get(`${voice}|${text}`) : undefined) ?? byText.get(text);
  return file ? `${AUDIO_DIR}${file}` : undefined;
}

/** Plays a line: its recording from public/audio if there is one, else the browser's Polish voice. */
export async function speak(text: string, options: SpeakOptions): Promise<void> {
  const token = sound.speechStart();
  heardLine(text);
  try {
    await speakLine(text, options);
  } finally {
    sound.speechEnd(token);
  }
}

async function speakLine(text: string, { rate, voice }: SpeakOptions): Promise<void> {
  const url = await recordingFor(text, voice);
  if (url) {
    try {
      await playAudioFile(url, rate);
      return;
    } catch {
      // A listed file can still fail to load or play; use browser speech instead.
    }
  }
  // An echo's missing word ("___", Powrót) is silence, not something to read out.
  await speakWithSynthesis(text.replaceAll("___", "…"), rate);
}
