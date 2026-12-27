import { recordAnswer } from "../../progression/answerLog";
import { NoPolishVoiceError, speak, stopSpeaking } from "../../audio/speech";
import { startCrowd } from "../../audio/sfx";
import { CRIER_VOICE } from "../../side/listening";
import { itemById } from "../../battle/content";
import { playbackLabels, SLOW_RATE } from "../../progression/candles";
import { escapeHtml } from "../../ui/html";
import { formatMoney } from "../../ui/money";
import { recordResult, recordSeen } from "../../words/record";
import {
  applyGatePass,
  drawGateItems,
  fillLabel,
  gateAnswerText,
  gateById,
  isGateAnswerCorrect,
  scoreGate,
  shuffleWith,
  type Gate,
  type GateItem,
  type GateLine,
  type GateScore,
} from "../gateContent";
import type { TaskContext, TaskFactory } from "../types";
import { worldContent } from "../../world/content";
import { standardHtml } from "../../ui/standard";

const trialLabels = worldContent.trial;

/** Speech rate for the mist voices: a touch slower than normal for B1 listening. */
const RATE = 0.95;

/**
 * Area gate challenge, e.g. "gate:a1-gate" ("Próba mgły"). Content id = gate id
 * (content/<area>/gate.json, loaded by ../gateContent.ts).
 *
 * Flow: spoken intro (text hidden behind a toggle) → the drawn items one at a time
 * (listening items: line plays, replay, transcript only after answering) → score vs
 * passCorrect. Pass: outro.pass, onPass flags, rewards on the first pass only.
 * Fail: outro.fail, retry at once with a new draw, or leave (passed: false).
 *
 * Word mastery: items with a `words` list (base forms) record them as seen when shown
 * and correct/missed when answered. The Area 1 bank has none yet, so nothing is recorded.
 */
export const gateTask: TaskFactory = (gateId, context) => {
  const gate = gateById.get(gateId);
  if (!gate) throw new Error(`Unknown gate challenge: ${gateId}`);
  const task = new GateTask(gate, context);
  return { destroy: () => task.destroy() };
};

type Screen =
  | { kind: "intro" }
  | { kind: "item"; index: number; answers: string[]; chosen?: string; typed: string }
  | { kind: "result"; score: GateScore; rewarded: boolean };

class GateTask {
  private items: GateItem[] = [];
  private results: boolean[] = [];
  private screen: Screen = { kind: "intro" };
  private showText = false;
  private speaking = false;
  private audioMessage = "";
  /** Bumped on every new playback or screen, so a stale speech promise is ignored. */
  private playToken = 0;
  private destroyed = false;
  /** Fades out the market crowd under a crier's line. */
  private stopCrowd?: () => void;

  constructor(private readonly gate: Gate, private readonly context: TaskContext) {
    this.newAttempt();
    this.go({ kind: "intro" });
  }

  destroy(): void {
    this.destroyed = true;
    this.playToken += 1;
    stopSpeaking();
    this.endCrowd();
  }

  private get labels(): Gate["labels"] {
    return this.gate.labels;
  }

  private newAttempt(): void {
    const previous = new Set(this.items.map((item) => item.id));
    this.items = drawGateItems(this.gate, Math.random, previous);
    this.results = [];
  }

  /** Switches screen, resets per-screen state, and starts the screen's audio. */
  private go(screen: Screen): void {
    stopSpeaking();
    this.endCrowd();
    this.playToken += 1;
    this.screen = screen;
    this.showText = false;
    this.audioMessage = "";
    this.speaking = false;
    if (screen.kind === "item") {
      const item = this.items[screen.index];
      if (item?.words.length) recordSeen(this.context.store, item.words);
    }
    this.render();
    void this.play();
  }

