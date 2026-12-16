import { speak, stopSpeaking } from "../audio/speech";
import { payWord, wordStakes, type BargainContent } from "../death/bargain";
import { gameStore } from "../state/store";
import { wordCatalog } from "../words/catalog";
import { DomPanelScene, actionButton, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

export type WelesBargainData = PanelStartData & {
  content: BargainContent;
  /** Inscribed words Weles offers to take. */
  candidates: string[];
  /** Take the trial instead (also what closing the panel does). */
  onTrial: () => void;
  /** A word was paid; wake up as after a passed trial. */
  onPaid: (lemma: string) => void;
};

/**
 * Weles's bargain (src/death/bargain.ts), between death and the Nawia trial: take the
 * trial, or give him one inscribed word and wake at the kapliczka with everything.
 */
export class WelesBargainScene extends DomPanelScene<WelesBargainData> {
  private choosing = false;
  private decided = false;
  private paid?: string;

  constructor() {
    super(SceneKey.WelesBargain);
  }

  create(data: WelesBargainData): void {
    this.choosing = false;
    this.decided = false;
    this.paid = undefined;
    super.create(data);
    void this.say(data.content.offer);
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  /** Closing without choosing means the trial. */
  protected close(): void {
    stopSpeaking();
    const decided = this.decided;
    const paid = this.paid;
    this.decided = true;
    super.close();
    if (paid) this.startData.onPaid(paid);
    else if (!decided) this.startData.onTrial();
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
    const { content, candidates } = this.startData;
    const labels = content.labels;
    const panel = el("section", "panel weles-panel");
    panel.append(el("h2", undefined, "Weles"));
    const lines = this.paid ? content.taken : content.offer;
    for (const line of lines) {
      const p = el("p", "weles-line", line.text);
      p.append(el("small", undefined, line.en));
      panel.append(p);
    }

    if (this.paid) {
      panel.append(actionButton(labels.wokeUp, () => this.close()));
    } else if (!this.choosing) {
      const row = el("div", "weles-actions");
      row.append(
        actionButton(labels.trial, () => {
          this.decided = true;
          this.close();
          this.startData.onTrial();
        }),
        actionButton(labels.bargain, () => {
          this.choosing = true;
          this.rerender();
        }, { secondary: true }),
      );
      panel.append(row);
    } else {
      panel.append(el("h3", "panel-subhead", labels.choose));
      const list = el("ul", "item-list");
      for (const lemma of candidates) {
        const stakes = wordStakes(gameStore.state, lemma);
        const li = el("li", "item-row");
        const info = el("div", "item-info");
        info.append(el("strong", undefined, lemma), el("small", undefined, wordCatalog.get(lemma)?.english.join("; ") ?? ""));
        const tags: string[] = [];
        if (stakes.inLetter) tags.push(labels.inLetter);
        if (stakes.bookSet) tags.push(labels.inBook.replace("{set}", stakes.bookSet.name));
        if (stakes.bookSet?.complete) tags.push(labels.breaksSpell.replace("{spell}", stakes.bookSet.spell));
        if (tags.length) info.append(el("small", "weles-stakes", tags.join(" · ")));
        li.append(
          info,
          actionButton(lemma, () => {
            let ok = false;
            gameStore.update((draft) => {
              ok = payWord(draft, lemma, Date.now());
            });
            if (!ok) return;
            this.paid = lemma;
            this.rerender();
            void this.say(content.taken);
          }),
        );
        list.append(li);
      }
      panel.append(list, actionButton(labels.back, () => {
        this.choosing = false;
        this.rerender();
      }, { secondary: true }));
    }
    this.root.replaceChildren(panel);
  }
}
