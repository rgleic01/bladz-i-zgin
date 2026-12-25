import { describe, expect, it } from "vitest";
import { enemyById } from "../battle/content";
import { npcs, quests, type Spot } from "../quests/content";
import worldJson from "../../content/world.json";
import prologJson from "../../content/prolog.json";

/*
 * Can a new game be played from the prolog to the end of the last built area? (Rob's playtest
 * milestone, 2026-12-17.) Two layers:
 *  - the story chain: flags, quests, bosses and gate challenges unlock each other until every
 *    story quest is done and the last gate is passed, with nothing waiting on a flag nobody sets;
 *  - the ground: every spot the story sends you to can be walked to from where you arrive on its map.
 * It reads content and maps only (no Phaser), so it runs with `npm test`.
 */

type RawObject = { name: string; class?: string; type?: string; x: number; y: number; width: number; height: number; properties?: Array<{ name: string; value: unknown }> };
type RawMap = { width: number; height: number; layers: Array<{ name: string; data?: number[]; objects?: RawObject[] }> };
type Obj = { type: string; name: string; tx: number; ty: number; props: Record<string, string> };
type Gate = { id: string; requires: { flags: string[]; quests: string[] }; onPass: { setFlags: string[]; unlockExit: string }; location: Spot & { exit: string } };
type Relic = { requires?: { flags?: string[] } };

const mapFiles = import.meta.glob<string>("../../content/maps/*.tmj", { eager: true, query: "?raw", import: "default" });
const maps = new Map<string, RawMap>(Object.entries(mapFiles).map(([path, raw]) => [path.replace(/^.*\/|\.tmj$/g, ""), JSON.parse(raw) as RawMap]));
const gates = Object.values(import.meta.glob<Gate>("../../content/area*/gate.json", { eager: true, import: "default" }));
const relics = Object.values(import.meta.glob<Relic>("../../content/area*/relic.json", { eager: true, import: "default" }));

const TILE = 16;
const objectsOf = (mapKey: string): Obj[] =>
  (maps.get(mapKey)?.layers.find((layer) => layer.name === "Objects")?.objects ?? []).map((object) => ({
    type: object.class ?? object.type ?? "",
    name: object.name,
    tx: Math.floor(object.x / TILE),
    ty: Math.floor(object.y / TILE),
    props: Object.fromEntries((object.properties ?? []).map((p) => [p.name, String(p.value)])),
  }));

const isTrue = (value: string | undefined): boolean => value === "true";
const exitOpen = (exit: Obj, flags: Set<string>): boolean => !isTrue(exit.props.locked) || (exit.props.unlockFlag !== undefined && flags.has(exit.props.unlockFlag));

/**
 * The last finished area: the highest area with both a map and a gate. Its gate is the end of the playable game.
 * (An area under construction, with maps but no gate yet, is left out.)
 */
const gateAreas = new Set(gates.map((gate) => Number(/^a(\d+)-gate$/.exec(gate.id)?.[1])));
const lastArea = Math.max(...Object.values(worldJson.mapAreas as Record<string, number>).filter((area) => gateAreas.has(area)));
const storyQuests = quests.filter((quest) => /^a(\d+)-/.test(quest.id) && Number(/^a(\d+)-/.exec(quest.id)![1]) <= lastArea);
const lastGate = gates.find((gate) => gate.id === `a${lastArea}-gate`)!;

/** Where a quest or step happens: [map, spots]; NPC steps happen where the NPC stands. */
function npcMap(id: string): string | undefined {
  return npcs.find((npc) => npc.id === id)?.map;
}

type Progress = { flags: Set<string>; done: Set<string>; maps: Set<string>; log: string[] };

/**
 * Plays the story chain forward until nothing more can happen. `pick` chooses the option of every story choice
 * ("first" or "last"): Area 3's choice 3 has two paths (quiet escape + trial, or the riot), each must reach the gate.
 */
