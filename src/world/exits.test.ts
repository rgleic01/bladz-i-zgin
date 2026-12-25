import { describe, expect, it } from "vitest";
import { arrivalPoint, challengeOpen, containsPoint, exitInfo } from "./exits";
import { gateById } from "../challenge/gateContent";
import type { MapObject } from "./tiledMap";
import { quests, resolveStep, variantCount, type Spot } from "../quests/content";

type RawMap = {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: Array<{
    name: string;
    type: string;
    data?: number[];
    objects?: Array<{ name: string; class?: string; type?: string; x: number; y: number; width: number; height: number; properties?: Array<{ name: string; value: unknown }> }>;
  }>;
};

const files = import.meta.glob<string>("../../content/maps/*.tmj", { eager: true, query: "?raw", import: "default" });
const maps = new Map<string, RawMap>(
  Object.entries(files).map(([path, raw]) => [path.replace(/^.*\/|\.tmj$/g, ""), JSON.parse(raw) as RawMap]),
);

function objectsOf(map: RawMap): MapObject[] {
  const layer = map.layers.find((candidate) => candidate.name === "Objects");
  return (layer?.objects ?? []).map((object) => ({
    type: (object.class ?? object.type ?? "") as MapObject["type"],
    name: object.name,
    x: object.x,
    y: object.y,
    width: object.width,
    height: object.height,
    properties: Object.fromEntries((object.properties ?? []).map((p) => [p.name, p.value as string | number | boolean])),
  }));
}

function walkable(map: RawMap, x: number, y: number): boolean {
  const collision = map.layers.find((layer) => layer.name === "Collision");
  if (!collision?.data) return true;
  const column = Math.floor(x / map.tilewidth);
  const row = Math.floor(y / map.tileheight);
  return collision.data[row * map.width + column] === 0;
}

const exit = (properties: MapObject["properties"], x = 0, y = 0): MapObject => ({ type: "exit", name: "e", x, y, width: 16, height: 32, properties });

describe("exitInfo", () => {
  it("reads target, entry and lock state", () => {
    expect(exitInfo(exit({ target: "forest" }))).toEqual({ target: "forest", entry: undefined, locked: false });
    expect(exitInfo(exit({ target: "bagna", locked: "true" })).locked).toBe(true);
    expect(exitInfo(exit({ target: "bagna", locked: true })).locked).toBe(true);
    expect(exitInfo(exit({ target: "bagna", locked: "false" })).locked).toBe(false);
  });

  it("opens a locked exit when its unlock flag is set", () => {
    const gate = exit({ target: "bagna", locked: true, unlockFlag: "gate:area1" });
    expect(exitInfo(gate, {}).locked).toBe(true);
    expect(exitInfo(gate, { "gate:area1": true }).locked).toBe(false);
  });
});

describe("challengeOpen", () => {
  it("needs the exit's flag and every flag its gate requires", () => {
    const port = exit({ target: "powrot", locked: true, challenge: "gate:a4-gate", challengeRequires: "a4-smetek-defeated" });
    const gateFlags = (id: string) => gateById.get(id)?.requires.flags ?? [];
    expect(challengeOpen(port, {}, gateFlags)).toBe(false);
    expect(challengeOpen(port, { "a4-smetek-defeated": true }, gateFlags)).toBe(false);
    expect(challengeOpen(port, { "a4-smetek-defeated": true, "a4-act-done": true }, gateFlags)).toBe(true);
    expect(challengeOpen(exit({ target: "x", locked: true }), { any: true })).toBe(false);
    expect(challengeOpen(exit({ target: "x", locked: true, challenge: "trial" }), {})).toBe(true);
  });
});

describe("arrivalPoint", () => {
  const size = { width: 640, height: 480 };
  const spawn: MapObject = { type: "spawn", name: "spawn", x: 100, y: 100, width: 16, height: 16, properties: {} };

  it("arrives just inside the exit that leads back, clear of the exit zone", () => {
    const east = exit({ target: "forest" }, 624, 240);
    const point = arrivalPoint([spawn, east], size, "forest");
    expect(point.y).toBe(256);
    expect(point.x).toBeLessThan(624);
    expect(containsPoint(east, point)).toBe(false);
  });

  it("uses a named entry object, else the spawn", () => {
    const well: MapObject = { type: "npc", name: "well", x: 300, y: 200, width: 16, height: 16, properties: {} };
    expect(arrivalPoint([spawn, well], size, "forest", "well")).toEqual({ x: 308, y: 208 });
    expect(arrivalPoint([spawn], size, "nowhere")).toEqual({ x: 108, y: 108 });
  });
});

