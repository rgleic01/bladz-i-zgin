import { recordAnswer } from "../progression/answerLog";
import { trialPerks } from "../progression/perks";
import { burnCandle, playbackLabels, revealCost, showTextLabel, SLOW_RATE } from "../progression/candles";
import { NoPolishVoiceError, speak, stopSpeaking } from "../audio/speech";
import { bank } from "../side/content";
import type { BankLine, DrawRule, ListeningItem } from "../side/listening";
import { CRIER_VOICE, filledLine, normalise, TYPED_FORMATS } from "../side/listening";
import { startCrowd } from "../audio/sfx";
import { shuffleWith } from "../side/run";
import { answerTrial, currentItem, startTrial, trialOutcome, type Trial } from "../side/trial";
import { gameStore } from "../state/store";
import { worldContent } from "../world/content";
import { glossaryLemmas } from "../words/mapping";
import { recordResult, recordSeen } from "../words/record";
import { actionButton, DomPanelScene, el, lookCanvas, paintedFigure, spriteCanvas, type PanelStartData } from "./DomPanelScene";
import { SceneKey } from "./keys";
import { standardRow } from "../ui/standard";

export type TrialOutcome = "won" | "lost" | "left";

export type TrialData = PanelStartData & {
  /** Who speaks (shown as the heading). */
  name: string;
  /** The speaker's sprite, shown big next to the heading (speaking creatures; Rob, 2026-12-18). */
  portrait?: { sheet: string; frame: number };
  /** The speaker's painted figure (creature or relic-stage id), shown instead of the portrait when there is one. */
  figure?: string;
  /** Optional subtitle, e.g. a relic stage title. */
  title?: string;
  intro: BankLine[];
  win: BankLine[];
  lose: BankLine[];
  hp: number;
  hearts: number;
  draw: DrawRule;
  /** Use these items instead of drawing (e.g. Weles's trial on missed words). */
  items?: ListeningItem[];
  /** Practice (the parish school): showing an item's text is free. */
  freeText?: boolean;
  /** A lost trial ends; no second try (Nawia). */
  noRetry?: boolean;
  /** Level-up perks (extra hearts, free text looks) count: creatures, chests and relic stages only, never Nawia or practice. */
  perks?: boolean;
  /** Called after the player wins, before the win screen; returns the reward text to show. */
  onWin?: () => string | undefined;
  onDone: (outcome: TrialOutcome) => void;
};

type Phase =
  | { kind: "intro" }
  | { kind: "item"; options: string[]; tapped: string[]; textShown?: boolean; typed: string }
  | { kind: "feedback"; item: ListeningItem; right: boolean; picked: string | string[] }
  | { kind: "end"; won: boolean; reward?: string };

const RATE = 0.95;

/**
 * A listening trial (speaking creatures, whisper-locked chests, relic stages):
 * hp right answers win, hearts mistakes lose; items never repeat within a trial.
 * The Polish stays hidden until the item is answered (pillar 2).
 */
export class TrialScene extends DomPanelScene<TrialData> {
  private trial!: Trial;
  private phase: Phase = { kind: "intro" };
  private playing = false;
  /** Fades out the crowd under a crier item. */
  private stopCrowd?: () => void;
  private heardOnce = false;
  private playToken = 0;
  private voiceMessage = "";
  private showIntroText = false;
  private outcome: TrialOutcome = "left";
  private attempted = new Set<string>();
  /** Free text looks left in this trial (perk "freeTranscript"). */
  private freeReveals = 0;

  constructor() {
    super(SceneKey.Trial);
  }

  create(data: TrialData): void {
    this.phase = { kind: "intro" };
    this.outcome = "left";
    this.showIntroText = false;
    this.attempted = new Set();
    this.newTrial(data);
    super.create(data);
    this.events.once("shutdown", () => {
      this.playToken += 1;
      stopSpeaking();
      this.stopCrowd?.();
      data.onDone(this.outcome);
    });
    void this.play(data.intro);
  }

  protected closeLabel(): string {
    return worldContent.dialogue.close;
  }

  private newTrial(data: TrialData): void {
    const source = data.items && this.attempted.size === 0 ? data.items : bank;
    const perks = trialPerks(gameStore.state, data.perks === true && !data.freeText);
    this.freeReveals = perks.freeReveals;
    this.trial = startTrial(source, { hp: data.hp, hearts: data.hearts + perks.extraHearts, draw: data.items ? {} : data.draw }, Math.random, this.attempted);
    for (const item of this.trial.items) this.attempted.add(item.id);
  }

  // ---- audio ------------------------------------------------------------------