  /** The lines the current screen speaks (none for vocab/grammar items or after answering). */
  private screenLines(): GateLine[] {
    const screen = this.screen;
    if (screen.kind === "intro") return this.gate.intro;
    if (screen.kind === "result") return [screen.score.passed ? this.gate.outro.pass : this.gate.outro.fail];
    const item = this.items[screen.index];
    return item && isVoiced(item) ? [item.line] : [];
  }

  private endCrowd(): void {
    this.stopCrowd?.();
    this.stopCrowd = undefined;
  }

  private async play(rate = RATE): Promise<void> {
    const lines = this.screenLines();
    if (lines.length === 0 || this.destroyed) return;
    stopSpeaking();
    const token = ++this.playToken;
    this.speaking = true;
    this.audioMessage = "";
    this.render();
    // The town crier shouts over the market (Area 3).
    this.endCrowd();
    if (lines.some((line) => line.voice === CRIER_VOICE)) this.stopCrowd = startCrowd();
    try {
      for (const line of lines) {
        await speak(line.text, { rate, voice: line.voice });
        if (token !== this.playToken) return;
      }
    } catch (error) {
      if (token !== this.playToken || this.destroyed) return;
      this.audioMessage = error instanceof NoPolishVoiceError ? this.labels.noVoice : this.labels.audioError;
      console.error("Could not play gate line.", error);
    }
    if (token !== this.playToken || this.destroyed) return;
    this.endCrowd();
    this.speaking = false;
    this.render();
  }

  private render(): void {
    if (this.destroyed) return;
    const screen = this.screen;
    const body = screen.kind === "intro" ? this.introHtml() : screen.kind === "item" ? this.itemHtml(screen) : this.resultHtml(screen);
    this.context.root.innerHTML = `<article class="panel battle-panel gate-panel">${body}</article>`;
    this.bind();
  }

  private audioMessageHtml(): string {
    return this.audioMessage ? `<p class="battle-audio-message" role="alert">${escapeHtml(this.audioMessage)}</p>` : "";
  }

  private linesHtml(lines: GateLine[]): string {
    if (!this.showText) return "";
    return `<div class="battle-transcript gate-lines">${lines
      .map((line) => `<p>${escapeHtml(line.text)}</p>${standardHtml(line)}<p class="battle-explanation">${escapeHtml(line.en)}</p>`)
      .join("")}</div>`;
  }

  private textToggleHtml(): string {
    return `<button class="button secondary" data-action="toggle-text" aria-pressed="${this.showText}">${escapeHtml(this.showText ? this.labels.hideText : this.labels.showText)}</button>`;
  }

  /** Replay and slower replay (both free). The gate never shows a line's text before it is answered. */
  private replayHtml(): string {
    const disabled = this.speaking ? "disabled" : "";
    return `<button class="button secondary" data-action="replay" ${disabled}>${escapeHtml(this.labels.replay)}</button>`
      + `<button class="button secondary" data-action="slow" ${disabled}>${escapeHtml(playbackLabels.slow)}</button>`;
  }

  private listeningHint(): string {
    return this.speaking ? `<p class="battle-prompt gate-listening" role="status">${escapeHtml(this.labels.listening)}</p>` : "";
  }

  private introHtml(): string {
    return `<div class="meta"><span>${escapeHtml(this.gate.title)}</span><span class="gate-num">${escapeHtml(fillLabel(this.labels.passMark, { need: this.gate.passCorrect, total: this.items.length }))}</span></div>
      <h1>${escapeHtml(this.gate.title)}</h1>
      ${this.listeningHint()}
      ${this.audioMessageHtml()}
      ${this.linesHtml(this.gate.intro)}
      <div class="button-row battle-controls">
        ${this.replayHtml()}
        ${this.textToggleHtml()}
        <button class="button" data-action="begin">${escapeHtml(this.labels.begin)}</button>
      </div>`;
  }

