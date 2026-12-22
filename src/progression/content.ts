import progressionData from "../../content/progression.json";
import shopData from "../../content/shop.json";
import { itemById, STAT_KEYS, type Stats } from "../battle/content";

/* Levels, labels and shops from /content, typed and validated once at startup. */

export type LevelRow = Stats & { level: number; xp: number };

export type ShopEntry = { item: string; price: number };
/** hostile: once the flag is set the shop charges `factor` × its prices (the Area 3 town after the riot). */
export type ShopContent = { id: string; name: string; stock: ShopEntry[]; buys: ShopEntry[]; hostile?: { flag: string; factor: number } };

export type ProgressionLabels = typeof progressionData.labels;
export type ShopLabels = typeof shopData.labels;

/** Sorted by level; LEVELS[0] is level 1. */
export const LEVELS: readonly LevelRow[] = progressionData.levels as LevelRow[];
export const MAX_LEVEL = LEVELS.length;
export const progressionLabels: ProgressionLabels = progressionData.labels;

export const shopLabels: ShopLabels = shopData.labels;
export const sellRate: number = shopData.sellRate;
export const shopById = new Map((shopData.shops as ShopContent[]).map((shop) => [shop.id, shop]));
export const DEFAULT_SHOP_ID = (shopData.shops as ShopContent[])[0]?.id ?? "";

function validate(): void {
  const fail = (message: string): never => {
    throw new Error(`Progression content: ${message}`);
  };
  if (LEVELS.length === 0) fail("no levels");
  LEVELS.forEach((row, index) => {
    if (row.level !== index + 1) fail(`levels must be listed in order from 1 (found ${row.level} at position ${index + 1})`);
    if (index === 0 && row.xp !== 0) fail("level 1 must need 0 xp");
    if (index > 0 && row.xp <= LEVELS[index - 1].xp) fail(`level ${row.level} must need more xp than level ${row.level - 1}`);
    for (const key of STAT_KEYS) if (!Number.isInteger(row[key]) || row[key] < 0) fail(`level ${row.level} has a bad ${key}`);
    if (row.maxHp < 1) fail(`level ${row.level} needs maxHp ≥ 1`);
  });
  if (!(sellRate >= 0 && sellRate <= 1)) fail("sellRate must be between 0 and 1");
  for (const shop of shopById.values()) {
    for (const entry of [...shop.stock, ...shop.buys]) {
      if (!itemById.has(entry.item)) fail(`shop ${shop.id} lists unknown item ${entry.item}`);
      if (!Number.isInteger(entry.price) || entry.price <= 0) fail(`shop ${shop.id} has a bad price for ${entry.item}`);
    }
    if (shop.hostile && (!shop.hostile.flag || !(shop.hostile.factor >= 1))) fail(`shop ${shop.id}: hostile needs a flag and a factor ≥ 1`);
  }
}

validate();
