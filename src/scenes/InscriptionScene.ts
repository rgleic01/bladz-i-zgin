import { NoPolishVoiceError, speak, stopSpeaking } from "../audio/speech";
import { inscriptionParts, solvedText, type Inscription } from "../codex/inscription";
import { gameStore } from "../state/store";
import { worldContent } from "../world/content";
import { glossaryLemmas } from "../words/mapping";
import { recordSeen } from "../words/record";
import { actionButton, DomPanelScene, el, type PanelStartData } from "./DomPanelScene";
import { SceneKey } from "./keys";

export type InscriptionResult = { solved: boolean; mistakes: number };
export type InscriptionData = PanelStartData & {
  inscription: Inscription;
  /** Already read once: open solved, to read and hear again. */
  solved?: boolean;
  onDone?: (result: InscriptionResult) => void;
};

/**
 * A carved inscription (src/codex/inscription.ts): the worn endings are gaps; under the stone each gap offers its
 * endings as whole words. „Sprawdź” keeps the right ones and strikes the wrong ones out. When all are right, the
 * voice reads the inscription, and the English, each gap's reason and the glossary appear.
 */
export class InscriptionScene extends DomPanelScene<InscriptionData> {
  private picked: Array<string | undefined> = [];
  private locked: boolean[] = [];
  private struck: Array<Set<string>> = [];
  private mistakes = 0;
  private solved = false;
  private wrongNote = false;
  private showGlossary = false;
  private noVoice = false;

  constructor() {
    super(SceneKey.Inscription);
  }

  create(data: InscriptionData): void {
    const { gaps } = data.inscription;
    this.solved = Boolean(data.solved);
    this.picked = gaps.map((gap) => (this.solved ? gap.answer : undefined));
    this.locked = gaps.map(() => this.solved);
    this.struck = gaps.map(() => new Set<string>());
    this.mistakes = 0;
    this.wrongNote = false;
    this.showGlossary = false;
    this.noVoice = false;
    super.create(data);
    if (this.solved) void this.read();
  }

  protected closeLabel(): string {
    return worldContent.inscription.close;
  }

  protected close(): void {
    stopSpeaking();
    const { onDone } = this.startData;
    super.close();
    onDone?.({ solved: this.solved, mistakes: this.mistakes });
  }

  private async read(): Promise<void> {
    const { inscription } = this.startData;
    try {
      await speak(solvedText(inscription), { rate: 1, voice: inscription.voice });
    } catch (error) {
      if (error instanceof NoPolishVoiceError) {
        this.noVoice = true;
        this.rerender();
      }
    }
  }

  private pick(gap: number, ending: string): void {
    this.picked[gap] = ending;
    this.wrongNote = false;
    this.rerender();
  }

  private check(): void {
    const { inscription } = this.startData;
    let wrong = 0;
    inscription.gaps.forEach((gap, i) => {
      if (this.locked[i]) return;
      if (this.picked[i] === gap.answer) this.locked[i] = true;
      else {
        if (this.picked[i] !== undefined) this.struck[i].add(this.picked[i]!);
        this.picked[i] = undefined;
        wrong++;
      }
    });
    this.mistakes += wrong;
    this.wrongNote = wrong > 0;
    if (wrong === 0) {
      this.solved = true;
      if (inscription.glossary.length) recordSeen(gameStore, glossaryLemmas(inscription.glossary));
      void this.read();
    }
    this.rerender();
  }

  protected render(): void {
    const { inscription } = this.startData;
    const labels = worldContent.inscription;
    const panel = el("section", "panel inscription-panel");
    const header = el("header", "panel-header");
    header.append(el("h2", undefined, inscription.title));
    panel.append(header);

    if (!this.solved) panel.append(el("p", "inscription-hint", labels.hint), el("p", "inscription-hint-en", labels.hintEn));

    const stone = el("p", `inscription-stone${this.solved ? " solved" : ""}`);
    for (const part of inscriptionParts(inscription.text)) {
      if ("text" in part) {
        stone.append(document.createTextNode(part.text));
        continue;
      }
      const ending = this.picked[part.gap];
      const word = el("span", `inscription-word${this.locked[part.gap] ? " right" : ending ? " picked" : ""}`);
      word.append(document.createTextNode(part.stem));
      word.append(el("span", `inscription-ending${ending === undefined ? " worn" : ""}`, ending ?? "▒"));
      stone.append(word);
    }
    panel.append(stone);

    if (!this.solved) {
      const rows = el("div", "inscription-gaps");
      inscriptionParts(inscription.text).forEach((part) => {
        if (!("gap" in part)) return;
        const gap = inscription.gaps[part.gap];
        const row = el("div", "inscription-gap");
        row.append(el("span", "inscription-gap-n", `${part.gap + 1}.`));
        for (const option of gap.options) {
          const state = this.picked[part.gap] === option ? " chosen" : this.struck[part.gap].has(option) ? " struck" : "";
          const button = actionButton(part.stem + option, () => this.pick(part.gap, option), {
            disabled: this.locked[part.gap] || this.struck[part.gap].has(option),
            secondary: true,
          });
          button.className = `answer inscription-option${state}${this.locked[part.gap] && option === gap.answer ? " correct" : ""}`;
          row.append(button);
        }
        rows.append(row);
      });
      panel.append(rows);
      if (this.wrongNote) panel.append(el("p", "inscription-wrong", labels.wrong));
      panel.append(actionButton(labels.check, () => this.check(), { disabled: this.picked.some((ending) => ending === undefined) }));
    } else {
      panel.append(el("p", "inscription-solved", labels.solved), el("p", "inscription-en", inscription.en));
      if (this.noVoice) panel.append(el("p", "inscription-hint", worldContent.dialogue.noVoice));
      const whys = el("ol", "inscription-whys");
      inscription.gaps.forEach((gap) => whys.append(el("li", "inscription-why-en", gap.why)));
      panel.append(whys);
      const actions = el("div", "inscription-actions");
      actions.append(actionButton(labels.listen, () => void this.read(), { secondary: true }));
      if (inscription.glossary.length) {
        actions.append(
          actionButton(labels.glossary, () => {
            this.showGlossary = !this.showGlossary;
            this.rerender();
          }, { secondary: true }),
        );
      }
      actions.append(actionButton(labels.close, () => this.close()));
      panel.append(actions);
      if (this.showGlossary) {
        const list = el("dl", "quest-glossary");
        for (const entry of inscription.glossary) list.append(el("dt", undefined, entry.form), el("dd", undefined, `${entry.base}: ${entry.english}`));
        panel.append(list);
      }
    }
    this.root.replaceChildren(panel);
  }
}
