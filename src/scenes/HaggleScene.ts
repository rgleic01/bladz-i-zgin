import { itemById } from "../battle/content";
import { NoPolishVoiceError, speak, stopSpeaking } from "../audio/speech";
import { burnCandle, playbackLabels, revealCost, showTextLabel, SLOW_RATE } from "../progression/candles";
import { chooseReply, currentRound, goodDeal, startHaggle, type Haggle, type HaggleEnd, type HaggleOption, type HaggleState } from "../side/haggle";
import type { BankLine } from "../side/listening";
import { gameStore } from "../state/store";
import { formatMoney } from "../ui/money";
import { worldContent } from "../world/content";
import { actionButton, DomPanelScene, el, lookCanvas, paintedFigure, spriteCanvas, type PanelStartData } from "./DomPanelScene";
import { SceneKey } from "./keys";

export type HaggleResult = {
  /** How the talk ended; undefined when the player closed the panel before the end. */
  end?: HaggleEnd;
  /** At or below the haggle's target. */
  good: boolean;
  /** buy mode: the player paid (the scene called `buy`). */
  paid: boolean;
};

export type HaggleData = PanelStartData & {
  haggle: Haggle;
  /** The merchant's name, shown as the heading. */
  name: string;
  portrait?: { sheet: string; frame: number };
  /** The speaker's painted figure (creature id), shown instead of the portrait when there is one. */
  figure?: string;
  /** Spoken before the first round (a creature's intro); the haggle's own intro follows. */
  intro?: BankLine[];
  /** duel: win at or below the target, shown as the goal; buy: the deal ends with paying. */
  mode: "duel" | "buy";
  /** Spoken after the haggle's outro: a creature's win/lose lines. */
  won?: BankLine[];
  lost?: BankLine[];
  /** duel: the reward text for a good deal (the scene shows it). */
  onWin?: () => string | undefined;
  /** buy: takes the money and gives the item; returns false if the player can't pay. */
  buy?: (price: number) => boolean;
  onDone: (result: HaggleResult) => void;
};

type Phase =
  | { kind: "intro" }
  | { kind: "round"; textShown: boolean }
  | { kind: "reply"; option: HaggleOption; asked: number; lines: BankLine[] }
  | { kind: "end"; reward?: string; paid: boolean };

const RATE = 0.95;

/**
 * Haggling (src/side/haggle.ts): the merchant names a price in Polish, the player answers.
 * The price is never shown before the reply: hearing it is the test. After each reply the
 * panel shows what was said, in Polish and English, and the price now on the table.
 */
export class HaggleScene extends DomPanelScene<HaggleData> {
  private state!: HaggleState;
  private phase: Phase = { kind: "intro" };
  private playing = false;
  private heardOnce = false;
  private playToken = 0;
  private voiceMessage = "";
  private showStoryText = false;
  private result: HaggleResult = { good: false, paid: false };

  constructor() {
    super(SceneKey.Haggle);
  }

  create(data: HaggleData): void {
    this.state = startHaggle(data.haggle);
    this.phase = { kind: "intro" };
    this.showStoryText = false;
    this.result = { good: false, paid: false };
    super.create(data);
    this.events.once("shutdown", () => {
      this.playToken += 1;
      stopSpeaking();
      data.onDone(this.result);
    });
    void this.play(this.introLines());
  }

  protected closeLabel(): string {
    return worldContent.dialogue.close;
  }

  private introLines(): BankLine[] {
    return [...(this.startData.intro ?? []), ...(this.startData.haggle.intro ?? [])];
  }

  // ---- audio ------------------------------------------------------------------

  private async play(lines: readonly BankLine[], rate = RATE): Promise<void> {
    const token = ++this.playToken;
    stopSpeaking();
    this.playing = true;
    this.voiceMessage = "";
    this.rerender();
    for (const line of lines) {
      if (token !== this.playToken) return;
      try {
        await speak(line.text, { rate, voice: line.voice });
      } catch (error) {
        if (error instanceof NoPolishVoiceError) this.voiceMessage = worldContent.dialogue.noVoice;
      }
    }
    if (token !== this.playToken) return;
    this.playing = false;
    this.heardOnce = true;
    this.rerender();
  }

  private playRound(rate = RATE): void {
    const round = currentRound(this.state);
    if (round) void this.play(round.lines, rate);
  }

  // ---- flow -------------------------------------------------------------------

