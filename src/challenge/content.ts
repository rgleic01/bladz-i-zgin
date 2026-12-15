import encountersData from "../../content/encounters.json";
import questsData from "../../content/quests.json";
import { glossaryLemma } from "../words/mapping";
import type { Encounter } from "./listeningTypes";

/*
 * Language content from /content, validated once at startup so content mistakes
 * fail loudly with the id of the bad entry.
 */

/** base is the dictionary form; "" means the form in the text is already the base form. */
export type GlossaryEntry = { form: string; base: string; english: string };
/**
 * answers[0] is the correct answer; the panel shuffles them.
 * words (optional): base forms of the glossary words this question tests, for word
 * mastery. Without it, glossary words appearing in the prompt or correct answer count.
 */
export type Question = { prompt: string; answers: string[]; words?: string[] };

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
      for (const word of question.words ?? []) {
        if (!quest.glossary.some((entry) => glossaryLemma(entry) === word.toLocaleLowerCase("pl"))) {
          throw new Error(`Quest ${quest.id}: question word "${word}" is not a base form in its glossary.`);
        }
      }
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
      for (const entry of line.glossary ?? []) {
        if (!line.text.toLocaleLowerCase("pl").includes(entry.form.toLocaleLowerCase("pl"))) {
          throw new Error(`Encounter line ${line.id}: glossary form "${entry.form}" is not in the line.`);
        }
      }
    }
  }
}

validate();
