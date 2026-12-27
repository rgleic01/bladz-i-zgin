import { recordAnswer } from "../../progression/answerLog";
import { NoPolishVoiceError, speak, stopSpeaking } from "../../audio/speech";
import { escapeHtml, shuffle } from "../../ui/html";
import { glossaryLemmas } from "../../words/mapping";
import { recordResult, recordSeen } from "../../words/record";
import { encounterById } from "../content";
import type { Encounter, EncounterLine, EncounterTier } from "../listeningTypes";
import type { TaskFactory } from "../types";
import { standardHtml } from "../../ui/standard";

type ListeningDuelOptions = {
  root: HTMLElement;
  encounter: Encounter;
  onWin: (xp: number, gold: number) => void;
  onLoss: () => void;
  /** Word-mastery hooks, called with the base forms of the line's glossary words. */
  words?: {
    seen: (lemmas: string[]) => void;
    result: (lemmas: string[], correct: boolean) => void;
    /** Every answer, for the stats (answerLog). */
    answered?: (correct: boolean) => void;
  };
};

const XP_REWARD = 25;
const GOLD_REWARD = 10;
const CORRECT_DAMAGE = 2;
const TIER_RATES: Record<EncounterTier, number> = { 1: 0.85, 2: 0.95, 3: 1.05 };

/**
 * Listening task: a creature speaks Polish lines; each right answer wounds it,
 * each wrong one costs a heart. Candles buy replays, slow playback and transcripts.
 * Content id = encounter id in content/encounters.json.
 *
 * Word mastery: a line's glossary words are "seen" when the line is first played;
 * the answer marks them correct or missed. A right answer after buying the
 * transcript early was reading, not listening, so it only counts as seen.
 */
export const listeningTask: TaskFactory = (encounterId, context) => {
  const encounter = encounterById.get(encounterId);
  if (!encounter) throw new Error(`Unknown listening encounter: ${encounterId}`);
  const duel = new ListeningDuel({
    root: context.root,
    encounter,
    onWin: (xp, gold) => {
      context.store.update((state) => {
        state.counters.battlesWon += 1;
      });
      context.grant({ xp, gold });
      context.finish({ passed: true });
    },
    onLoss: () => {
      context.notify("Mgła połyka ścieżkę. Coś za tobą wciąż zna twoje imię.");
      context.finish({ passed: false });
    },
    words: {
      seen: (lemmas) => recordSeen(context.store, lemmas),
      result: (lemmas, correct) => recordResult(context.store, lemmas, correct),
      answered: (correct) => recordAnswer(context.store, "listen", correct),
    },
  });
  return { destroy: () => duel.destroy() };
};

export class ListeningDuel {
  private readonly root: HTMLElement;
  private readonly encounter: Encounter;
  private readonly onWin: (xp: number, gold: number) => void;
  private readonly onLoss: () => void;
  private readonly words: ListeningDuelOptions["words"];
  private currentOptions: string[];
  private hp: number;
  private hearts = 3;
  private candles = 3;
  private lineIndex = 0;
  private freeReplayAvailable = true;
  private isSpeaking = false;
  private hasAnswered = false;
  private earlyTranscript = false;
  private selectedAnswer: string | undefined;
  private isCorrect = false;
  private audioMessage = "";
  private ended = false;
  private destroyed = false;

  constructor(options: ListeningDuelOptions) {
    this.root = options.root;
    this.encounter = options.encounter;
    this.onWin = options.onWin;
    this.onLoss = options.onLoss;
    this.words = options.words;
    this.currentOptions = shuffle(this.line.options);
    this.hp = options.encounter.hp;
    this.render();
    this.recordLineSeen();
    void this.playLine(this.tierRate);
  }

  destroy(): void {
    this.destroyed = true;
    stopSpeaking();
  }

  private get tierRate(): number {
    return TIER_RATES[this.encounter.tier];
  }

  private get lineLemmas(): string[] {
    return glossaryLemmas(this.line.glossary ?? []);
  }

  private recordLineSeen(): void {
    this.words?.seen(this.lineLemmas);
  }

  private get line(): EncounterLine {
    const currentLine = this.encounter.lines[this.lineIndex];
    if (!currentLine) throw new Error(`Missing line ${this.lineIndex} in encounter ${this.encounter.id}.`);
    return currentLine;
  }

