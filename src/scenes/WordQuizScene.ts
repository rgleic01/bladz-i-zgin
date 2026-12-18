import Phaser from "phaser";
import { gameStore } from "../state/store";
import { speakBase } from "../ui/wordPopup";
import { wordBankLabels as labels } from "../words/content";
import { recordResult } from "../words/record";
import { quizPassed, type QuizWord } from "../words/wordBank";
import { DomPanelScene, actionButton, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

export type WordQuizData = PanelStartData & {
  items: Array<{ word: QuizWord; options: string[] }>;
  /** Once, when the quiz ends or is closed (unanswered words count as wrong). */
  onDone: (passed: boolean) => void;
};

type Phase = { kind: "intro" } | { kind: "item"; index: number; shown: boolean; picked?: string } | { kind: "end" };

/**
 * The kapliczka quiz (Rob, 2026-12-18): banked words that are due, heard aloud; pick the meaning.
 * Passing (two thirds) heals fully, failing heals half of what is missing (WorldScene.rest).
 */
export class WordQuizScene extends DomPanelScene<WordQuizData> {
  private phase: Phase = { kind: "intro" };
  private right = 0;
  private finished = false;

  constructor() {
    super(SceneKey.WordQuiz);
  }

  create(data: WordQuizData): void {
    this.phase = { kind: "intro" };
    this.right = 0;
    this.finished = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.finish());
    super.create(data);
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.startData.onDone(quizPassed(this.right, this.startData.items.length));
  }

  private toItem(index: number): void {
    this.phase = { kind: "item", index, shown: false };
    this.rerender();
    void speakBase(this.startData.items[index]!.word.base).catch(() => undefined);
  }

  private pick(option: string): void {
    if (this.phase.kind !== "item" || this.phase.picked) return;
    const { word } = this.startData.items[this.phase.index]!;
    const correct = option === word.english;
    if (correct) this.right += 1;
    recordResult(gameStore, [word.key], correct);
    this.phase = { ...this.phase, picked: option, shown: true };
    this.rerender();
  }

  protected render(): void {
    const items = this.startData.items;
    const panel = el("section", "panel word-quiz");
    panel.append(el("h2", undefined, labels.quizTitle));
    const phase = this.phase;
    if (phase.kind === "intro") {
      panel.append(el("p", "quest-line", labels.quizIntro), el("p", "word-quiz-en", labels.quizIntroEn));
      panel.append(actionButton(labels.quizStart, () => this.toItem(0)));
    } else if (phase.kind === "item") {
      const { word, options } = items[phase.index]!;
      panel.append(el("p", "quest-hint", `${phase.index + 1} / ${items.length}`));
      panel.append(el("h3", "quest-prompt", labels.quizPrompt));
      const row = el("div", "button-row");
      row.append(
        actionButton("🔊 " + labels.listen, () => void speakBase(word.base).catch(() => undefined), { secondary: true }),
        ...(phase.shown ? [] : [actionButton(labels.showWord, () => this.reveal(), { secondary: true })]),
      );
      panel.append(row);
      if (phase.shown) panel.append(el("p", "word-quiz-word", word.base));
      const list = el("div", "word-quiz-options");
      for (const option of options) {
        const state = phase.picked ? (option === word.english ? " good" : option === phase.picked ? " bad" : "") : "";
        const button = actionButton(option, () => this.pick(option), { secondary: true, disabled: Boolean(phase.picked) && !state });
        button.classList.add("word-quiz-option");
        if (state) button.classList.add(state.trim());
        button.lang = "en";
        list.append(button);
      }
      panel.append(list);
      if (phase.picked) {
        const right = phase.picked === word.english;
        panel.append(el("p", `quest-feedback ${right ? "good" : "bad"}`, right ? labels.correct : labels.wrong));
        const last = phase.index === items.length - 1;
        panel.append(actionButton(labels.next, () => (last ? this.toEnd() : this.toItem(phase.index + 1))));
      }
    } else {
      const passed = quizPassed(this.right, items.length);
      panel.append(el("p", "quest-line", labels.score.replace("{score}", String(this.right)).replace("{total}", String(items.length))));
      panel.append(el("p", `quest-feedback ${passed ? "good" : "bad"}`, passed ? labels.healFull : labels.healHalf));
      panel.append(actionButton(labels.next, () => this.close()));
    }
    this.root.replaceChildren(panel);
  }

  private reveal(): void {
    if (this.phase.kind !== "item") return;
    this.phase = { ...this.phase, shown: true };
    this.rerender();
  }

  private toEnd(): void {
    this.phase = { kind: "end" };
    this.rerender();
  }
}
