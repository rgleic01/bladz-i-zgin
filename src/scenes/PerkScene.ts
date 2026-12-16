import { chosenPerks, choosePerk, pendingOffer, perkById, perkLabels } from "../progression/perks";
import { gameStore } from "../state/store";
import { DomPanelScene, actionButton, el, type PanelStartData } from "./DomPanelScene";
import { helpContent } from "./HelpScene";
import { SceneKey } from "./keys";

/**
 * Level-up perk choice (src/progression/perks.ts): the pending offer's two perks, one button
 * each. Choosing shows the next pending offer, or closes. Opened by the world when a choice
 * is waiting, or from the inventory; dev route ?perks.
 */
export class PerkScene extends DomPanelScene {
  constructor() {
    super(SceneKey.Perk);
  }

  create(data: PanelStartData): void {
    super.create(data ?? {});
  }

  protected closeLabel(): string {
    return helpContent.close;
  }

  protected render(): void {
    const offer = pendingOffer(gameStore.state);
    const panel = el("section", "panel perk-panel");
    const header = el("header", "panel-header");
    header.append(el("h2", undefined, perkLabels.title));
    if (offer) header.append(el("span", "panel-purse", perkLabels.level.replace("{level}", String(offer.level))));
    panel.append(header);

    if (!offer) {
      // Nothing to choose (dev route, or the last choice was just made): list what was chosen.
      const list = el("ul", "item-list");
      for (const perk of chosenPerks(gameStore.state)) list.append(perkRow(perk.id));
      panel.append(list);
      this.root.replaceChildren(panel);
      return;
    }

    panel.append(el("p", "panel-message", perkLabels.choose));
    const list = el("ul", "item-list perk-choices");
    for (const id of offer.perks) {
      const li = perkRow(id);
      li.append(
        actionButton(perkLabels.pick, () => {
          gameStore.update((draft) => {
            choosePerk(draft, id, Date.now());
          });
          // The panel re-renders on the store change; close once nothing is left to choose.
          if (!pendingOffer(gameStore.state)) this.close();
        }),
      );
      list.append(li);
    }
    panel.append(list);
    this.root.replaceChildren(panel);
  }
}

/** A perk as an item row: Polish name and description, English under it. */
export function perkRow(id: string): HTMLLIElement {
  const perk = perkById.get(id);
  const li = el("li", "item-row perk-row");
  const info = el("div", "item-info");
  if (perk) {
    info.append(el("strong", undefined, perk.name), el("span", undefined, perk.description), el("small", undefined, perk.descriptionEn));
  }
  li.append(info);
  return li;
}
