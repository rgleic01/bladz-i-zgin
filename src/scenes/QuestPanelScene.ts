import { recordAnswer } from "../progression/answerLog";
import { NoPolishVoiceError, speak, stopSpeaking } from "../audio/speech";
import type { GlossaryEntry } from "../challenge/content";
import type { ChoiceOption, Question, Reading, VoicedLine } from "../quests/content";
import { normalise } from "../side/listening";
import { burnCandle, playbackLabels, revealCost, showTextLabel, SLOW_RATE } from "../progression/candles";
import { gameStore } from "../state/store";
import { shuffle } from "../ui/html";
import { worldContent } from "../world/content";
import { glossaryLemmas, questionLemmas } from "../words/mapping";
import { recordResult, recordSeen } from "../words/record";
import { actionButton, DomPanelScene, el, type PanelStartData } from "./DomPanelScene";
import { SceneKey } from "./keys";
import { standardRow } from "../ui/standard";

export type QuestPanelResult = {
  /** false when closed before the end (× or Esc). */
  completed: boolean;
  /** Questions passed (true when there were none). */
  passed: boolean;
  /** The player revealed a hidden transcript without paying a candle (costs the perfect bonus). */
  revealed: boolean;
  /** Choice steps: the option picked. */
  choice?: string;
};

export type QuestPanelData = PanelStartData & {
  speaker?: string;
  /** Voiced lines, played one after another when the panel opens. */
  lines?: VoicedLine[];
  /** The player's own voice (a memory lived as someone else): lines in it are marked as theirs, unless every line is. */
  selfVoice?: string;
  /** Listening steps: the Polish text stays hidden unless the player asks for it. */
  hideText?: boolean;
  /** Practice (the parish school): showing the text is free. */
  freeText?: boolean;
  /** Narration shown as text (e.g. what the player finds). */
  narration?: string;
  reading?: Reading;
  questions?: Question[];
  /** Correct answers needed; default all. */
  pass?: number;
  /** No "try again" after a miss (campfire talks: a missed talk comes back at a later rest). */
  oneTry?: boolean;
  glossary?: GlossaryEntry[];
  /** Dictation step: each of `lines` is played and typed in turn; `pass` must be right. */
  dictation?: { accept?: Record<string, string[]>; pass: number };
  /** Choice step: after the lines, the player picks one (closing the panel picks nothing). */
  choices?: ChoiceOption[];
  onDone: (result: QuestPanelResult) => void;
};

type Phase =
  | { kind: "intro" }
  | { kind: "question"; index: number; picked?: string; options: string[] }
  | { kind: "dictate"; index: number; typed: string; checked?: boolean; right?: boolean }
  | { kind: "result" };

const RATE = 0.95;

/**
 * Quest dialogue panel: plays an NPC's voiced lines (text hidden on listening
 * steps; "show text" reveals it), or shows a reading, then asks the step's
 * questions. Records word mastery for the step's glossary.
 */
export class QuestPanelScene extends DomPanelScene<QuestPanelData> {
  private phase: Phase = { kind: "intro" };
  private revealed = false;
  /** The reveal was paid for (a candle) or free (practice). */
  private revealPaid = false;
  private showGlossary = false;
  private score = 0;
  private playing = -1;
  private playToken = 0;
  private voiceMessage = "";
  private finished = false;

  constructor() {
    super(SceneKey.QuestPanel);
  }

  create(data: QuestPanelData): void {
    this.phase = { kind: "intro" };
    this.revealed = !data.hideText;
    this.revealPaid = false;
    this.showGlossary = false;
    this.score = 0;
    this.playing = -1;
    this.voiceMessage = "";
    this.finished = false;
    super.create(data);
    const glossary = this.glossary();
    if (glossary.length) recordSeen(gameStore, glossaryLemmas(glossary));
    if (data.dictation) this.goToDictation(0);
    else void this.playLines();
    this.events.once("shutdown", () => {
      this.playToken += 1;
      stopSpeaking();
      if (!this.finished) this.startData.onDone({ completed: false, passed: false, revealed: this.unpaidReveal() });
    });
  }

  protected closeLabel(): string {
    return worldContent.dialogue.close;
  }

  private glossary(): GlossaryEntry[] {
    return [...(this.startData.glossary ?? []), ...(this.startData.reading?.glossary ?? [])];
  }

  private questions(): Question[] {
    return this.startData.reading?.questions ?? this.startData.questions ?? [];
  }

