import { npcById, quests, type QuestStep } from "../quests/content";
import { currentStep, questStatus } from "../quests/engine";
import { gameStore } from "../state/store";
import { worldContent } from "../world/content";
import { actionButton, DomPanelScene, el } from "./DomPanelScene";
import { emit } from "./events";
import { SceneKey } from "./keys";

/** Quest log (Q): active quests with their current step and a replay button, then finished ones. */
export class QuestLogScene extends DomPanelScene {
  protected closeKey = "q";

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
      if (step && hasReplay(step)) {
        row.append(
          actionButton(step.kind === "read" ? labels.readAgain : labels.replay, () => {
            this.close();
            emit(this.game, "quest:replay", quest.id);
          }, { secondary: true }),
        );
      }
      panel.append(row);
    }

    if (done.length) panel.append(el("h3", "panel-subhead", labels.done));
    for (const quest of done) {
      const row = el("div", "quest-log-row done");
      const text = el("div");
      text.append(el("strong", undefined, quest.title), el("span", "quest-log-en", quest.titleEn));
      row.append(text);
      panel.append(row);
    }
    this.root.replaceChildren(panel);
  }
}

function stepHint(step: QuestStep): string {
  const labels = worldContent.questLog.steps;
  if (step.kind === "read") return labels.read.replace("{title}", step.reading.title);
  if (step.kind === "pickup") return labels.pickup;
  if (step.kind === "dictation" || step.kind === "choice") return labels[step.kind];
  return labels[step.kind].replace("{npc}", npcById.get(step.npc)?.name ?? step.npc);
}

/** Steps whose lines (or text) can be heard/read again from the log. */
function hasReplay(step: QuestStep): boolean {
  if (step.kind === "read") return "item" in step.at;
  return step.kind === "directions" || step.kind === "listen";
}
