import deathJson from "../../content/death.json";
import { enemyById } from "../battle/content";
import type { BankLine } from "../side/listening";
import type { BargainContent } from "./bargain";

export type DeathContent = {
  trial: {
    name: string;
    lines: number;
    hp: number;
    listening: { hp: number; hearts: number; intro: BankLine[]; win: BankLine[]; lose: BankLine[] };
  };
  bargain?: BargainContent;
  upiorEnemy: string;
  labels: Record<"trialPassed" | "trialFailed" | "noTrial" | "goldRecovered" | "goldLost", string>;
};

function load(raw: unknown): DeathContent {
  const data = raw as DeathContent;
  if (!data.trial || typeof data.trial.name !== "string" || !(data.trial.lines > 0) || !(data.trial.hp > 0)) {
    throw new Error("content/death.json: trial needs name, lines > 0 and hp > 0.");
  }
  const listening = data.trial.listening;
  if (!listening || !(listening.hp > 0) || !(listening.hearts > 0) || !listening.intro?.length || !listening.win?.length || !listening.lose?.length) {
    throw new Error("content/death.json: trial.listening needs hp, hearts, intro, win and lose.");
  }
  if (!enemyById.has(data.upiorEnemy)) throw new Error(`content/death.json: upiorEnemy "${data.upiorEnemy}" is not in enemies.json.`);
  for (const label of ["trialPassed", "trialFailed", "noTrial", "goldRecovered", "goldLost"] as const) {
    if (typeof data.labels?.[label] !== "string") throw new Error(`content/death.json: labels.${label} is missing.`);
  }
  return data;
}

export const deathContent = load(deathJson);
