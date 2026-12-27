import type { GlossaryEntry } from "./content";

export type EncounterLine = {
  id: string;
  text: string;
  /** A dialect or archaic line's standard Polish (Area 5), shown with the transcript. */
  standard?: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  keyPhrase: string;
  /** Key words heard in the line; tracked for word mastery (src/words/). */
  glossary?: GlossaryEntry[];
  reviewed: boolean;
};

export type EncounterTier = 1 | 2 | 3;

export type Encounter = {
  id: string;
  name: string;
  tier: EncounterTier;
  hp: number;
  lines: EncounterLine[];
};
