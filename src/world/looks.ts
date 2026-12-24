import looksJson from "../../content/looks.json";
import type { MapLook } from "./atmosphere";

/* Which maps and battles have a painted look (content/looks.json, art from scripts/art/). */

export type PaintedMapLook = {
  atmosphere: MapLook;
  shafts: { x: number; y: number; width: number; height: number; alpha: number }[];
  mist: { x: number; y: number; scale: number }[];
  fireflies: { x: number; y: number; radius: number; count: number }[];
  /** Falling leaves on screen at a time (0 = none). */
  leaves: number;
  bloom: number;
};

type Looks = {
  maps: Record<string, PaintedMapLook>;
  battles: Record<string, { maps: string[]; enemies: string[] }>;
};

const looks = looksJson as unknown as Looks;

/** ?look=old shows the DawnLike tiles again, to compare. */
function oldLook(): boolean {
  return typeof location !== "undefined" && new URLSearchParams(location.search).get("look") === "old";
}

export function paintedMap(mapKey: string): PaintedMapLook | undefined {
  return oldLook() ? undefined : looks.maps[mapKey];
}

/** The painted backdrop for this fight: the enemy's own, else the map's. */
export function battleBackdrop(enemyId: string, mapKey: string | undefined): string | undefined {
  if (oldLook()) return undefined;
  const all = Object.entries(looks.battles);
  return (all.find(([, look]) => look.enemies.includes(enemyId)) ?? all.find(([, look]) => mapKey && look.maps.includes(mapKey)))?.[0];
}

export const allLooks = looks;
export const lookUrl = (pack: string, file: string): string => `${import.meta.env.BASE_URL}assets/looks/${pack}/${file}`;
