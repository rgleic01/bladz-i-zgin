/** Object classes a map may hold (scripts/maps/build_maps.py checks the same list; mapObjects.test.ts keeps maps to it). */
export const MAP_OBJECT_TYPES = ["spawn", "npc", "enemy", "exit", "shrine", "creature", "chest", "relic", "trigger", "arrival"] as const;
export type MapObjectType = (typeof MAP_OBJECT_TYPES)[number];
