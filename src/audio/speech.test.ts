import { afterEach, describe, expect, it, vi } from "vitest";

async function withManifest(files: Record<string, string> | undefined) {
  vi.resetModules();
  vi.stubGlobal("fetch", async () =>
    files ? new Response(JSON.stringify({ format: 1, files }), { status: 200 }) : new Response("", { status: 404 }));
  return import("./speech");
}

afterEach(() => vi.unstubAllGlobals());

describe("recordingFor", () => {
  it("finds the line in its own voice, else the same text in another voice", async () => {
    const { recordingFor } = await withManifest({ "man|Dzień dobry.": "man-1.mp3", "woman|Dzień dobry.": "woman-1.mp3", "child|Hej!": "child-1.mp3" });
    expect(await recordingFor("Dzień dobry.", "woman")).toBe("/audio/woman-1.mp3");
    expect(await recordingFor("Hej!", "creature")).toBe("/audio/child-1.mp3");
    expect(await recordingFor("Hej!")).toBe("/audio/child-1.mp3");
    expect(await recordingFor("Nie ma mnie.", "man")).toBeUndefined();
  });

  it("has no recordings without a manifest", async () => {
    const { recordingFor } = await withManifest(undefined);
    expect(await recordingFor("Dzień dobry.", "man")).toBeUndefined();
  });
});
