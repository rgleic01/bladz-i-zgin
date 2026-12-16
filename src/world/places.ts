import type { Spot } from "../quests/content";

/*
 * Examinable spots (content/area<N>/places.json): E next to one shows a short unvoiced
 * narration, e.g. the name scratched off Dobrawa's husband's grave. A quest spot on the
 * same tile wins (the quest engine is asked first).
 */

export type Place = Spot & { id: string; text: string; en: string };
type PlacesFile = { places: Place[] };

const files = import.meta.glob<PlacesFile>("../../content/area*/places.json", { eager: true, import: "default" });

export function validatePlaces(list: readonly Place[], mapExists: (key: string) => boolean = () => true): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const place of list) {
    const where = `place ${place.id}`;
    if (!place.id || ids.has(place.id)) problems.push(`${where}: missing or duplicate id`);
    ids.add(place.id);
    if (!place.text || !place.en) problems.push(`${where}: needs text and en`);
    if (!mapExists(place.map)) problems.push(`${where}: unknown map "${place.map}"`);
    if (!Number.isInteger(place.x) || !Number.isInteger(place.y)) problems.push(`${where}: tile x/y must be integers`);
  }
  return problems;
}

export const places: readonly Place[] = Object.values(files).flatMap((file) => file.places);
const problems = validatePlaces(places);
if (problems.length > 0) throw new Error(`Places content problems:\n${problems.join("\n")}`);

/** The place next to (or on) this tile on this map, if any; the nearest wins. */
export function placeNear(list: readonly Place[], map: string, tileX: number, tileY: number): Place | undefined {
  let best: { place: Place; distance: number } | undefined;
  for (const place of list) {
    if (place.map !== map) continue;
    const dx = Math.max(place.x - tileX, 0, tileX - (place.x + (place.w ?? 1) - 1));
    const dy = Math.max(place.y - tileY, 0, tileY - (place.y + (place.h ?? 1) - 1));
    const distance = Math.max(dx, dy);
    if (distance <= 1 && (!best || distance < best.distance)) best = { place, distance };
  }
  return best?.place;
}