  private itemHtml(screen: Extract<Screen, { kind: "item" }>): string {
    const item = this.items[screen.index];
    if (!item) throw new Error(`Gate ${this.gate.id}: no item ${screen.index} in this draw.`);
    const labels = this.labels;
    const correctAnswer = item.answers[0];
    const answered = screen.chosen !== undefined;
    const rightAnswer = answered && isGateAnswerCorrect(item, screen.chosen!);
    const typeLabel = {
      listening: labels.typeListening,
      dictation: labels.typeDictation ?? labels.typeListening,
      number: labels.typeNumber ?? labels.typeListening,
      vocab: labels.typeVocab,
      grammar: labels.typeGrammar,
    }[item.type];
    const counter = fillLabel(labels.question, { n: screen.index + 1, total: this.items.length });
    const voiced = isVoiced(item);
    const waiting = voiced && this.speaking && !answered;

    const typed = item.type === "dictation" || item.type === "number";
    const answers = typed ? this.dictationHtml(screen, answered, waiting, item.type === "number" ? { unit: item.unit } : undefined) : screen.answers.map((answer) => {
      const classes = [
        "answer",
        answered && answer === correctAnswer ? "correct" : "",
        answered && answer === screen.chosen && answer !== correctAnswer ? "incorrect" : "",
      ].filter(Boolean).join(" ");
      return `<button class="${classes}" data-answer="${escapeHtml(answer)}" ${answered || waiting ? "disabled" : ""}>${escapeHtml(answer)}</button>`;
    }).join("");

    const prompt = item.type === "grammar"
      ? `<p class="question gate-gap">${this.gapHtml(item.prompt, answered ? correctAnswer : undefined)}</p><p class="sub">${escapeHtml(item.promptEn)}</p>`
      : item.type === "dictation"
        ? `<p class="question">${escapeHtml(trialLabels.prompts.dictation)}</p><p class="sub">${escapeHtml(trialLabels.promptsEn.dictation)}</p>`
        : item.type === "number"
          ? `<p class="question">${escapeHtml(item.prompt)}</p><p class="sub">${escapeHtml(trialLabels.numberInput)}</p>`
          : `<p class="question">${escapeHtml(item.prompt)}</p>`;

    // Listening: the transcript appears after answering, or earlier only when the audio failed.
    const transcript = voiced && (answered || (item.type === "listening" && this.showText))
      ? `<div class="battle-transcript"><p>${answered ? highlight(item.line.text, item.keyPhrase) : escapeHtml(item.line.text)}</p>${answered ? `${standardHtml(item.line)}<p class="battle-explanation">${escapeHtml(item.line.en)}</p>` : ""}</div>`
      : "";
    const feedback = answered
      ? `<p class="battle-feedback ${rightAnswer ? "correct-feedback" : "incorrect-feedback"}" role="status">${escapeHtml(
        rightAnswer ? labels.correct : fillLabel(labels.wrong, { answer: gateAnswerText(item) }),
      )}</p>${typed && labels.typed ? `<p class="gate-typed">${escapeHtml(fillLabel(labels.typed, { answer: screen.chosen?.trim() || "…" }))}</p>` : ""}<p class="gate-explanation">${escapeHtml(item.explanation)}</p>`
      : "";
    const last = screen.index === this.items.length - 1;
    const controls = [
      voiced ? this.replayHtml() : "",
      item.type === "listening" && !answered && this.audioMessage && !this.showText
        ? `<button class="button secondary" data-action="toggle-text">${escapeHtml(labels.showText)}</button>`
        : "",
      answered ? `<button class="button" data-action="next">${escapeHtml(last ? labels.toResult : labels.next)}</button>` : "",
    ].join("");

    return `<div class="meta"><span>${escapeHtml(this.gate.title)} · ${escapeHtml(typeLabel)}</span><span class="gate-num">${escapeHtml(counter)}</span></div>
      ${this.listeningHint()}
      ${this.audioMessageHtml()}
      ${prompt}
      <div class="answers">${answers}</div>
      ${feedback}
      ${transcript}
      ${controls ? `<div class="button-row battle-controls">${controls}</div>` : ""}`;
  }

