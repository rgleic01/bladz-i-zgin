import { NoPolishVoiceError, speak } from "../audio/speech";
import type { Encounter, EncounterLine, EncounterTier } from "./types";

type BattleControllerOptions = {
  root: HTMLElement;
  encounter: Encounter;
  onHealthChange: (hp: number) => void;
  onWin: (xp: number, gold: number) => void;
  onLoss: () => void;
};

const XP_REWARD = 25;
const GOLD_REWARD = 10;
const CORRECT_DAMAGE = 2;
const TIER_RATES: Record<EncounterTier, number> = { 1: 0.85, 2: 0.95, 3: 1.05 };

function shuffle<T>(values: readonly T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

export class BattleController {
  private readonly root: HTMLElement;
  private readonly encounter: Encounter;
  private readonly onHealthChange: (hp: number) => void;
  private readonly onWin: (xp: number, gold: number) => void;
  private readonly onLoss: () => void;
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

  constructor(options: BattleControllerOptions) {
    this.root = options.root;
    this.encounter = options.encounter;
    this.onHealthChange = options.onHealthChange;
    this.onWin = options.onWin;
    this.onLoss = options.onLoss;
    this.currentOptions = shuffle(this.line.options);
    this.hp = options.encounter.hp;
    this.render();
    void this.playLine(this.tierRate);
  }

  private get tierRate(): number {
    return TIER_RATES[this.encounter.tier];
  }

  private get line(): EncounterLine {
    const currentLine = this.encounter.lines[this.lineIndex];
    if (!currentLine) throw new Error(`Missing line ${this.lineIndex} in encounter ${this.encounter.id}.`);
    return currentLine;
  }

  private render(): void {
    const line = this.line;
    const options = this.currentOptions.map((option) => {
      const correct = option === line.answer;
      const selected = option === this.selectedAnswer;
      const classes = [
        "answer",
        this.hasAnswered && correct ? "correct" : "",
        this.hasAnswered && selected && !correct ? "incorrect" : "",
      ].filter(Boolean).join(" ");
      return `<button class="${classes}" data-answer="${this.escapeHtml(option)}" ${this.isSpeaking || this.hasAnswered ? "disabled" : ""}>${this.escapeHtml(option)}</button>`;
    }).join("");
    const transcript = this.hasAnswered || this.earlyTranscript
      ? `<div class="battle-transcript"><p>${this.highlightPhrase(line.text, line.keyPhrase)}</p>${this.hasAnswered ? `<p class="battle-explanation">${this.escapeHtml(line.explanation)}</p>` : ""}</div>`
      : "";
    const result = this.hasAnswered
      ? `<p class="battle-feedback ${this.isCorrect ? "correct-feedback" : "incorrect-feedback"}">${this.isCorrect ? "Correct — the creature recoils." : `Not quite. The creature strikes back. Correct answer: ${this.escapeHtml(line.answer)}`}</p>`
      : "";
    const question = this.isSpeaking
      ? `<p class="battle-prompt" role="status">Listen closely…</p>`
      : `<p class="battle-question">${this.escapeHtml(line.question)}</p><div class="answers">${options}</div>`;
    const continueButton = this.hasAnswered
      ? `<button class="button" id="battle-continue">${this.hearts <= 0 ? "Accept your fate" : this.hp <= 0 ? "Claim the victory" : "Next line"}</button>`
      : "";

    this.root.innerHTML = `<article class="panel battle-panel">
      <div class="meta"><span>${this.escapeHtml(this.encounter.name)}</span><span>Hearts: ${this.hearts} · Candles: ${this.candles}</span></div>
      ${this.audioMessage ? `<p class="battle-audio-message" role="alert">${this.escapeHtml(this.audioMessage)}</p>` : ""}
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
      await speak(this.line.text, { rate, id: this.line.id });
    } catch (error) {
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
    if (this.isCorrect) {
      this.hp = Math.max(0, this.hp - (this.earlyTranscript ? CORRECT_DAMAGE / 2 : CORRECT_DAMAGE));
      this.onHealthChange(this.hp);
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
    void this.playLine(this.tierRate);
  }

  private highlightPhrase(text: string, phrase: string): string {
    const start = text.indexOf(phrase);
    if (start < 0) return this.escapeHtml(text);
    return `${this.escapeHtml(text.slice(0, start))}<mark>${this.escapeHtml(phrase)}</mark>${this.escapeHtml(text.slice(start + phrase.length))}`;
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[character];
    });
  }
}