  private async play(lines: readonly BankLine[], rate = RATE): Promise<void> {
    const token = ++this.playToken;
    stopSpeaking();
    this.playing = true;
    this.voiceMessage = "";
    this.rerender();
    // The town crier shouts over the market.
    this.stopCrowd?.();
    this.stopCrowd = lines.some((line) => line.voice === CRIER_VOICE) ? startCrowd() : undefined;
    for (let i = 0; i < lines.length; i += 1) {
      if (token !== this.playToken) return;
      try {
        await speak(lines[i].text, { rate, voice: lines[i].voice });
      } catch (error) {
        if (error instanceof NoPolishVoiceError) this.voiceMessage = worldContent.dialogue.noVoice;
      }
    }
    if (token !== this.playToken) return;
    this.stopCrowd?.();
    this.stopCrowd = undefined;
    this.playing = false;
    this.heardOnce = true;
    this.rerender();
  }

  private playItem(rate = RATE): void {
    const item = currentItem(this.trial);
    if (item) void this.play(item.lines, rate);
  }

  // ---- flow -------------------------------------------------------------------

  private begin(): void {
    this.toItem();
  }

  private toItem(): void {
    const item = currentItem(this.trial);
    if (!item) return;
    this.heardOnce = false;
    const options = shuffleWith(item.options, Math.random);
    this.phase = { kind: "item", options, tapped: [], typed: "" };
    recordSeen(gameStore, glossaryLemmas(item.glossary));
    this.playItem();
  }

  private answer(picked: string | string[]): void {
    const item = currentItem(this.trial);
    if (!item) return;
    this.playToken += 1;
    stopSpeaking();
    this.stopCrowd?.();
    this.playing = false;
    const right = answerTrial(this.trial, picked);
    // Switch phase before touching the store: a store change re-renders the panel.
    this.phase = { kind: "feedback", item, right, picked };
    recordResult(gameStore, glossaryLemmas(item.glossary), right);
    recordAnswer(gameStore, "listen", right);
    this.rerender();
  }

  private next(): void {
    const outcome = trialOutcome(this.trial);
    if (!outcome) {
      this.toItem();
      return;
    }
    const won = outcome === "won";
    this.outcome = won ? "won" : "lost";
    const reward = won ? this.startData.onWin?.() : undefined;
    this.phase = { kind: "end", won, reward };
    void this.play(won ? this.startData.win : this.startData.lose);
  }

  private retry(): void {
    this.outcome = "left";
    this.newTrial(this.startData);
    this.toItem();
  }

  // ---- render -----------------------------------------------------------------

  protected render(): void {
    const labels = worldContent.trial;
    const data = this.startData;
    const panel = el("article", "panel trial-panel");
    const head = el("div", "trial-head");
    const titles = el("div");
    titles.append(el("h2", undefined, data.name));
    if (data.title) titles.append(el("p", "quest-hint", data.title));
    const painted = data.figure ? paintedFigure(data.figure) : undefined;
    if (painted || data.portrait) {
      const who = el("div", "trial-who");
      who.append(painted ? lookCanvas(painted, "trial-portrait") : spriteCanvas(data.portrait!, "trial-portrait"), titles);
      head.append(who);
    } else head.append(titles);
    if (this.phase.kind !== "intro") head.append(this.meters());
    panel.append(head);
    if (this.voiceMessage) panel.append(el("p", "quest-voice-note", this.voiceMessage));

    switch (this.phase.kind) {
      case "intro":
        panel.append(this.spokenLines(data.intro));
        panel.append(this.row(actionButton(labels.begin, () => this.begin()), this.textToggle(), this.replayButton(() => void this.play(data.intro))));
        break;
      case "item":
        this.renderItem(panel, this.phase);
        break;
      case "feedback":
        this.renderFeedback(panel, this.phase);
        break;
      case "end": {
        const end = this.phase;
        panel.append(el("p", end.won ? "quest-feedback good trial-result" : "quest-feedback bad trial-result", end.won ? labels.won : labels.lost));
        panel.append(this.spokenLines(end.won ? data.win : data.lose));
        if (end.reward) panel.append(el("p", "trial-reward", labels.reward.replace("{rewards}", end.reward)));
        const buttons = end.won
          ? [actionButton(labels.next, () => this.close())]
          : data.noRetry
            ? [actionButton(labels.next, () => this.close())]
            : [actionButton(labels.retry, () => this.retry()), actionButton(labels.leave, () => this.close(), { secondary: true })];
        panel.append(this.row(...buttons, this.textToggle()));
        break;
      }
    }
    this.root.replaceChildren(panel);
  }