function playChain(pick: "first" | "last"): Progress {
  const flags = new Set<string>(["prolog-done"]);
  const done = new Set<string>();
  const maps = new Set<string>([worldJson.startMap, (prologJson as unknown as { arrive: { map: string } }).arrive.map]);
  const log: string[] = [];
  for (let changed = true; changed; ) {
    changed = false;
    const add = (set: Set<string>, value: string, what: string): void => {
      if (set.has(value)) return;
      set.add(value);
      log.push(what);
      changed = true;
    };
    // Walk through every open exit to a map that exists.
    for (const mapKey of [...maps]) {
      for (const exit of objectsOf(mapKey).filter((object) => object.type === "exit")) {
        if (exitOpen(exit, flags) && globalThis.Boolean(exit.props.target) && maps.has(exit.props.target) === false && mapFiles[`../../content/maps/${exit.props.target}.tmj`]) {
          add(maps, exit.props.target, `walk ${mapKey} → ${exit.props.target}`);
        }
      }
      // Beat the bosses (and anything else that sets a story flag) that are there.
      for (const enemy of objectsOf(mapKey).filter((object) => object.type === "enemy")) {
        const defeatFlag = enemyById.get(enemy.props.enemy)?.defeatFlag;
        const awake = !enemy.props.afterFlag || flags.has(enemy.props.afterFlag);
        if (defeatFlag && awake) add(flags, defeatFlag, `beat ${enemy.props.enemy} on ${mapKey}`);
      }
    }
    // Pass the gate challenges whose boss is down.
    for (const gate of gates) {
      if (maps.has(gate.location.map) && gate.requires.flags.every((flag) => flags.has(flag)) && gate.requires.quests.every((id) => done.has(id))) {
        for (const flag of gate.onPass.setFlags) add(flags, flag, `pass ${gate.id}`);
      }
    }
    // Do every quest that is available and whose places can be reached.
    for (const quest of storyQuests) {
      if (done.has(quest.id)) continue;
      if (!quest.requires.quests.every((id) => done.has(id)) || !quest.requires.flags.every((flag) => flags.has(flag))) continue;
      const places = [npcMap(quest.giver), quest.startsOn?.map, ...quest.steps.flatMap((step) => [
        "npc" in step && step.npc ? npcMap(step.npc) : undefined,
        "at" in step && step.at && "map" in step.at ? step.at.map : undefined,
        "target" in step ? step.target.map : undefined,
      ])].filter((map): map is string => Boolean(map));
      if (!places.every((map) => maps.has(map))) continue;
      add(done, quest.id, `quest ${quest.id}`);
      for (const step of quest.steps) {
        // A step's fight (a4-q8: Smętek at the lamp) is won before the step is done.
        const beaten = step.fight ? enemyById.get(step.fight)?.defeatFlag : undefined;
        if (beaten) add(flags, beaten, `  beat ${step.fight} → ${beaten}`);
        if (step.kind !== "choice") continue;
        const option = pick === "first" ? step.options[0] : step.options[step.options.length - 1];
        add(flags, option.flag, `  choose ${option.id} → ${option.flag}`);
      }
      for (const flag of quest.onComplete?.setFlags ?? []) add(flags, flag, `  → ${flag}`);
      for (const { when, flags: set } of quest.onComplete?.setFlagsWhen ?? []) {
        if ((!when.flag || flags.has(when.flag)) && (!when.flagNot || !flags.has(when.flagNot))) for (const flag of set) add(flags, flag, `  → ${flag}`);
      }
      // The arrest takes the player to its map (the Area 3 jail), which no exit leads into.
      const arrest = quest.onComplete?.arrest;
      if (arrest) add(maps, arrest.map, `  → taken to ${arrest.map}`);
    }
  }
  return { flags, done, maps, log };
}

/** Tiles reachable on foot from every way into the map (spawn, exits), ignoring NPC and enemy bodies. */
function reachable(mapKey: string): (x: number, y: number) => boolean {
  const map = maps.get(mapKey)!;
  const collision = map.layers.find((layer) => layer.name === "Collision")?.data ?? [];
  const free = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < map.width && y < map.height && !collision[y * map.width + x];
  const seen = new Set<number>();
  const queue: Array<[number, number]> = [];
  for (const object of objectsOf(mapKey).filter((o) => o.type === "spawn" || o.type === "exit")) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [x, y] = [object.tx + dx, object.ty + dy];
      if (free(x, y) && !seen.has(y * map.width + x)) {
        seen.add(y * map.width + x);
        queue.push([x, y]);
      }
    }
  }
  while (queue.length) {
    const [x, y] = queue.pop()!;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (free(nx, ny) && !seen.has(ny * map.width + nx)) {
        seen.add(ny * map.width + nx);
        queue.push([nx, ny]);
      }
    }
  }
  return (x, y) => seen.has(y * map.width + x);
}

/** A spot is reachable when one of its tiles, or a tile next to it (to interact), can be walked to. */
function spotReachable(spot: Spot): boolean {
  const ok = reachable(spot.map);
  for (let x = spot.x - 1; x <= spot.x + (spot.w ?? 1); x += 1) {
    for (let y = spot.y - 1; y <= spot.y + (spot.h ?? 1); y += 1) if (ok(x, y)) return true;
  }
  return false;
}

