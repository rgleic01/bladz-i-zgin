import { speak, stopSpeaking } from "../audio/speech";
import { wordStakes, type BargainContent } from "../death/bargain";
import { gameStore } from "../state/store";
import { wordCatalog } from "../words/catalog";
import { DomPanelScene, actionButton, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

export type WelesBargainData = PanelStartData & {
  content: BargainContent;
  /** The words Weles takes if the ransom is paid (he chose them). */
  words: string[];
  /** Pay: the words go, the purse stays. Called once, after the panel closes. */
  onPay: () => void;
  /** Refuse (also what closing the panel does): the purse stays with the corpse. */
  onRefuse: () => void;
};

/**
 * Weles's ransom (src/death/bargain.ts) after a failed Nawia trial: he names the words he takes
 * for your purse. Accept or refuse; closing the panel refuses.
 */
export class WelesBargainScene extends DomPanelScene<WelesBargainData> {
  private paid = false;
  private finished = false;

  constructor() {
    super(SceneKey.WelesBargain);
  }

  create(data: WelesBargainData): void {
    this.paid = false;
    this.finished = false;
    super.create(data);
    void this.say(data.content.offer);
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected close(): void {
    stopSpeaking();
    const already = this.finished;
    this.finished = true;
    super.close();
    if (already) return;
    if (this.paid) this.startData.onPay();
    else this.startData.onRefuse();
  }

  private async say(lines: BargainContent["offer"]): Promise<void> {
    for (const line of lines) {
      try {
        await speak(line.text, { rate: 0.9, voice: line.voice }); // Weles speaks slowly and simply
      } catch {
        return; // No voice available: the text is on screen.
      }
    }
  }

  protected render(): void {
    const { content, words } = this.startData;
    const labels = content.labels;
    const panel = el("section", "panel weles-panel");
    panel.append(el("h2", undefined, "Weles"));
    for (const line of this.paid ? content.taken : content.offer) {
      const p = el("p", "weles-line", line.text);
      p.append(el("small", undefined, line.en));
      panel.append(p);
    }

    if (this.paid) {
      panel.append(actionButton(labels.wokeUp, () => this.close()));
      this.root.replaceChildren(panel);
      return;
    }

    panel.append(el("h3", "panel-subhead", labels.takes));
    const list = el("ul", "item-list");
    for (const lemma of words) {
      const stakes = wordStakes(gameStore.state, lemma);
      const li = el("li", "item-row");
      const info = el("div", "item-info");
      info.append(el("strong", undefined, lemma), el("small", undefined, wordCatalog.get(lemma)?.english.join("; ") ?? ""));
      const tags: string[] = [];
      if (stakes.inLetter) tags.push(labels.inLetter);
      if (stakes.bookSet) tags.push(labels.inBook.replace("{set}", stakes.bookSet.name));
      if (stakes.bookSet?.complete) tags.push(labels.breaksSpell.replace("{spell}", stakes.bookSet.spell));
      if (tags.length) info.append(el("small", "weles-stakes", tags.join(" · ")));
      li.append(info);
      list.append(li);
    }
    panel.append(list);

    const row = el("div", "weles-actions");
    row.append(
      actionButton(labels.accept, () => {
        this.paid = true;
        this.rerender();
        void this.say(content.taken);
      }),
      actionButton(labels.refuse, () => this.close(), { secondary: true }),
    );
    panel.append(row);
    this.root.replaceChildren(panel);
  }
}
