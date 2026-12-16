import { damageTypeById, STAT_KEYS } from "../battle/content";
import { PLACEHOLDER, bookLabels, bookSets, bookView, type BookSetView, type BookSpell } from "../codex/book";
import { INSCRIBE_LEVEL } from "../state/save";
import { gameStore } from "../state/store";
import { progressionLabels } from "../progression/content";
import { DomPanelScene, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

/** Playable once at least one set is written and the labels are in; the dev route ?book opens it anyway. */
export const bookReady = (): boolean => bookSets.length > 0 && !JSON.stringify(bookLabels).includes(PLACEHOLDER);

/**
 * Księga Słów (src/codex/book.ts): themed word sets, filled by inscribed words; a full set
 * unlocks its spell. Open with K in the world or from the inventory.
 */
export class BookScene extends DomPanelScene {
  constructor() {
    super(SceneKey.Book);
    this.closeKey = "k";
  }

  create(data: PanelStartData): void {
    super.create(data ?? {});
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected close(): void {
    gameStore.update((draft) => {
      draft.codex.bookSeenAt = Date.now();
    });
    super.close();
  }

  protected render(): void {
    const state = gameStore.state;
    const views = bookView(state);
    const panel = el("section", "panel book-panel");
    const header = el("header", "panel-header");
    const done = views.filter((view) => view.complete).length;
    header.append(el("h2", undefined, bookLabels.title), el("span", "panel-purse", `${done} / ${views.length}`));
    panel.append(header);

    // Areas in order; an area shows once the player has met any of its words (Area 1 always).
    const areas = [...new Set(views.map((view) => view.set.area))].sort((a, b) => a - b);
    for (const area of areas) {
      const inArea = views.filter((view) => view.set.area === area);
      if (area > 1 && !inArea.some((view) => view.words.some((word) => word.state !== "unmet"))) continue;
      const list = el("div", "book-sets");
      for (const view of inArea) list.append(this.setCard(view));
      panel.append(list);
    }
    this.root.replaceChildren(panel);
  }

  private setCard(view: BookSetView): HTMLElement {
    const card = el("article", `book-set${view.complete ? " complete" : ""}${view.isNew ? " new" : ""}`);
    const head = el("header", "book-set-head");
    const title = el("h3", undefined, view.set.name);
    title.append(el("small", undefined, ` · ${view.set.nameEn}`));
    head.append(title, el("span", "book-progress", bookLabels.progress.replace("{n}", String(view.n)).replace("{total}", String(view.total))));
    card.append(head);

    const words = el("ul", "book-words");
    for (const word of view.words) {
      const li = el("li", `book-word ${word.state}${word.isNew ? " new" : ""}`);
      if (word.state === "unmet") {
        li.append(el("span", "book-blank", "· · ·"));
      } else {
        li.append(el("strong", undefined, word.lemma));
        if (word.state === "inscribed") {
          li.append(el("small", undefined, word.english.join("; ")));
        } else {
          const pips = el("span", "book-pips");
          pips.setAttribute("aria-label", `${word.box} / ${INSCRIBE_LEVEL}`);
          for (let i = 0; i < INSCRIBE_LEVEL; i += 1) pips.append(el("span", i < word.box ? "on" : undefined));
          li.append(pips);
        }
      }
      words.append(li);
    }
    card.append(words);

    const spell = el("div", `book-spell${view.complete ? " unlocked" : ""}`);
    const name = el("strong", undefined, view.set.spell.name);
    name.append(el("small", undefined, ` · ${view.set.spell.nameEn}`));
    spell.append(name, el("small", "book-effect", spellEffect(view.set.spell)));
    spell.append(el("p", undefined, view.complete ? view.set.spell.lore : bookLabels.locked));
    card.append(spell);
    return card;
  }
}

/** A short effect line from the spell's numbers, using the game's own labels for types and stats. */
function spellEffect(spell: BookSpell): string {
  if (spell.kind === "skill" && spell.skill) {
    const type = damageTypeById.get(spell.skill.type)?.name ?? spell.skill.type;
    const parts = [type, `${spell.skill.power}`, `⚡${spell.skill.cost}`];
    if ((spell.skill.shieldHits ?? 1) > 1) parts.push(`🛡×${spell.skill.shieldHits}`);
    return parts.join(" · ");
  }
  return STAT_KEYS.filter((key) => spell.bonus?.[key])
    .map((key) => `${progressionLabels.stats[key]} +${spell.bonus![key]}`)
    .join(" · ");
}