  private toRound(): void {
    this.heardOnce = false;
    this.phase = { kind: "round", textShown: false };
    this.playRound();
  }

  private reply(index: number): void {
    const round = currentRound(this.state);
    const option = round?.options[index];
    if (!round || !option) return;
    this.playToken += 1;
    stopSpeaking();
    this.playing = false;
    const asked = this.state.price;
    this.state = chooseReply(this.state, index);
    this.phase = { kind: "reply", option, asked, lines: round.lines };
    this.rerender();
  }

  private next(): void {
    if (!this.state.end) {
      this.toRound();
      return;
    }
    const end = this.state.end;
    const good = goodDeal(this.state);
    this.result = { end, good, paid: false };
    const data = this.startData;
    const reward = data.mode === "duel" && good ? data.onWin?.() : undefined;
    this.phase = { kind: "end", reward, paid: false };
    void this.play(this.endLines());
  }

  private endLines(): BankLine[] {
    const data = this.startData;
    const good = this.result.good;
    return [...(good ? data.haggle.outro.won : data.haggle.outro.lost), ...((good ? data.won : data.lost) ?? [])];
  }

  private pay(price: number): void {
    const phase = this.phase;
    if (phase.kind !== "end" || phase.paid || !this.startData.buy) return;
    // Mark first: the purchase changes the store, which re-renders the panel.
    phase.paid = true;
    if (!this.startData.buy(price)) {
      phase.paid = false;
      return;
    }
    this.result = { ...this.result, paid: true };
    this.rerender();
  }

  private retry(): void {
    this.state = startHaggle(this.startData.haggle);
    this.result = { good: false, paid: false };
    this.toRound();
  }

  // ---- render -----------------------------------------------------------------

  protected render(): void {
    const labels = worldContent.haggle;
    const data = this.startData;
    const panel = el("article", "panel trial-panel haggle-panel");
    const head = el("div", "trial-head");
    const titles = el("div");
    titles.append(el("h2", undefined, data.name), el("p", "quest-hint", labels.title));
    const painted = data.figure ? paintedFigure(data.figure) : undefined;
    if (painted || data.portrait) {
      const who = el("div", "trial-who");
      who.append(painted ? lookCanvas(painted, "trial-portrait") : spriteCanvas(data.portrait!, "trial-portrait"), titles);
      head.append(who);
    } else head.append(titles);
    if (data.mode === "duel") head.append(el("div", "trial-meters", labels.target.replace("{price}", formatMoney(data.haggle.target))));
    panel.append(head);
    if (this.voiceMessage) panel.append(el("p", "quest-voice-note", this.voiceMessage));

    const phase = this.phase;
    switch (phase.kind) {
      case "intro":
        panel.append(this.storyLines(this.introLines()));
        panel.append(this.row(actionButton(labels.begin, () => this.toRound()), this.textToggle(), this.replayButton(() => void this.play(this.introLines()))));
        break;
      case "round":
        this.renderRound(panel, phase);
        break;
      case "reply":
        this.renderReply(panel, phase);
        break;
      case "end":
        this.renderEnd(panel, phase);
        break;
    }
    this.root.replaceChildren(panel);
  }

  private renderRound(panel: HTMLElement, phase: Extract<Phase, { kind: "round" }>): void {
    const labels = worldContent.haggle;
    const round = currentRound(this.state);
    if (!round) return;
    const prompt = el("div", "quest-prompt");
    prompt.append(el("strong", undefined, labels.question), el("span", "help-en", labels.questionEn));
    panel.append(prompt);
    if (this.playing && !this.heardOnce) {
      panel.append(el("p", "trial-listening", labels.listening));
    } else {
      const answers = el("div", "trial-answers");
      round.options.forEach((option, index) => answers.append(actionButton(option.text, () => this.reply(index), { secondary: true })));
      panel.append(answers);
    }
    const cost = revealCost(gameStore.state, { free: false, penaltyAllowed: false });
    panel.append(
      this.row(
        this.replayButton(() => this.playRound()),
        actionButton(worldContent.trial.slow, () => this.playRound(SLOW_RATE), { secondary: true, disabled: this.playing }),
        ...(phase.textShown
          ? []
          : [
              actionButton(showTextLabel(cost, gameStore.state), () => {
                if (cost === "unavailable") return;
                phase.textShown = true;
                if (cost === "candle") burnCandle(gameStore);
                this.rerender();
              }, { secondary: true, disabled: cost === "unavailable" }),
            ]),
      ),
    );
    if (phase.textShown) {
      const transcript = el("div", "trial-transcript");
      for (const line of round.lines) transcript.append(el("p", "quest-line", line.text));
      panel.append(transcript);
    } else if (cost === "unavailable") {
      panel.append(el("p", "quest-hint", playbackLabels.noCandle));
    }
  }