  /** Dictation: a text field (Enter checks), Polish letter buttons and a check button. The typed text survives re-renders. */
  private dictationHtml(screen: Extract<Screen, { kind: "item" }>, answered: boolean, waiting: boolean, number?: { unit?: string }): string {
    if (answered) return "";
    const disabled = waiting ? "disabled" : "";
    if (number) {
      // Number: digits only, the unit after the field, no letter buttons.
      const unit = number.unit ? `<span class="trial-number-unit">${escapeHtml(number.unit)}</span>` : "";
      return `<div class="trial-dictation trial-number gate-dictation">
          <div class="trial-number-field"><input class="trial-dictation-input" type="text" inputmode="numeric" maxlength="9" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(this.labels.typeNumber ?? "")}" value="${escapeHtml(screen.typed)}" ${disabled}>${unit}</div>
          <div class="button-row"><button class="button" data-action="check" ${disabled}>${escapeHtml(this.labels.check ?? "OK")}</button></div>
        </div>`;
    }
    const letters = trialLabels.letters
      .map((letter) => `<button class="button secondary trial-letter" data-letter="${escapeHtml(letter)}" ${disabled}>${escapeHtml(letter)}</button>`)
      .join("");
    return `<div class="trial-dictation gate-dictation">
        <input class="trial-dictation-input" type="text" lang="pl" autocomplete="off" spellcheck="false" aria-label="${escapeHtml(this.labels.typeDictation ?? "")}" value="${escapeHtml(screen.typed)}" ${disabled}>
        <div class="trial-letters">${letters}</div>
        <div class="button-row"><button class="button" data-action="check" ${disabled}>${escapeHtml(this.labels.check ?? "OK")}</button></div>
      </div>`;
  }

  private gapHtml(prompt: string, fill?: string): string {
    const gap = fill === undefined ? `<span class="gate-blank">___</span>` : `<span class="gate-blank filled">${escapeHtml(fill)}</span>`;
    return prompt.split("___").map(escapeHtml).join(gap);
  }

  private resultHtml(screen: Extract<Screen, { kind: "result" }>): string {
    const { score } = screen;
    const labels = this.labels;
    const outro = score.passed ? this.gate.outro.pass : this.gate.outro.fail;
    const rewards = this.gate.rewards;
    const rewardParts = [
      rewards.money ? formatMoney(rewards.money) : "",
      rewards.xp ? `${rewards.xp} XP` : "",
      ...rewards.items.map(({ item, count }) => `${itemById.get(item)?.name ?? item} ×${count}`),
    ].filter(Boolean);
    const rewardLine = !score.passed
      ? ""
      : screen.rewarded
        ? `<p class="gate-reward"><strong>${escapeHtml(labels.reward)}</strong> <span class="gate-num">${escapeHtml(rewardParts.join(", "))}</span></p>`
        : `<p class="gate-reward muted">${escapeHtml(labels.alreadyPassed)}</p>`;
    const buttons = score.passed
      ? `<button class="button" data-action="continue">${escapeHtml(labels.continue)}</button>`
      : `<button class="button" data-action="retry">${escapeHtml(labels.retry)}</button>
         <button class="button secondary" data-action="leave">${escapeHtml(labels.leave)}</button>`;
    return `<div class="meta"><span>${escapeHtml(this.gate.title)}</span><span class="gate-num">${escapeHtml(fillLabel(labels.passMark, { need: this.gate.passCorrect, total: score.total }))}</span></div>
      <h1>${escapeHtml(score.passed ? labels.passTitle : labels.failTitle)}</h1>
      <p class="score gate-score ${score.passed ? "passed" : "failed"}">${score.correct} / ${score.total}</p>
      ${rewardLine}
      ${this.listeningHint()}
      ${this.audioMessageHtml()}
      ${this.linesHtml([outro])}
      <div class="button-row battle-controls">
        ${this.replayHtml()}
        ${this.textToggleHtml()}
        ${buttons}
      </div>`;
  }

