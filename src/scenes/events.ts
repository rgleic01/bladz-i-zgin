import Phaser from "phaser";

/**
 * Game-wide events between scenes. Scenes talk through these instead of
 * holding references to each other.
 */
export type GameEvents = {
  /** Short status line for the HUD. */
  "ui:status": [text: string];
  /** One-off message for the player (rewards, warnings). */
  "ui:notice": [text: string];
  /** Quest log asks the world to replay a quest's current step. */
  "quest:replay": [questId: string];
  /** A dialogue overlay finished. */
  "dialogue:closed": [npcId: string];
  /** A battle finished and its result was saved. */
  "battle:ended": [enemyId: string, outcome: "won" | "lost" | "fled"];
  /** A quest step asks for a fight (a4-q8: Smętek at the lamp); the world starts it where the player stands. */
  "world:battle": [enemyId: string];
  /** Send the player to another map (the Area 3 arrest): wake at the named object, show the notice there. */
  "world:travel": [mapKey: string, entry: string, notice: string];
  /** A challenge overlay finished. passed is false if it was abandoned. */
  "challenge:closed": [challengeId: string, passed: boolean];
};

export function emit<K extends keyof GameEvents>(game: Phaser.Game, event: K, ...args: GameEvents[K]): void {
  game.events.emit(event, ...args);
}

/** Subscribes for the lifetime of the scene; removed automatically on shutdown. */
export function on<K extends keyof GameEvents>(
  scene: Phaser.Scene,
  event: K,
  handler: (...args: GameEvents[K]) => void,
): void {
  const listener = handler as (...args: unknown[]) => void;
  scene.game.events.on(event, listener);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.off(event, listener));
}
