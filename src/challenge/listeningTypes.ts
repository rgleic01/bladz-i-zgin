export type EncounterLine = {
  id: string;
  text: string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
  keyPhrase: string;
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
