import { beforeEach, describe, expect, it, vi } from "vitest";
import { GameStore, type KeyValueStorage } from "./GameStore";
import { SAVE_KEY, SAVE_VERSION, migrate, migrateLegacy, newSave } from "./save";
import { level } from "./selectors";

const NOW = 1_765_000_000_000;

// Failure paths log on purpose; keep test output readable.
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

class FakeStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  failWrites = false;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("QuotaExceededError");
    this.items.set(key, value);
  }
}

describe("migrations", () => {
  it("migrates a v3 save (current Vite build)", () => {
    const v3 = { version: 3, xp: 145, done: { kukuczka: 4, krasnal: 2 }, gold: 12, battlesWon: 3 };
    const save = migrate(v3, NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.player.xp).toBe(145);
    expect(save.player.gold).toBe(12);
    expect(save.counters.battlesWon).toBe(3);
    expect(save.quests).toEqual({
      kukuczka: { status: "done", bestScore: 4 },
      krasnal: { status: "done", bestScore: 2 },
    });
    expect(level(save)).toBe(2);
  });

  it("migrates a v1 prototype save, dropping fields that no longer exist", () => {
    const v1 = {
      xp: 40,
      gold: 10,
      hearts: 3,
      done: { kukuczka: 3 },
      words: { schronisko: { pl: "schronisko", lem: "schronisko", en: "mountain hut", str: 1 } },
    };
    const save = migrateLegacy(v1, NOW);
    expect(save.player.xp).toBe(40);
    expect(save.player.gold).toBe(10);
    expect(save.quests.kukuczka).toEqual({ status: "done", bestScore: 3 });
    expect(save.words).toEqual({});
    expect(save).not.toHaveProperty("hearts");
  });

  it("repairs bad fields in a current save instead of discarding it", () => {
    const save = newSave(NOW);
    const damaged = {
      ...save,
      player: { ...save.player, xp: 250, gold: -5, hp: 999 },
      inventory: { potion: 2, junk: "x", zero: 0 },
      quests: { a: { status: "done", bestScore: 4 }, b: { status: "weird" } },
      equipment: { weapon: "miecz", hat: "nope" },
    };
    const repaired = migrate(JSON.parse(JSON.stringify(damaged)), NOW);
    expect(repaired.player.xp).toBe(250);
    expect(repaired.player.gold).toBe(0);
    expect(repaired.player.hp).toBe(999); // capped by GameStore on load (below), where gear is known
    expect(repaired.inventory).toEqual({ potion: 2 });
    expect(repaired.quests).toEqual({ a: { status: "done", bestScore: 4 } });
    expect(repaired.equipment).toEqual({ weapon: "miecz" });
  });

  it("migrates a v4 save, inscribing the words already at the inscribe level", () => {
    const day = 86_400_000;
    const v4 = {
      version: 4,
      player: { xp: 320, hp: 28, stats: { maxHp: 38, attack: 7, defence: 4, speed: 5 }, gold: 41, banked: 30 },
      inventory: { ziola: 2, swieca: 1, topor: 1 },
      equipment: { weapon: "topor" },
      quests: { "a1-q1": { status: "done", bestScore: 4 }, "a1-q2": { status: "active" } },
      flags: { "run-seed": 12345, "a1-gate-open": true },
      words: {
        mgła: { box: 0, due: NOW, seen: 3, correct: 1, wrong: 1, lastSeen: NOW - 2 * day },
        bagno: { box: 2, due: NOW + day, seen: 4, correct: 2, wrong: 0, lastSeen: NOW - day },
        pochodnia: { box: 3, due: NOW + 3 * day, seen: 5, correct: 3, wrong: 0, lastSeen: NOW - 3 * day },
        "wracać / wrócić": { box: 5, due: NOW + 21 * day, seen: 9, correct: 6, wrong: 1, lastSeen: NOW - 4 * day },
      },
      location: { mapKey: "village", x: 120, y: 88 },
      counters: { battlesWon: 7 },
      createdAt: NOW - 10 * day,
      updatedAt: NOW - day,
    };
    const save = migrate(JSON.parse(JSON.stringify(v4)), NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.codex).toEqual({
      inscribed: { pochodnia: NOW - 3 * day, "wracać / wrócić": NOW - 4 * day },
      letterSeenAt: 0,
      bookSeenAt: 0,
      letterEnglish: true,
    });
    // Everything else survives untouched.
    expect(save.words.bagno?.box).toBe(2);
    expect(save.player.banked).toBe(30);
    expect(save.flags["run-seed"]).toBe(12345);
    expect(save.quests["a1-q2"]).toEqual({ status: "active" });
  });

  it("migrates a v5 save, adding an empty list of perks", () => {
    const day = 86_400_000;
    const v5 = {
      version: 5,
      player: { xp: 480, hp: 40, stats: { maxHp: 42, attack: 7, defence: 4, speed: 6 }, gold: 63, banked: 50 },
      inventory: { ziola: 1, swieca: 2, topor: 1 },
      equipment: { weapon: "topor", armour: "kozuch" },
      quests: { "a1-q1": { status: "done", bestScore: 4 }, "a1-q3": { status: "active", step: 1 } },
      flags: { "run-seed": 777, "sound-volume": 0.4 },
      words: { pochodnia: { box: 3, due: NOW + day, seen: 5, correct: 3, wrong: 0, lastSeen: NOW - day } },
      codex: { inscribed: { pochodnia: NOW - day }, letterSeenAt: NOW - 2 * day, bookSeenAt: 0, letterEnglish: false },
      location: { mapKey: "forest", x: 40, y: 60 },
      counters: { battlesWon: 12 },
      createdAt: NOW - 9 * day,
      updatedAt: NOW - day,
    };
    const save = migrate(JSON.parse(JSON.stringify(v5)), NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.perks).toEqual({});
    expect(save.codex).toEqual(v5.codex);
    expect(save.flags["sound-volume"]).toBe(0.4);
    expect(save.equipment).toEqual({ weapon: "topor", armour: "kozuch" });
  });

  it("migrates a v6 save, starting the play clock at 0 and keeping words on the wall clock", () => {
    const day = 86_400_000;
    const v6 = {
      version: 6,
      player: { xp: 760, hp: 44, stats: { maxHp: 46, attack: 7, defence: 5, speed: 7 }, gold: 18, banked: 120 },
      inventory: { ziola: 3, nalewka: 1, wlocznia: 1 },
      equipment: { weapon: "wlocznia", charm: "jarzebina" },
      quests: { "a1-q1": { status: "done", bestScore: 4 }, "a1-q5": { status: "active", step: 2 } },
      flags: { "run-seed": 4242, "sound-muted": true, "creature-beaten:strzyga": true },
      words: {
        bagno: { box: 2, due: NOW + day, seen: 4, correct: 2, wrong: 1, lastSeen: NOW - day },
        pochodnia: { box: 4, due: NOW + 7 * day, seen: 8, correct: 5, wrong: 0, lastSeen: NOW - 2 * day },
      },
      codex: { inscribed: { pochodnia: NOW - 3 * day }, letterSeenAt: NOW - day, bookSeenAt: NOW - day, letterEnglish: true },
      perks: { "patient-ear": NOW - 5 * day, "deep-breath": NOW - day },
      location: { mapKey: "village", x: 200, y: 144 },
      counters: { battlesWon: 21 },
      createdAt: NOW - 12 * day,
      updatedAt: NOW - day,
    };
    const save = migrate(JSON.parse(JSON.stringify(v6)), NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.counters).toEqual({ battlesWon: 21, playMs: 0 });
    expect(save.words.bagno).toEqual(v6.words.bagno);
    expect(save.words.bagno?.duePlay).toBeUndefined();
    expect(save.perks).toEqual(v6.perks);
    expect(save.codex).toEqual(v6.codex);
    expect(save.flags["creature-beaten:strzyga"]).toBe(true);
  });

  it("migrates a v7 save to an empty party, keeping everything else", () => {
    const day = 86_400_000;
    const v7 = {
      version: 7,
      player: { xp: 300, hp: 30, stats: { maxHp: 38, attack: 6, defence: 4, speed: 6 }, gold: 40, banked: 15 },
      inventory: { ziola: 2, topor: 1, swieca: 1 },
      equipment: { weapon: "topor" },
      quests: { "a1-q1": { status: "done", bestScore: 4 }, "a1-q3": { status: "active", step: 1 } },
      flags: { "run-seed": 77, "prolog-done": true, "weles-debt:a1": 1 },
      words: { las: { box: 3, due: NOW + day, duePlay: 2_400_000, seen: 6, correct: 4, wrong: 1, lastSeen: NOW - day } },
      codex: { inscribed: { las: NOW - day }, letterSeenAt: NOW - day, bookSeenAt: 0, letterEnglish: false },
      perks: { "weak-spot": NOW - day },
      location: { mapKey: "forest", x: 300, y: 120 },
      counters: { battlesWon: 7, playMs: 5_400_000 },
      createdAt: NOW - 3 * day,
      updatedAt: NOW - day,
    };
    const save = migrate(JSON.parse(JSON.stringify(v7)), NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.party).toEqual({ members: [], trust: {}, talks: {}, lastTalkPlayMs: 0 });
    expect(save.counters).toEqual(v7.counters);
    expect(save.words.las).toEqual(v7.words.las);
    expect(save.codex).toEqual(v7.codex);
    expect(save.flags["weles-debt:a1"]).toBe(1);
  });

  it("migrates a v8 save to an empty answer log, keeping the party", () => {
    const v8 = {
      ...JSON.parse(JSON.stringify(newSave(NOW))),
      version: 8,
      party: { members: ["jan"], trust: { jan: 2 }, talks: { "jan-01": NOW }, lastTalkPlayMs: 60_000 },
      counters: { battlesWon: 3, playMs: 900_000 },
    };
    delete v8.answers;
    const save = migrate(v8, NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.answers).toEqual({});
    expect(save.party).toEqual(v8.party);
  });

  it("migrates a v9 save to an empty word bank, keeping words and answers", () => {
    const day = 86_400_000;
    const v9 = {
      ...JSON.parse(JSON.stringify(newSave(NOW))),
      version: 9,
      words: { las: { box: 2, due: NOW + day, seen: 3, correct: 2, wrong: 0, lastSeen: NOW - day } },
      answers: { "2026-12-15": { listen: { right: 3, total: 4 }, read: { right: 1, total: 1 } } },
    };
    delete v9.wordBank;
    const save = migrate(v9, NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.wordBank).toEqual({});
    expect(save.words.las?.box).toBe(2);
    expect(save.answers).toEqual(v9.answers);
  });

  it("migrates a v10 save to no confiscation, keeping inventory, gear and the word bank", () => {
    const v10 = {
      ...JSON.parse(JSON.stringify(newSave(NOW))),
      version: 10,
      inventory: { topor: 1, ziola: 3 },
      equipment: { weapon: "topor" },
      player: { ...newSave(NOW).player, gold: 42, banked: 100 },
      wordBank: { mgła: { form: "mgły", base: "mgła", english: "mist", at: NOW } },
    };
    delete v10.confiscated;
    const save = migrate(v10, NOW);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.confiscated).toBeNull();
    expect(save.inventory).toEqual({ topor: 1, ziola: 3 });
    expect(save.equipment).toEqual({ weapon: "topor" });
    expect(save.player.gold).toBe(42);
    expect(save.wordBank).toEqual(v10.wordBank);
  });

  it("keeps a valid confiscation and repairs a broken one", () => {
    const kept = { items: { topor: 1, ziola: 2 }, equipment: { weapon: "topor" }, gold: 12, sold: { przeszywanica: 1 }, returned: false };
    expect(migrate({ ...newSave(NOW), confiscated: kept }, NOW).confiscated).toEqual(kept);
    const broken = migrate({ ...newSave(NOW), confiscated: { items: { topor: -1, ziola: "x", miod: 2 }, equipment: { weapon: 5 }, returned: "yes" } }, NOW);
    expect(broken.confiscated).toEqual({ items: { miod: 2 }, equipment: {}, gold: 0, sold: {}, returned: false });
  });

  it("keeps valid banked words and drops broken ones", () => {
    const day = 86_400_000;
    const damaged = {
      ...newSave(NOW),
      wordBank: {
        "otwierać / otworzyć": { form: "otwiera", base: "otwierać / otworzyć", english: "to open", at: NOW - day },
        mgła: { english: "mist" },
        nic: { form: "nic", base: "nic", english: "", at: NOW },
        zły: "x",
      },
    };
    expect(migrate(JSON.parse(JSON.stringify(damaged)), NOW).wordBank).toEqual({
      "otwierać / otworzyć": { form: "otwiera", base: "otwierać / otworzyć", english: "to open", at: NOW - day },
      mgła: { form: "mgła", base: "mgła", english: "mist", at: NOW },
    });
  });

  it("keeps valid answer days and repairs broken ones", () => {
    const damaged = {
      ...newSave(NOW),
      answers: {
        "2026-12-15": { listen: { right: 3, total: 4 }, read: { right: 9, total: 2 } },
        "yesterday": { listen: { right: 1, total: 1 } },
        "2026-12-16": "x",
      },
    };
    expect(migrate(JSON.parse(JSON.stringify(damaged)), NOW).answers).toEqual({
      "2026-12-15": { listen: { right: 3, total: 4 }, read: { right: 2, total: 2 } },
    });
  });

  it("keeps a valid party and repairs a broken one", () => {
    const damaged = {
      ...newSave(NOW),
      party: { members: ["jan", "jan", 5, "", "sroka", "mscislaw"], trust: { jan: 3, sroka: -1, x: "a" }, talks: { "jan-01": NOW, bad: "x" }, lastTalkPlayMs: -4 },
    };
    expect(migrate(JSON.parse(JSON.stringify(damaged)), NOW).party).toEqual({
      members: ["jan", "sroka"],
      trust: { jan: 3 },
      talks: { "jan-01": NOW },
      lastTalkPlayMs: 0,
    });
    expect(migrate({ ...newSave(NOW), party: undefined }, NOW).party).toEqual(newSave(NOW).party);
  });

  it("keeps a valid play clock and play due points, drops broken ones", () => {
    const save = newSave(NOW);
    expect(save.counters.playMs).toBe(0);
    const damaged = {
      ...save,
      counters: { battlesWon: 1, playMs: -5 },
      words: { las: { box: 1, due: NOW, seen: 1, correct: 1, wrong: 0, lastSeen: NOW, duePlay: 300_000 }, dom: { box: 1, due: NOW, seen: 1, correct: 1, wrong: 0, lastSeen: NOW, duePlay: "x" } },
    };
    const repaired = migrate(JSON.parse(JSON.stringify(damaged)), NOW);
    expect(repaired.counters.playMs).toBe(0);
    expect(repaired.words.las?.duePlay).toBe(300_000);
    expect(repaired.words.dom).not.toHaveProperty("duePlay");
    const good = migrate(JSON.parse(JSON.stringify({ ...save, counters: { battlesWon: 0, playMs: 123_456 } })), NOW);
    expect(good.counters.playMs).toBe(123_456);
  });

  it("keeps valid perks and drops broken ones", () => {
    const damaged = { ...newSave(NOW), perks: { "weak-spot": NOW, bad: "x", "": 5, neg: -1 } };
    expect(migrate(JSON.parse(JSON.stringify(damaged)), NOW).perks).toEqual({ "weak-spot": NOW });
    expect(newSave(NOW).perks).toEqual({});
  });

  it("gives a new save an empty codex and repairs a broken one", () => {
    expect(newSave(NOW).codex).toEqual({ inscribed: {}, letterSeenAt: 0, bookSeenAt: 0, letterEnglish: true });
    const damaged = { ...newSave(NOW), codex: { inscribed: { dom: 5, zły: -1, inny: "x" }, letterSeenAt: "soon", letterEnglish: 1 } };
    const repaired = migrate(JSON.parse(JSON.stringify(damaged)), NOW);
    expect(repaired.codex).toEqual({ inscribed: { dom: 5 }, letterSeenAt: 0, bookSeenAt: 0, letterEnglish: true });
    const missing = migrate({ ...newSave(NOW), codex: undefined }, NOW);
    expect(missing.codex.inscribed).toEqual({});
  });

  it("refuses saves from a newer game version", () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 }, NOW)).toThrow(/newer version/);
  });
});