  private renderItem(panel: HTMLElement, phase: Extract<Phase, { kind: "item" }>): void {
    const labels = worldContent.trial;
    const item = currentItem(this.trial);
    if (!item) return;
    panel.append(this.prompt(item));
    if (this.playing && !this.heardOnce) {
      panel.append(el("p", "trial-listening", labels.listening));
    } else if (item.format === "sequence") {
      const order = el("ol", "trial-sequence");
      for (const tapped of phase.tapped) order.append(el("li", undefined, tapped));
      panel.append(order);
      const left = phase.options.filter((option) => !phase.tapped.includes(option));
      const answers = el("div", "trial-answers");
      for (const option of left) {
        answers.append(
          actionButton(option, () => {
            phase.tapped.push(option);
            if (phase.tapped.length === item.options.length) this.answer([...phase.tapped]);
            else this.rerender();
          }, { secondary: true }),
        );
      }
      panel.append(answers);
      if (phase.tapped.length) {
        panel.append(this.row(actionButton(labels.undo, () => {
          phase.tapped.pop();
          this.rerender();
        }, { secondary: true })));
      }
    } else if (item.format === "dictation") {
      panel.append(this.dictationField(phase));
    } else if (item.format === "number") {
      panel.append(this.dictationField(phase, true, item.unit));
    } else {
      if (item.format === "gap" && item.gapText) panel.append(el("p", "trial-gap", item.gapText));
      const answers = el("div", "trial-answers");
      for (const option of phase.options) answers.append(actionButton(option, () => this.answer(option), { secondary: true }));
      panel.append(answers);
    }
    panel.append(
      this.row(
        this.replayButton(() => this.playItem()),
        actionButton(labels.slow, () => this.playItem(SLOW_RATE), { secondary: true, disabled: this.playing }),
        // Typed formats never show the text before answering: the text holds the answer.
        ...(phase.textShown || TYPED_FORMATS.has(item.format) ? [] : [this.showItemTextButton(phase)]),
      ),
    );
    if (phase.textShown) {
      const transcript = el("div", "trial-transcript");
      for (const line of item.lines) transcript.append(el("p", "quest-line", line.text));
      panel.append(transcript);
    } else if (!TYPED_FORMATS.has(item.format) && this.itemRevealCost() === "unavailable") {
      panel.append(el("p", "quest-hint", playbackLabels.noCandle));
    }
  }

