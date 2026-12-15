import { formatMoney } from "../ui/money";
import { itemById, STAT_KEYS, type ItemContent } from "../battle/content";
import { progressionLabels } from "../progression/content";
import { equip, unequip, useItem, type ActionResult } from "../progression/inventory";
import { effectiveStats, equipped, slotOf, xpProgress } from "../progression/stats";
import { EQUIPMENT_SLOTS } from "../state/save";
import { ensureStarterKit } from "../battle/session";
import { gameStore } from "../state/store";
import { DomPanelScene, actionButton, el, type PanelStartData } from "./DomPanelScene";
import { itemSummary } from "./itemInfo";
import { SceneKey } from "./keys";

const labels = progressionLabels.inventory;

/**
 * Character sheet and inventory: level, stats, equipment slots, and every item
 * carried. Equip gear and use herbs outside battle. Open with I in the world.
 */
export class InventoryScene extends DomPanelScene {
  private message = "";

  constructor() {
    super(SceneKey.Inventory);
    this.closeKey = "i";
  }

  create(data: PanelStartData): void {
    this.message = "";
    ensureStarterKit(gameStore);
    super.create(data ?? {});
  }

  protected closeLabel(): string {
    return labels.close;
  }

  protected render(): void {
    const state = gameStore.state;
    const stats = effectiveStats(state);
    const progress = xpProgress(state.player.xp);
    const panel = el("section", "panel inventory-panel");

    const header = el("header", "panel-header");
    header.append(el("h2", undefined, labels.title), el("span", "panel-purse", formatMoney(state.player.gold)));
    panel.append(header);

    // Level, XP and stats.
    const sheet = el("div", "char-sheet");
    const levelBox = el("div", "char-level");
    levelBox.append(el("strong", undefined, `${progressionLabels.level} ${progress.level}`));
    if (progress.span === undefined) {
      levelBox.append(el("small", undefined, progressionLabels.maxLevel));
    } else {
      const track = el("div", "xp-track");
      const bar = el("span");
      bar.style.width = `${(progress.into / progress.span) * 100}%`;
      track.append(bar);
      levelBox.append(track, el("small", undefined, `${labels.nextLevel}: ${progress.span - progress.into} XP`));
    }
    sheet.append(levelBox);
    const statList = el("dl", "char-stats");
    for (const key of STAT_KEYS) {
      const value = key === "maxHp" ? `${state.player.hp} / ${stats.maxHp}` : String(stats[key]);
      statList.append(el("dt", undefined, progressionLabels.stats[key]), el("dd", undefined, value));
    }
    sheet.append(statList);
    panel.append(sheet);

    // Equipment slots.
    const worn = equipped(state);
    const slots = el("ul", "item-list slot-list");
    for (const slot of EQUIPMENT_SLOTS) {
      const item = worn[slot];
      const li = el("li", "item-row");
      const info = el("div", "item-info");
      info.append(el("small", "slot-name", labels.slots[slot]), el("strong", undefined, item?.name ?? labels.empty));
      if (item) info.append(el("small", undefined, itemSummary(item)));
      li.append(info);
      if (item && slot !== "weapon") li.append(actionButton(labels.unequip, () => this.report(unequip(gameStore, slot)), { secondary: true }));
      slots.append(li);
    }
    panel.append(slots);

    // Everything carried, grouped.
    const owned = Object.entries(state.inventory)
      .filter(([, count]) => count > 0)
      .flatMap(([id, count]) => {
        const item = itemById.get(id);
        return item ? [{ item, count }] : [];
      });
    const gear = owned.filter(({ item }) => item.kind === "weapon" || item.kind === "armour" || item.kind === "charm");
    const consumables = owned.filter(({ item }) => item.kind === "consumable");
    const loot = owned.filter(({ item }) => item.kind === "loot");
    const questItems = owned.filter(({ item }) => item.kind === "quest");
    const relics = owned.filter(({ item }) => item.kind === "relic");

    this.section(panel, labels.gear, gear, (item) => {
      if (item.kind === "weapon" && item.sidearm) return el("span", "item-tag", labels.sidearm);
      const slot = slotOf(item);
      if (slot && worn[slot]?.id === item.id) return el("span", "item-tag", labels.equipped);
      return actionButton(labels.equip, () => this.report(equip(gameStore, item.id)));
    });
    this.section(panel, labels.items, consumables, (item) =>
      item.kind === "consumable" && item.heal
        ? actionButton(labels.use, () => this.report(useItem(gameStore, item.id)))
        : el("span", "item-tag", labels.battleOnly),
    );
    this.section(panel, labels.loot, loot, () => undefined);
    this.section(panel, labels.relics, relics, () => undefined);
    this.section(panel, labels.questItems, questItems, () => undefined);

    const message = el("p", "panel-message", this.message);
    message.setAttribute("aria-live", "polite");
    panel.append(message);
    this.root.replaceChildren(panel);
  }

  private section(
    panel: HTMLElement,
    title: string,
    entries: { item: ItemContent; count: number }[],
    action: (item: ItemContent) => HTMLElement | undefined,
  ): void {
    if (entries.length === 0) return;
    panel.append(el("h3", "panel-subhead", title));
    const list = el("ul", "item-list");
    for (const { item, count } of entries) {
      const li = el("li", "item-row");
      const info = el("div", "item-info");
      info.append(el("strong", undefined, count > 1 ? `${item.name} ×${count}` : item.name));
      const summary = itemSummary(item);
      if (summary) info.append(el("small", undefined, summary));
      li.append(info);
      const control = action(item);
      if (control) li.append(control);
      list.append(li);
    }
    panel.append(list);
  }

  private report(result: ActionResult): void {
    this.message = result.ok ? "" : result.reason === "fullHp" ? labels.fullHp : result.reason === "battleOnly" ? labels.battleOnly : "";
    this.rerender();
  }
}