describe("GameStore", () => {
  it("starts a new game on empty storage and saves it", () => {
    const storage = new FakeStorage();
    const store = new GameStore(storage, () => NOW);
    expect(store.loadOutcome).toEqual({ kind: "new" });
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? "null").version).toBe(SAVE_VERSION);
  });

  it("migrates from the legacy v3 key and leaves the old save in place", () => {
    const storage = new FakeStorage();
    const legacy = JSON.stringify({ version: 3, xp: 30, done: {}, gold: 5, battlesWon: 1 });
    storage.setItem("szlak-slow-v3", legacy);
    const store = new GameStore(storage, () => NOW);
    expect(store.loadOutcome).toEqual({ kind: "migrated", from: "szlak-slow-v3" });
    expect(store.state.player.gold).toBe(5);
    expect(storage.getItem("szlak-slow-v3")).toBe(legacy);
    // Next load reads the new key.
    expect(new GameStore(storage, () => NOW).loadOutcome).toEqual({ kind: "loaded" });
  });

  it("caps HP on load at the effective maximum, gear included", () => {
    const storage = new FakeStorage();
    const save = newSave(NOW);
    save.inventory = { przeszywanica: 1 };
    save.equipment = { armour: "przeszywanica" }; // +6 max HP over the level-1 base of 30
    storage.setItem(SAVE_KEY, JSON.stringify({ ...save, player: { ...save.player, hp: 36 } }));
    expect(new GameStore(storage, () => NOW).state.player.hp).toBe(36);
    storage.setItem(SAVE_KEY, JSON.stringify({ ...save, player: { ...save.player, hp: 999 } }));
    expect(new GameStore(storage, () => NOW).state.player.hp).toBe(36);
  });

  it("backs up an unreadable save before starting over", () => {
    const storage = new FakeStorage();
    storage.setItem(SAVE_KEY, "{not json");
    const store = new GameStore(storage, () => NOW);
    expect(store.loadOutcome.kind).toBe("reset");
    expect(storage.getItem(`${SAVE_KEY}:backup:${NOW}`)).toBe("{not json");
    expect(store.state.player.xp).toBe(0);
  });

  it("applies updates atomically, saves and notifies", () => {
    const storage = new FakeStorage();
    const store = new GameStore(storage, () => NOW);
    const seen: number[] = [];
    store.subscribe((state) => seen.push(state.player.xp));

    store.update((s) => {
      s.player.xp += 15;
    });
    expect(() =>
      store.update((s) => {
        s.player.xp += 1000;
        throw new Error("boom");
      }),
    ).toThrow("boom");

    expect(store.state.player.xp).toBe(15);
    expect(seen).toEqual([15]);
    expect(JSON.parse(storage.getItem(SAVE_KEY) ?? "null").player.xp).toBe(15);
  });

  it("reports a failed write but keeps playing", () => {
    const storage = new FakeStorage();
    const store = new GameStore(storage, () => NOW);
    storage.failWrites = true;
    expect(store.update((s) => void (s.player.gold = 3))).toBe(false);
    expect(store.state.player.gold).toBe(3);
  });

  it("exports the save and imports it again, keeping the old one as a backup", () => {
    const storage = new FakeStorage();
    const store = new GameStore(storage, () => NOW);
    store.update((s) => {
      s.player.gold = 42;
      s.flags["a1-gate-open"] = true;
    });
    const file = store.exportSave();
    store.update((s) => void (s.player.gold = 1));
    const backupKey = store.importSave(file);
    expect(store.state.player.gold).toBe(42);
    expect(store.state.flags["a1-gate-open"]).toBe(true);
    expect(JSON.parse(storage.getItem(backupKey!) ?? "null").player.gold).toBe(1);
    expect(new GameStore(storage, () => NOW).state.player.gold).toBe(42);
  });

  it("refuses a file that is not a save and changes nothing", () => {
    const storage = new FakeStorage();
    const store = new GameStore(storage, () => NOW);
    store.update((s) => void (s.player.gold = 7));
    expect(() => store.importSave("not json")).toThrow();
    expect(() => store.importSave(JSON.stringify({ hello: "world" }))).toThrow();
    expect(store.state.player.gold).toBe(7);
  });
});