describe("the story path (prolog → last built area)", () => {
  const paths = { first: playChain("first"), last: playChain("last") };
  // Everything either path reaches: every story quest must be done on one of them.
  const progress: Progress = {
    flags: new Set([...paths.first.flags, ...paths.last.flags]),
    done: new Set([...paths.first.done, ...paths.last.done]),
    maps: new Set([...paths.first.maps, ...paths.last.maps]),
    log: paths.first.log,
  };

  it("prints the path", () => {
    console.log(progress.log.join("\n"));
  });

  it.each(["first", "last"] as const)("passes the last gate whichever option the choices take (%s)", (pick) => {
    for (const flag of lastGate.onPass.setFlags) expect(paths[pick].flags.has(flag), `${flag}\n${paths[pick].log.join("\n")}`).toBe(true);
  });

  it("finishes every story quest", () => {
    const missing = storyQuests.filter((quest) => !progress.done.has(quest.id)).map((quest) => quest.id);
    expect(missing, progress.log.join("\n")).toEqual([]);
  });

  it(`passes the last built area's gate (${lastGate.id})`, () => {
    for (const flag of lastGate.onPass.setFlags) expect(progress.flags.has(flag), flag).toBe(true);
  });

  // Flags a later content round will set (e.g. a3-escape-riot until Round 7 landed). Remove an entry once its
  // round lands (the next test fails as a reminder).
  // None now: Smętek's flag is set by the fight in a4-q8 (Round 7).
  const awaited = new Set<string>([]);

  it("only excuses awaited flags that are still unset", () => {
    expect([...awaited].filter((flag) => progress.flags.has(flag))).toEqual([]);
  });

  it("never waits on a flag that nothing sets", () => {
    const needed = [
      ...storyQuests.flatMap((quest) => quest.requires.flags),
      ...gates.flatMap((gate) => gate.requires.flags),
      ...relics.flatMap((relic) => relic.requires?.flags ?? []),
      // Maps the story reaches (the jail only once the arrest is in content).
      ...[...progress.maps].flatMap((mapKey) =>
        objectsOf(mapKey).flatMap((object) => [object.props.afterFlag, object.type === "exit" ? object.props.challengeRequires : undefined]),
      ),
    ].filter((flag): flag is string => Boolean(flag));
    const unset = [...new Set(needed)].filter((flag) => !progress.flags.has(flag) && !awaited.has(flag));
    expect(unset).toEqual([]);
  });

  it("can walk to every NPC, quest spot and story figure", () => {
    // NPCs heard only through a wall (Sroka and Hanka in the next cells): every step naming them plays at a spot
    // (`at`), which is checked below; the NPC itself may stand out of reach.
    const steps = storyQuests.flatMap((quest) => quest.steps);
    const throughWall = (id: string): boolean => {
      const theirs = steps.filter((step) => "npc" in step && step.npc === id);
      return theirs.length > 0 && theirs.every((step) => "at" in step && step.at);
    };
    const spots: Array<[string, Spot]> = [];
    for (const mapKey of progress.maps) {
      for (const object of objectsOf(mapKey).filter((o) => ["npc", "shrine", "relic", "enemy"].includes(o.type))) {
        if (object.type === "npc" && throughWall(object.props.npc ?? object.name)) continue;
        spots.push([`${mapKey} ${object.type} ${object.name}`, { map: mapKey, x: object.tx, y: object.ty }]);
      }
    }
    for (const npc of npcs) for (const position of npc.positions ?? []) spots.push([`${npc.id} position`, position]);
    for (const quest of storyQuests) {
      if (quest.startsOn) spots.push([`${quest.id} startsOn`, quest.startsOn]);
      for (const step of quest.steps) {
        if ("at" in step && step.at && "map" in step.at) spots.push([`${quest.id}/${step.id} at`, step.at]);
        if ("target" in step) spots.push([`${quest.id}/${step.id} target`, step.target]);
        if (step.figure) spots.push([`${quest.id}/${step.id} figure`, step.figure]);
        for (const variant of step.variants ?? []) if (variant.target) spots.push([`${quest.id}/${step.id} variant target`, variant.target]);
      }
    }
    const unreachable = spots.filter(([, spot]) => progress.maps.has(spot.map) && !spotReachable(spot)).map(([name]) => name);
    expect(unreachable).toEqual([]);
  });

  it("keeps Area 2's enemies asleep until Jan has joined (every marsh fight needs him)", () => {
    const marsh = Object.entries(worldJson.mapAreas as Record<string, number>).filter(([, area]) => area === 2).map(([mapKey]) => mapKey);
    for (const mapKey of marsh) {
      for (const enemy of objectsOf(mapKey).filter((object) => object.type === "enemy")) expect(enemy.props.afterFlag, enemy.name).toBe("a2-jan-joined");
    }
  });
});