describe("content/maps exits", () => {
  for (const [key, map] of maps) {
    for (const object of objectsOf(map).filter((candidate) => candidate.type === "exit")) {
      // Exits that a flag can open are tested as if open; permanently locked ones are skipped.
      const allFlagsSet = new Proxy({}, { get: () => true });
      const info = exitInfo(object, allFlagsSet);
      if (info.locked) continue;
      // An area that is not built yet is fine only behind an exit that starts locked.
      if (!maps.has(info.target) && exitInfo(object).locked) continue;
      it(`${key} → ${info.target} (${object.name}) leads somewhere walkable`, () => {
        const target = maps.get(info.target);
        expect(target, `map "${info.target}" exists`).toBeDefined();
        if (!target) return;
        const point = arrivalPoint(
          objectsOf(target),
          { width: target.width * target.tilewidth, height: target.height * target.tileheight },
          key,
          info.entry,
        );
        expect(walkable(target, point.x, point.y), `arrival (${point.x}, ${point.y}) is walkable`).toBe(true);
        for (const other of objectsOf(target).filter((candidate) => candidate.type === "exit")) {
          expect(containsPoint(other, point), `arrival is outside exit ${other.name}`).toBe(false);
        }
      });
    }
  }
});

describe("quest spots", () => {
  /** Tiles a quest takes away as the story goes on (the jail's cell bars): walkable for this check. */
  const opened = new Set(quests.flatMap((quest) => (quest.scenery ?? []).map((spot) => `${spot.map}:${spot.x},${spot.y}`)));

  /** Tiles reachable on foot from the map's spawn point (4-way, Collision layer), through bars a quest opens. */
  function reachable(map: RawMap, mapKey: string): Set<string> {
    const spawn = objectsOf(map).find((object) => object.type === "spawn");
    if (!spawn) throw new Error("map has no spawn");
    const start = [Math.floor(spawn.x / map.tilewidth), Math.floor(spawn.y / map.tileheight)];
    const seen = new Set([start.join(",")]);
    const queue = [start];
    while (queue.length) {
      const [x, y] = queue.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height || seen.has(key)) continue;
        if (!walkable(map, nx * map.tilewidth, ny * map.tileheight) && !opened.has(`${mapKey}:${nx},${ny}`)) continue;
        seen.add(key);
        queue.push([nx, ny]);
      }
    }
    return seen;
  }

  const spots: Array<{ label: string; spot: Spot }> = [];
  for (const quest of quests) {
    for (const step of quest.steps) {
      if (step.kind === "directions") {
        // Every story variant (0 = as written) has its own target and wrong targets.
        for (let v = 0; v < variantCount(quest); v++) {
          const played = resolveStep(step, v);
          const label = `${quest.id}/${step.id}${v ? ` variant ${v}` : ""}`;
          spots.push({ label: `${label} target`, spot: played.target });
          played.wrongTargets.forEach((wrong, i) => spots.push({ label: `${label} wrong ${i}`, spot: wrong }));
        }
      }
      if ((step.kind === "read" || step.kind === "pickup") && "map" in step.at) spots.push({ label: `${quest.id}/${step.id}`, spot: step.at });
    }
  }

  it.each(spots)("$label can be reached on foot", ({ spot }) => {
    const map = maps.get(spot.map);
    expect(map, `map ${spot.map}`).toBeDefined();
    const tiles = reachable(map!, spot.map);
    // E reaches spots on or next to the player's tile.
    const near = [];
    for (let x = spot.x - 1; x <= spot.x + (spot.w ?? 1); x++) {
      for (let y = spot.y - 1; y <= spot.y + (spot.h ?? 1); y++) if (tiles.has(`${x},${y}`)) near.push([x, y]);
    }
    expect(near.length).toBeGreaterThan(0);
  });
});
