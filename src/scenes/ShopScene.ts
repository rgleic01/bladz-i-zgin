import { byCategory, categoryLabel, type ItemCategory } from "../progression/categories";
import { formatMoney } from "../ui/money";
import { itemById } from "../battle/content";
import { DEFAULT_SHOP_ID, shopById, shopLabels, type ShopContent } from "../progression/content";
import { buy, buyPrice, sell, sellable, type ActionResult } from "../progression/inventory";
import { ensureStarterKit } from "../battle/session";
import { gameStore } from "../state/store";
import { DomPanelScene, actionButton, el, type PanelStartData } from "./DomPanelScene";
import { itemSummary } from "./itemInfo";
import { SceneKey } from "./keys";

export type ShopStartData = PanelStartData & {
  /** Shop id from content/shop.json; defaults to the first shop. */
  shopId?: string;
};

type Tab = "buy" | "sell";

/**
 * Village shop: buy from the stock, sell loot and spare gear (content/shop.json).
 * Open with scene.launch(SceneKey.Shop, { shopId: "kupiec", returnTo: SceneKey.World }).
 */
export class ShopScene extends DomPanelScene<ShopStartData> {
  private tab: Tab = "buy";
  private message = "";

  constructor() {
    super(SceneKey.Shop);
  }

  create(data: ShopStartData): void {
    this.tab = "buy";
    this.message = "";
    ensureStarterKit(gameStore);
    super.create(data);
  }

  protected closeLabel(): string {
    return shopLabels.close;
  }

  private get shop(): ShopContent {
    const id = this.startData.shopId ?? DEFAULT_SHOP_ID;
    const shop = shopById.get(id);
    if (!shop) throw new Error(`Unknown shop: ${id}`);
    return shop;
  }

  protected render(): void {
    const shop = this.shop;
    const state = gameStore.state;
    const panel = el("section", "panel shop-panel");

    const header = el("header", "panel-header");
    header.append(el("h2", undefined, shop.name), el("span", "panel-purse", `${shopLabels.purse}: ${formatMoney(state.player.gold)}`));
    panel.append(header);

    const tabs = el("div", "panel-tabs");
    tabs.setAttribute("role", "tablist");
    for (const tab of ["buy", "sell"] as const) {
      const button = actionButton(shopLabels[tab], () => this.switchTab(tab), { secondary: this.tab !== tab });
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(this.tab === tab));
      tabs.append(button);
    }
    panel.append(tabs);

    if (this.tab === "buy") {
      for (const group of byCategory(shop.stock, (entry) => itemById.get(entry.item))) {
        const list = this.group(panel, group.category);
        for (const entry of group.entries) {
          const item = itemById.get(entry.item);
          if (!item) continue;
          const owned = state.inventory[entry.item] ?? 0;
          const price = buyPrice(shop.id, entry.item, state.flags) ?? entry.price;
          const affordable = state.player.gold >= price;
          list.append(
            this.row(item.name, itemSummary(item), owned > 0 ? `${shopLabels.owned}: ${owned}` : "", formatMoney(price), !affordable,
              actionButton(shopLabels.buy, () => this.report(buy(gameStore, shop.id, entry.item), shopLabels.bought, item.name), {
                secondary: !affordable,
              })),
          );
        }
      }
    } else {
      const entries = sellable(state, shop.id);
      if (entries.length === 0) panel.append(el("p", "item-empty", shopLabels.nothingToSell));
      for (const group of byCategory(entries, (entry) => itemById.get(entry.itemId))) {
        const list = this.group(panel, group.category);
        for (const entry of group.entries) {
          const item = itemById.get(entry.itemId);
          if (!item) continue;
          list.append(
            this.row(item.name, itemSummary(item), `${shopLabels.owned}: ${entry.count}`, formatMoney(entry.price), false,
              // Equipped gear stays clickable so the player learns why it can't be sold.
              actionButton(shopLabels.sell, () => this.report(sell(gameStore, shop.id, entry.itemId), shopLabels.sold, item.name), {
                secondary: entry.equipped,
              })),
          );
        }
      }
    }

    const message = el("p", "panel-message", this.message);
    message.setAttribute("aria-live", "polite");
    panel.append(message);

    this.root.replaceChildren(panel);
  }

  /** A category heading and its list. */
  private group(panel: HTMLElement, category: ItemCategory): HTMLUListElement {
    panel.append(el("h3", "panel-subhead", categoryLabel(category)));
    const list = el("ul", "item-list");
    panel.append(list);
    return list;
  }

  private row(name: string, summary: string, owned: string, price: string, dimPrice: boolean, action: HTMLButtonElement): HTMLLIElement {
    const li = el("li", "item-row");
    const info = el("div", "item-info");
    info.append(el("strong", undefined, name));
    if (summary) info.append(el("small", undefined, summary));
    if (owned) info.append(el("small", "item-owned", owned));
    li.append(info, el("span", `item-price${dimPrice ? " too-dear" : ""}`, price), action);
    return li;
  }

  private switchTab(tab: Tab): void {
    this.tab = tab;
    this.message = "";
    this.rerender();
  }

  private report(result: ActionResult, success: string, itemName: string): void {
    if (result.ok) this.message = `${success}: ${itemName}`;
    else if (result.reason === "notEnoughGold") this.message = shopLabels.notEnoughGold;
    else if (result.reason === "equipped") this.message = shopLabels.unequipFirst;
    else this.message = "";
    // The store already re-rendered on success, but before the message was set.
    this.rerender();
  }
}
