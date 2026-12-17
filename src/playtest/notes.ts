/*
 * Playtest notes (Rob, 2026-12-17): press N anywhere, type what's wrong or odd (Polish, balance, bugs),
 * Enter saves it with where you are and what you last heard. „All notes” (or the page with ?notes)
 * lists them as Markdown to copy into a Claude session. Kept apart from the save (their own storage
 * key), so they need no save version and survive a new game. English UI on purpose: this is a tool
 * for talking about the game, not part of it.
 */

export type PlayNote = {
  at: string;
  text: string;
  map?: string;
  tile?: [number, number];
  scenes: string[];
  quests: string[];
  heard: string[];
  screen?: string;
};

export type NoteContext = Omit<PlayNote, "at" | "text">;

export const NOTES_KEY = "bladz-playtest-notes";
const SCREEN_CHARS = 300;

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

export function loadNotes(storage: Storage): PlayNote[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(NOTES_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed.filter((note) => typeof note?.text === "string") as PlayNote[]) : [];
  } catch {
    return [];
  }
}

export function addNote(storage: Storage, text: string, context: NoteContext, now = new Date()): PlayNote[] {
  const note: PlayNote = { at: now.toISOString(), text: text.trim(), ...context };
  if (note.screen) note.screen = note.screen.replace(/\s+/g, " ").trim().slice(0, SCREEN_CHARS);
  const notes = [...loadNotes(storage), note];
  storage.setItem(NOTES_KEY, JSON.stringify(notes));
  return notes;
}

export function clearNotes(storage: Storage): void {
  storage.removeItem(NOTES_KEY);
}

/** All notes as Markdown, ready to paste into a Claude session. */
export function notesMarkdown(notes: PlayNote[]): string {
  if (!notes.length) return "No playtest notes yet.";
  const lines = [`# Playtest notes (${notes.length})`, ""];
  notes.forEach((note, i) => {
    const where = [note.map, note.tile && `tile ${note.tile[0]},${note.tile[1]}`].filter(Boolean).join(" ");
    lines.push(`${i + 1}. **${note.text}**`);
    lines.push(`   - ${note.at.slice(0, 16).replace("T", " ")}${where ? ` · ${where}` : ""}${note.scenes.length ? ` · open: ${note.scenes.join(", ")}` : ""}`);
    if (note.quests.length) lines.push(`   - quests: ${note.quests.join(", ")}`);
    for (const line of note.heard) lines.push(`   - heard: „${line}”`);
    if (note.screen) lines.push(`   - on screen: ${note.screen}`);
  });
  return lines.join("\n");
}

/* The last Polish lines played (speech.ts calls heardLine), newest last. */
const heard: string[] = [];
const HEARD_KEPT = 3;

export function heardLine(text: string): void {
  if (heard[heard.length - 1] === text) return;
  heard.push(text);
  if (heard.length > HEARD_KEPT) heard.shift();
}

export function recentlyHeard(): string[] {
  return [...heard];
}
