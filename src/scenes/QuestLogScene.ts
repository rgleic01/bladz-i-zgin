import { speak, stopSpeaking } from "../audio/speech";
import { inscriptionById } from "../codex/inscription";
import { npcById, quests, type Quest, type QuestStep } from "../quests/content";
import { currentStep, heardLines, questStatus } from "../quests/engine";
import { gameStore } from "../state/store";
import { worldContent } from "../world/content";
import { actionButton, DomPanelScene, el } from "./DomPanelScene";
import { emit } from "./events";
import { SceneKey } from "./keys";

/**
 * Quest log (Q): active quests with their current step and a replay button, then finished ones. Every quest with
 * finished steps has „Tekst”: what was said in them, free, so any word can be clicked and banked (Rob, 2026-12-23).
 */
export class QuestLogScene extends DomPanelScene {
  protected closeKey = "q";
  /** Quests whose transcript is open. */
  private readonly open = new Set<string>();

  constructor() {
    super(SceneKey.QuestLog);
  }

  protected closeLabel(): string {
    return worldContent.questLog.close;
  }

  protected render(): void {
    const labels = worldContent.questLog;
    const state = gameStore.state;
    const panel = el("article", "panel quest-log");
    panel.append(el("h2", undefined, labels.title));
    const active = quests.filter((quest) => questStatus(state, quest) === "active");
    const done = quests.filter((quest) => questStatus(state, quest) === "done");
    if (!active.length && !done.length) panel.append(el("p", "quest-hint", labels.none));

    if (active.length) panel.append(el("h3", "panel-subhead", labels.active));
    for (const quest of active) {
      const step = currentStep(state, quest);
      const row = el("div", "quest-log-row");
      const text = el("div");
      text.append(el("strong", undefined, quest.title), el("span", "quest-log-en", quest.titleEn));
      if (step) text.append(el("p", "quest-log-step", stepHint(step)));
      row.append(text);
      this.appendTranscriptToggle(row, quest);
      if (step && hasReplay(step)) {
        row.append(
          actionButton(step.kind === "read" ? labels.readAgain : labels.replay, () => {
            this.close();
            emit(this.game, "quest:replay", quest.id);
          }, { secondary: true }),
        );
      }
      panel.append(row);
      this.appendTranscript(panel, quest);
    }

    if (done.length) panel.append(el("h3", "panel-subhead", labels.done));
    for (const quest of done) {
      const row = el("div", "quest-log-row done");
      const text = el("div");
      text.append(el("strong", undefined, quest.title), el("span", "quest-log-en", quest.titleEn));
      row.append(text);
      this.appendTranscriptToggle(row, quest);
      panel.append(row);
      this.appendTranscript(panel, quest);
    }
    this.root.replaceChildren(panel);
  }

  /** „Tekst” / „Ukryj tekst”, when the quest has finished steps with lines. */
  private appendTranscriptToggle(row: HTMLElement, quest: Quest): void {
    if (!heardLines(gameStore.state, quest).length) return;
    const labels = worldContent.questLog;
    const isOpen = this.open.has(quest.id);
    row.append(
      actionButton(isOpen ? labels.hideTranscript : labels.transcript, () => {
        if (isOpen) this.open.delete(quest.id);
        else this.open.add(quest.id);
        stopSpeaking();
        this.rerender();
      }, { secondary: true }),
    );
  }

  private appendTranscript(panel: HTMLElement, quest: Quest): void {
    if (!this.open.has(quest.id)) return;
    const box = el("div", "quest-log-transcript");
    for (const heard of heardLines(gameStore.state, quest)) {
      const speaker = heard.npc ? npcById.get(heard.npc)?.name : undefined;
      if (speaker) box.append(el("p", "quest-log-speaker", speaker));
      for (const line of heard.lines) {
        const row = el("div", "quest-log-line");
        const play = actionButton("▶", () => {
          stopSpeaking();
          void speak(line.text, { rate: 1, voice: line.voice }).catch(() => undefined);
        }, { secondary: true });
        play.title = worldContent.dialogue.replay;
        const words = el("div");
        words.append(el("p", "quest-line", line.text));
        const en = el("p", "quest-log-en", line.en);
        en.lang = "en";
        words.append(en);
        row.append(play, words);
        box.append(row);
      }
    }
    panel.append(box);
  }
}

function stepHint(step: QuestStep): string {
  const labels = worldContent.questLog.steps;
  if (step.kind === "read") return labels.read.replace("{title}", step.reading.title);
  if (step.kind === "pickup") return labels.pickup;
  if (step.kind === "dictation" || step.kind === "choice" || step.kind === "letter") return labels[step.kind];
  if (step.kind === "inscription") return labels.inscription.replace("{title}", inscriptionById.get(step.inscription)?.title ?? "");
  return labels[step.kind].replace("{npc}", npcById.get(step.npc)?.name ?? step.npc);
}

/** Steps whose lines (or text) can be heard/read again from the log. */
function hasReplay(step: QuestStep): boolean {
  if (step.kind === "read") return "item" in step.at;
  return step.kind === "directions" || step.kind === "listen";
}
