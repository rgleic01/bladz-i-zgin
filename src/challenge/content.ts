import encountersData from "../../content/encounters.json";
import questsData from "../../content/quests.json";
import type { Encounter } from "./listeningTypes";

/*
 * Language content from /content, validated once at startup so content mistakes
 * fail loudly with the id of the bad entry.
 */

export type GlossaryEntry = { form: string; base: string; english: string };
/** answers[0] is the correct answer; the panel shuffles them. */
export type Question = { prompt: string; answers: string[] };

export type Quest = {
  id: string;
  name: string;
  who: string;
  level: number;
  icon: string;
  title: string;
  text: string;
  glossary: GlossaryEntry[];
  questions: Question[];
};

export const quests: Quest[] = questsData;
export const questById = new Map(quests.map((quest) => [quest.id, quest]));

export const encounters: Encounter[] = encountersData.map((encounter): Encounter => {
  const tier = encounter.tier;
  if (tier !== 1 && tier !== 2 && tier !== 3) {
    throw new Error(`Encounter ${encounter.id} has an invalid tier: ${tier}.`);
  }
  return { ...encounter, tier };
});
export const encounterById = new Map(encounters.map((encounter) => [encounter.id, encounter]));

function validate(): void {
  for (const quest of quests) {
    if (quest.questions.length === 0) throw new Error(`Quest ${quest.id} has no questions.`);
    for (const question of quest.questions) {
      if (question.answers.length < 2) throw new Error(`Quest ${quest.id}: a question needs at least two answers.`);
    }
  }
  for (const encounter of encounters) {
    if (encounter.hp <= 0 || encounter.lines.length === 0) {
      throw new Error(`Encounter ${encounter.id} must have positive HP and at least one line.`);
    }
    for (const line of encounter.lines) {
      if (line.options.length < 2 || !line.options.includes(line.answer) || !line.text.includes(line.keyPhrase)) {
        throw new Error(`Encounter line ${line.id} has invalid answer options or key phrase.`);
      }
    }
  }
}

validate();
