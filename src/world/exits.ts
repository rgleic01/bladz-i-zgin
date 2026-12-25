import type { MapObject } from "./tiledMap";

/** How far (px) inside the map edge the player arrives, so they are clear of the exit zone. */
export const ARRIVAL_INSET = 24;

export type Point = { x: number; y: number };

export type ExitInfo = {
  target: string;
  /** Name of the object in the target map to arrive at; default: that map's exit leading back here. */
  entry?: string;
  locked: boolean;
};

function flagValue(value: string | number | boolean | undefined): boolean {
  return value === true || value === "true";
}

/**
 * Reads an exit object's properties:
 *   target      map key to load (required)
 *   entry       optional object name in the target map to arrive at
 *   locked      true/"true" → closed
 *   unlockFlag  optional save flag that opens a locked exit (e.g. set when the area gate is passed)
 */
export function exitInfo(exit: MapObject, flags: Record<string, unknown> = {}): ExitInfo {
  const target = String(exit.properties.target ?? "");
  const entry = exit.properties.entry === undefined ? undefined : String(exit.properties.entry);
  const unlockFlag = exit.properties.unlockFlag === undefined ? undefined : String(exit.properties.unlockFlag);
  const locked = flagValue(exit.properties.locked) && !(unlockFlag && flags[unlockFlag]);
  return { target, entry, locked };
}

/**
 * Whether a locked exit's challenge may open: its `challengeRequires` flag and, for an area gate ("gate:<id>"),
 * every flag in that gate's requires.flags (Area 4: Smętek beaten and the act's last quest done).
 */
export function challengeOpen(exit: MapObject, flags: Record<string, unknown>, gateFlags: (gateId: string) => string[] = () => []): boolean {
  const challenge = exit.properties.challenge === undefined ? "" : String(exit.properties.challenge);
  if (!challenge) return false;
  const required = exit.properties.challengeRequires ? [String(exit.properties.challengeRequires)] : [];
  if (challenge.startsWith("gate:")) required.push(...gateFlags(challenge.slice("gate:".length)));
  return required.every((flag) => Boolean(flags[flag]));
}

export function objectCentre(object: MapObject): Point {
  return { x: object.x + Math.max(object.width, 16) / 2, y: object.y + Math.max(object.height, 16) / 2 };
}

export function containsPoint(object: MapObject, point: Point): boolean {
  const width = Math.max(object.width, 16);
  const height = Math.max(object.height, 16);
  return point.x >= object.x && point.x < object.x + width && point.y >= object.y && point.y < object.y + height;
}

/**
 * Where the player appears when entering a map.
 * from: the map key the player came from; entry: an object name that overrides the default.
 * Arriving at an exit puts the player just inside the map, away from the nearest edge.
 * Falls back to the spawn object.
 */
export function arrivalPoint(
  objects: MapObject[],
  mapSize: { width: number; height: number },
  from?: string,
  entry?: string,
): Point {
  const named = entry ? objects.find((object) => object.name === entry) : undefined;
  const back = from ? objects.find((object) => object.type === "exit" && String(object.properties.target ?? "") === from) : undefined;
  const target = named ?? back;
  if (!target) {
    const spawn = objects.find((object) => object.type === "spawn");
    if (!spawn) throw new Error("Map has no spawn object.");
    return objectCentre(spawn);
  }
  const centre = objectCentre(target);
  if (target.type !== "exit") return centre;

  // Step inwards from whichever map edge the exit is closest to.
  const distances = [
    { d: centre.x, dx: 1, dy: 0 },
    { d: mapSize.width - centre.x, dx: -1, dy: 0 },
    { d: centre.y, dx: 0, dy: 1 },
    { d: mapSize.height - centre.y, dx: 0, dy: -1 },
  ].sort((a, b) => a.d - b.d);
  const { dx, dy } = distances[0];
  const halfWidth = Math.max(target.width, 16) / 2;
  const halfHeight = Math.max(target.height, 16) / 2;
  return {
    x: centre.x + dx * (halfWidth + ARRIVAL_INSET - 8),
    y: centre.y + dy * (halfHeight + ARRIVAL_INSET - 8),
  };
}