  private bind(): void {
    const root = this.context.root;
    const input = root.querySelector<HTMLInputElement>(".trial-dictation-input");
    const screen = this.screen;
    if (input && screen.kind === "item") {
      input.addEventListener("input", () => {
        screen.typed = input.value;
      });
      input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        this.answer(screen.typed);
      });
      root.querySelectorAll<HTMLButtonElement>("[data-letter]").forEach((button) => {
        // Keep the caret in the field: don't take focus on mouse down.
        button.addEventListener("mousedown", (event) => event.preventDefault());
        button.addEventListener("click", () => {
          const start = input.selectionStart ?? input.value.length;
          input.setRangeText(button.dataset.letter ?? "", start, input.selectionEnd ?? start, "end");
          screen.typed = input.value;
          input.focus();
        });
      });
      if (!input.disabled) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    }
    root.querySelectorAll<HTMLButtonElement>("[data-answer]").forEach((button) => {
      button.addEventListener("click", () => this.answer(button.dataset.answer));
    });
    root.querySelectorAll<HTMLButtonElement>("[data-action]").forEach((button) => {
      button.addEventListener("click", () => this.action(button.dataset.action));
    });
  }

  private action(action: string | undefined): void {
    switch (action) {
      case "toggle-text":
        this.showText = !this.showText;
        this.render();
        return;
      case "replay":
        void this.play();
        return;
      case "slow":
        void this.play(SLOW_RATE);
        return;
      case "check":
        if (this.screen.kind === "item") this.answer(this.screen.typed);
        return;
      case "begin":
        this.goToItem(0);
        return;
      case "next":
        if (this.screen.kind === "item") this.goToItem(this.screen.index + 1);
        return;
      case "retry":
        this.newAttempt();
        this.goToItem(0);
        return;
      case "continue":
        this.context.finish({ passed: true });
        return;
      case "leave":
        this.context.finish({ passed: false });
        return;
    }
  }

  private goToItem(index: number): void {
    const item = this.items[index];
    if (!item) {
      this.showResult();
      return;
    }
    this.go({ kind: "item", index, answers: shuffleWith(item.answers, Math.random), typed: "" });
  }

  private answer(answer: string | undefined): void {
    const screen = this.screen;
    if (screen.kind !== "item" || screen.chosen !== undefined || answer === undefined) return;
    const item = this.items[screen.index];
    if (!item) return;
    const correct = isGateAnswerCorrect(item, answer);
    screen.chosen = answer;
    this.results[screen.index] = correct;
    if (item.words.length) recordResult(this.context.store, item.words, correct);
    if (isVoiced(item)) recordAnswer(this.context.store, "listen", correct);
    stopSpeaking();
    this.playToken += 1;
    this.speaking = false;
    this.showText = false;
    this.render();
  }

  private showResult(): void {
    const score = scoreGate(this.results, this.gate.passCorrect);
    let rewarded = false;
    if (score.passed) {
      this.context.store.update((draft) => {
        rewarded = applyGatePass(draft, this.gate);
      });
      if (rewarded) this.context.grant({ xp: this.gate.rewards.xp, gold: this.gate.rewards.money });
    }
    this.go({ kind: "result", score, rewarded });
  }
}

/** Items with a spoken line: listening, dictation, number. */
function isVoiced(item: GateItem): item is Extract<GateItem, { line: GateLine }> {
  return item.type === "listening" || item.type === "dictation" || item.type === "number";
}

function highlight(text: string, phrase: string): string {
  const start = text.indexOf(phrase);
  if (start < 0) return escapeHtml(text);
  return `${escapeHtml(text.slice(0, start))}<mark>${escapeHtml(phrase)}</mark>${escapeHtml(text.slice(start + phrase.length))}`;
}