  private render(): void {
    if (this.destroyed) return;
    const line = this.line;
    const options = this.currentOptions.map((option) => {
      const correct = option === line.answer;
      const selected = option === this.selectedAnswer;
      const classes = [
        "answer",
        this.hasAnswered && correct ? "correct" : "",
        this.hasAnswered && selected && !correct ? "incorrect" : "",
      ].filter(Boolean).join(" ");
      return `<button class="${classes}" data-answer="${escapeHtml(option)}" ${this.isSpeaking || this.hasAnswered ? "disabled" : ""}>${escapeHtml(option)}</button>`;
    }).join("");
    const transcript = this.hasAnswered || this.earlyTranscript
      ? `<div class="battle-transcript"><p>${this.highlightPhrase(line.text, line.keyPhrase)}</p>${this.hasAnswered ? `${standardHtml(line)}<p class="battle-explanation">${escapeHtml(line.explanation)}</p>` : ""}</div>`
      : "";
    const result = this.hasAnswered
      ? `<p class="battle-feedback ${this.isCorrect ? "correct-feedback" : "incorrect-feedback"}">${this.isCorrect ? "Correct — the creature recoils." : `Not quite. The creature strikes back. Correct answer: ${escapeHtml(line.answer)}`}</p>`
      : "";
    const question = this.isSpeaking
      ? `<p class="battle-prompt" role="status">Listen closely…</p>`
      : `<p class="battle-question">${escapeHtml(line.question)}</p><div class="answers">${options}</div>`;
    const continueButton = this.hasAnswered
      ? `<button class="button" id="battle-continue">${this.hearts <= 0 ? "Accept your fate" : this.hp <= 0 ? "Claim the victory" : "Next line"}</button>`
      : "";

    this.root.innerHTML = `<article class="panel battle-panel">
      <div class="meta"><span>${escapeHtml(this.encounter.name)} · HP ${this.hp} / ${this.encounter.hp}</span><span>Hearts: ${this.hearts} · Candles: ${this.candles}</span></div>
      ${this.audioMessage ? `<p class="battle-audio-message" role="alert">${escapeHtml(this.audioMessage)}</p>` : ""}
      ${question}
      ${transcript}
      ${result}
      <div class="button-row battle-controls">
        <button class="button secondary" id="battle-replay" ${this.isSpeaking || this.hasAnswered || (!this.freeReplayAvailable && this.candles < 1) ? "disabled" : ""}>Replay${this.freeReplayAvailable ? " · free" : " · 1 candle"}</button>
        <button class="button secondary" id="battle-slow" ${this.isSpeaking || this.hasAnswered || this.candles < 1 ? "disabled" : ""}>Slow 0.75× · 1 candle</button>
        ${!this.earlyTranscript && !this.hasAnswered ? `<button class="button secondary" id="battle-transcript" ${this.isSpeaking || this.candles < 2 ? "disabled" : ""}>Show transcript · 2 candles</button>` : ""}
        ${continueButton}
      </div>
    </article>`;

    this.root.querySelector<HTMLButtonElement>("#battle-replay")?.addEventListener("click", () => {
      if (!this.freeReplayAvailable) {
        if (this.candles < 1) return;
        this.candles -= 1;
      } else {
        this.freeReplayAvailable = false;
      }
      void this.playLine(this.tierRate);
    });
    this.root.querySelector<HTMLButtonElement>("#battle-slow")?.addEventListener("click", () => {
      if (this.candles < 1) return;
      this.candles -= 1;
      void this.playLine(this.tierRate * 0.75);
    });
    this.root.querySelector<HTMLButtonElement>("#battle-transcript")?.addEventListener("click", () => {
      if (this.candles < 2) return;
      this.candles -= 2;
      this.earlyTranscript = true;
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>("[data-answer]").forEach((button) => {
      button.addEventListener("click", () => this.answer(button.dataset.answer));
    });
    this.root.querySelector<HTMLButtonElement>("#battle-continue")?.addEventListener("click", () => this.continueBattle());
  }

  private async playLine(rate: number): Promise<void> {
    this.isSpeaking = true;
    this.audioMessage = "";
    this.render();
    try {
      await speak(this.line.text, { rate });
    } catch (error) {
      if (this.destroyed) return;
      this.audioMessage = error instanceof NoPolishVoiceError
        ? "No Polish voice is available in this browser. Enable a Polish (pl-PL) voice in your system settings to hear the line."
        : "The line could not be played. Check your browser audio settings and try Replay.";
      console.error("Could not play battle line.", error);
    }
    this.isSpeaking = false;
    this.render();
  }

  private answer(answer: string | undefined): void {
    if (!answer || this.isSpeaking || this.hasAnswered) return;
    this.selectedAnswer = answer;
    this.isCorrect = answer === this.line.answer;
    this.hasAnswered = true;
    if (!this.isCorrect || !this.earlyTranscript) this.words?.result(this.lineLemmas, this.isCorrect);
    this.words?.answered?.(this.isCorrect);
    if (this.isCorrect) {
      this.hp = Math.max(0, this.hp - (this.earlyTranscript ? CORRECT_DAMAGE / 2 : CORRECT_DAMAGE));
    } else {
      this.hearts -= 1;
    }
    this.render();
  }

  private continueBattle(): void {
    if (this.ended || !this.hasAnswered) return;
    if (this.hearts <= 0) {
      this.ended = true;
      this.onLoss();
      return;
    }
    if (this.hp <= 0) {
      this.ended = true;
      this.onWin(XP_REWARD, GOLD_REWARD);
      return;
    }

    this.lineIndex = (this.lineIndex + 1) % this.encounter.lines.length;
    this.currentOptions = shuffle(this.line.options);
    this.hasAnswered = false;
    this.earlyTranscript = false;
    this.selectedAnswer = undefined;
    this.audioMessage = "";
    this.render();
    this.recordLineSeen();
    void this.playLine(this.tierRate);
  }

  private highlightPhrase(text: string, phrase: string): string {
    const start = text.indexOf(phrase);
    if (start < 0) return escapeHtml(text);
    return `${escapeHtml(text.slice(0, start))}<mark>${escapeHtml(phrase)}</mark>${escapeHtml(text.slice(start + phrase.length))}`;
  }
}
