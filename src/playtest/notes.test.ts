import { describe, expect, it } from "vitest";
import { addNote, clearNotes, heardLine, loadNotes, notesMarkdown, NOTES_KEY, recentlyHeard } from "./notes";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const context = { map: "bagna", tile: [27, 6] as [number, number], scenes: ["World", "QuestPanel"], quests: ["a2-q1/arrival"], heard: ["Stój! Kto idzie?"], screen: "  Benedykt\n\n mówi   coś " };

describe("playtest notes", () => {
  it("adds notes with their context, trimmed, and keeps them across loads", () => {
    const storage = memoryStorage();
    addNote(storage, "  odd word here ", context, new Date("2026-12-17T10:30:00Z"));
    addNote(storage, "second", { scenes: [], quests: [], heard: [] }, new Date("2026-12-17T10:31:00Z"));
    const notes = loadNotes(storage);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toMatchObject({ text: "odd word here", map: "bagna", tile: [27, 6], screen: "Benedykt mówi coś" });
  });

  it("reads a broken or missing store as no notes, and clears", () => {
    expect(loadNotes(memoryStorage({ [NOTES_KEY]: "{not json" }))).toEqual([]);
    const storage = memoryStorage();
    addNote(storage, "x", context);
    clearNotes(storage);
    expect(loadNotes(storage)).toEqual([]);
  });

  it("writes Markdown with where, quests and what was heard", () => {
    const storage = memoryStorage();
    const notes = addNote(storage, "Jan's line sounds wrong", context, new Date("2026-12-17T10:30:00Z"));
    const text = notesMarkdown(notes);
    expect(text).toContain("1. **Jan's line sounds wrong**");
    expect(text).toContain("2026-12-17 10:30 · bagna tile 27,6 · open: World, QuestPanel");
    expect(text).toContain("quests: a2-q1/arrival");
    expect(text).toContain("heard: „Stój! Kto idzie?”");
    expect(notesMarkdown([])).toBe("No playtest notes yet.");
  });

  it("remembers the last three lines heard, without repeats in a row", () => {
    for (const line of ["a", "b", "b", "c", "d"]) heardLine(line);
    expect(recentlyHeard()).toEqual(["b", "c", "d"]);
  });
});
