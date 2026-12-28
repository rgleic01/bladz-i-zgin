/** Every scene key in one place, so scenes never start each other by string literal. */
export const SceneKey = {
  Boot: "Boot",
  Title: "Title",
  World: "World",
  UI: "UI",
  Dialogue: "Dialogue",
  Challenge: "Challenge",
  Battle: "Battle",
  Shop: "Shop",
  Inventory: "Inventory",
  QuestPanel: "QuestPanel",
  QuestLog: "QuestLog",
  Help: "Help",
  Trial: "Trial",
  Haggle: "Haggle",
  RelicReveal: "RelicReveal",
  WordQuiz: "WordQuiz",
  School: "School",
  Bank: "Bank",
  Letter: "Letter",
  Inscription: "Inscription",
  Book: "Book",
  WelesBargain: "WelesBargain",
  Perk: "Perk",
  Stats: "Stats",
  /** Legacy quest-node map from the prototype; replaced by World in Phase 1. */
  WorldMap: "WorldMap",
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];
