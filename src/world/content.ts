import worldJson from "../../content/world.json";

export type WorldContent = {
  startMap: string;
  player: { walkSheet: string };
  labels: { exitLocked: string; shrineRest: string };
};

function load(raw: unknown): WorldContent {
  const data = raw as Partial<WorldContent>;
  if (typeof data.startMap !== "string" || !data.startMap) throw new Error("content/world.json: startMap is missing.");
  if (typeof data.player?.walkSheet !== "string") throw new Error("content/world.json: player.walkSheet is missing.");
  for (const label of ["exitLocked", "shrineRest"] as const) {
    if (typeof data.labels?.[label] !== "string") throw new Error(`content/world.json: labels.${label} is missing.`);
  }
  return { startMap: data.startMap, player: data.player!, labels: data.labels! };
}

export const worldContent = load(worldJson);
