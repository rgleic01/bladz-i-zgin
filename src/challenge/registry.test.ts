import { describe, expect, it } from "vitest";
import { encounters, quests } from "./content";
import { parseChallengeId } from "./registry";

describe("challenge ids", () => {
  it("resolves every quest and encounter in /content", () => {
    // Importing ./content also runs its validation over the real content files.
    for (const quest of quests) expect(parseChallengeId(`reading:${quest.id}`).contentId).toBe(quest.id);
    for (const encounter of encounters) expect(parseChallengeId(`listening:${encounter.id}`).contentId).toBe(encounter.id);
  });

  it("rejects malformed ids and unknown types", () => {
    expect(() => parseChallengeId("kukuczka")).toThrow(/Bad challenge id/);
    expect(() => parseChallengeId("reading:")).toThrow(/Bad challenge id/);
    expect(() => parseChallengeId("dictation:x")).toThrow(/type one of reading, listening/);
  });
});
