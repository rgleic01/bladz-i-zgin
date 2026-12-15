import { GameStore } from "./GameStore";

/** The game's one store, backed by localStorage. Import this from scenes and UI code. */
export const gameStore = new GameStore(window.localStorage);