  private unpaidReveal(): boolean {
    return this.revealed && !this.revealPaid;
  }

  private async playLines(rate = RATE, only?: number): Promise<void> {
    const all = this.startData.lines ?? [];
    const lines = only === undefined ? all : all.slice(only, only + 1);
    const token = ++this.playToken;
    stopSpeaking();
    for (let i = 0; i < lines.length; i += 1) {
      if (token !== this.playToken) return;
      this.playing = only ?? i;
      this.rerender();
      try {
        await speak(lines[i].text, { rate, voice: lines[i].voice });
      } catch (error) {
        if (error instanceof NoPolishVoiceError) this.voiceMessage = worldContent.dialogue.noVoice;
      }
    }
    if (token !== this.playToken) return;
    this.playing = -1;
    this.rerender();
  }

  private finish(passed: boolean, choice?: string): void {
    this.finished = true;
    const onDone = this.startData.onDone;
    const result = { completed: true, passed, revealed: this.unpaidReveal(), choice };
    this.close();
    onDone(result);
  }

  protected render(): void {
    const data = this.startData;
    const root = this.root;
    root.replaceChildren();
    const panel = el("article", "panel quest-panel");
    root.append(panel);
    if (data.speaker) panel.append(el("h2", undefined, data.speaker));
    if (data.reading) panel.append(el("h2", undefined, data.reading.title));

    if (this.phase.kind === "intro") this.renderIntro(panel);
    else if (this.phase.kind === "question") this.renderQuestion(panel, this.phase);
    else if (this.phase.kind === "dictate") this.renderDictation(panel, this.phase);
    else this.renderResult(panel);

    if (this.voiceMessage) panel.append(el("p", "quest-voice-note", this.voiceMessage));
  }

  /** One of the player's own lines (see `selfVoice`). */
  private isSelf(line: VoicedLine): boolean {
    const { selfVoice, lines = [] } = this.startData;
    return !!selfVoice && line.voice === selfVoice && lines.some((other) => other.voice !== selfVoice);
  }

  private renderIntro(panel: HTMLElement): void {
    const labels = worldContent.dialogue;
    const data = this.startData;
    const lines = data.lines ?? [];
    if (lines.length) {
      const list = el("div", "quest-lines");
      lines.forEach((line, i) => {
        const row = el("p", `quest-line${i === this.playing ? " playing" : ""}${this.isSelf(line) ? " self" : ""}`);
        row.textContent = this.revealed ? line.text : i === this.playing ? `♪ ${labels.listen}` : "♪ …";
        if (this.isSelf(line)) row.prepend(el("span", "quest-self", labels.you));
        list.append(row);
        const standard = this.revealed ? standardRow(line) : null;
        if (standard) list.append(standard);
      });
      panel.append(list);
      if (!this.revealed) {
        panel.append(el("p", "quest-hint", labels.hiddenText));
        if (this.revealCost() === "penalty") panel.append(el("p", "quest-hint", playbackLabels.noCandle));
      }
    }
    if (data.narration) panel.append(el("p", "quest-narration", data.narration));
    if (data.reading) {
      for (const paragraph of data.reading.text.split(/\n\s*\n/)) panel.append(el("p", "quest-reading", paragraph));
    }
    this.appendGlossary(panel);

    const buttons = el("div", "button-row");
    const questions = this.questions();
    if (data.choices) {
      const options = el("div", "answers quest-choices");
      for (const option of data.choices) {
        const button = actionButton(option.text, () => this.finish(true, option.id));
        button.className = "answer";
        button.title = option.en;
        options.append(button);
      }
      panel.append(options);
    } else {
      buttons.append(
        actionButton(questions.length ? labels.toQuestions : labels.next, () => {
          if (questions.length) this.goToQuestion(0);
          else this.finish(true);
        }),
      );
    }
    if (lines.length) buttons.append(...this.playButtons());
    if (lines.length && !this.revealed) {
      const cost = this.revealCost();
      buttons.append(
        actionButton(showTextLabel(cost, gameStore.state), () => {
          this.revealed = true;
          this.revealPaid = cost !== "penalty";
          if (cost === "candle") burnCandle(gameStore);
          this.rerender();
        }, { secondary: true }),
      );
    }
    panel.append(buttons);
  }

  private revealCost() {
    return revealCost(gameStore.state, { free: this.startData.freeText, penaltyAllowed: true });
  }

