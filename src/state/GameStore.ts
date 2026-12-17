import { syncPlayer } from "../progression/stats";
import { LEGACY_KEYS, SAVE_KEY, SaveError, migrate, migrateLegacy, newSave, type SaveData } from "./save";

/** The part of the Web Storage API the store needs (localStorage in the game, a fake in tests). */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

/** What happened while loading, for a one-off notice to the player. */
export type LoadOutcome =
  | { kind: "loaded" }
  | { kind: "new" }
  | { kind: "migrated"; from: string }
  | { kind: "reset"; reason: string; backupKey?: string };

type Listener = (state: DeepReadonly<SaveData>) => void;

/**
 * Single source of truth for game state. Every change goes through update(),
 * which applies it atomically, saves, and notifies subscribers.
 */
export class GameStore {
  private current: SaveData;
  private readonly listeners = new Set<Listener>();
  readonly loadOutcome: LoadOutcome;
  lastSaveError?: unknown;

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly now: () => number = Date.now,
  ) {
    const { save, outcome } = this.load();
    // Level stats and the HP cap depend on content (levels, gear bonuses), which the save module doesn't know.
    syncPlayer(save);
    this.current = save;
    this.loadOutcome = outcome;
    if (outcome.kind !== "loaded") this.persist();
  }

  get state(): DeepReadonly<SaveData> {
    return this.current;
  }

  /**
   * Changes state. The mutator works on a copy: if it throws, nothing changes.
   * Returns false if saving to storage failed (state is still updated in memory).
   */
  update(mutator: (draft: SaveData) => void): boolean {
    const draft = structuredClone(this.current);
    mutator(draft);
    draft.updatedAt = this.now();
    this.current = draft;
    const saved = this.persist();
    this.listeners.forEach((listener) => listener(this.current));
    return saved;
  }

  /**
   * Like update(), but saves without notifying subscribers. For bookkeeping nothing on
   * screen shows (the play clock), so open panels don't re-render every few seconds.
   */
  updateQuietly(mutator: (draft: SaveData) => void): boolean {
    const draft = structuredClone(this.current);
    mutator(draft);
    draft.updatedAt = this.now();
    this.current = draft;
    return this.persist();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Start a new game. The old save is kept under a backup key. */
  reset(): string | undefined {
    const backupKey = this.backup(this.storage.getItem(SAVE_KEY));
    this.current = newSave(this.now());
    this.persist();
    this.listeners.forEach((listener) => listener(this.current));
    return backupKey;
  }

  /** The save as a file's text (playtest backup, src/playtest/notesPanel.ts). */
  exportSave(): string {
    return JSON.stringify(this.current, null, 1);
  }

  /**
   * Replaces the game with a save from a file, through the same checks and migrations as loading.
   * Throws (and changes nothing) if the file is not a save. The old save is kept under a backup key.
   */
  importSave(raw: string): string | undefined {
    const save = migrate(JSON.parse(raw), this.now());
    syncPlayer(save);
    const backupKey = this.backup(this.storage.getItem(SAVE_KEY));
    this.current = save;
    this.persist();
    this.listeners.forEach((listener) => listener(this.current));
    return backupKey;
  }

  private load(): { save: SaveData; outcome: LoadOutcome } {
    const now = this.now();
    const raw = this.read(SAVE_KEY);
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        const version = (parsed as { version?: unknown } | null)?.version;
        const save = migrate(parsed, now);
        return {
          save,
          outcome: version === save.version ? { kind: "loaded" } : { kind: "migrated", from: `version ${String(version)}` },
        };
      } catch (error) {
        console.error("Could not load the save; starting a new game.", error);
        const backupKey = this.backup(raw);
        return { save: newSave(now), outcome: { kind: "reset", reason: describe(error), backupKey } };
      }
    }

    for (const key of LEGACY_KEYS) {
      const legacy = this.read(key);
      if (legacy === null) continue;
      try {
        // The legacy save is left in place, untouched, as a fallback.
        return { save: migrateLegacy(JSON.parse(legacy), now), outcome: { kind: "migrated", from: key } };
      } catch (error) {
        console.error(`Could not migrate the old save ${key}; starting a new game.`, error);
        return { save: newSave(now), outcome: { kind: "reset", reason: describe(error) } };
      }
    }

    return { save: newSave(now), outcome: { kind: "new" } };
  }

  private read(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch (error) {
      console.error("Storage is not readable.", error);
      return null;
    }
  }

  private backup(raw: string | null): string | undefined {
    if (raw === null) return undefined;
    const key = `${SAVE_KEY}:backup:${this.now()}`;
    try {
      this.storage.setItem(key, raw);
      return key;
    } catch (error) {
      console.error("Could not back up the save.", error);
      return undefined;
    }
  }

  private persist(): boolean {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.current));
      this.lastSaveError = undefined;
      return true;
    } catch (error) {
      console.error("Could not save the game.", error);
      this.lastSaveError = error;
      return false;
    }
  }
}

function describe(error: unknown): string {
  return error instanceof SaveError || error instanceof SyntaxError ? error.message : "unknown error";
}
