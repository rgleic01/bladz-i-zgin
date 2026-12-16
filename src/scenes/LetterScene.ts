import { isDraft, letter, letterView, scramble } from "../codex/letter";
import { gameStore } from "../state/store";
import { wordCatalog } from "../words/catalog";
import { DomPanelScene, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

/** The letter is playable only once its Polish is in (no placeholders); the dev route ?letter opens it anyway. */
export const letterReady = (): boolean => !isDraft(letter);

/**
 * The letter (src/codex/letter.ts): blurred words are drawn as scrambled stand-ins, so the real
 * word is never on the page. Tap a clear key word for its base form and English; with the setting
 * on, tap a fully clear line for its English. Open with L in the world or from the inventory.
 */
export class LetterScene extends DomPanelScene {
  private gloss?: { lemma: string; form: string };
  private openLines = new Set<string>();
  /** Words whose fade-in already played while the panel is open (re-renders must not replay it). */
  private faded = new Set<string>();

  constructor() {
    super(SceneKey.Letter);
    this.closeKey = "l";
  }

  create(data: PanelStartData): void {
    this.gloss = undefined;
    this.openLines.clear();
    this.faded.clear();
    super.create(data ?? {});
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected close(): void {
    // Words cleared before this moment stop glowing as new.
    gameStore.update((draft) => {
      draft.codex.letterSeenAt = Date.now();
    });
    super.close();
  }

  protected render(): void {
    const state = gameStore.state;
    const view = letterView(letter, state);
    const english = state.codex.letterEnglish;
    const panel = el("section", "panel letter-panel");

    const header = el("header", "panel-header");
    header.append(el("h2", undefined, letter.labels.title), el("span", "panel-purse", letter.labels.percent.replace("{n}", String(view.percent))));
    panel.append(header);

    const paper = el("div", "letter-paper");
    view.lines.forEach((line, lineIndex) => {
      const p = el("p", "letter-line");
      line.tokens.forEach((token, tokenIndex) => {
        if (!token.word) {
          p.append(document.createTextNode(token.text));
        } else if (!token.shown) {
          const blur = el("span", "letter-blur", scramble(token.text, lineIndex * 97 + tokenIndex));
          blur.setAttribute("aria-hidden", "true");
          p.append(blur);
        } else if (token.lemma) {
          const key = `${lineIndex}:${tokenIndex}`;
          const fadeIn = token.isNew && !this.faded.has(key);
          if (fadeIn) this.faded.add(key);
          const word = el("button", `letter-word${token.isNew ? " new" : ""}${fadeIn ? " fade-in" : ""}`, token.text);
          word.type = "button";
          word.addEventListener("click", () => {
            this.gloss = { lemma: token.lemma!, form: token.text };
            this.rerender();
          });
          p.append(word);
        } else {
          p.append(el("span", "letter-frame", token.text));
        }
      });
      if (english && line.complete && line.en) {
        const toggle = el("button", "letter-en-toggle", "EN");
        toggle.type = "button";
        toggle.setAttribute("aria-label", letter.labels.lineEn);
        toggle.addEventListener("click", () => {
          if (!this.openLines.delete(line.id)) this.openLines.add(line.id);
          this.rerender();
        });
        p.append(" ", toggle);
      }
      paper.append(p);
      if (english && line.complete && this.openLines.has(line.id)) paper.append(el("p", "letter-line-en", line.en));
    });
    paper.append(el("p", "letter-signature", letter.signature));
    panel.append(paper);

    const info = el("p", "letter-gloss");
    info.setAttribute("aria-live", "polite");
    if (this.gloss) {
      const entry = wordCatalog.get(this.gloss.lemma);
      info.append(el("strong", undefined, this.gloss.lemma), document.createTextNode(` · ${entry?.english.join("; ") ?? ""}`));
    } else {
      info.textContent = letter.labels.hint;
    }
    panel.append(info);

    const setting = el("label", "letter-setting");
    const box = el("input");
    box.type = "checkbox";
    box.checked = english;
    box.addEventListener("change", () =>
      gameStore.update((draft) => {
        draft.codex.letterEnglish = box.checked;
      }),
    );
    setting.append(box, document.createTextNode(` ${letter.labels.lineEn}`));
    panel.append(setting);

    this.root.replaceChildren(panel);
  }
}
