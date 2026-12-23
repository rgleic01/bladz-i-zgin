import { describe, expect, it } from "vitest";
import { newSave } from "../state/save";
import { applyTrust, campfireTalks, dueTalk, joinParty, leaveParty, markOffered, partyMembers, recordTalk, talkForm, talkWritten, TALK_GAP_MS, type CampfireTalk } from "./campfire";
import { companionById } from "../battle/content";

const NOW = 1_700_000_000_000;

function talk(id: string, overrides: Partial<CampfireTalk> = {}): CampfireTalk {
  return {
    id,
    companion: "jan",
    kind: "note",
    note: { title: "Kora", level: "B1+", text: "Tekst.", glossary: [] },
    question: { id: `${id}-q`, lang: "en", prompt: "Why?", answers: ["a", "b", "c", "d"] },
    ...overrides,
  };
}

const talks = [talk("jan-01"), talk("jan-02", { when: { flag: "met-kasia" } }), talk("jan-03")];

function withJan() {
  const save = newSave(NOW);
  joinParty(save, "jan");
  return save;
}

describe("party membership", () => {
  it("joins known companions once, at most 2", () => {
    const save = newSave(NOW);
    expect(joinParty(save, "jan")).toBe(true);
    expect(joinParty(save, "jan")).toBe(false);
    expect(joinParty(save, "nobody")).toBe(false);
    expect(save.party.members).toEqual(["jan"]);
    // Unknown ids in the save are ignored.
    save.party.members.push("nobody-else");
    expect(partyMembers(save)).toEqual(["jan"]);
    expect(joinParty(save, "sroka")).toBe(false); // full: two in the list
    leaveParty(save, "nobody-else");
    expect(joinParty(save, "sroka")).toBe(true);
    expect(partyMembers(save)).toEqual(["jan", "sroka"]);
    leaveParty(save, "jan");
    expect(save.party.members).toEqual(["sroka"]);
  });
});

describe("campfire talks", () => {
  it("offers nothing without companions or before the text is in", () => {
    expect(dueTalk(newSave(NOW), talks, true)).toBeUndefined();
    expect(dueTalk(withJan(), talks, false)).toBeUndefined();
    expect(dueTalk(withJan(), talks, true)?.id).toBe("jan-01");
  });

  it("plays a companion's talks in order; a talk waiting on a flag holds back the ones after it", () => {
    const save = withJan();
    recordTalk(save, talks[0], true, NOW);
    expect(dueTalk(save, talks, true)).toBeUndefined();
    save.flags["met-kasia"] = true;
    expect(dueTalk(save, talks, true)?.id).toBe("jan-02");
  });

  it("spaces talks out by play time", () => {
    const save = withJan();
    save.counters.playMs = 60_000;
    markOffered(save);
    expect(dueTalk(save, talks, true)).toBeUndefined();
    save.counters.playMs += TALK_GAP_MS;
    expect(dueTalk(save, talks, true)?.id).toBe("jan-01");
  });

  it("a missed talk costs nothing and comes back", () => {
    const save = withJan();
    expect(recordTalk(save, talks[0], false, NOW)).toEqual({ trust: 0, unlocked: [] });
    expect(save.party.talks).toEqual({});
    expect(dueTalk(save, talks, true)?.id).toBe("jan-01");
  });

  it("an understood talk raises trust once and unlocks what trust reaches", () => {
    const save = withJan();
    expect(recordTalk(save, talks[0], true, NOW)).toEqual({ trust: 1, unlocked: [] });
    expect(recordTalk(save, talks[0], true, NOW)).toEqual({ trust: 1, unlocked: [] }); // no double counting
    save.flags["met-kasia"] = true;
    expect(recordTalk(save, talks[1], true, NOW)).toEqual({ trust: 2, unlocked: ["trust:jan:combo"] });
    expect(save.flags["trust:jan:combo"]).toBe(true);
    expect(save.party.talks).toEqual({ "jan-01": NOW, "jan-02": NOW });
  });

  it("applyTrust sets every reached step and reports only new ones", () => {
    const save = withJan();
    save.party.trust.jan = 4;
    expect(applyTrust(save, "jan")).toEqual(["trust:jan:combo", "trust:jan:quest"]);
    expect(applyTrust(save, "jan")).toEqual([]);
  });

  it("skips a talk whose text is not written yet", () => {
    expect(talkWritten(talk("ok"))).toBe(true);
    expect(talkWritten(talk("draft", { question: { id: "q", lang: "en", prompt: "TODO_EN", answers: ["a", "b", "c", "d"] } }))).toBe(false);
  });
});

describe("campfire content", () => {
  it("names known companions, unique ids, 4 answers per question, and the right body for its kind", () => {
    const ids = new Set<string>();
    for (const entry of campfireTalks) {
      expect(companionById.has(entry.companion), entry.id).toBe(true);
      expect(ids.has(entry.id), entry.id).toBe(false);
      ids.add(entry.id);
      expect(entry.question.answers, entry.id).toHaveLength(4);
      if (entry.kind === "listen") expect(entry.lines?.length ?? 0, entry.id).toBeGreaterThanOrEqual(2);
      else expect(entry.note, entry.id).toBeDefined();
      if (talkWritten(entry) && entry.note) {
        for (const word of entry.note.glossary) expect(entry.note.text, `${entry.id}: ${word.form}`).toContain(word.form);
      }
    }
  });
});

describe("Jan's freed voice", () => {
  const spoken = {
    when: { flag: "a2-jan-voice" },
    lines: [
      { id: "s1", voice: "man-gruff", text: "Ja… pamiętam.", en: "I… remember." },
      { id: "s2", voice: "man-gruff", text: "Las.", en: "The forest." },
    ],
    question: { id: "sq", lang: "en" as const, prompt: "What?", answers: ["a", "b", "c", "d"] },
  };

  it("plays the note until his voice is freed, then the spoken version", () => {
    const save = withJan();
    const entry = talk("jan-04", { spoken });
    expect(talkForm(save, entry).kind).toBe("note");
    save.flags["a2-jan-voice"] = true;
    expect(talkForm(save, entry)).toEqual({ kind: "listen", lines: spoken.lines, question: spoken.question });
  });

  it("falls back to the note while the spoken version is unwritten", () => {
    const save = withJan();
    save.flags["a2-jan-voice"] = true;
    const draft = { ...spoken, lines: [{ id: "s1", voice: "man-gruff", text: "TODO_PL", en: "TODO_EN" }] };
    expect(talkForm(save, talk("jan-05", { spoken: draft })).kind).toBe("note");
  });
});
