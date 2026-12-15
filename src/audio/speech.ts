type SpeakOptions = {
  rate: number;
  id?: string;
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

export async function speak(text: string, { rate, id }: SpeakOptions): Promise<void> {
  if (id) {
    try {
      const url = `/audio/${encodeURIComponent(id)}.mp3`;
      const response = await fetch(url, { method: "HEAD" });
      if (response.ok && response.headers.get("content-type")?.toLowerCase().startsWith("audio/")) {
        try {
          await playAudioFile(url, rate);
          return;
        } catch {
          // A present file can still be unsupported or fail during playback; use browser speech instead.
        }
      }
    } catch {
      // The audio file is optional; a missing file falls back to browser speech.
    }
  }

  await speakWithSynthesis(text, rate);
}
