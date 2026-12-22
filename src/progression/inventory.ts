import { itemById } from "../battle/content";
import type { DeepReadonly, GameStore } from "../state/GameStore";
import type { EquipmentSlot, SaveData } from "../state/save";
import { sellRate, shopById, type ShopContent } from "./content";
import { effectiveStats, equipped, slotOf, syncPlayer } from "./stats";
import { perkEffects, perkHeal } from "./perks";

/*
 * Shop and inventory actions. Each checks the current state, then changes it
 * through one store.update(), so a refused action never touches the save.
 */

type State = DeepReadonly<SaveData>;

export type ActionFailure =
  | "unknownItem"
  | "unknownShop"
  | "notForSale"
  | "notBought"
  | "notEnoughGold"
  | "notOwned"
  | "equipped"
  | "notEquippable"
  | "fullHp"
  | "battleOnly";

export type ActionResult = { ok: true } | { ok: false; reason: ActionFailure };

const ok: ActionResult = { ok: true };
const fail = (reason: ActionFailure): ActionResult => ({ ok: false, reason });

function shop(shopId: string): ShopContent | undefined {
  return shopById.get(shopId);
}

/** The shop's price for one of the item; a hostile shop (its flag set) charges more, rounded up. */
export function buyPrice(shopId: string, itemId: string, flags: State["flags"] = {}): number | undefined {
  const content = shop(shopId);
  const price = content?.stock.find((entry) => entry.item === itemId)?.price;
  if (price === undefined) return undefined;
  const hostile = content?.hostile;
  return hostile && flags[hostile.flag] ? Math.ceil(price * hostile.factor) : price;
}

/** What the shop pays for one of the item: its "buys" price, else sellRate × its stock price. */
export function sellPrice(shopId: string, itemId: string): number | undefined {
  const content = shop(shopId);
  if (!content) return undefined;
  const listed = content.buys.find((entry) => entry.item === itemId);
  if (listed) return listed.price;
  const stocked = content.stock.find((entry) => entry.item === itemId);
  return stocked ? Math.floor(stocked.price * sellRate) : undefined;
}

/** Equipped items (including the fallback weapon) can't be sold down to zero. */
export function isEquipped(state: State, itemId: string): boolean {
  return Object.values(equipped(state)).some((item) => item?.id === itemId);
}

function canSell(state: State, itemId: string): boolean {
  const count = state.inventory[itemId] ?? 0;
  return count > 1 || (count === 1 && !isEquipped(state, itemId));
}

export function buy(store: GameStore, shopId: string, itemId: string): ActionResult {
  if (!shop(shopId)) return fail("unknownShop");
  const item = itemById.get(itemId);
  if (!item) return fail("unknownItem");
  const price = buyPrice(shopId, itemId, store.state.flags);
  if (price === undefined) return fail("notForSale");
  if (store.state.player.gold < price) return fail("notEnoughGold");
  store.update((state) => {
    state.player.gold -= price;
    state.inventory[itemId] = (state.inventory[itemId] ?? 0) + 1;
    // Armour or a charm bought for an empty slot goes straight on.
    const slot = slotOf(item);
    if (slot && slot !== "weapon" && !state.equipment[slot]) state.equipment[slot] = itemId;
    syncPlayer(state);
  });
  return ok;
}

export function sell(store: GameStore, shopId: string, itemId: string): ActionResult {
  if (!shop(shopId)) return fail("unknownShop");
  if (!itemById.has(itemId)) return fail("unknownItem");
  const price = sellPrice(shopId, itemId);
  if (price === undefined) return fail("notBought");
  if ((store.state.inventory[itemId] ?? 0) < 1) return fail("notOwned");
  if (!canSell(store.state, itemId)) return fail("equipped");
  store.update((state) => {
    state.player.gold += price;
    const left = (state.inventory[itemId] ?? 0) - 1;
    if (left > 0) state.inventory[itemId] = left;
    else delete state.inventory[itemId];
    syncPlayer(state);
  });
  return ok;
}

/** Items the shop would buy from this player right now, with prices. */
export function sellable(state: State, shopId: string): { itemId: string; count: number; price: number; equipped: boolean }[] {
  return Object.entries(state.inventory).flatMap(([itemId, count]) => {
    const price = sellPrice(shopId, itemId);
    if (price === undefined || count < 1) return [];
    return [{ itemId, count, price, equipped: !canSell(state, itemId) }];
  });
}

export function equip(store: GameStore, itemId: string): ActionResult {
  const item = itemById.get(itemId);
  if (!item) return fail("unknownItem");
  const slot = slotOf(item);
  if (!slot) return fail("notEquippable");
  if ((store.state.inventory[itemId] ?? 0) < 1) return fail("notOwned");
  store.update((state) => {
    state.equipment[slot] = itemId;
    syncPlayer(state);
  });
  return ok;
}

/** Empties the armour or charm slot. The weapon slot is changed by equipping another weapon. */
export function unequip(store: GameStore, slot: Exclude<EquipmentSlot, "weapon">): ActionResult {
  if (!store.state.equipment[slot]) return ok;
  store.update((state) => {
    delete state.equipment[slot];
    syncPlayer(state);
  });
  return ok;
}

/** Uses a consumable outside battle. Only healing works here; energy is a battle resource. */
export function useItem(store: GameStore, itemId: string): ActionResult {
  const item = itemById.get(itemId);
  if (!item) return fail("unknownItem");
  if ((store.state.inventory[itemId] ?? 0) < 1) return fail("notOwned");
  if (item.kind !== "consumable") return fail("notEquippable");
  if (!item.heal) return fail("battleOnly");
  const maxHp = effectiveStats(store.state).maxHp;
  if (store.state.player.hp >= maxHp) return fail("fullHp");
  const heal = perkHeal(item.heal, perkEffects(store.state).healing);
  store.update((state) => {
    state.player.hp = Math.min(maxHp, state.player.hp + heal);
    const left = (state.inventory[itemId] ?? 0) - 1;
    if (left > 0) state.inventory[itemId] = left;
    else delete state.inventory[itemId];
    syncPlayer(state);
  });
  return ok;
}
