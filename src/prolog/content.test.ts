import { describe, expect, it } from "vitest";
import { PROLOG_DONE_FLAG, prologContent, prologReady, startingMap, triggerLine } from "./content";

import npcsJson from "../../content/area1/npcs.json";

const files = import.meta.glob<string>("../../content/maps/prolog.tmj", { eager: true, query: "?raw", import: "default" });
const map = JSON.parse(Object.values(files)[0]) as {
  layers: Array<{ type: string; objects?: Array<{ name: string; type?: string; class?: string }> }>;
};
const triggers = map.layers.flatMap((layer) => layer.objects ?? []).filter((object) => (object.type ?? object.class) === "trigger").map((object) => object.name);

describe("the prolog", () => {
  it("is ready: Rob's text is in", () => {
    expect(prologReady()).toBe(true);
    expect(prologReady({ ...prologContent, gate: [{ voice: "guard", text: "TODO_PL", en: "" }] })).toBe(false);
  });

  it("starts a new game on the road, and never again once played", () => {
    expect(startingMap("prolog", {})).toEqual({ mapKey: "prolog" });
    expect(startingMap("prolog", { [PROLOG_DONE_FLAG]: true })).toEqual({ mapKey: "village", from: "forest" });
    expect(startingMap("forest", {})).toEqual({ mapKey: "forest" });
    const draft = { ...prologContent, whispers: [{ voice: "woman", text: "TODO_PL", en: "" }] };
    expect(startingMap("prolog", {}, draft)).toEqual({ mapKey: "village", from: "forest" });
  });

  it("has a trigger on the road for every line, and a gate", () => {
    for (let n = 1; n <= prologContent.whispers.length; n += 1) expect(triggers).toContain(`prolog-${n}`);
    for (let n = 1; n <= prologContent.follower.length; n += 1) expect(triggers).toContain(`follower-${n}`);
    expect(triggers).toContain("gate");
    for (const name of triggers) if (name !== "gate") expect(triggerLine(name), name).toBeDefined();
  });

  it("uses only voices the audio script knows", () => {
    const voices = npcsJson.voices as Record<string, string>;
    for (const line of [...prologContent.whispers, ...prologContent.follower, ...prologContent.gate]) expect(voices).toHaveProperty(line.voice);
  });
});