  /**
   * Dictation: a text field (Enter checks), buttons for the Polish letters, and a check button.
   * Number (numeric): digits only, the unit after the field, no letters.
   * Typed text survives re-renders.
   */
  private dictationField(phase: Extract<Phase, { kind: "item" }>, numeric = false, unit?: string): HTMLElement {
    const labels = worldContent.trial;
    const wrap = el("div", numeric ? "trial-dictation trial-number" : "trial-dictation");
    const input = el("input", "trial-dictation-input");
    input.type = "text";
    input.value = phase.typed;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.lang = "pl";
    input.setAttribute("aria-label", numeric ? labels.numberInput : labels.prompts.dictation);
    if (numeric) {
      input.inputMode = "numeric";
      input.maxLength = 9;
    }
    const submit = () => this.answer(phase.typed);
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
    for (const letter of numeric ? [] : labels.letters) {
      const button = actionButton(letter, () => {
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        input.setRangeText(letter, start, end, "end");
        phase.typed = input.value;
        input.focus();
      }, { secondary: true });
      button.classList.add("trial-letter");
      // Keep the caret in the field: don't take focus on mouse down.
      button.addEventListener("mousedown", (event) => event.preventDefault());
      letters.append(button);
    }
    if (numeric) {
      const field = el("div", "trial-number-field");
      field.append(input);
      if (unit) field.append(el("span", "trial-number-unit", unit));
      wrap.append(field, this.row(actionButton(labels.check, submit)));
    } else wrap.append(input, letters, this.row(actionButton(labels.check, submit)));
    // Focus the field once it is in the page (after this render, and after re-renders while typing).
    requestAnimationFrame(() => {
      if (!input.isConnected || document.activeElement === input || document.activeElement?.tagName === "BUTTON") return;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return wrap;
  }

  private itemRevealCost() {
    return revealCost(gameStore.state, { free: this.startData.freeText || this.freeReveals > 0, penaltyAllowed: false });
  }

  /** Shows the Polish before answering: free in practice, else one candle; disabled without one. */
  private showItemTextButton(phase: Extract<Phase, { kind: "item" }>): HTMLButtonElement {
    const cost = this.itemRevealCost();
    return actionButton(showTextLabel(cost, gameStore.state), () => {
      if (cost === "unavailable") return;
      phase.textShown = true;
      if (cost === "candle") burnCandle(gameStore);
      else if (cost === "free" && !this.startData.freeText) this.freeReveals -= 1;
      this.rerender();
    }, { secondary: true, disabled: cost === "unavailable" });
  }

  private renderFeedback(panel: HTMLElement, phase: Extract<Phase, { kind: "feedback" }>): void {
    const labels = worldContent.trial;
    const { item, right } = phase;
    panel.append(this.prompt(item));
    panel.append(el("p", right ? "quest-feedback good" : "quest-feedback bad", right ? labels.correct : labels.wrong));
    if (!right) {
      if (item.format === "sequence") {
        panel.append(el("p", undefined, labels.rightOrder));
        const order = el("ol", "trial-sequence");
        for (const option of item.options) order.append(el("li", undefined, option));
        panel.append(order);
      } else if (TYPED_FORMATS.has(item.format) && item.answer !== undefined) {
        panel.append(el("p", "trial-typed", labels.typed.replace("{answer}", typeof phase.picked === "string" && phase.picked.trim() ? phase.picked : "…")));
        const answer = item.format === "number" && item.unit ? `${item.answer} ${item.unit}` : String(item.answer);
        panel.append(el("p", undefined, labels.rightAnswer.replace("{answer}", answer)));
      } else if (item.answer !== undefined) {
        panel.append(el("p", undefined, labels.rightAnswer.replace("{answer}", String(item.answer))));
      }
    }
    const transcript = el("div", "trial-transcript");
    for (const line of item.lines) {
      const p = el("p", "quest-line");
      p.append(highlight(filledLine(line.text, item), item.keyPhrase));
      if (line.en) p.append(el("span", "help-en", line.en));
      transcript.append(p);
      const standard = standardRow(line);
      if (standard) transcript.append(standard);
    }
    panel.append(transcript);
    panel.append(el("p", "quest-hint", item.explanation));
    panel.append(this.row(actionButton(labels.next, () => this.next()), this.replayButton(() => this.playItem())));
  }

  private prompt(item: ListeningItem): HTMLElement {
    const labels = worldContent.trial;
    const wrap = el("div", "quest-prompt");
    const fixed = item.format in labels.prompts ? (item.format as keyof typeof labels.prompts) : undefined;
    if (item.question && !fixed) {
      wrap.append(el("strong", undefined, item.question));
    } else if (fixed) {
      wrap.append(el("strong", undefined, labels.prompts[fixed]));
      // The answer-language ramp: Polish items get no English help line.
      if (item.lang !== "pl") wrap.append(el("span", "help-en", item.question ?? labels.promptsEn[fixed]));
    }
    return wrap;
  }

  private meters(): HTMLElement {
    const labels = worldContent.trial;
    const meters = el("div", "trial-meters");
    meters.append(
      el("span", "trial-foe", `${labels.foe}: ${"●".repeat(this.trial.hp)}${"○".repeat(this.trial.maxHp - this.trial.hp)}`),
      el("span", "trial-hearts", `${labels.hearts}: ${"♥".repeat(this.trial.hearts)}${"♡".repeat(this.trial.maxHearts - this.trial.hearts)}`),
    );
    return meters;
  }

  /** Story lines (intro, win, lose): hidden behind ♪ unless the player shows the text. */
  private spokenLines(lines: readonly BankLine[]): HTMLElement {
    const wrap = el("div", "quest-lines");
    for (const line of lines) {
      const p = el("p", "quest-line");
      if (this.showIntroText) {
        p.append(document.createTextNode(line.text));
        p.append(el("span", "help-en", line.en));
      } else {
        p.textContent = "♪ …";
      }
      wrap.append(p);
    }
    return wrap;
  }

  private textToggle(): HTMLButtonElement {
    const labels = worldContent.trial;
    return actionButton(this.showIntroText ? labels.hideText : labels.showText, () => {
      this.showIntroText = !this.showIntroText;
      this.rerender();
    }, { secondary: true });
  }

  private replayButton(onClick: () => void): HTMLButtonElement {
    return actionButton(worldContent.trial.replay, onClick, { secondary: true, disabled: this.playing });
  }

  private row(...buttons: HTMLElement[]): HTMLElement {
    const row = el("div", "button-row");
    row.append(...buttons);
    return row;
  }
}

/** The line with the key phrase in <mark> (matched ignoring case). */
function highlight(text: string, phrase: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const at = phrase ? text.toLowerCase().indexOf(phrase.toLowerCase()) : -1;
  if (at < 0 || !normalise(phrase).trim()) {
    fragment.append(document.createTextNode(text));
    return fragment;
  }
  const mark = document.createElement("mark");
  mark.textContent = text.slice(at, at + phrase.length);
  fragment.append(document.createTextNode(text.slice(0, at)), mark, document.createTextNode(text.slice(at + phrase.length)));
  return fragment;
}
