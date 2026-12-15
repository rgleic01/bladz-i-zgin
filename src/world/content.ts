import worldJson from "../../content/world.json";

export type WorldContent = {
  startMap: string;
  player: { walkSheet: string };
  labels: { exitLocked: string };
};

function load(raw: unknown): WorldContent {
  const data = raw as Partial<WorldContent>;
  if (typeof data.startMap !== "string" || !data.startMap) throw new Error("content/world.json: startMap is missing.");
  if (typeof data.player?.walkSheet !== "string") throw new Error("content/world.json: player.walkSheet is missing.");
  if (typeof data.labels?.exitLocked !== "string") throw new Error("content/world.json: labels.exitLocked is missing.");
  return { startMap: data.startMap, player: data.player, labels: data.labels };
}

export const worldContent = load(worldJson);
