import worldJson from "../../content/world.json";

export type WorldContent = {
  startMap: string;
  /** Tiled map key → area (1–6). */
  mapAreas: Record<string, number>;
  player: { walkSheet: string };
  labels: { exitLocked: string; shrineRest: string; exitUnbuilt: string; fullscreen: string; fullscreenExit: string };
  dialogue: Record<
    | "listen" | "replay" | "showText" | "hiddenText" | "toQuestions" | "next" | "close" | "glossary"
    | "correct" | "wrong" | "question" | "score" | "passed" | "failed" | "failedOnce" | "tryAgain" | "noVoice"
    /** Label on the player's own lines in a memory where the player is someone else (Pamięć II: Dobrawa). */
    | "you"
    | "standard",
    string
  >;
  side: Record<"boardTitle" | "boardEmpty" | "chestName" | "chestEmpty" | "found" | "foundReading" | "creatureGone" | "relicStage" | "relicLocked" | "relicReveal" | "relicRevealDone", string> & {
    /** One notice board per area: where it stands, and the quest that opens it (none: open from the start). */
    noticeBoards: Array<{ area: number; map: string; x: number; y: number; afterQuest?: string }>;
  };
  trial: Record<
    "begin" | "listening" | "replay" | "slow" | "showText" | "hideText" | "undo" | "check" | "numberInput" | "typed" | "foe" | "hearts" | "correct" | "wrong" | "rightOrder" | "rightAnswer" | "next" | "won" | "lost" | "reward" | "retry" | "leave",
    string
  > & {
    prompts: Record<"heard" | "response" | "gap" | "notSaid" | "sequence" | "dictation" | "echo", string>;
    promptsEn: Record<"heard" | "response" | "gap" | "notSaid" | "sequence" | "dictation" | "echo", string>;
    /** Buttons that type the Polish letters (dictation). */
    letters: string[];
  };
  questLog: Record<"title" | "active" | "done" | "none" | "replay" | "readAgain" | "close" | "transcript" | "hideTranscript", string> & {
    steps: Record<"talk" | "listen" | "directions" | "read" | "pickup" | "dictation" | "choice" | "haggle" | "letter" | "inscription", string>;
  };
  quests: Record<"received" | "completed" | "rewards" | "perfect" | "levelUp" | "got" | "taken" | "confiscated" | "returned" | "returnedGold" | "soldToBoruta", string>;
  haggle: Record<HaggleLabel, string>;
  inscription: Record<InscriptionLabel, string>;
};

const HAGGLE_LABELS = ["title", "begin", "listening", "question", "questionEn", "youSaid", "priceNow", "deal", "walked", "target", "won", "lost", "pay", "tooPoor", "bought", "next"] as const;
type HaggleLabel = (typeof HAGGLE_LABELS)[number];
const INSCRIPTION_LABELS = ["hint", "hintEn", "check", "wrong", "solved", "listen", "close", "glossary"] as const;
type InscriptionLabel = (typeof INSCRIPTION_LABELS)[number];

function load(raw: unknown): WorldContent {
  const data = raw as Partial<WorldContent>;
  if (typeof data.startMap !== "string" || !data.startMap) throw new Error("content/world.json: startMap is missing.");
  if (typeof data.player?.walkSheet !== "string") throw new Error("content/world.json: player.walkSheet is missing.");
  for (const label of ["exitLocked", "shrineRest", "exitUnbuilt", "fullscreen", "fullscreenExit"] as const) {
    if (typeof data.labels?.[label] !== "string") throw new Error(`content/world.json: labels.${label} is missing.`);
  }
  if (!data.dialogue || !data.quests) throw new Error("content/world.json: dialogue and quests labels are missing.");
  if (!data.questLog) throw new Error("content/world.json: questLog labels are missing.");
  if (!data.trial?.prompts || !data.trial.promptsEn) throw new Error("content/world.json: trial labels are missing.");
  for (const label of HAGGLE_LABELS) {
    if (typeof data.haggle?.[label] !== "string") throw new Error(`content/world.json: haggle.${label} is missing.`);
  }
  for (const label of INSCRIPTION_LABELS) {
    if (typeof data.inscription?.[label] !== "string") throw new Error(`content/world.json: inscription.${label} is missing.`);
  }
  if (typeof data.questLog?.steps?.inscription !== "string") throw new Error("content/world.json: questLog.steps.inscription is missing.");
  if (!data.side?.noticeBoards?.length) throw new Error("content/world.json: side labels are missing.");
  if (!data.mapAreas || typeof data.mapAreas !== "object") throw new Error("content/world.json: mapAreas is missing.");
  return { side: data.side, mapAreas: data.mapAreas, startMap: data.startMap, player: data.player!, labels: data.labels!, dialogue: data.dialogue, quests: data.quests, questLog: data.questLog, trial: data.trial, haggle: data.haggle!, inscription: data.inscription! };
}

export const worldContent = load(worldJson);

/** The area a map belongs to (1 for maps not listed, e.g. dev test maps). */
export function mapArea(mapKey: string): number {
  return worldContent.mapAreas[mapKey] ?? 1;
}
