import type { DeepReadonly } from "../state/GameStore";
import schoolJson from "../../content/school.json";
import { quests, resolveStep, type ListenStep, type Quest, type ReadStep } from "../quests/content";
import { questVariant, withLinesNow } from "../quests/engine";
import type { SaveData } from "../state/save";
import { boardReadings, type BoardReading } from "./content";
import type { ListeningFormat, ListeningItem } from "./listening";
import { sideFlags } from "./plan";

/*
 * The parish school (content/school.json): replay any activity by category.
 * Pure helpers: what the player has already met and can replay.
 */

export const SCHOOL_CATEGORIES = ["listening", "vocabulary", "grammar", "reading"] as const;
export type SchoolCategory = (typeof SCHOOL_CATEGORIES)[number];

export type Drill = ListeningFormat | "review";

/** Practice drills per tab (reading has none: it lists texts). */
export const DRILLS: Record<SchoolCategory, readonly Drill[]> = {
  listening: ["gist", "detail", "who", "tone", "notSaid", "sequence", "response", "dictation", "crier", "number"],
  vocabulary: ["heard", "review"],
  grammar: ["gap"],
  reading: [],
};

type Line = { voice: string; text: string; en: string };
export type SchoolContent = {
  title: string;
  intro: string;
  introEn: string;
  close: string;
  practice: string;
  replay: string;
  read: string;
  none: string;
  categories: Record<SchoolCategory, string>;
  categoriesEn: Record<SchoolCategory, string>;
  drills: Record<Drill, { name: string; en: string }>;
  sections: Record<"drills" | "stories" | "readings", string>;
  trial: { hp: number; hearts: number; intro: Line[]; win: Line[]; lose: Line[] };
};

function load(raw: unknown): SchoolContent {
  const data = raw as SchoolContent;
  for (const category of SCHOOL_CATEGORIES) {
    if (!data.categories?.[category] || !data.categoriesEn?.[category]) throw new Error(`content/school.json: category ${category} needs a label.`);
    for (const drill of DRILLS[category]) if (!data.drills?.[drill]?.name) throw new Error(`content/school.json: drill ${drill} needs a name.`);
  }
  if (!(data.trial?.hp > 0) || !(data.trial.hearts > 0)) throw new Error("content/school.json: trial needs hp and hearts.");
  return data;
}

export const schoolContent = load(schoolJson);

type State = DeepReadonly<SaveData> | SaveData;

/** Steps of a quest the player has finished (all of them once the quest is done). */
function finishedSteps(state: State, quest: Quest): number {
  const progress = state.quests[quest.id];
  if (progress?.status === "done") return quest.steps.length;
  if (progress?.status === "active") return progress.step ?? 0;
  return 0;
}

/** The furthest area the player has reached: area N+1 opens with flag "a<N>-gate-passed". The school drills only draw up to it. */
export function reachedArea(state: State): number {
  let area = 1;
  while (state.flags[`a${area}-gate-passed`] === true) area += 1;
  return area;
}

/** A drill shows once the bank has an item of its format in an area the player has reached (dictation: from Area 2). */
export function drillAvailable(bank: readonly ListeningItem[], drill: Drill, maxArea: number): boolean {
  return drill === "review" || bank.some((item) => item.format === drill && !item.creature && (item.area ?? 1) <= maxArea);
}

/** Story conversations with questions the player has been through, in this run's version. */
export function knownStories(state: State): Array<{ quest: Quest; step: ListenStep }> {
  return quests.flatMap((quest) =>
    quest.steps.slice(0, finishedSteps(state, quest)).flatMap((step) => {
      const resolved = withLinesNow(state, resolveStep(step, questVariant(state, quest)));
      return resolved.kind === "listen" ? [{ quest, step: resolved }] : [];
    }),
  );
}

export type KnownReading = { id: string; title: string; reading: ReadStep["reading"]; pass: number };

/** Readings the player has met: story notices and letters, then board and chest texts read. */
export function knownReadings(state: State): KnownReading[] {
  const fromQuests = quests.flatMap((quest) =>
    quest.steps.slice(0, finishedSteps(state, quest)).flatMap((step) => {
      const resolved = resolveStep(step, questVariant(state, quest));
      return resolved.kind === "read" ? [{ id: `${quest.id}:${resolved.id}`, title: resolved.reading.title, reading: resolved.reading, pass: resolved.pass }] : [];
    }),
  );
  const fromSide = boardReadings.readings
    .filter((entry: BoardReading) => state.flags[sideFlags.board(entry.id)])
    .map((entry) => ({ id: entry.id, title: entry.reading.title, reading: entry.reading, pass: entry.pass }));
  return [...fromQuests, ...fromSide];
}