  /** Replay and slower replay: always free. */
  private playButtons(): HTMLButtonElement[] {
    return [
      actionButton(worldContent.dialogue.replay, () => void this.playLines(), { secondary: true }),
      actionButton(playbackLabels.slow, () => void this.playLines(SLOW_RATE), { secondary: true }),
    ];
  }

  private appendGlossary(panel: HTMLElement): void {
    const glossary = this.startData.reading?.glossary ?? [];
    if (!glossary.length) return;
    const toggle = actionButton(worldContent.dialogue.glossary, () => {
      this.showGlossary = !this.showGlossary;
      this.rerender();
    }, { secondary: true });
    panel.append(toggle);
    if (!this.showGlossary) return;
    const list = el("dl", "quest-glossary");
    for (const entry of glossary) list.append(el("dt", undefined, entry.form), el("dd", undefined, `${entry.base}: ${entry.english}`));
    panel.append(list);
  }

  private goToQuestion(index: number): void {
    const question = this.questions()[index];
    this.phase = { kind: "question", index, options: shuffle(question.answers) };
    this.rerender();
  }

  private renderQuestion(panel: HTMLElement, phase: Extract<Phase, { kind: "question" }>): void {
    const labels = worldContent.dialogue;
    const questions = this.questions();
    const question = questions[phase.index];
    const correct = question.answers[0];
    panel.append(
      el("p", "meta", labels.question.replace("{n}", String(phase.index + 1)).replace("{total}", String(questions.length))),
      el("h3", "quest-prompt", question.prompt),
    );
    const answers = el("div", "answers");
    for (const option of phase.options) {
      const state = phase.picked === undefined ? "" : option === correct ? " correct" : option === phase.picked ? " incorrect" : "";
      const button = actionButton(option, () => this.answer(phase, option));
      button.className = `answer${state}`;
      button.disabled = phase.picked !== undefined;
      answers.append(button);
    }
    panel.append(answers);

    const buttons = el("div", "button-row");
    if (phase.picked !== undefined) {
      const right = phase.picked === correct;
      panel.append(el("p", `quest-feedback ${right ? "good" : "bad"}`, right ? labels.correct : labels.wrong));
      if (question.explanation) panel.append(el("p", "quest-explanation", question.explanation));
      buttons.append(
        actionButton(labels.next, () => {
          if (phase.index + 1 < questions.length) this.goToQuestion(phase.index + 1);
          else {
            this.phase = { kind: "result" };
            this.rerender();
          }
        }),
      );
    }
    if ((this.startData.lines ?? []).length) buttons.append(...this.playButtons());
    panel.append(buttons);
  }

  private answer(phase: Extract<Phase, { kind: "question" }>, option: string): void {
    if (phase.picked !== undefined) return;
    const question = this.questions()[phase.index];
    const right = option === question.answers[0];
    if (right) this.score += 1;
    phase.picked = option;
    const lemmas = questionLemmas(this.glossary(), question);
    if (lemmas.length) recordResult(gameStore, lemmas, right);
    // Stats: a reading's questions count as reading, a voiced step's as listening.
    const skill = this.startData.reading ? "read" : (this.startData.lines ?? []).length ? "listen" : undefined;
    if (skill) recordAnswer(gameStore, skill, right);
    this.rerender();
  }

  // ---- dictation ----------------------------------------------------------------

  private goToDictation(index: number): void {
    this.phase = { kind: "dictate", index, typed: "" };
    this.rerender();
    void this.playLines(RATE, index);
  }

  /** One line at a time: listen, type, check; then the correct text and what was typed. */
  private renderDictation(panel: HTMLElement, phase: Extract<Phase, { kind: "dictate" }>): void {
    const labels = worldContent.dialogue;
    const trial = worldContent.trial;
    const lines = this.startData.lines ?? [];
    const line = lines[phase.index];
    panel.append(
      el("p", "meta", labels.question.replace("{n}", String(phase.index + 1)).replace("{total}", String(lines.length))),
      el("h3", "quest-prompt", trial.prompts.dictation),
      el("p", "quest-hint", trial.promptsEn.dictation),
    );
    if (!phase.checked) {
      panel.append(this.dictationField(phase));
    } else {
      panel.append(
        el("p", `quest-feedback ${phase.right ? "good" : "bad"}`, phase.right ? labels.correct : labels.wrong),
        el("p", "quest-line", line.text),
        ...[standardRow(line)].filter((row): row is HTMLElement => row !== null),
        el("p", "quest-hint", line.en),
        el("p", "trial-typed", trial.typed.replace("{answer}", phase.typed)),
      );
    }
    const buttons = el("div", "button-row");
    if (phase.checked) {
      buttons.append(
        actionButton(labels.next, () => {
          if (phase.index + 1 < lines.length) this.goToDictation(phase.index + 1);
          else {
            this.phase = { kind: "result" };
            this.rerender();
          }
        }),
      );
    }
    buttons.append(
      actionButton(labels.replay, () => void this.playLines(RATE, phase.index), { secondary: true }),
      actionButton(playbackLabels.slow, () => void this.playLines(SLOW_RATE, phase.index), { secondary: true }),
    );
    panel.append(buttons);
  }