  private renderReply(panel: HTMLElement, phase: Extract<Phase, { kind: "reply" }>): void {
    const labels = worldContent.haggle;
    const { option, asked, lines } = phase;
    const transcript = el("div", "trial-transcript");
    for (const line of lines) {
      const p = el("p", "quest-line", line.text);
      p.append(el("span", "help-en", line.en));
      transcript.append(p);
    }
    panel.append(transcript);
    const said = el("p", "haggle-said", labels.youSaid.replace("{text}", `„${option.text}”`));
    said.append(el("span", "help-en", option.en));
    panel.append(said);
    const better = option.leave ? false : (option.result ?? asked) < asked;
    const worse = option.leave || (option.result ?? asked) > asked;
    panel.append(el("p", `quest-feedback ${better ? "good" : worse ? "bad" : ""}`.trim(), option.feedback));
    if (!option.leave) panel.append(el("p", "haggle-price", labels.priceNow.replace("{price}", formatMoney(this.state.price))));
    panel.append(this.row(actionButton(labels.next, () => this.next())));
  }

  private renderEnd(panel: HTMLElement, phase: Extract<Phase, { kind: "end" }>): void {
    const labels = worldContent.haggle;
    const data = this.startData;
    const end = this.state.end;
    if (!end) return;
    if (end.kind === "walked") panel.append(el("p", "quest-feedback bad trial-result", labels.walked));
    else {
      panel.append(el("p", "haggle-price trial-result", labels.deal.replace("{price}", formatMoney(end.price))));
      panel.append(el("p", `quest-feedback ${this.result.good ? "good" : "bad"}`, this.result.good ? labels.won : labels.lost));
    }
    panel.append(this.storyLines(this.endLines()));
    if (phase.reward) panel.append(el("p", "trial-reward", worldContent.trial.reward.replace("{rewards}", phase.reward)));
    const buttons: HTMLElement[] = [];
    if (data.mode === "buy" && end.kind === "deal") {
      if (phase.paid) {
        const item = data.haggle.item;
        panel.append(el("p", "trial-reward", labels.bought.replace("{item}", (item && itemById.get(item)?.name) ?? item ?? "")));
        buttons.push(actionButton(labels.next, () => this.close()));
      } else if (gameStore.state.player.gold >= end.price) {
        buttons.push(actionButton(labels.pay.replace("{price}", formatMoney(end.price)), () => this.pay(end.price)));
        buttons.push(actionButton(worldContent.trial.retry, () => this.retry(), { secondary: true }));
      } else {
        panel.append(el("p", "quest-hint", labels.tooPoor.replace("{gold}", formatMoney(gameStore.state.player.gold))));
        buttons.push(actionButton(worldContent.trial.retry, () => this.retry(), { secondary: true }));
        buttons.push(actionButton(worldContent.trial.leave, () => this.close(), { secondary: true }));
      }
    } else if (data.mode === "duel" && this.result.good) {
      buttons.push(actionButton(labels.next, () => this.close()));
    } else {
      buttons.push(actionButton(worldContent.trial.retry, () => this.retry()));
      buttons.push(actionButton(worldContent.trial.leave, () => this.close(), { secondary: true }));
    }
    panel.append(this.row(...buttons, this.textToggle()));
  }

  /** Story lines (intro, outro): hidden behind ♪ unless the player shows the text (free, as in a trial). */
  private storyLines(lines: readonly BankLine[]): HTMLElement {
    const wrap = el("div", "quest-lines");
    for (const line of lines) {
      const p = el("p", "quest-line");
      if (this.showStoryText) {
        p.append(document.createTextNode(line.text));
        p.append(el("span", "help-en", line.en));
      } else p.textContent = "♪ …";
      wrap.append(p);
    }
    return wrap;
  }

  private textToggle(): HTMLButtonElement {
    const labels = worldContent.trial;
    return actionButton(this.showStoryText ? labels.hideText : labels.showText, () => {
      this.showStoryText = !this.showStoryText;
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
