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

export type Encounter = {
  id: string;
  name: string;
  hp: number;
  lines: EncounterLine[];
};
