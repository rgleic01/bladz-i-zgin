import Phaser from "phaser";
import { speak } from "../audio/speech";
import { itemById } from "../battle/content";
import { npcById, type Npc, type Quest, type QuestStep } from "../quests/content";
import { ambientLines, choose, currentStep, finishStep, npcAction, npcMarker, recordMistake, spotAction, startQuest, type QuestCompletion, type SpotAction } from "../quests/engine";
import { emit } from "../scenes/events";
import { SceneKey } from "../scenes/keys";
import type { QuestPanelData, QuestPanelResult } from "../scenes/QuestPanelScene";
import type { SaveData } from "../state/save";
import { gameStore } from "../state/store";
import { formatMoney } from "../ui/money";
import { worldContent } from "./content";
import { placeNear, places } from "./places";

const TILE = 16;

/**
 * Connects the quest engine to a map: talking to NPCs, interacting with quest
 * spots (notice board, graves, anvil…), walking onto "wrong turn" tiles of a
 * directions quest, quest markers over NPCs, and completion notices.
 */
export class QuestDirector {
  private readonly ambientIndex = new Map<string, number>();
  private readonly markers = new Map<string, Phaser.GameObjects.Text>();
  private lastTile = "";

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly mapKey: string,
    npcSprites: ReadonlyMap<string, Phaser.GameObjects.Sprite>,
  ) {
    for (const [npcId, sprite] of npcSprites) {
      const marker = scene.add
        .text(sprite.x, sprite.y - 13, "", { fontFamily: "Nunito, sans-serif", fontSize: "11px", fontStyle: "bold", color: "#e8a417", stroke: "#10191c", strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setResolution(3)
        .setDepth(150);
      scene.tweens.add({ targets: marker, y: marker.y - 2, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.markers.set(npcId, marker);
    }
    this.refreshMarkers();
    const unsubscribe = gameStore.subscribe(() => this.refreshMarkers());
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe);
  }

  /** E next to an NPC. Returns false for NPCs without content (old test NPCs). */
  talk(npcId: string): boolean {
    const npc = npcById.get(npcId);
    if (!npc) return false;
    const action = npcAction(gameStore.state, npcId);
    switch (action.kind) {
      case "start": {
        gameStore.update((draft) => startQuest(draft, action.quest.id));
        this.notice(worldContent.quests.received.replace("{title}", action.quest.title));
        const step = currentStep(gameStore.state, action.quest);
        if (step && "npc" in step && step.npc === npcId) this.runStep(action.quest, step);
        return true;
      }
      case "step":
        this.runStep(action.quest, action.step);
        return true;
      case "lines":
        this.openPanel({ speaker: npc.name, lines: action.lines, glossary: npc.glossary, onDone: () => undefined });
        return true;
      case "ambient":
        if (npc.shop) this.scene.scene.launch(SceneKey.Shop, { shopId: npc.id, returnTo: SceneKey.World });
        else if (npc.bank) {
          if (npc.bank.open) void speak(npc.bank.open.text, { rate: 0.95, voice: npc.bank.open.voice }).catch(() => undefined);
          this.scene.scene.launch(SceneKey.Bank, { returnTo: SceneKey.World });
        }
        else if (npc.school) {
          if (npc.school.open) void speak(npc.school.open.text, { rate: 0.95, voice: npc.school.open.voice }).catch(() => undefined);
          this.scene.scene.launch(SceneKey.School, { returnTo: SceneKey.World });
        }
        else this.sayAmbient(npc);
        return true;
    }
  }

  /** The quest spot E would use from this tile, if any. */
  spotNear(tileX: number, tileY: number): SpotAction | undefined {
    return spotAction(gameStore.state, this.mapKey, tileX, tileY, "interact");
  }

  /** E with no NPC in reach: a quest spot next to the player's tile. */
  interactAt(tileX: number, tileY: number): boolean {
    const action = spotAction(gameStore.state, this.mapKey, tileX, tileY, "interact");
    if (!action) {
      const place = placeNear(places, this.mapKey, tileX, tileY);
      if (place) this.openPanel({ narration: place.text, onDone: () => undefined });
      return Boolean(place);
    }
    if (action.kind === "target") this.completeStep(action.quest);
    else if (action.kind === "wrong") this.wrongTurn(action.quest.id, action.wrong.feedback);
    else this.runStep(action.quest, action.step);
    return true;
  }

  /** Called every frame with the player's tile; reacts once per tile entered. */
  onTile(tileX: number, tileY: number): void {
    const key = `${tileX},${tileY}`;
    if (key === this.lastTile) return;
    this.lastTile = key;
    const action = spotAction(gameStore.state, this.mapKey, tileX, tileY, "enter");
    if (action?.kind === "wrong") this.wrongTurn(action.quest.id, action.wrong.feedback);
  }

  /** Replays a step's lines (quest log). */
  replay(quest: Quest, step: QuestStep): void {
    if (step.kind !== "dictation" && step.kind !== "choice" && "lines" in step && step.lines?.length && "npc" in step) {
      // Replaying from the quest log: showing the text costs the same as during the step.
      const penalised = step.kind === "listen" || step.kind === "directions";
      this.openPanel({
        speaker: npcById.get(step.npc)?.name,
        lines: step.lines,
        hideText: true,
        freeText: !penalised,
        glossary: step.glossary,
        onDone: (result) => {
          if (penalised && result.revealed) gameStore.update((draft) => recordMistake(draft, quest.id));
        },
      });
    } else {
      this.runStep(quest, step);
    }
  }

  runStep(quest: Quest, step: QuestStep): void {
    const speaker = "npc" in step && step.npc ? npcById.get(step.npc)?.name : undefined;
    const done = (handler: (result: QuestPanelResult) => void) => (result: QuestPanelResult) => {
      if (result.completed) handler(result);
    };
    switch (step.kind) {
      case "talk":
        this.openPanel({ speaker, lines: step.lines, narration: step.narration, glossary: step.glossary, onDone: done(() => this.completeStep(quest)) });
        break;
      case "listen":
        this.openPanel({
          speaker,
          lines: step.lines,
          hideText: true,
          questions: step.questions,
          pass: step.pass,
          glossary: step.glossary,
          onDone: (result) => {
            // Showing the text without a candle costs the perfect bonus, even if the panel is closed early.
            if (result.revealed) gameStore.update((draft) => recordMistake(draft, quest.id));
            if (result.completed && result.passed) this.completeStep(quest);
          },
        });
        break;
      case "directions":
        // Hearing the directions does not finish the step: finding the target does.
        this.openPanel({
          speaker,
          lines: step.lines,
          hideText: true,
          glossary: step.glossary,
          onDone: (result) => {
            if (result.revealed) gameStore.update((draft) => recordMistake(draft, quest.id));
          },
        });
        break;
      case "read":
        this.openPanel({
          reading: step.reading,
          pass: step.pass,
          onDone: done((result) => {
            if (result.passed) this.completeStep(quest);
          }),
        });
        break;
      case "dictation":
        this.openPanel({
          speaker,
          lines: step.lines,
          hideText: true,
          dictation: { accept: step.accept, pass: step.pass },
          glossary: step.glossary,
          onDone: done((result) => {
            if (result.passed) this.completeStep(quest);
          }),
        });
        break;
      case "choice":
        this.openPanel({
          speaker,
          lines: step.lines,
          choices: step.options,
          glossary: step.glossary,
          onDone: done((result) => {
            const option = step.options.find((candidate) => candidate.id === result.choice);
            if (!option) return;
            // Saved before anything else plays: the choice is for good.
            this.completeStep(quest, (draft) => choose(draft, quest.id, option.id));
            this.scene.time.delayedCall(60, () => this.openPanel({ speaker, lines: option.after, glossary: step.glossary, onDone: () => undefined }));
          }),
        });
        break;
      case "pickup":
        this.openPanel({
          speaker,
          lines: step.lines,
          narration: step.foundText,
          glossary: step.glossary,
          onDone: done(() => this.completeStep(quest)),
        });
        break;
    }
  }

  private completeStep(quest: Quest, finish: (draft: SaveData) => QuestCompletion | undefined = (draft) => finishStep(draft, quest.id)): void {
    const before = { ...gameStore.state.inventory };
    let completion: QuestCompletion | undefined;
    gameStore.update((draft) => {
      completion = finish(draft);
    });
    const after = gameStore.state.inventory;
    const changes = new Set([...Object.keys(before), ...Object.keys(after)]);
    const messages: string[] = [];
    for (const id of changes) {
      const delta = (after[id] ?? 0) - (before[id] ?? 0);
      const name = itemById.get(id)?.name ?? id;
      if (delta > 0 && !completion?.items.some((reward) => reward.item === id)) messages.push(worldContent.quests.got.replace("{item}", name));
      if (delta < 0) messages.push(worldContent.quests.taken.replace("{item}", name));
    }
    if (completion) messages.push(...this.completionMessages(completion));
    if (messages.length) this.notice(messages.join(" · "));

    // A letter you just picked up is read straight away (step "read" at an item).
    const next = currentStep(gameStore.state, quest);
    if (next?.kind === "read" && "item" in next.at) {
      this.scene.time.delayedCall(50, () => this.runStep(quest, next));
    }
  }

  private completionMessages(completion: QuestCompletion): string[] {
    const labels = worldContent.quests;
    const rewards = [
      completion.money ? formatMoney(completion.money) : "",
      completion.xp ? `${completion.xp} XP` : "",
      ...completion.items.map(({ item, count }) => `${itemById.get(item)?.name ?? item}${count > 1 ? ` ×${count}` : ""}`),
    ].filter(Boolean);
    return [
      labels.completed.replace("{title}", completion.quest.title),
      rewards.length ? labels.rewards.replace("{rewards}", rewards.join(", ")) : "",
      completion.perfect ? labels.perfect : "",
      completion.levelUp ? labels.levelUp.replace("{level}", String(completion.levelUp)) : "",
    ].filter(Boolean);
  }

  private wrongTurn(questId: string, feedback: string): void {
    gameStore.update((draft) => recordMistake(draft, questId));
    this.notice(feedback);
  }

  private sayAmbient(npc: Npc): void {
    const lines = ambientLines(gameStore.state, npc);
    if (!lines.length) return;
    const index = this.ambientIndex.get(npc.id) ?? 0;
    this.ambientIndex.set(npc.id, index + 1);
    const line = lines[index % lines.length];
    this.openPanel({ speaker: npc.name, lines: [line], glossary: npc.glossary, onDone: () => undefined });
  }

  private openPanel(data: Omit<QuestPanelData, "returnTo">): void {
    this.scene.scene.launch(SceneKey.QuestPanel, { ...data, returnTo: SceneKey.World });
  }

  private notice(text: string): void {
    emit(this.scene.game, "ui:notice", text);
  }

  private refreshMarkers(): void {
    for (const [npcId, marker] of this.markers) {
      if (marker.active) marker.setText(npcMarker(gameStore.state, npcId) ?? "");
    }
  }
}

export const tileOf = (x: number, y: number): { x: number; y: number } => ({ x: Math.floor(x / TILE), y: Math.floor(y / TILE) });
