import worldJson from "../../content/world.json";

export type WorldContent = {
  startMap: string;
  player: { walkSheet: string };
  labels: { exitLocked: string; shrineRest: string; exitUnbuilt: string };
  dialogue: Record<
    | "listen" | "replay" | "showText" | "hiddenText" | "toQuestions" | "next" | "close" | "glossary"
    | "correct" | "wrong" | "question" | "score" | "passed" | "failed" | "tryAgain" | "noVoice",
    string
  >;
  questLog: Record<"title" | "active" | "done" | "none" | "replay" | "readAgain" | "close", string> & {
    steps: Record<"talk" | "listen" | "directions" | "read" | "pickup", string>;
  };
  quests: Record<"received" | "completed" | "rewards" | "perfect" | "levelUp" | "got" | "taken", string>;
};

function load(raw: unknown): WorldContent {
  const data = raw as Partial<WorldContent>;
  if (typeof data.startMap !== "string" || !data.startMap) throw new Error("content/world.json: startMap is missing.");
  if (typeof data.player?.walkSheet !== "string") throw new Error("content/world.json: player.walkSheet is missing.");
  for (const label of ["exitLocked", "shrineRest", "exitUnbuilt"] as const) {
    if (typeof data.labels?.[label] !== "string") throw new Error(`content/world.json: labels.${label} is missing.`);
  }
  if (!data.dialogue || !data.quests) throw new Error("content/world.json: dialogue and quests labels are missing.");
  if (!data.questLog) throw new Error("content/world.json: questLog labels are missing.");
  return { startMap: data.startMap, player: data.player!, labels: data.labels!, dialogue: data.dialogue, quests: data.quests, questLog: data.questLog };
}

export const worldContent = load(worldJson);
