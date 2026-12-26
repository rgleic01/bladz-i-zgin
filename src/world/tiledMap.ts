import Phaser from "phaser";

/*
 * Loads Tiled maps (.tmj, JSON format) from /content/maps.
 * Map conventions are documented in content/maps/README.md.
 */

type TiledProperty = { name: string; type: string; value: unknown };

type TiledTileset = {
  firstgid: number;
  name: string;
  image?: string;
  source?: string;
};

type TiledObject = {
  id: number;
  name: string;
  type?: string;
  class?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  properties?: TiledProperty[];
};

type TiledLayer =
  | { type: "tilelayer"; name: string; visible: boolean }
  | { type: "objectgroup"; name: string; objects: TiledObject[] }
  | { type: "imagelayer" | "group"; name: string };

type TiledMapJson = {
  orientation: string;
  infinite: boolean;
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTileset[];
};

export const MAP_OBJECT_TYPES = ["spawn", "npc", "enemy", "exit", "shrine", "creature", "chest", "relic", "trigger", "arrival"] as const;
export type MapObjectType = (typeof MAP_OBJECT_TYPES)[number];

export type MapObject = {
  type: MapObjectType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  properties: Record<string, string | number | boolean>;
};

export type LoadedMap = {
  tilemap: Phaser.Tilemaps.Tilemap;
  collision?: Phaser.Tilemaps.TilemapLayer;
  objects: MapObject[];
  spawn: MapObject;
};

const COLLISION_LAYER = "Collision";
const OBJECT_LAYER = "Objects";

const rawMaps = import.meta.glob<string>("../../content/maps/*.tmj", {
  query: "?raw",
  import: "default",
  eager: true,
});

const maps = new Map<string, TiledMapJson>(
  Object.entries(rawMaps).map(([path, raw]) => {
    const key = path.split("/").pop()?.replace(/\.tmj$/, "");
    if (!key) throw new Error(`Bad map path: ${path}`);
    return [key, validateMap(key, JSON.parse(raw) as TiledMapJson)];
  }),
);

function validateMap(key: string, map: TiledMapJson): TiledMapJson {
  if (map.orientation !== "orthogonal") throw new Error(`Map ${key}: only orthogonal maps are supported.`);
  if (map.infinite) throw new Error(`Map ${key}: infinite maps are not supported; untick "Infinite" in Tiled.`);
  for (const tileset of map.tilesets) {
    if (tileset.source) {
      throw new Error(`Map ${key}: tileset ${tileset.source} is external. Embed it in Tiled (Map → Embed Tilesets).`);
    }
    tilesetUrl(key, tileset);
  }
  return map;
}

/** Tileset image paths are relative to the map file, e.g. ../../public/assets/dawnlike/Objects/Wall.png. */
function tilesetUrl(mapKey: string, tileset: TiledTileset): string {
  const marker = "public/";
  const index = tileset.image?.lastIndexOf(marker) ?? -1;
  if (!tileset.image || index < 0) {
    throw new Error(`Map ${mapKey}: tileset ${tileset.name} must use one image from /public.`);
  }
  return import.meta.env.BASE_URL + tileset.image.slice(index + marker.length);
}

function textureKey(url: string): string {
  return `tileset:${url}`;
}

export function mapKeys(): string[] {
  return [...maps.keys()];
}

function getMap(key: string): TiledMapJson {
  const map = maps.get(key);
  if (!map) throw new Error(`Unknown map: ${key}. Known maps: ${mapKeys().join(", ")}`);
  return map;
}

/** Call from a scene's preload(). */
export function preloadTiledMap(scene: Phaser.Scene, key: string): void {
  const map = getMap(key);
  scene.load.tilemapTiledJSON(`map:${key}`, map);
  for (const tileset of map.tilesets) {
    const url = tilesetUrl(key, tileset);
    if (!scene.textures.exists(textureKey(url))) scene.load.image(textureKey(url), url);
  }
}

/** A map's size in pixels, known before it is created. */
export function mapPixelSize(key: string): { width: number; height: number } {
  const map = getMap(key);
  return { width: map.width * map.tilewidth, height: map.height * map.tileheight };
}

/** Call from a scene's create(), after preloadTiledMap() has run. */
export function createTiledMap(scene: Phaser.Scene, key: string): LoadedMap {
  const json = getMap(key);
  const tilemap = scene.make.tilemap({ key: `map:${key}` });

  const tilesets = json.tilesets.map((tileset) => {
    const texture = textureKey(tilesetUrl(key, tileset));
    scene.textures.get(texture).setFilter(Phaser.Textures.FilterMode.NEAREST);
    const added = tilemap.addTilesetImage(tileset.name, texture);
    if (!added) throw new Error(`Map ${key}: could not add tileset ${tileset.name}.`);
    return added;
  });

  let collision: Phaser.Tilemaps.TilemapLayer | undefined;
  json.layers.forEach((layer, depth) => {
    if (layer.type !== "tilelayer") return;
    const created = tilemap.createLayer(layer.name, tilesets);
    if (!created) throw new Error(`Map ${key}: could not create layer ${layer.name}.`);
    created.setDepth(depth);
    if (layer.name === COLLISION_LAYER) {
      created.setVisible(false);
      created.setCollisionByExclusion([-1]);
      collision = created;
    }
  });

  const objects = parseObjects(key, json);
  const spawns = objects.filter((object) => object.type === "spawn");
  if (spawns.length !== 1) throw new Error(`Map ${key}: needs exactly one "spawn" object, found ${spawns.length}.`);

  return { tilemap, collision, objects, spawn: spawns[0] };
}

function parseObjects(key: string, json: TiledMapJson): MapObject[] {
  const layer = json.layers.find((candidate) => candidate.name === OBJECT_LAYER);
  if (!layer) return [];
  if (layer.type !== "objectgroup") throw new Error(`Map ${key}: layer "${OBJECT_LAYER}" must be an object layer.`);

  return layer.objects.map((object) => {
    // Tiled 1.9+ writes "class"; older versions write "type".
    const type = object.class ?? object.type ?? "";
    if (!(MAP_OBJECT_TYPES as readonly string[]).includes(type)) {
      throw new Error(
        `Map ${key}: object #${object.id} "${object.name}" has class "${type}"; expected one of ${MAP_OBJECT_TYPES.join(", ")}.`,
      );
    }
    const properties: MapObject["properties"] = {};
    for (const property of object.properties ?? []) {
      const value = property.value;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        properties[property.name] = value;
      }
    }
    return {
      type: type as MapObjectType,
      name: object.name,
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
      properties,
    };
  });
}
