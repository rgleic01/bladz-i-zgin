import { afterEach, describe, expect, it } from "vitest";
import { memories, memoryDueAtRest, memoryDueNow, memoryOn } from "./memory";

const pm2 = memories.find((memory) => memory.id === "pm2")!;
const pm2Content = pm2.content;

describe("memories", () => {
  afterEach(() => {
    pm2.content = pm2Content;
  });

  it("Pamięć I waits for a kapliczka rest once Area 2 is done, until it has been lived", () => {
    expect(memoryDueAtRest({}, "bagna")).toBeUndefined();
    expect(memoryDueAtRest({ "a2-gate-passed": true }, "bagna")?.map).toBe("pamiec1");
    expect(memoryDueAtRest({ "a2-gate-passed": true }, "pamiec1")).toBeUndefined();
    expect(memoryDueAtRest({ "a2-gate-passed": true, "pm1-done": true }, "bagna")).toBeUndefined();
    expect(memoryDueNow({ "a2-gate-passed": true }, "bagna")).toBeUndefined();
  });

  it("Pamięć II starts as soon as the toy is picked up in Powrót, and only there", () => {
    pm2.content = { title: "", subtitle: "", subtitleEn: "", intro: [], lullaby: [], outro: [] };
    expect(memoryDueNow({}, "powrot")).toBeUndefined();
    expect(memoryDueNow({ "pw-toy-found": true }, "powrot")?.map).toBe("pamiec2");
    expect(memoryDueNow({ "pw-toy-found": true }, "port")).toBeUndefined();
    expect(memoryDueNow({ "pw-toy-found": true, "pm2-done": true }, "powrot")).toBeUndefined();
    expect(memoryDueAtRest({ "pw-toy-found": true }, "powrot")).toBeUndefined();
  });

  it("a memory without its content (memory.json) never starts", () => {
    pm2.content = undefined;
    expect(memoryDueNow({ "pw-toy-found": true }, "powrot")).toBeUndefined();
  });

  it("knows its maps: Pamięć II is lived as Dobrawa and wakes in the herbwoman's hut", () => {
    expect(memoryOn("pamiec1")?.zoom).toBeGreaterThan(1);
    expect(memoryOn("pamiec2")?.player).toBe("dobrawa");
    expect(memoryOn("pamiec2")?.wake).toEqual({ mapKey: "powrot", entry: "chata" });
    expect(memoryOn("powrot")).toBeUndefined();
  });
});