  private checkDictation(phase: Extract<Phase, { kind: "dictate" }>): void {
    if (phase.checked) return;
    const line = (this.startData.lines ?? [])[phase.index];
    const typed = normalise(phase.typed);
    const accepted = [line.text, ...(this.startData.dictation?.accept?.[line.id] ?? [])];
    phase.right = typed.length > 0 && accepted.some((answer) => normalise(answer) === typed);
    phase.checked = true;
    if (phase.right) this.score += 1;
    recordAnswer(gameStore, "listen", phase.right);
    this.rerender();
  }

  /** A text field (Enter checks), buttons for the Polish letters, and a check button. */
  private dictationField(phase: Extract<Phase, { kind: "dictate" }>): HTMLElement {
    const labels = worldContent.trial;
    const wrap = el("div", "trial-dictation");
    const input = el("input", "trial-dictation-input");
    input.type = "text";
    input.value = phase.typed;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.lang = "pl";
    input.setAttribute("aria-label", labels.prompts.dictation);
    const submit = () => this.checkDictation(phase);
    input.addEventListener("input", () => {
      phase.typed = input.value;
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submit();
      }
    });
    const letters = el("div", "trial-letters");
    for (const letter of labels.letters) {
      const button = actionButton(letter, () => {
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        input.setRangeText(letter, start, end, "end");
        phase.typed = input.value;
        input.focus();
      }, { secondary: true });
      button.classList.add("trial-letter");
      button.addEventListener("mousedown", (event) => event.preventDefault());
      letters.append(button);
    }
    const row = el("div", "button-row");
    row.append(actionButton(labels.check, submit));
    wrap.append(input, letters, row);
    requestAnimationFrame(() => {
      if (!input.isConnected || document.activeElement === input || document.activeElement?.tagName === "BUTTON") return;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return wrap;
  }

  private renderResult(panel: HTMLElement): void {
    const labels = worldContent.dialogue;
    const total = this.startData.dictation ? (this.startData.lines ?? []).length : this.questions().length;
    const needed = this.startData.dictation?.pass ?? this.startData.pass ?? total;
    const passed = this.score >= needed;
    panel.append(
      el("p", "quest-score", labels.score.replace("{score}", String(this.score)).replace("{total}", String(total))),
      el("p", `quest-feedback ${passed ? "good" : "bad"}`, passed ? labels.passed : this.startData.oneTry ? labels.failedOnce : labels.failed),
    );
    // Passed: the recording is no longer a test, so its text is free (click any word to look it up or bank it).
    // Not after a miss: the player tries again (or, for a campfire talk, hears it again at a later rest).
    const lines = this.startData.lines ?? [];
    if (passed && lines.length) {
      const transcript = el("div", "trial-transcript");
      for (const line of lines) {
        const row = el("p", `quest-line${this.isSelf(line) ? " self" : ""}`, line.text);
        if (this.isSelf(line)) row.prepend(el("span", "quest-self", labels.you));
        transcript.append(row);
        const standard = standardRow(line);
        if (standard) transcript.append(standard);
        const en = el("p", "quest-log-en", line.en);
        en.lang = "en";
        transcript.append(en);
      }
      panel.append(transcript);
    }
    const buttons = el("div", "button-row");
    if (passed) buttons.append(actionButton(labels.next, () => this.finish(true)));
    else if (this.startData.oneTry) buttons.append(actionButton(labels.close, () => this.finish(false)));
    else {
      buttons.append(
        actionButton(labels.tryAgain, () => {
          this.score = 0;
          if (this.startData.dictation) {
            this.goToDictation(0);
            return;
          }
          this.phase = { kind: "intro" };
          this.rerender();
          void this.playLines();
        }),
        actionButton(labels.close, () => this.finish(false), { secondary: true }),
      );
    }
    panel.append(buttons);
  }
}
