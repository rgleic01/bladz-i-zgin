import worldJson from "../../content/world.json";

export type WorldContent = {
  startMap: string;
  labels: { exitLocked: string };
};

function load(raw: unknown): WorldContent {
  const data = raw as Partial<WorldContent>;
  if (typeof data.startMap !== "string" || !data.startMap) throw new Error("content/world.json: startMap is missing.");
  if (typeof data.labels?.exitLocked !== "string") throw new Error("content/world.json: labels.exitLocked is missing.");
  return { startMap: data.startMap, labels: data.labels };
}

export const worldContent = load(worldJson);
